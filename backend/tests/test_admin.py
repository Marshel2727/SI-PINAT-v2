import io
import json

from openpyxl import load_workbook
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.cli.seed import seed_admin
from app.core.config import get_settings
from app.core.security import get_admin_session_cookie_name, hash_password
from app.db.models import AdminUser, Student, StudentGrade, StudentTestItem
from app.domain.curriculum import COURSES
from app.domain.questions import QUESTION_BY_CODE, answer_letter_to_index


def _admin_login(
    client,
    email: str = "admin@tekom.unm.ac.id",
    password: str = "admin-tekom-2026",
):
    return client.post(
        "/api/admin/auth/login",
        json={"email": email, "password": password},
    )


def _student_login(client, nim: str = "250210500014", password: str = "tekom2026"):
    return client.post("/api/auth/login", json={"nim": nim, "password": password})


def _all_32_grades(letter: str = "A") -> list[dict[str, str]]:
    return [
        {"courseCode": course.code, "letterGrade": letter, "source": "MANUAL"}
        for course in COURSES
    ]


def test_seed_admin_is_idempotent_and_preserves_modified_profile(db_session: Session) -> None:
    admin = db_session.execute(
        select(AdminUser).where(AdminUser.email == "admin@tekom.unm.ac.id")
    ).scalar_one()
    admin.full_name = "Nama Admin Diubah"
    custom_hash = hash_password("custom-secret-999")
    admin.password_hash = custom_hash
    db_session.commit()

    created = seed_admin(db_session)
    assert created == 0

    db_session.refresh(admin)
    assert admin.full_name == "Nama Admin Diubah"
    assert admin.password_hash == custom_hash


