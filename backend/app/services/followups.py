"""PPEPP follow-ups and comparisons across semesters."""

import re
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.controllers.followups import find_followups, get_followup
from app.controllers.simkur import simkur_controller
from app.exceptions import AppException
from app.models.curriculum import Followup, SubCpmk
from app.services.cpl_metrics import get_metrics, get_trend
from app.services.semester_key import semester_key

OPEN = "OPEN"
STATUSES = {"OPEN", "SELESAI", "DIBATALKAN"}


def normalize_code(value: str) -> str:
    return re.sub(r"[-_\s–—]+", "-", value.strip().upper())


def _invalid(field: str, message: str) -> AppException:
    return AppException(422, [{"field": field, "message": message}])


def _target_key(target: str, semester: str) -> int:
    key = semester_key(target)
    if not key or len(target) > 32 or target.rsplit("/", 1)[-1] != str(key // 10 + 1):
        raise _invalid(
            "semester_target", "Pilih semester target dengan format seperti Genap 2025/2026."
        )
    if key <= semester_key(semester):
        raise _invalid("semester_target", "Pilih semester target setelah semester evaluasi.")
    return key


def _required_text(field: str, value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise _invalid(
            field, "Isi nama PIC." if field == "pic" else "Isi tindakan yang akan dilakukan."
        )
    if field == "tindakan" and len(cleaned) > 500:
        raise _invalid(field, "Ringkas tindakan menjadi paling banyak 500 karakter.")
    return cleaned


def linked_subs(db: Session, course_id: UUID, cpl_id: UUID) -> tuple[bool, list[SubCpmk]]:
    cpmk_ids = curriculum_controller.list_course_cpmk_ids(db, course_id)
    links = curriculum_controller.list_cpl_links_for_cpmks(db, cpmk_ids)
    mapped_ids = [link.cpmk_id for link in links if link.cpl_id == cpl_id]
    return bool(mapped_ids), curriculum_controller.list_sub_cpmks_for_cpmks(db, mapped_ids)


def _sub_code(raw: str | None, subs: list[SubCpmk]) -> str | None:
    if raw is None or not raw.strip():
        return None
    code = normalize_code(raw)
    matched = next((sub.code for sub in subs if sub.code == raw), None) or next(
        (sub.code for sub in subs if normalize_code(sub.code) == code),
        None,
    )
    if matched is None:
        raise _invalid("sub_cpmk_code", "Pilih Sub-CPMK yang terhubung ke CPL dan mata kuliah ini.")
    return matched


def evaluate_sides(before: dict | None, after: dict | None) -> dict:
    """before/after are unit rows or None. Missing side or N_KECIL → null + reason."""

    def pack(side: dict | None, label: str):
        if side is None or side.get("pct_capai") is None:
            return None, f"{label} missing"
        if side.get("status") == "N_KECIL" or int(side.get("n") or 0) < 5:
            return None, f"{label} N_KECIL"
        return (
            {"semester": side["semester"], "pct_capai": side["pct_capai"], "n": side["n"]},
            None,
        )

    left, left_reason = pack(before, "before")
    right, right_reason = pack(after, "after")
    reasons = [item for item in (left_reason, right_reason) if item]
    delta = None
    if left and right:
        delta = round(right["pct_capai"] - left["pct_capai"], 1)
    return {"before": left, "after": right, "delta_pp": delta, "reason": "; ".join(reasons) or None}


def _unit(db: Session, course_code: str, cpl_code: str, semester: str) -> dict | None:
    try:
        body = get_metrics(db, course_code, semester=semester)
    except AppException:
        return None
    for unit in body["units"]:
        if unit["level"] == "cpl" and unit["code"] == cpl_code:
            return {**unit, "semester": semester}
    return None


def _read(row: Followup, cpl_code: str) -> dict:
    return {
        "id": row.id,
        "cpl_code": cpl_code,
        "course_code": row.course_code,
        "sub_cpmk_code": row.sub_cpmk_code,
        "semester": row.semester,
        "tindakan": row.tindakan,
        "pic": row.pic,
        "semester_target": row.semester_target,
        "semester_target_key": row.semester_target_key,
        "status": row.status,
        "catatan_peningkatan": row.catatan_peningkatan,
    }


def list_followups(
    db: Session,
    cpl: str | None,
    course: str | None,
    status: str | None,
    target: str | None = None,
    search: str | None = None,
    include_evaluation: bool = False,
) -> list[dict]:
    virtual_status = status in {"OVERDUE", "ON_TRACK"}
    rows = find_followups(
        db,
        normalize_code(cpl) if cpl else None,
        normalize_code(course) if course else None,
        None if virtual_status else status,
        target,
        search.strip().lower() if search else None,
    )
    latest_key = max((key for _, key in simkur_controller.imported_semesters(db)), default=0)
    trends: dict[str, dict] = {}
    result = []
    for row, code in rows:
        overdue = row.status != "SELESAI" and 0 < row.semester_target_key < latest_key
        if (status == "OVERDUE" and not overdue) or (
            status == "ON_TRACK" and (overdue or row.status != OPEN)
        ):
            continue
        item = {**_read(row, code), "latest_semester_key": latest_key}
        if include_evaluation:
            if row.course_code not in trends:
                try:
                    points = get_trend(db, row.course_code)
                except AppException:
                    points = []
                trends[row.course_code] = {
                    (point["code"], point["semester"]): point for point in points
                }
            course_trend = trends[row.course_code]
            item["evaluation"] = {
                "followup_id": row.id,
                **evaluate_sides(
                    course_trend.get((code, row.semester)),
                    course_trend.get((code, row.semester_target)),
                ),
            }
        result.append(item)
    return result


def create_followup(db: Session, user_id, payload: dict) -> dict:
    cpl = curriculum_controller.get_cpl_by_code(db, normalize_code(payload["cpl_code"]))
    if cpl is None:
        raise _invalid("cpl_code", "Pilih CPL dari daftar yang tersedia.")
    course_code = normalize_code(payload["course_code"])
    course = curriculum_controller.get_course_by_code(db, course_code)
    if course is None:
        raise _invalid("course_code", "Pilih mata kuliah dari daftar yang tersedia.")
    if len(course.code) > 32:
        raise _invalid(
            "course_code",
            "Kode mata kuliah terlalu panjang. Hubungi admin prodi untuk memperbaikinya.",
        )
    linked, subs = linked_subs(db, course.id, cpl.id)
    if not linked:
        raise _invalid(
            "course_code",
            "CPL ini tidak terpetakan ke mata kuliah tersebut. Pilih mata kuliah lain.",
        )
    semester = payload["semester"].strip()
    semesters = [
        label
        for code, label, _ in simkur_controller.imported_course_semesters(db)
        if code == course_code
    ]
    if semester not in semesters:
        if semesters:
            raise _invalid(
                "semester",
                f'Semester "{semester}" tidak ditemukan untuk {course_code}. Pilih salah satu: {", ".join(semesters)}.',
            )
        raise _invalid(
            "semester",
            f"Belum ada semester impor untuk {course_code}. Pilih mata kuliah lain atau impor data nilainya.",
        )
    if not semester_key(semester):
        raise _invalid(
            "semester", "Pilih semester evaluasi dengan format seperti Ganjil 2025/2026."
        )
    target = payload["semester_target"].strip()
    target_key = _target_key(target, semester)
    if payload.get("status", OPEN) not in STATUSES:
        raise _invalid("status", "Pilih status yang tersedia.")
    row = Followup(
        cpl_id=cpl.id,
        course_code=course.code,
        sub_cpmk_code=_sub_code(payload.get("sub_cpmk_code"), subs),
        semester=semester,
        tindakan=_required_text("tindakan", payload["tindakan"]),
        pic=_required_text("pic", payload["pic"]),
        semester_target=target,
        semester_target_key=target_key,
        status=payload.get("status") or OPEN,
        catatan_peningkatan=payload.get("catatan_peningkatan"),
        created_by=user_id,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _read(row, cpl.code)


def _get(db: Session, followup_id: UUID) -> tuple[Followup, str]:
    item = get_followup(db, followup_id)
    if item is None:
        raise AppException(404, "Tindak lanjut tidak ditemukan.")
    return item


def update_followup(db: Session, followup_id, payload: dict) -> dict:
    row, code = _get(db, followup_id)
    changes = {field: value for field, value in payload.items() if value is not None}
    if "status" in changes and changes["status"] not in STATUSES:
        raise _invalid("status", "Pilih status yang tersedia.")
    if "catatan_peningkatan" in payload:
        changes["catatan_peningkatan"] = (payload["catatan_peningkatan"] or "").strip() or None
    if (
        changes.get("status", row.status) == "SELESAI"
        and ("status" in changes or "catatan_peningkatan" in changes)
        and not (changes.get("catatan_peningkatan", row.catatan_peningkatan) or "").strip()
    ):
        raise _invalid("catatan_peningkatan", "Isi catatan peningkatan sebelum menandai selesai.")
    for field in ("tindakan", "pic"):
        if field in changes:
            changes[field] = _required_text(field, changes[field])
    if "semester_target" in changes:
        changes["semester_target"] = changes["semester_target"].strip()
        changes["semester_target_key"] = _target_key(changes["semester_target"], row.semester)
    if "sub_cpmk_code" in payload:
        course = curriculum_controller.get_course_by_code(db, row.course_code)
        _, subs = linked_subs(db, course.id, row.cpl_id) if course else (False, [])
        changes["sub_cpmk_code"] = _sub_code(payload["sub_cpmk_code"], subs)
    for field, value in changes.items():
        setattr(row, field, value)
    row.updated_at = datetime.now(UTC)
    db.commit()
    db.refresh(row)
    return _read(row, code)


def delete_followup(db: Session, followup_id) -> None:
    row, _ = _get(db, followup_id)
    db.delete(row)
    db.commit()


def evaluate_followup(db: Session, followup_id) -> dict:
    row, code = _get(db, followup_id)
    before = _unit(db, row.course_code, code, row.semester)
    after = _unit(db, row.course_code, code, row.semester_target)
    result = evaluate_sides(before, after)
    return {"followup_id": row.id, **result}
