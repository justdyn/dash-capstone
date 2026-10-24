"""PPEPP follow-ups. Evaluation compares two already-computed unit rows."""

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.controllers.curriculum import curriculum_controller
from app.exceptions import AppException
from app.models.curriculum import Followup
from app.services.cpl_metrics import get_metrics
from app.services.semester_key import semester_key

OPEN = "OPEN"
STATUSES = {"OPEN", "SELESAI", "DIBATALKAN"}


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


def list_followups(db: Session, cpl: str | None, course: str | None, status: str | None) -> list[dict]:
    query = db.query(Followup)
    if course:
        query = query.filter(Followup.course_code == course.upper())
    if status:
        query = query.filter(Followup.status == status)
    rows = query.order_by(Followup.created_at.desc()).all()
    codes = {c.id: c.code for c in curriculum_controller.list_cpls(db)}
    if cpl:
        wanted = next((item_id for item_id, code in codes.items() if code == cpl), None)
        rows = [row for row in rows if row.cpl_id == wanted]
    return [_read(row, codes.get(row.cpl_id, "")) for row in rows]


def create_followup(db: Session, user_id, payload: dict) -> dict:
    cpl = curriculum_controller.get_cpl_by_code(db, payload["cpl_code"])
    if cpl is None:
        raise AppException(404, "CPL not found")
    if payload.get("status", OPEN) not in STATUSES:
        raise AppException(422, "status must be OPEN, SELESAI, or DIBATALKAN")
    row = Followup(
        cpl_id=cpl.id,
        course_code=payload["course_code"].upper(),
        sub_cpmk_code=payload.get("sub_cpmk_code"),
        semester=payload["semester"],
        tindakan=payload["tindakan"],
        pic=payload["pic"],
        semester_target=payload["semester_target"],
        semester_target_key=semester_key(payload["semester_target"]),
        status=payload.get("status") or OPEN,
        catatan_peningkatan=payload.get("catatan_peningkatan"),
        created_by=user_id,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _read(row, cpl.code)


def _get(db: Session, followup_id) -> Followup:
    row = db.get(Followup, followup_id)
    if row is None:
        raise AppException(404, "Follow-up not found")
    return row


def update_followup(db: Session, followup_id, payload: dict) -> dict:
    row = _get(db, followup_id)
    if "status" in payload and payload["status"] is not None:
        if payload["status"] not in STATUSES:
            raise AppException(422, "status must be OPEN, SELESAI, or DIBATALKAN")
        row.status = payload["status"]
    for field in ("tindakan", "pic", "catatan_peningkatan", "sub_cpmk_code"):
        if field in payload and payload[field] is not None:
            setattr(row, field, payload[field])
    if payload.get("semester_target"):
        row.semester_target = payload["semester_target"]
        row.semester_target_key = semester_key(payload["semester_target"])
    row.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    cpl = curriculum_controller.get_cpls_by_ids(db, [row.cpl_id])
    return _read(row, cpl[0].code if cpl else "")


def delete_followup(db: Session, followup_id) -> None:
    row = _get(db, followup_id)
    db.delete(row)
    db.commit()


def evaluate_followup(db: Session, followup_id) -> dict:
    row = _get(db, followup_id)
    cpl = curriculum_controller.get_cpls_by_ids(db, [row.cpl_id])
    code = cpl[0].code if cpl else ""
    before = _unit(db, row.course_code, code, row.semester) if code else None
    after = _unit(db, row.course_code, code, row.semester_target) if code else None
    result = evaluate_sides(before, after)
    return {"followup_id": row.id, **result}