def test_admin_auth_cookie_isolation_security_and_rate_limit(
    client,
    db_session: Session,
    monkeypatch,
) -> None:
    # Unauthenticated /api/admin/me returns 401
    assert client.get("/api/admin/me").status_code == 401

    # Cross-site Fetch Metadata and untrusted Origin are rejected on admin mutating routes
    cross_site = client.post(
        "/api/admin/auth/login",
        json={"email": "admin@tekom.unm.ac.id", "password": "admin-tekom-2026"},
        headers={"Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "cors"},
    )
    assert cross_site.status_code == 403

    bad_origin = client.post(
        "/api/admin/auth/login",
        json={"email": "admin@tekom.unm.ac.id", "password": "admin-tekom-2026"},
        headers={"Origin": "https://evil.example"},
    )
    assert bad_origin.status_code == 403

    # Student cookie MUST NOT grant access to admin endpoints
    assert _student_login(client).status_code == 200
    assert client.get("/api/me").status_code == 200
    assert client.get("/api/admin/me").status_code == 401
    assert client.post("/api/auth/logout").status_code == 200

    # Cookie name switches to __Host-sipinat_admin_session when COOKIE_SECURE=true
    monkeypatch.setenv("COOKIE_SECURE", "true")
    get_settings.cache_clear()
    assert get_admin_session_cookie_name() == "__Host-sipinat_admin_session"
    monkeypatch.setenv("COOKIE_SECURE", "false")
    get_settings.cache_clear()
    assert get_admin_session_cookie_name() == "sipinat_admin_session"

    # Admin login sets admin cookie and MUST NOT grant access to student routes
    login_res = _admin_login(client)
    assert login_res.status_code == 200
    admin_payload = login_res.json()
    assert admin_payload["ok"] is True
    assert admin_payload["data"]["admin"]["email"] == "admin@tekom.unm.ac.id"
    assert admin_payload["data"]["admin"]["isActive"] is True
    admin_cookie = login_res.cookies.get("sipinat_admin_session")
    assert admin_cookie

    assert client.get("/api/admin/me").status_code == 200
    assert client.get("/api/me").status_code == 401

    # Logout revokes session and sends Clear-Site-Data
    logout_res = client.post("/api/admin/auth/logout")
    assert logout_res.status_code == 200
    assert logout_res.json()["data"]["loggedOut"] is True
    assert '"cookies", "storage", "cache"' in logout_res.headers.get("Clear-Site-Data", "")
    assert client.get("/api/admin/me").status_code == 401

    # Inactive admin cannot log in
    admin = db_session.execute(
        select(AdminUser).where(AdminUser.email == "admin@tekom.unm.ac.id")
    ).scalar_one()
    admin.is_active = False
    db_session.commit()
    assert _admin_login(client).status_code == 403

    admin.is_active = True
    db_session.commit()

    # Rate limit triggers 429 after 10 failures
    for _ in range(10):
        fail_res = _admin_login(client, password="wrong-password")
        assert fail_res.status_code == 401
    limited = _admin_login(client)
    assert limited.status_code == 429


def test_admin_profile_update_and_password_change(client) -> None:
    assert _admin_login(client).status_code == 200

    # Wrong currentPassword -> 400
    bad_curr = client.patch(
        "/api/admin/profile",
        json={"currentPassword": "wrong", "newPassword": "new-admin-password-2026"},
    )
    assert bad_curr.status_code == 400

    # Short newPassword -> 422
    short_new = client.patch(
        "/api/admin/profile",
        json={"currentPassword": "admin-tekom-2026", "newPassword": "123"},
    )
    assert short_new.status_code == 422

    # Valid profile & password update
    ok_patch = client.patch(
        "/api/admin/profile",
        json={
            "fullName": "Koordinator Prodi TEKOM",
            "currentPassword": "admin-tekom-2026",
            "newPassword": "new-admin-password-2026",
        },
    )
    assert ok_patch.status_code == 200
    assert ok_patch.json()["data"]["admin"]["fullName"] == "Koordinator Prodi TEKOM"

    assert client.post("/api/admin/auth/logout").status_code == 200
    assert _admin_login(client, password="admin-tekom-2026").status_code == 401
    assert _admin_login(client, password="new-admin-password-2026").status_code == 200


def test_admin_student_crud_filters_and_pagination(client) -> None:
    assert _admin_login(client).status_code == 200

    # Create student (201)
    create_res = client.post(
        "/api/admin/students",
        json={
            "nim": "250210500099",
            "fullName": "Budi Santoso",
            "prodi": "Teknik Komputer",
            "className": "TEKOM B",
            "angkatan": 2025,
            "semester": 4,
            "password": "password123",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()["data"]["student"]
    assert created["nim"] == "250210500099"
    assert created["workflowStatus"] == "NOT_STARTED"
    assert created["gradesCount"] == 0
    student_id = created["id"]

    # Duplicate NIM -> 409
    dup_res = client.post(
        "/api/admin/students",
        json={
            "nim": "250210500099",
            "fullName": "Duplikat",
            "password": "password123",
        },
    )
    assert dup_res.status_code == 409

    # Invalid NIM -> 422
    bad_res = client.post(
        "/api/admin/students",
        json={"nim": "invalid", "fullName": "Test", "password": "password123"},
    )
    assert bad_res.status_code == 422

    # List with search, prodi, pagination
    list_res = client.get("/api/admin/students?search=Budi&prodi=Teknik%20Komputer&page=1&pageSize=10")
    assert list_res.status_code == 200
    list_data = list_res.json()["data"]
    assert list_data["total"] == 1
    assert list_data["page"] == 1
    assert list_data["pageSize"] == 10
    assert list_data["totalPages"] == 1
    assert list_data["items"][0]["nim"] == "250210500099"

    # Patch student (clear className to null)
    patch_res = client.patch(
        f"/api/admin/students/{student_id}",
        json={"fullName": "Budi Santoso, S.Kom", "className": None, "semester": 5},
    )
    assert patch_res.status_code == 200
    patched = patch_res.json()["data"]["student"]
    assert patched["fullName"] == "Budi Santoso, S.Kom"
    assert patched["className"] is None
    assert patched["semester"] == 5

    # Delete student
    del_res = client.delete(f"/api/admin/students/{student_id}")
    assert del_res.status_code == 200
    assert del_res.json()["data"] == {"deleted": True, "id": student_id, "nim": "250210500099"}
    assert client.get(f"/api/admin/students/{student_id}/assessment").status_code == 404


def test_admin_reset_password_revokes_active_student_sessions(
    client, db_session: Session
) -> None:
    # Student logs in and verifies active session
    assert _student_login(client).status_code == 200
    assert client.get("/api/me").status_code == 200

    # Admin logs in (separate cookie) and resets student password
    assert _admin_login(client).status_code == 200
    student = db_session.execute(
        select(Student).where(Student.nim == "250210500014")
    ).scalar_one()

    reset_res = client.post(
        f"/api/admin/students/{student.id}/reset-password",
        json={"newPassword": "passwordBaru2026"},
    )
    assert reset_res.status_code == 200
    assert reset_res.json()["data"] == {"reset": True, "nim": "250210500014"}

    # Existing student session cookie is now revoked
    assert client.get("/api/me").status_code == 401

    # Old password fails, new password works
    assert _student_login(client, password="tekom2026").status_code == 401
    assert _student_login(client, password="passwordBaru2026").status_code == 200


def test_admin_dashboard_assessment_xlsx_export_and_reset_test(
    client, db_session: Session
) -> None:
    # Complete student assessment workflow
    assert _student_login(client).status_code == 200
    assert client.patch("/api/preference", json={"preferredCode": "ES-01"}).status_code == 200
    assert client.put(
        "/api/grades",
        json={"preferredCode": "ES-01", "grades": _all_32_grades("A")},
    ).status_code == 200
    assert client.post("/api/test").status_code == 200

    student = db_session.execute(
        select(Student).where(Student.nim == "250210500014")
    ).scalar_one()
    db_items = db_session.execute(
        select(StudentTestItem)
        .where(StudentTestItem.student_id == student.id)
        .order_by(StudentTestItem.order_no.asc())
    ).scalars().all()
    for db_it in db_items:
        q = QUESTION_BY_CODE[db_it.question_code]
        correct_orig = answer_letter_to_index(q["answer"])
        order = json.loads(db_it.option_order_json)
        display_idx = order.index(correct_orig)
        assert client.put(
            "/api/test",
            json={"itemId": db_it.id, "selectedDisplayIndex": display_idx},
        ).status_code == 200

    assert client.post("/api/test/complete", json={"timeout": False}).status_code == 200
    assert client.post("/api/auth/logout").status_code == 200

    # Admin inspects dashboard, assessment detail, and XLSX export
    assert _admin_login(client).status_code == 200

    dash_res = client.get("/api/admin/dashboard")
    assert dash_res.status_code == 200
    dash = dash_res.json()["data"]
    assert dash["summary"]["totalStudents"] == 2
    assert dash["summary"]["tekomStudents"] == 1
    assert dash["summary"]["completedCount"] == 1
    assert dash["summary"]["totalCourses"] == 32
    assert dash["summary"]["totalQuestions"] == 30
    assert dash["summary"]["totalRules"] == 9
    assert len(dash["topDistribution"]) == 3
    assert len(dash["recentAssessments"]) == 1
    assert dash["recentAssessments"][0]["nim"] == "250210500014"

    assess_res = client.get(f"/api/admin/students/{student.id}/assessment")
    assert assess_res.status_code == 200
    assess = assess_res.json()["data"]
    assert assess["student"]["id"] == student.id
    assert assess["student"]["testAttemptCount"] == 1
    assert len(assess["grades"]) == 32
    assert len(assess["testItems"]) == 30
    assert len(assess["lockedTestScores"]) == 3
    assert len(assess["testAttempts"]) == 1
    assert len(assess["recommendations"]) == 3
    assert assess["preferenceComparison"]["status"] in ("SANGAT_SESUAI", "EVALUASI_MINAT")

    # Formula-injection check in XLSX export
    student.full_name = "=CMD('calc')"
    db_session.commit()
    xlsx_res = client.get("/api/admin/export/xlsx?prodi=Teknik%20Komputer")
    assert xlsx_res.status_code == 200
    assert "spreadsheetml" in xlsx_res.headers.get("content-type", "")
    assert "rekap-sipinat-v2.xlsx" in xlsx_res.headers.get("content-disposition", "")
    assert xlsx_res.content.startswith(b"PK")

    wb = load_workbook(io.BytesIO(xlsx_res.content))
    ws = wb.active
    assert ws.max_row == 2
    assert ws.cell(row=2, column=2).value == "250210500014"
    assert ws.cell(row=2, column=3).value == "'=CMD('calc')"

    # Reset test keeps 32 grades -> workflowStatus becomes GRADES_READY
    reset_test_res = client.post(f"/api/admin/students/{student.id}/reset-test")
    assert reset_test_res.status_code == 200
    reset_student = reset_test_res.json()["data"]["student"]
    assert reset_student["testLocked"] is False
    assert reset_student["testAttemptCount"] == 0
    assert reset_student["workflowStatus"] == "GRADES_READY"
    assert reset_student["gradesCount"] == 32
    assert reset_student["lastCalculatedAt"] is None

    assess_after = client.get(f"/api/admin/students/{student.id}/assessment").json()["data"]
    assert assess_after["testItems"] == []
    assert assess_after["lockedTestScores"] == []
    assert assess_after["testAttempts"] == []
    assert assess_after["recommendations"] == []

    # If student has no grades, reset-test sets workflowStatus to NOT_STARTED
    db_session.query(StudentGrade).filter(StudentGrade.student_id == student.id).delete()
    db_session.commit()
    reset_no_grades = client.post(f"/api/admin/students/{student.id}/reset-test")
    assert reset_no_grades.status_code == 200
    assert reset_no_grades.json()["data"]["student"]["workflowStatus"] == "NOT_STARTED"


def test_admin_reference_simulator_and_audit_logs(client) -> None:
    assert _admin_login(client).status_code == 200

    # Reference catalog
    ref_res = client.get("/api/admin/reference")
    assert ref_res.status_code == 200
    ref = ref_res.json()["data"]
    assert len(ref["specializations"]) == 3
    assert len(ref["courses"]) == 32
    assert len(ref["questions"]) == 30
    assert "correctIndex" in ref["questions"][0]
    assert "correctLetter" in ref["questions"][0]
    assert len(ref["fuzzySets"]) == 3
    assert [fs["code"] for fs in ref["fuzzySets"]] == ["LOW", "MEDIUM", "HIGH"]
    assert all(fs["shape"] == "TRIANGLE" for fs in ref["fuzzySets"])
    assert len(ref["outputFuzzySets"]) == 5
    assert [fs["code"] for fs in ref["outputFuzzySets"]] == [
        "VERY_LOW",
        "LOW",
        "MEDIUM",
        "HIGH",
        "VERY_HIGH",
    ]
    assert all(fs["shape"] == "SINGLETON" for fs in ref["outputFuzzySets"])
    assert [fs["points"] for fs in ref["outputFuzzySets"]] == [
        [0.0],
        [25.0],
        [50.0],
        [75.0],
        [100.0],
    ]
    assert len(ref["fuzzyRules"]) == 9
    assert ref["fuzzyRules"][0]["output"] == "VERY_LOW"
    assert ref["fuzzyRules"][0]["consequentZ"] == 0.0
    assert ref["fuzzyRules"][-1]["output"] == "VERY_HIGH"
    assert ref["fuzzyRules"][-1]["consequentZ"] == 100.0

    # Simulator valid request (Sugeno Orde-0 exact outputs)
    sim_res = client.post(
        "/api/admin/simulator",
        json={
            "tracks": [
                {"specializationCode": "ES-01", "academicScore": 88.5, "competencyScore": 90.0},
                {"specializationCode": "SC-02", "academicScore": 72.0, "competencyScore": 60.0},
                {"specializationCode": "JDF-03", "academicScore": 65.0, "competencyScore": 50.0},
            ],
            "preferredCode": "SC-02",
        },
    )
    assert sim_res.status_code == 200
    sim = sim_res.json()["data"]
    assert len(sim["recommendations"]) == 3
    assert [
        (r["specializationCode"], r["suitabilityScore"], r["rankPosition"])
        for r in sim["recommendations"]
    ] == [
        ("ES-01", 85.18, 1),
        ("SC-02", 68.57, 2),
        ("JDF-03", 57.5, 3),
    ]
    assert sim["recommendations"][0]["trace"]["method"] == "SUGENO_ZERO"
    assert sim["topCodes"] == ["ES-01"]
    assert sim["hasTie"] is False
    assert sim["preferenceStatus"] == "EVALUASI_MINAT"
    assert sim["gapToTop"] == 16.61

    # Simulator invalid score -> 422
    bad_sim = client.post(
        "/api/admin/simulator",
        json={
            "tracks": [
                {"specializationCode": "ES-01", "academicScore": 120.0, "competencyScore": 90.0},
                {"specializationCode": "SC-02", "academicScore": 72.0, "competencyScore": 60.0},
                {"specializationCode": "JDF-03", "academicScore": 65.0, "competencyScore": 50.0},
            ],
        },
    )
    assert bad_sim.status_code == 422

    # Trigger another audited action and inspect audit logs
    create_res = client.post(
        "/api/admin/students",
        json={
            "nim": "250210500123",
            "fullName": "Audit Trail Student",
            "password": "password123",
        },
    )
    assert create_res.status_code == 201

    logs_res = client.get("/api/admin/audit-logs?limit=20")
    assert logs_res.status_code == 200
    logs = logs_res.json()["data"]["items"]
    actions = [entry["action"] for entry in logs]
    assert "ADMIN_LOGIN" in actions
    assert "ADMIN_STUDENT_CREATE" in actions
    assert logs[0]["adminEmail"] == "admin@tekom.unm.ac.id"
