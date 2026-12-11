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
    "CPMK": ["cpmk_code", "cpmk_title", "cpl_code", "cpl_weight"],
    "SubCPMK": ["sub_cpmk_code", "sub_cpmk_title", "cpmk_code", "weight"],
    "Komponen": ["component_id", "component_label", "sub_cpmk_code", "weight"],
}


def mapping_template() -> bytes:
    wb = Workbook()
    for index, (name, headers) in enumerate(SHEETS.items()):
        ws = wb.active if index == 0 else wb.create_sheet()
        ws.title = name
        ws.append(headers)
    instructions = wb.create_sheet("Petunjuk")
    instructions.append(["Sheet CPL opsional jika CPL prodi sudah terdaftar."])
    output = BytesIO()
    wb.save(output)
    return output.getvalue()


def _weight(value, sheet: str, row: int, errors: list) -> float | None:
    if value in (None, ""):
        return None
    try:
        return float(str(value).replace(",", "."))
    except (TypeError, ValueError):
        errors.append(f"{sheet} baris {row}: bobot harus berupa angka.")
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
    required_sheets = {"MataKuliah", "CPMK", "SubCPMK", "Komponen"}
    for sheet, columns in SHEETS.items():
        if sheet not in wb.sheetnames:
            if sheet in required_sheets:
                errors.append(f"{sheet} baris 1: lembar wajib tidak ditemukan.")
            continue
        headers = [str(cell or "").strip() for cell in next(wb[sheet].iter_rows(min_row=1, max_row=1, values_only=True), ())]
        if any(column not in headers for column in columns):
            errors.append(f"{sheet} baris 1: kolom wajib tidak lengkap.")
    if errors:
        return {}, warnings, errors

    def rows(sheet):
        ws = wb[sheet]
        headers = [str(cell or "").strip() for cell in next(ws.iter_rows(min_row=1, max_row=1, values_only=True))]
        for number, values in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            row = dict(zip(headers, values))
            if any(value not in (None, "") for value in row.values()):
                yield number, row

    course_rows = list(rows("MataKuliah"))
    if len(course_rows) != 1:
        errors.append("MataKuliah baris 2: isi tepat satu mata kuliah.")
    course = course_rows[0][1] if course_rows else {}
    cpls, cpmks, subs, cpl_rows = {}, {}, {}, {}
    declared_cpls = []
    if "CPL" in wb.sheetnames:
        for number, row in rows("CPL"):
            code = str(row["cpl_code"] or "").strip()
            title = str(row["cpl_title"] or "").strip()
            if not code:
                errors.append(f"CPL baris {number}: kode CPL wajib diisi.")
                continue
            if code in cpls:
                errors.append(f"CPL baris {number}: kode {code} duplikat.")
                continue
            try:
                ambang = None if row["ambang"] in (None, "") else float(str(row["ambang"]).replace(",", "."))
            except (TypeError, ValueError):
                errors.append(f"CPL baris {number}: ambang harus berupa angka.")
                ambang = None
            if ambang is not None and not 0 <= ambang <= 100:
                errors.append(f"CPL baris {number}: ambang harus 0 sampai 100.")
            cpl = {"code": code, "title": title, "ambang": ambang, "row": number}
            cpls[code] = cpl
            declared_cpls.append(cpl)
    for number, row in rows("CPMK"):
        code, title, cpl = (str(row[key] or "").strip() for key in ("cpmk_code", "cpmk_title", "cpl_code"))
        if not code or not title or not cpl:
            errors.append(f"CPMK baris {number}: kode, judul, dan CPL wajib diisi.")
            continue
        entry = cpmks.setdefault(code, {"code": code, "title": title, "cpl_contributions": []})
        if entry["title"] != title:
            errors.append(f"CPMK baris {number}: kode duplikat memiliki judul berbeda.")
        if cpl not in cpls:
            cpls[cpl] = {"code": cpl, "title": cpl}
        cpl_rows[cpl] = number
        weight = _weight(row["cpl_weight"], "CPMK", number, errors)
        entry["cpl_contributions"].append({"cpl_code": cpl, "weight": None if weight is None else weight / 100})
    sub_weights: dict[str, list[tuple[int, float]]] = {}
    for number, row in rows("SubCPMK"):
        code, title, parent = (str(row[key] or "").strip() for key in ("sub_cpmk_code", "sub_cpmk_title", "cpmk_code"))
        if not code or not title or parent not in cpmks:
            errors.append(f"SubCPMK baris {number}: kode/judul wajib dan CPMK harus tersedia.")
            continue
        if code in subs:
            errors.append(f"SubCPMK baris {number}: kode duplikat.")
            continue
        weight = _weight(row["weight"], "SubCPMK", number, errors)
        if weight is not None:
            sub_weights.setdefault(parent, []).append((number, weight))
        subs[code] = {"code": code, "title": title, "cpmk_code": parent, "simkur_codes": []}
    for parent, values in sub_weights.items():
        if abs(sum(weight for _, weight in values) - 100) > 0.01:
            warnings.append(f"SubCPMK baris {values[-1][0]}: jumlah bobot untuk {parent} tidak 100%.")
    components = set()
    for number, row in rows("Komponen"):
        component = str(row["component_id"] or "").strip()
        sub_code = str(row["sub_cpmk_code"] or "").strip()
        if not component or sub_code not in subs:
            errors.append(f"Komponen baris {number}: ID wajib dan sub-CPMK harus tersedia.")
            continue
        if component in components:
            errors.append(f"Komponen baris {number}: ID komponen duplikat.")
            continue
        components.add(component)
        subs[sub_code]["simkur_codes"].append(component)
        _weight(row["weight"], "Komponen", number, errors)
    code = str(course.get("course_code") or "").strip()
    if not code:
        errors.append("MataKuliah baris 2: kode mata kuliah wajib diisi.")
    for key, low, high in (("semester", 1, 8), ("sks", 1, 24)):
        value = course.get(key)
        if value not in (None, ""):
            try:
                if not low <= int(value) <= high:
                    raise ValueError
            except (TypeError, ValueError):
                errors.append(f"MataKuliah baris 2: {key} harus berupa angka {low}–{high}.")
    payload = {"course_code": code, "course_name": course.get("course_name"), "semester_ke": course.get("semester"), "sks": course.get("sks"), "cpls": list(cpls.values()), "_declared_cpls": declared_cpls, "cpmks": list(cpmks.values()), "sub_cpmks": list(subs.values()), "_cpl_rows": cpl_rows, "_has_cpl_sheet": "CPL" in wb.sheetnames}
    return payload, warnings, errors


