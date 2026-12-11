import json
from io import BytesIO

from openpyxl import Workbook, load_workbook
from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.simkur import simkur_controller
from app.services.catalog import list_thresholds, upsert_threshold
from app.services.curriculum_seed import apply_mapping_seed


SHEETS = {
    "MataKuliah": ["course_code", "course_name", "semester", "sks"],
    "CPL": ["cpl_code", "cpl_title", "ambang"],
    "CPMK": ["course_code", "cpmk_code", "cpmk_title", "cpl_code", "cpl_weight"],
    "SubCPMK": ["course_code", "sub_cpmk_code", "sub_cpmk_title", "cpmk_code", "weight"],
    "Komponen": ["course_code", "component_id", "component_label", "sub_cpmk_code", "weight"],
}


def mapping_template() -> bytes:
    wb = Workbook()
    for index, (name, headers) in enumerate(SHEETS.items()):
        ws = wb.active if index == 0 else wb.create_sheet()
        ws.title = name
        ws.append(headers)
        if name == "MataKuliah":
            ws.append(["SI000001", "Contoh mata kuliah 1", 1, 3])
            ws.append(["SI000002", "Contoh mata kuliah 2", 2, 3])
    instructions = wb.create_sheet("Petunjuk")
    instructions.append(["Satu berkas untuk banyak mata kuliah. Mata kuliah yang tidak tercantum tidak berubah. Sheet CPL opsional jika CPL prodi sudah terdaftar."])
    output = BytesIO()
    wb.save(output)
    return output.getvalue()


def _weight(value, sheet: str, row: int, errors: list, course_code: str | None = None) -> float | None:
    if value in (None, ""):
        return None
    try:
        return float(str(value).replace(",", "."))
    except (TypeError, ValueError):
        errors.append(f"{sheet} baris {row}{f' ({course_code})' if course_code else ''}: bobot harus berupa angka.")
        return None


