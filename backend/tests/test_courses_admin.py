from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import AdminAuditLog, Student, StudentGrade, StudentRecommendation, StudentTestItem
from app.domain.questions import QUESTION_BY_CODE, answer_letter_to_index


def _admin_login(client):
    return client.post(
        "/api/admin/auth/login",
        json={"email": "admin@tekom.unm.ac.id", "password": "admin-tekom-2026"},
    )


def _student_login(client):
    return client.post(
        "/api/auth/login",
        json={"nim": "250210500014", "password": "tekom2026"},
    )


def _complete_student_assessment(client, db_session: Session, grades_by_code: dict[str, str]) -> Student:
    assert _student_login(client).status_code == 200
    assert client.patch("/api/preference", json={"preferredCode": "ES-01"}).status_code == 200

    grades_payload = [
        {"courseCode": code, "letterGrade": letter, "source": "MANUAL"}
        for code, letter in grades_by_code.items()
    ]
    res = client.put("/api/grades", json={"preferredCode": "ES-01", "grades": grades_payload})
    assert res.status_code == 200

    assert client.post("/api/test").status_code == 200
    student = db_session.execute(
        select(Student).where(Student.nim == "250210500014")
    ).scalar_one()

    test_items = db_session.execute(
        select(StudentTestItem).where(StudentTestItem.student_id == student.id)
    ).scalars().all()
    for it in test_items:
        q = QUESTION_BY_CODE[it.question_code]
        correct_idx = answer_letter_to_index(q["answer"])
        import json
        order = json.loads(it.option_order_json)
        disp_idx = order.index(correct_idx)
        assert client.put(
            "/api/test",
            json={"itemId": it.id, "selectedDisplayIndex": disp_idx},
        ).status_code == 200

    assert client.post("/api/test/complete", json={"timeout": False}).status_code == 200
    assert client.post("/api/auth/logout").status_code == 200
    return student