def preview_mapping(db: Session, data: bytes, filename: str) -> dict:
    payload, warnings, errors = parse_mapping_file(data, filename)
    db_cpls = {row.code: row.title for row in curriculum_controller.list_cpls(db)}
    cpl_codes = set(db_cpls)
    declared_cpls = payload.get("_declared_cpls", [])
    declared_codes = {item["code"] for item in declared_cpls}
    if filename.lower().endswith(".json"):
        cpl_codes.update(item.get("code") for item in payload.get("cpls", []) if isinstance(item, dict))
    elif payload.get("_has_cpl_sheet"):
        cpl_codes.update(declared_codes)
    if not payload.get("course_code"):
        errors.append("MataKuliah baris 2: kode mata kuliah wajib diisi.")
    if not filename.lower().endswith(".json") and not payload.get("_has_cpl_sheet"):
        payload["cpls"] = [item for item in payload.get("cpls", []) if item["code"] in db_cpls]
    elif not filename.lower().endswith(".json"):
        payload["cpls"] = [item for item in payload.get("cpls", []) if item["code"] in db_cpls or item["code"] in declared_codes]
        for cpl in payload.get("cpls", []):
            if cpl["code"] in db_cpls and cpl["code"] not in declared_codes:
                cpl["title"] = db_cpls[cpl["code"]]
    for cpl in declared_cpls:
        if not cpl.get("title"):
            if cpl["code"] in db_cpls:
                cpl["title"] = db_cpls[cpl["code"]]
                next(item for item in payload["cpls"] if item["code"] == cpl["code"])["title"] = cpl["title"]
            else:
                errors.append(f"CPL baris {cpl.get('row', 2)}: judul wajib diisi untuk CPL baru {cpl['code']}.")
    for cpmk in payload.get("cpmks", []):
        if not isinstance(cpmk, dict) or not cpmk.get("code") or not cpmk.get("title"):
            errors.append("CPMK baris 1: kode dan judul wajib diisi.")
            continue
        contributions = cpmk.get("cpl_contributions", [])
        if not isinstance(contributions, list) or any(not isinstance(link, dict) or not link.get("cpl_code") for link in contributions):
            errors.append(f"CPMK baris 1: daftar CPL untuk {cpmk['code']} tidak valid.")
            continue
        weights = [link.get("weight") for link in contributions]
        if any(weight is not None and not isinstance(weight, (int, float)) for weight in weights):
            errors.append(f"CPMK baris 1: bobot CPL untuk {cpmk['code']} harus berupa angka.")
            continue
        if weights and all(weight is not None for weight in weights) and abs(sum(weights) - 1) > 0.01:
            warnings.append(f"CPMK baris 1: bobot CPL untuk {cpmk.get('code')} tidak berjumlah 100%.")
        for contribution in contributions:
            cpl_code = contribution.get("cpl_code")
            if cpl_code not in cpl_codes:
                errors.append(f"CPMK baris {payload.get('_cpl_rows', {}).get(cpl_code, 2)}: kode CPL {cpl_code} tidak dikenal.")
    known_cpmks = {item.get("code") for item in payload.get("cpmks", []) if isinstance(item, dict)}
    known_subs: set[str] = set()
    for sub in payload.get("sub_cpmks", []):
        if not isinstance(sub, dict) or not sub.get("code") or sub.get("cpmk_code") not in known_cpmks:
            errors.append("SubCPMK baris 2: kode wajib diisi dan CPMK harus tersedia.")
        elif sub["code"] in known_subs:
            errors.append(f"SubCPMK baris 2: kode {sub['code']} duplikat.")
        known_subs.add(sub.get("code", ""))
    mapped = {str(code) for sub in payload.get("sub_cpmks", []) for code in ([sub.get("simkur_code")] if sub.get("simkur_code") else sub.get("simkur_codes", []))}
    course = curriculum_controller.get_course_by_code(db, payload.get("course_code", ""))
    imported = simkur_controller.get_components_by_course(db, course.id) if course else {}
    for code, component in imported.items():
        if str(code) not in mapped:
            warnings.append(f"Komponen {code} ({component.label or code}) dari impor nilai belum tertaut ke sub-CPMK.")
    if course:
        for code in mapped - set(imported):
            warnings.append(f"Komponen {code} belum ditemukan pada impor nilai mata kuliah ini.")
    links = [{"component_id": code, "sub_cpmk_code": sub["code"], "cpmk_code": sub["cpmk_code"], "cpl_codes": [link["cpl_code"] for cpmk in payload.get("cpmks", []) if cpmk["code"] == sub["cpmk_code"] for link in cpmk.get("cpl_contributions", [])]} for sub in payload.get("sub_cpmks", []) for code in ([sub.get("simkur_code")] if sub.get("simkur_code") else sub.get("simkur_codes", []))]
    supplied_cpls = declared_cpls if payload.get("_has_cpl_sheet") else payload.get("cpls", []) if filename.lower().endswith(".json") else []
    new_codes = {item["code"] for item in supplied_cpls} - set(db_cpls)
    cpl_rows = [{**item, "status": "Baru" if item["code"] in new_codes else "Diperbarui"} for item in supplied_cpls]
    return {"course_code": payload.get("course_code"), "counts": {"cpl": len(supplied_cpls) or len({link["cpl_code"] for cpmk in payload.get("cpmks", []) for link in cpmk.get("cpl_contributions", [])}), "cpl_new": len(new_codes), "cpl_updated": len(supplied_cpls) - len(new_codes), "cpmk": len(payload.get("cpmks", [])), "sub_cpmk": len(payload.get("sub_cpmks", [])), "components": len(links)}, "cpls": cpl_rows, "links": links, "warnings": warnings, "errors": errors, "payload": payload}


def apply_mapping_import(db: Session, user_id, preview: dict) -> dict:
    payload = preview["payload"]
    course = curriculum_controller.get_course_by_code(db, payload["course_code"], for_update=True)
    if course is not None:
        curriculum_controller.replace_course_mapping(db, course.id)
        course.mapping_status = "ESTIMASI"
    try:
        applied = apply_mapping_seed(db, payload=payload)
        curriculum_controller.get_course_by_code(db, payload["course_code"]).mapping_status = "ESTIMASI"
        global_threshold = next(item for item in list_thresholds(db) if item["scope"] == "global")
        for cpl in payload.get("_declared_cpls", []):
            if cpl.get("ambang") is not None:
                upsert_threshold(db, user_id, {"scope": "cpl", "cpl_code": cpl["code"], "skor_min": cpl["ambang"], "proporsi_min": global_threshold["proporsi_min"]})
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {**applied, "cpl_new": preview["counts"]["cpl_new"], "cpl_updated": preview["counts"]["cpl_updated"], "warnings": preview["warnings"]}