def parse_mapping_file(data: bytes, filename: str) -> tuple[dict, list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    if filename.lower().endswith(".json"):
        try:
            payload = json.loads(data)
            if not isinstance(payload, dict) or not all(isinstance(payload.get(key), list) for key in ("cpls", "cpmks", "sub_cpmks")):
                return {}, warnings, ["JSON baris 1: format seed pemetaan tidak lengkap."]
            return payload, warnings, errors
        except (UnicodeDecodeError, json.JSONDecodeError):
            return {}, warnings, ["JSON baris 1: berkas tidak valid."]
    try:
        wb = load_workbook(BytesIO(data), data_only=True, read_only=True)
    except Exception:
        return {}, warnings, ["Berkas baris 1: unggah Excel .xlsx yang valid."]
    required = {"MataKuliah", "CPMK", "SubCPMK", "Komponen"}
    headers_by_sheet = {}
    for sheet, columns in SHEETS.items():
        if sheet not in wb.sheetnames:
            if sheet in required:
                errors.append(f"{sheet} baris 1: lembar wajib tidak ditemukan.")
            continue
        headers = [str(cell or "").strip() for cell in next(wb[sheet].iter_rows(min_row=1, max_row=1, values_only=True), ())]
        optional_course = sheet in {"CPMK", "SubCPMK", "Komponen"}
        if any(column not in headers for column in columns if not (optional_course and column == "course_code")):
            errors.append(f"{sheet} baris 1: kolom wajib tidak lengkap.")
        headers_by_sheet[sheet] = headers
    if errors:
        return {}, warnings, errors

    def rows(sheet):
        ws = wb[sheet]
        headers = headers_by_sheet[sheet]
        for number, values in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            row = dict(zip(headers, values))
            if any(value not in (None, "") for value in row.values()):
                yield number, row

    course_rows = list(rows("MataKuliah"))
    courses = {}
    for number, row in course_rows:
        code = str(row.get("course_code") or "").strip()
        if not code:
            errors.append(f"MataKuliah baris {number}: kode mata kuliah wajib diisi.")
            continue
        if code in courses:
            errors.append(f"MataKuliah baris {number} ({code}): kode mata kuliah duplikat.")
            continue
        for key, low, high in (("semester", 1, 8), ("sks", 1, 24)):
            value = row.get(key)
            if value not in (None, ""):
                try:
                    if not low <= int(value) <= high: raise ValueError
                except (TypeError, ValueError): errors.append(f"MataKuliah baris {number} ({code}): {key} harus berupa angka {low}–{high}.")
        courses[code] = {"course_code": code, "course_name": row.get("course_name"), "semester_ke": row.get("semester"), "sks": row.get("sks"), "cpmks": {}, "sub_cpmks": {}, "_cpl_rows": {}}
    if not courses:
        errors.append("MataKuliah baris 2: isi minimal satu mata kuliah.")

    cpls, declared_cpls = {}, []
    if "CPL" in wb.sheetnames:
        for number, row in rows("CPL"):
            code, title = str(row.get("cpl_code") or "").strip(), str(row.get("cpl_title") or "").strip()
            if not code: errors.append(f"CPL baris {number}: kode CPL wajib diisi."); continue
            if code in cpls: errors.append(f"CPL baris {number}: kode {code} duplikat."); continue
            try: ambang = None if row.get("ambang") in (None, "") else float(str(row["ambang"]).replace(",", "."))
            except (TypeError, ValueError): errors.append(f"CPL baris {number}: ambang harus berupa angka."); ambang = None
            if ambang is not None and not 0 <= ambang <= 100: errors.append(f"CPL baris {number}: ambang harus 0 sampai 100.")
            item = {"code": code, "title": title, "ambang": ambang, "row": number}; cpls[code] = item; declared_cpls.append(item)

    def row_course(sheet, number, row):
        if "course_code" not in headers_by_sheet[sheet]:
            if len(courses) == 1: return next(iter(courses))
            errors.append(f"{sheet} baris {number}: kolom course_code wajib untuk banyak mata kuliah."); return None
        code = str(row.get("course_code") or "").strip()
        if code not in courses: errors.append(f"{sheet} baris {number} ({code or 'tanpa kode'}): mata kuliah tidak tercantum pada sheet MataKuliah."); return None
        return code

    for number, row in rows("CPMK"):
        course_code = row_course("CPMK", number, row)
        if not course_code: continue
        code, title, cpl = (str(row.get(key) or "").strip() for key in ("cpmk_code", "cpmk_title", "cpl_code"))
        if not code or not title or not cpl: errors.append(f"CPMK baris {number} ({course_code}): kode, judul, dan CPL wajib diisi."); continue
        bucket = courses[course_code]["cpmks"]
        entry = bucket.setdefault(code, {"code": code, "title": title, "cpl_contributions": [], "_rows": set()})
        if entry["title"] != title: errors.append(f"CPMK baris {number} ({course_code}): kode duplikat memiliki judul berbeda.")
        if cpl in entry["_rows"]: errors.append(f"CPMK baris {number} ({course_code}): pasangan kode CPL duplikat untuk {code}.")
        entry["_rows"].add(cpl); courses[course_code]["_cpl_rows"][cpl] = number
        cpls.setdefault(cpl, {"code": cpl, "title": cpl})
        weight = _weight(row.get("cpl_weight"), "CPMK", number, errors, course_code)
        entry["cpl_contributions"].append({"cpl_code": cpl, "weight": None if weight is None else weight / 100})
    for number, row in rows("SubCPMK"):
        course_code = row_course("SubCPMK", number, row)
        if not course_code: continue
        code, title, parent = (str(row.get(key) or "").strip() for key in ("sub_cpmk_code", "sub_cpmk_title", "cpmk_code"))
        cpmks = courses[course_code]["cpmks"]
        if not code or not title or not parent: errors.append(f"SubCPMK baris {number} ({course_code}): kode, judul, dan CPMK wajib diisi."); continue
        if parent not in cpmks: errors.append(f'SubCPMK baris {number} ({course_code}): cpmk_code "{parent}" bukan milik mata kuliah {course_code}.'); continue
        subs = courses[course_code]["sub_cpmks"]
        if code in subs: errors.append(f"SubCPMK baris {number} ({course_code}): kode {code} duplikat."); continue
        weight = _weight(row.get("weight"), "SubCPMK", number, errors, course_code)
        subs[code] = {"code": code, "title": title, "cpmk_code": parent, "simkur_codes": []}
        if weight is not None:
            subs[code]["_weight"] = weight
    for course in courses.values():
        weight_groups = {}
        for sub in course["sub_cpmks"].values():
            if "_weight" in sub:
                weight_groups.setdefault(sub["cpmk_code"], []).append((sub["_weight"], sub["code"]))
        for parent, values in weight_groups.items():
            if abs(sum(value for value, _ in values) - 100) > .01:
                warnings.append(f"SubCPMK ({course['course_code']}): jumlah bobot untuk {parent} tidak 100%.")
    for number, row in rows("Komponen"):
        course_code = row_course("Komponen", number, row)
        if not course_code: continue
        component, sub_code = str(row.get("component_id") or "").strip(), str(row.get("sub_cpmk_code") or "").strip()
        subs = courses[course_code]["sub_cpmks"]
        if not component or not sub_code: errors.append(f"Komponen baris {number} ({course_code}): ID dan sub-CPMK wajib diisi."); continue
        if sub_code not in subs: errors.append(f'Komponen baris {number} ({course_code}): sub_cpmk_code "{sub_code}" bukan milik mata kuliah {course_code}.'); continue
        if component in {item for sub in subs.values() for item in sub["simkur_codes"]}:
            errors.append(f"Komponen baris {number} ({course_code}): ID komponen {component} duplikat."); continue
        subs[sub_code]["simkur_codes"].append(component); _weight(row.get("weight"), "Komponen", number, errors, course_code)

    payload_courses = []
    for course in courses.values():
        course["cpmks"] = [{key: value for key, value in item.items() if key != "_rows"} for item in course["cpmks"].values()]
        course["sub_cpmks"] = [{key: value for key, value in item.items() if key != "_weight"} for item in course["sub_cpmks"].values()]
        course.update({"cpls": list(cpls.values()), "_declared_cpls": declared_cpls, "_has_cpl_sheet": "CPL" in wb.sheetnames})
        payload_courses.append(course)
    return {"courses": payload_courses, "_has_cpl_sheet": "CPL" in wb.sheetnames}, warnings, errors


def preview_mapping(db: Session, data: bytes, filename: str) -> dict:
    payload, warnings, errors = parse_mapping_file(data, filename)
    if not payload:
        return {"course_code": None, "counts": {"cpl": 0, "cpl_new": 0, "cpl_updated": 0, "cpmk": 0, "sub_cpmk": 0, "components": 0}, "cpls": [], "links": [], "warnings": warnings, "errors": errors, "courses": [], "payload": payload}
    if filename.lower().endswith(".json"):
        payload["_is_json"] = True
        payload["courses"] = [{**payload, "_has_cpl_sheet": False}]
    db_cpls = {row.code: row.title for row in curriculum_controller.list_cpls(db)}
    declared_cpls = payload.get("courses", [{}])[0].get("_declared_cpls", [])
    declared_codes = {item["code"] for item in declared_cpls}
    cpl_codes = set(db_cpls) | declared_codes
    if filename.lower().endswith(".json"):
        cpl_codes.update(item.get("code") for item in payload.get("cpls", []) if isinstance(item, dict))
    if not payload.get("_has_cpl_sheet") and not filename.lower().endswith(".json"):
        for course_payload in payload["courses"]:
            course_payload["cpls"] = [item for item in course_payload.get("cpls", []) if item["code"] in db_cpls]
    for cpl in declared_cpls:
        if not cpl.get("title"):
            if cpl["code"] in db_cpls: cpl["title"] = db_cpls[cpl["code"]]
            else: errors.append(f"CPL baris {cpl.get('row', 2)}: judul wajib diisi untuk CPL baru {cpl['code']}.")
    for course_payload in payload["courses"]:
        course_payload["cpls"] = [item for item in course_payload.get("cpls", []) if item["code"] in db_cpls or item["code"] in declared_codes or filename.lower().endswith(".json")]
        for cpl in course_payload["cpls"]:
            if cpl["code"] in db_cpls and cpl["code"] not in declared_codes:
                cpl["title"] = db_cpls[cpl["code"]]
    course_previews, all_links, all_warnings = [], [], list(warnings)
    for course_payload in payload["courses"]:
        course_code = course_payload.get("course_code")
        course_errors = [message for message in errors if course_code and f"({course_code})" in message]
        course_warnings = [message for message in warnings if course_code and f"({course_code})" in message]
        for cpmk in course_payload.get("cpmks", []):
            for contribution in cpmk.get("cpl_contributions", []):
                if contribution.get("cpl_code") not in cpl_codes:
                    course_errors.append(f"CPMK baris {course_payload.get('_cpl_rows', {}).get(contribution.get('cpl_code'), 2)} ({course_code}): kode CPL {contribution.get('cpl_code')} tidak dikenal.")
            weights = [link.get("weight") for link in cpmk.get("cpl_contributions", [])]
            if weights and all(weight is not None for weight in weights) and abs(sum(weights) - 1) > .01:
                course_warnings.append(f"CPMK ({course_code}): bobot CPL untuk {cpmk['code']} tidak berjumlah 100%.")
        mapped = {str(code) for sub in course_payload.get("sub_cpmks", []) for code in sub.get("simkur_codes", [])}
        course = curriculum_controller.get_course_by_code(db, course_code or "")
        imported = simkur_controller.get_components_by_course(db, course.id) if course else {}
        course_warnings.extend(f"Komponen {code} ({component.label or code}) dari impor nilai {course_code} belum tertaut ke sub-CPMK." for code, component in imported.items() if str(code) not in mapped)
        if course:
            course_warnings.extend(f"Komponen {code} belum ditemukan pada impor nilai mata kuliah {course_code}." for code in mapped - set(imported))
        links = [{"component_id": code, "sub_cpmk_code": sub["code"], "cpmk_code": sub["cpmk_code"], "cpl_codes": [link["cpl_code"] for cpmk in course_payload["cpmks"] if cpmk["code"] == sub["cpmk_code"] for link in cpmk.get("cpl_contributions", [])]} for sub in course_payload.get("sub_cpmks", []) for code in sub.get("simkur_codes", [])]
        counts = {"cpmk": len(course_payload.get("cpmks", [])), "sub_cpmk": len(course_payload.get("sub_cpmks", [])), "components": len(links)}
        all_links.extend(links); all_warnings.extend(message for message in course_warnings if message not in all_warnings)
        course_previews.append({"course_code": course_code, "course_name": course_payload.get("course_name"), "counts": counts, "warnings": course_warnings, "errors": course_errors})
        errors.extend(course_errors)
    supplied_cpls = declared_cpls if payload.get("_has_cpl_sheet") else payload.get("courses", [{}])[0].get("cpls", []) if filename.lower().endswith(".json") else []
    new_codes = {item["code"] for item in supplied_cpls} - set(db_cpls)
    cpl_rows = [{**item, "status": "Baru" if item["code"] in new_codes else "Diperbarui"} for item in supplied_cpls]
    counts = {"cpl": len(supplied_cpls) or len({link["cpl_code"] for cp in payload["courses"] for cpmk in cp.get("cpmks", []) for link in cpmk.get("cpl_contributions", [])}), "cpl_new": len(new_codes), "cpl_updated": len(supplied_cpls) - len(new_codes), "cpmk": sum(item["counts"]["cpmk"] for item in course_previews), "sub_cpmk": sum(item["counts"]["sub_cpmk"] for item in course_previews), "components": len(all_links)}
    return {"course_code": course_previews[0]["course_code"] if len(course_previews) == 1 else None, "counts": counts, "cpls": cpl_rows, "links": all_links, "warnings": all_warnings, "errors": errors, "courses": course_previews, "payload": payload}


def apply_mapping_import(db: Session, user_id, preview: dict) -> dict:
    payload = preview["payload"]
    try:
        declared_cpls = payload.get("courses", [{}])[0].get("_declared_cpls", [])
        results = []
        for course_payload in payload.get("courses", []):
            course = curriculum_controller.get_course_by_code(db, course_payload["course_code"], for_update=True)
            if course is not None:
                curriculum_controller.replace_course_mapping(db, course.id)
                course.mapping_status = "ESTIMASI"
            if not payload.get("_is_json") and not course_payload.get("_has_cpl_sheet") and not payload.get("_has_cpl_sheet") and "cpls" in course_payload:
                course_payload["cpls"] = [item for item in course_payload.get("cpls", []) if curriculum_controller.get_cpl_by_code(db, item.get("code")) is not None]
            applied = apply_mapping_seed(db, payload=course_payload, commit=False)
            curriculum_controller.get_course_by_code(db, course_payload["course_code"]).mapping_status = "ESTIMASI"
            results.append(applied)
        if declared_cpls:
            global_row = curriculum_controller.get_threshold(db, "global", None)
            default_proporsi = float(global_row.proporsi_min) if global_row else .75
        for cpl in declared_cpls:
            if cpl.get("ambang") is not None:
                upsert_threshold(db, user_id, {"scope": "cpl", "cpl_code": cpl["code"], "skor_min": cpl["ambang"], "proporsi_min": default_proporsi}, commit=False)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {"courses": results, "course_count": len(results), "cpl_new": preview["counts"]["cpl_new"], "cpl_updated": preview["counts"]["cpl_updated"], "warnings": preview["warnings"], **(results[0] if len(results) == 1 else {})}
