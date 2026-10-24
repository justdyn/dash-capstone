"""v1.1: sub weight is the sum of scored component weights; a semester pools every class."""

from app.controllers.user import user_controller
from app.models.curriculum import Cpl, Cpmk, CpmkCplLink, CourseCpmkLink, SubCpmk
from app.models.simkur import AssessmentComponent, AssessmentScore, Course, ImportBatch, Student
from app.schemas.user import UserCreate
from app.services.cpl_aggregate import get_course_cpl_summary


def _seed_weight_course(db) -> None:
    course = Course(code="SI-W", name="Weight")
    cpl = Cpl(code="CPL-W", title="Weight")
    cpmk = Cpmk(code="CPMK-W", title="Weight")
    db.add_all([course, cpl, cpmk])
    db.flush()
    db.add(CourseCpmkLink(course_id=course.id, cpmk_id=cpmk.id))
    db.add(CpmkCplLink(cpmk_id=cpmk.id, cpl_id=cpl.id, weight=1))
    sub_heavy = SubCpmk(cpmk_id=cpmk.id, code="S1", title="Heavy")
    sub_light = SubCpmk(cpmk_id=cpmk.id, code="S2", title="Light")
    db.add_all([sub_heavy, sub_light])
    db.flush()
    light = AssessmentComponent(
        course_id=course.id, simkur_code="C1", weight=1, sub_cpmk_id=sub_heavy.id
    )
    heavy = AssessmentComponent(
        course_id=course.id, simkur_code="C2", weight=3, sub_cpmk_id=sub_heavy.id
    )
    other = AssessmentComponent(
        course_id=course.id, simkur_code="C3", weight=1, sub_cpmk_id=sub_light.id
    )
    student = Student(nim="10249901", name="Weight")
    db.add_all([light, heavy, other, student])
    db.flush()
    batch = ImportBatch(
        course_id=course.id,
        course_code="SI-W",
        semester="Ganjil 2024/2025",
        class_section="A",
        filename="w.xlsx",
        status="success",
        student_count=1,
        component_count=3,
    )
    db.add(batch)
    db.flush()
    db.add_all(
        [
            AssessmentScore(
                student_id=student.id, component_id=light.id, import_batch_id=batch.id, score=100
            ),
            AssessmentScore(
                student_id=student.id, component_id=heavy.id, import_batch_id=batch.id, score=0
            ),
            AssessmentScore(
                student_id=student.id, component_id=other.id, import_batch_id=batch.id, score=100
            ),
        ]
    )


def _seed_two_classes(db) -> None:
    course = Course(code="SI-P", name="Pool")
    cpl = Cpl(code="CPL-P", title="Pool")
    cpmk = Cpmk(code="CPMK-P", title="Pool")
    db.add_all([course, cpl, cpmk])
    db.flush()
    db.add(CourseCpmkLink(course_id=course.id, cpmk_id=cpmk.id))
    db.add(CpmkCplLink(cpmk_id=cpmk.id, cpl_id=cpl.id, weight=1))
    sub = SubCpmk(cpmk_id=cpmk.id, code="S1", title="Only")
    db.add(sub)
    db.flush()
    component = AssessmentComponent(
        course_id=course.id, simkur_code="C1", weight=1, sub_cpmk_id=sub.id
    )
    high = Student(nim="10249902", name="High")
    low = Student(nim="10249903", name="Low")
    db.add_all([component, high, low])
    db.flush()
    batch_a = ImportBatch(
        course_id=course.id,
        course_code="SI-P",
        semester="Ganjil 2024/2025",
        class_section="A",
        filename="a.xlsx",
        status="success",
        student_count=1,
        component_count=1,
    )
    batch_b = ImportBatch(
        course_id=course.id,
        course_code="SI-P",
        semester="Ganjil 2024/2025",
        class_section="B",
        filename="b.xlsx",
        status="success",
        student_count=1,
        component_count=1,
    )
    db.add_all([batch_a, batch_b])
    db.flush()
    db.add_all(
        [
            AssessmentScore(
                student_id=high.id, component_id=component.id, import_batch_id=batch_a.id, score=100
            ),
            AssessmentScore(
                student_id=low.id, component_id=component.id, import_batch_id=batch_b.id, score=0
            ),
        ]
    )


def test_sub_weight_sum_and_semester_pools_classes(db_session):
    # S1 = (100*1 + 0*3) / 4 = 25, weight 4. S2 = 100, weight 1.
    # CPMK = (25*4 + 100*1) / 5 = 40. Equal sub weights would yield 62.5.
    _seed_weight_course(db_session)
    db_session.commit()
    weighted = get_course_cpl_summary(db_session, "SI-W", "Ganjil 2024/2025")
    assert weighted["cpls"][0]["percent"] == 40.0

    _seed_two_classes(db_session)
    db_session.commit()
    pooled = get_course_cpl_summary(db_session, "SI-P", "Ganjil 2024/2025")
    assert pooled["student_count"] == 2
    assert pooled["cpls"][0]["percent"] == 50.0


def test_unknown_course_is_404(client, db_session):
    user_controller.create(
        db_session, UserCreate(email="v11@example.com", password="password12", full_name="A", role="admin")
    )
    db_session.commit()
    token = client.post(
        "/api/v1/auth/login", data={"username": "v11@example.com", "password": "password12"}
    ).json()["access_token"]
    response = client.get(
        "/api/v1/aggregates/cpl",
        headers={"Authorization": f"Bearer {token}"},
        params={"course_code": "MISSING"},
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "Course not found"