def test_admin_course_crud_weights_recalculate_and_guards(client, db_session: Session) -> None:
    # Public /api/courses is readable without auth and returns 32 seeded courses
    pub_res = client.get("/api/courses")
    assert pub_res.status_code == 200
    assert len(pub_res.json()["data"]["courses"]) == 32

    # Unauthenticated & student session cannot access admin course management
    assert client.get("/api/admin/courses").status_code == 401
    assert _student_login(client).status_code == 200
    assert client.get("/api/admin/courses").status_code == 401
    assert client.post("/api/auth/logout").status_code == 200

    # Complete student workflow on default 32 courses (all C except ES core A)
    assert _admin_login(client).status_code == 200
    courses_res = client.get("/api/admin/courses")
    assert courses_res.status_code == 200
    initial_courses = courses_res.json()["data"]["courses"]
    assert len(initial_courses) == 32

    base_grades = {
        c["code"]: ("A" if c["weights"]["ES-01"] > 0 else "C")
        for c in initial_courses
    }
    assert client.post("/api/admin/auth/logout").status_code == 200
    student = _complete_student_assessment(client, db_session, base_grades)

    assert _admin_login(client).status_code == 200

    # Baseline ES-01 academic score = 100.00
    before_es = db_session.execute(
        select(StudentRecommendation).where(
            StudentRecommendation.student_id == student.id,
            StudentRecommendation.specialization_code == "ES-01",
        )
    ).scalar_one()
    assert float(before_es.academic_score) == 100.0

    # Create a new custom course with ES-01 weight 1.0
    create_res = client.post(
        "/api/admin/courses",
        json={
            "code": "21B01C499",
            "name": "Pemrograman FPGA",
            "semester": 4,
            "credits": 3,
            "weightEs": 1.0,
            "weightSc": 0.0,
            "weightJdf": 0.0,
            "aliases": ["FPGA499"],
        },
    )
    assert create_res.status_code == 201
    created_course = create_res.json()["data"]["course"]
    assert created_course["code"] == "21B01C499"
    assert created_course["weights"]["ES-01"] == 1.0
    assert created_course["aliases"] == ["FPGA499"]

    # Duplicate code or alias conflict -> 409
    dup_res = client.post(
        "/api/admin/courses",
        json={
            "code": "FPGA499",
            "name": "Duplikat Alias",
            "semester": 4,
            "credits": 2,
            "weightEs": 0.5,
            "weightSc": 0.0,
            "weightJdf": 0.0,
        },
    )
    assert dup_res.status_code == 409

    # Public /api/courses and student /api/me now expose 33 courses
    assert len(client.get("/api/courses").json()["data"]["courses"]) == 33
    assert client.get("/api/admin/dashboard").json()["data"]["summary"]["totalCourses"] == 33

    # Update course: rename code + adjust weight -> cascades to StudentGrade if grade exists
    # First re-save student grades with 33 courses (new course = D -> 25.0)
    assert client.post("/api/admin/auth/logout").status_code == 200
    assert _student_login(client).status_code == 200
    me_payload = client.get("/api/me").json()["data"]
    assert len(me_payload["courses"]) == 33
    grades_33 = {**base_grades, "21B01C499": "D"}
    save_33 = client.put(
        "/api/grades",
        json={
            "preferredCode": "ES-01",
            "grades": [
                {"courseCode": code, "letterGrade": letter, "source": "MANUAL"}
                for code, letter in grades_33.items()
            ],
        },
    )
    assert save_33.status_code == 200
    assert save_33.json()["data"]["recalculated"] is True
    assert client.post("/api/auth/logout").status_code == 200

    assert _admin_login(client).status_code == 200
    rename_res = client.patch(
        f"/api/admin/courses/{created_course['id']}",
        json={
            "code": "21B01C498",
            "name": "Pemrograman FPGA Lanjut",
            "weightEs": 0.8,
        },
    )
    assert rename_res.status_code == 200
    renamed = rename_res.json()["data"]["course"]
    assert renamed["code"] == "21B01C498"
    assert renamed["gradesCount"] == 1

    # Verify cascade on StudentGrade
    cascaded_grade = db_session.execute(
        select(StudentGrade).where(
            StudentGrade.student_id == student.id,
            StudentGrade.course_code == "21B01C498",
        )
    ).scalar_one_or_none()
    assert cascaded_grade is not None

    # Bulk update weights: guard against zeroing all weights for ES-01 -> 422
    es_courses = [
        c for c in client.get("/api/admin/courses").json()["data"]["courses"]
        if c["weights"]["ES-01"] > 0
    ]
    zero_out_res = client.put(
        "/api/admin/courses/weights",
        json={
            "items": [
                {"id": c["id"], "weightEs": 0.0, "weightSc": c["weights"]["SC-02"], "weightJdf": c["weights"]["JDF-03"]}
                for c in es_courses
            ],
            "recalculateCompleted": False,
        },
    )
    assert zero_out_res.status_code == 422

    # Valid bulk weight update with recalculateCompleted=True:
    # Set custom course 21B01C498 (grade D=25) ES weight to 0.0 -> ES academic returns to 100.00!
    bulk_res = client.put(
        "/api/admin/courses/weights",
        json={
            "items": [
                {"id": created_course["id"], "weightEs": 0.0, "weightSc": 0.0, "weightJdf": 0.0}
            ],
            "recalculateCompleted": True,
        },
    )
    assert bulk_res.status_code == 200
    bulk_data = bulk_res.json()["data"]
    assert bulk_data["updatedCount"] == 1
    assert bulk_data["recalculatedCount"] == 1

    recalc_es = db_session.execute(
        select(StudentRecommendation).where(
            StudentRecommendation.student_id == student.id,
            StudentRecommendation.specialization_code == "ES-01",
        )
    ).scalar_one()
    assert float(recalc_es.academic_score) == 100.0

    # Explicit recalculate endpoint
    recalc_res = client.post("/api/admin/courses/recalculate")
    assert recalc_res.status_code == 200
    assert recalc_res.json()["data"]["recalculatedCount"] == 1

    # Delete custom course cleans up StudentGrade
    del_res = client.delete(f"/api/admin/courses/{created_course['id']}")
    assert del_res.status_code == 200
    assert del_res.json()["data"]["deleted"] is True
    assert del_res.json()["data"]["deletedGradesCount"] == 1
    assert len(client.get("/api/admin/courses").json()["data"]["courses"]) == 32

    # Verify audit log actions exist
    audit_actions = set(
        db_session.execute(select(AdminAuditLog.action)).scalars().all()
    )
    assert {
        "ADMIN_COURSE_CREATE",
        "ADMIN_COURSE_UPDATE",
        "ADMIN_COURSE_WEIGHTS_UPDATE",
        "ADMIN_RECOMMENDATIONS_RECALCULATE",
        "ADMIN_COURSE_DELETE",
    }.issubset(audit_actions)


def test_public_courses_http_cache_etag_and_invalidation(client) -> None:
    first_res = client.get("/api/courses")
    assert first_res.status_code == 200
    cache_control = first_res.headers.get("cache-control", "")
    assert "public" in cache_control
    assert "max-age=60" in cache_control
    etag = first_res.headers.get("etag")
    assert etag
    assert len(first_res.json()["data"]["courses"]) == 32

    not_modified_res = client.get("/api/courses", headers={"If-None-Match": etag})
    assert not_modified_res.status_code == 304
    assert not_modified_res.content == b""
    assert not_modified_res.headers.get("etag") == etag

    assert _admin_login(client).status_code == 200
    admin_courses_res = client.get("/api/admin/courses")
    assert admin_courses_res.status_code == 200
    assert admin_courses_res.headers.get("cache-control") == "no-store"

    create_res = client.post(
        "/api/admin/courses",
        json={
            "code": "21B01C477",
            "name": "Sistem Terdistribusi Uji",
            "semester": 4,
            "credits": 3,
            "weightEs": 0.5,
            "weightSc": 0.5,
            "weightJdf": 0.5,
            "aliases": [],
        },
    )
    assert create_res.status_code == 201

    stale_etag_res = client.get("/api/courses", headers={"If-None-Match": etag})
    assert stale_etag_res.status_code == 200
    assert len(stale_etag_res.json()["data"]["courses"]) == 33
    new_etag = stale_etag_res.headers.get("etag")
    assert new_etag and new_etag != etag
