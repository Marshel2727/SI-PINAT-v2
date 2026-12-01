from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import utcnow_naive
from app.db.models import Student, StudentTestItem
from app.domain.curriculum import COURSES
from app.domain.questions import QUESTION_BY_CODE, answer_letter_to_index
from app.domain.transcript_parser import (
    build_transcript_template_csv,
    build_transcript_template_xlsx,
)
from app.services.test_service import DURATION_SECONDS, TIMEOUT_GRACE_SECONDS


def _login(client, nim: str, password: str):
    return client.post("/api/auth/login", json={"nim": nim, "password": password})


def _all_32_grades(letter: str = "A") -> list[dict[str, str]]:
    return [
        {"courseCode": course.code, "letterGrade": letter, "source": "MANUAL"}
        for course in COURSES
    ]


def test_password_checked_before_prodi_and_rate_limit(client) -> None:
    # Wrong password on PTIK account MUST return 401, not 403
    wrong_ptik = _login(client, "250209500001", "wrongpass")
    assert wrong_ptik.status_code == 401
    assert wrong_ptik.json()["ok"] is False

    # Right password on PTIK account returns 403
    right_ptik = _login(client, "250209500001", "ptik2026")
    assert right_ptik.status_code == 403
    assert "Teknik Komputer" in right_ptik.json()["error"]

    # Rate limiter blocks after 10 failures on a single (ip, nim)
    for _ in range(10):
        r = _login(client, "250210500014", "bad-password")
        assert r.status_code == 401
    limited = _login(client, "250210500014", "tekom2026")
    assert limited.status_code == 429


def test_fetch_metadata_and_security_headers(client) -> None:
    cross_post = client.post(
        "/api/auth/login",
        json={"nim": "250210500014", "password": "tekom2026"},
        headers={"Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "cors"},
    )
    assert cross_post.status_code == 403
    assert "Sec-Fetch-Site" in cross_post.headers.get("Vary", "")
    assert cross_post.headers.get("X-Content-Type-Options") == "nosniff"
    assert cross_post.headers.get("X-Frame-Options") == "DENY"
    assert cross_post.headers.get("Cache-Control") == "no-store"

    # Cross-site GET navigate is permitted to reach /api/health
    cross_nav = client.get(
        "/api/health",
        headers={
            "Sec-Fetch-Site": "cross-site",
            "Sec-Fetch-Mode": "navigate",
            "Sec-Fetch-Dest": "document",
        },
    )
    assert cross_nav.status_code == 200
    assert cross_nav.json()["ok"] is True


def test_stateful_logout_revokes_session_cookie(client) -> None:
    res = _login(client, "250210500014", "tekom2026")
    assert res.status_code == 200
    cookie_val = res.cookies.get("sipinat_session")
    assert cookie_val

    me_ok = client.get("/api/me")
    assert me_ok.status_code == 200

    logout_res = client.post("/api/auth/logout")
    assert logout_res.status_code == 200
    assert '"cookies", "storage", "cache"' in logout_res.headers.get("Clear-Site-Data", "")

    # Reusing the old raw cookie token must fail with 401
    reused = client.get("/api/me", cookies={"sipinat_session": cookie_val})
    assert reused.status_code == 401


def test_timer_guards_and_full_workflow_lock_reset_recalc(client, db_session: Session) -> None:
    assert _login(client, "250210500014", "tekom2026").status_code == 200

    # Step 1: Select initial preference & save 32 grades
    pref_res = client.patch("/api/preference", json={"preferredCode": "ES-01"})
    assert pref_res.status_code == 200

    grades_res = client.put(
        "/api/grades",
        json={"preferredCode": "ES-01", "grades": _all_32_grades("B+")},
    )
    assert grades_res.status_code == 200
    assert grades_res.json()["data"]["recalculated"] is False

    # Step 2: Start test (30 randomized items, no answer keys leaked)
    start_res = client.post("/api/test")
    assert start_res.status_code == 200
    items = start_res.json()["data"]["items"]
    assert len(items) == 30
    assert "answer" not in items[0]
    assert start_res.json()["data"]["remainingSeconds"] <= DURATION_SECONDS

    # Premature timeout completion must be rejected (422) when questions are unanswered and < 900s elapsed
    premature_timeout = client.post("/api/test/complete", json={"timeout": True})
    assert premature_timeout.status_code == 422

    # Answer all 30 questions correctly via DB option_order mapping
    student = db_session.execute(
        select(Student).where(Student.nim == "250210500014")
    ).scalar_one()
    db_items = db_session.execute(
        select(StudentTestItem)
        .where(StudentTestItem.student_id == student.id)
        .order_by(StudentTestItem.order_no.asc())
    ).scalars().all()
    import json

    for db_it in db_items:
        q = QUESTION_BY_CODE[db_it.question_code]
        correct_orig = answer_letter_to_index(q["answer"])
        order = json.loads(db_it.option_order_json)
        display_idx = order.index(correct_orig)
        ans_res = client.put(
            "/api/test",
            json={"itemId": db_it.id, "selectedDisplayIndex": display_idx},
        )
        assert ans_res.status_code == 200

    # Complete test -> records Attempt #1 (not permanently locked until 3/3) and computes Sugeno Orde-0
    complete_res = client.post("/api/test/complete", json={"timeout": False})
    assert complete_res.status_code == 200
    assert complete_res.json()["data"]["completed"] is True
    assert complete_res.json()["data"]["attemptCount"] == 1
    assert complete_res.json()["data"]["testLocked"] is False

    me_completed = client.get("/api/me").json()["data"]
    assert me_completed["student"]["workflowStatus"] == "COMPLETED"
    assert me_completed["student"]["testLocked"] is False
    assert me_completed["student"]["testAttemptCount"] == 1
    assert len(me_completed["lockedTestScores"]) == 3
    assert len(me_completed["testAttempts"]) == 1
    assert len(me_completed["recommendations"]) == 3
    assert me_completed["preferenceComparison"]["preferredCode"] == "ES-01"

    # Completed session cannot call /api/test directly (must use /api/test/retake) or change preference
    assert client.post("/api/test").status_code == 409
    assert client.patch("/api/preference", json={"preferredCode": "SC-02"}).status_code == 409

    # PDF letter generation returns valid %PDF- bytes
    pdf_res = client.get("/api/recommendation/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.headers.get("content-type", "").startswith("application/pdf")
    assert pdf_res.content.startswith(b"%PDF-")

    # Reset history keeps attempt count & test scores
    reset_res = client.delete("/api/history")
    assert reset_res.status_code == 200
    me_reset = client.get("/api/me").json()["data"]
    assert me_reset["student"]["workflowStatus"] == "NOT_STARTED"
    assert me_reset["student"]["testLocked"] is False
    assert me_reset["student"]["testAttemptCount"] == 1
    assert me_reset["student"]["preferredSpecializationCode"] is None
    assert me_reset["grades"] == []
    assert me_reset["recommendations"] == []
    assert len(me_reset["lockedTestScores"]) == 3
    assert len(me_reset["testAttempts"]) == 1

    # Re-submitting grades without preferredCode after reset MUST return 422
    no_pref_grades = client.put(
        "/api/grades",
        json={"preferredCode": None, "grades": _all_32_grades("A")},
    )
    assert no_pref_grades.status_code == 422

    # Re-selecting preference + saving grades recalculates immediately
    assert client.patch("/api/preference", json={"preferredCode": "SC-02"}).status_code == 200
    recalc_res = client.put(
        "/api/grades",
        json={"preferredCode": "SC-02", "grades": _all_32_grades("A")},
    )
    assert recalc_res.status_code == 200
    assert recalc_res.json()["data"]["recalculated"] is True

    me_recalc = client.get("/api/me").json()["data"]
    assert me_recalc["student"]["workflowStatus"] == "COMPLETED"
    assert me_recalc["preferenceComparison"]["preferredCode"] == "SC-02"
    assert len(me_recalc["recommendations"]) == 3


def test_expired_timer_blocks_answer_put_and_allows_timeout_complete(client, db_session: Session) -> None:
    assert _login(client, "250210500014", "tekom2026").status_code == 200
    assert client.patch("/api/preference", json={"preferredCode": "JDF-03"}).status_code == 200
    assert client.put(
        "/api/grades",
        json={"preferredCode": "JDF-03", "grades": _all_32_grades("B")},
    ).status_code == 200

    start_res = client.post("/api/test")
    assert start_res.status_code == 200
    first_item_id = start_res.json()["data"]["items"][0]["id"]

    # Simulate elapsed time past 900 + 5 seconds grace
    student = db_session.execute(
        select(Student).where(Student.nim == "250210500014")
    ).scalar_one()
    student.test_started_at = utcnow_naive() - timedelta(seconds=DURATION_SECONDS + TIMEOUT_GRACE_SECONDS + 2)
    db_session.commit()

    late_answer = client.put("/api/test", json={"itemId": first_item_id, "selectedDisplayIndex": 0})
    assert late_answer.status_code == 409

    timeout_complete = client.post("/api/test/complete", json={"timeout": True})
    assert timeout_complete.status_code == 200
    assert timeout_complete.json()["data"]["completed"] is True


def test_onboarding_templates_import_and_origin_guard(client) -> None:
    bad_origin = client.post(
        "/api/auth/login",
        json={"nim": "250210500014", "password": "tekom2026"},
        headers={"Origin": "https://evil.example"},
    )
    assert bad_origin.status_code == 403

    assert _login(client, "250210500014", "tekom2026").status_code == 200

    onboard_res = client.post("/api/onboarding/complete")
    assert onboard_res.status_code == 200
    assert onboard_res.json()["data"]["hasSeenOnboarding"] is True

    xlsx_res = client.get("/api/grades/template?format=xlsx")
    assert xlsx_res.status_code == 200
    assert "spreadsheetml" in xlsx_res.headers.get("content-type", "")

    csv_res = client.get("/api/grades/template?format=csv")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers.get("content-type", "")

    import_res = client.post(
        "/api/grades/import",
        files={"file": ("template.xlsx", xlsx_res.content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert import_res.status_code == 200
    assert import_res.json()["ok"] is True
    assert import_res.json()["data"]["sourceType"] == "EXCEL"


def test_gzip_compression_preserves_security_headers_and_vary(client, db_session: Session) -> None:
    assert _login(client, "250210500014", "tekom2026").status_code == 200
    assert client.patch("/api/preference", json={"preferredCode": "ES-01"}).status_code == 200
    assert client.put(
        "/api/grades",
        json={"preferredCode": "ES-01", "grades": _all_32_grades("A")},
    ).status_code == 200
    assert client.post("/api/test").status_code == 200

    # Complete test via elapsed timeout so /api/me returns full 32 grades + 3 recommendation traces (> 500 bytes)
    student = db_session.execute(
        select(Student).where(Student.nim == "250210500014")
    ).scalar_one()
    student.test_started_at = utcnow_naive() - timedelta(seconds=DURATION_SECONDS + TIMEOUT_GRACE_SECONDS + 2)
    db_session.commit()
    assert client.post("/api/test/complete", json={"timeout": True}).status_code == 200

    me_res = client.get("/api/me", headers={"Accept-Encoding": "gzip"})
    assert me_res.status_code == 200
    assert me_res.headers.get("content-encoding") == "gzip"
    payload = me_res.json()
    assert payload["ok"] is True
    assert len(payload["data"]["recommendations"]) == 3

    assert me_res.headers.get("X-Content-Type-Options") == "nosniff"
    assert me_res.headers.get("X-Frame-Options") == "DENY"
    assert "frame-ancestors 'none'" in me_res.headers.get("Content-Security-Policy", "")
    vary = me_res.headers.get("Vary", "")
    assert "Sec-Fetch-Site" in vary
    assert "Accept-Encoding" in vary


def test_transcript_templates_are_cached() -> None:
    xlsx_1 = build_transcript_template_xlsx()
    xlsx_2 = build_transcript_template_xlsx()
    assert xlsx_1 is xlsx_2
    assert xlsx_1.startswith(b"PK")

    csv_1 = build_transcript_template_csv()
    csv_2 = build_transcript_template_csv()
    assert csv_1 is csv_2
    assert csv_1.startswith(b"\xef\xbb\xbf")


def test_hidden_register_access_key_validation_and_login_flow(client, monkeypatch) -> None:
    payload = {
        "accessKey": "rahasia-tekom-2026",
        "nim": "250210509999",
        "fullName": "Mahasiswa Baru Tekom",
        "className": "TEKOM C",
        "angkatan": 2025,
        "semester": 4,
        "password": "passwordbaru2026",
    }

    # 1. Fail-closed when REGISTER_ACCESS_KEY is empty
    monkeypatch.setenv("REGISTER_ACCESS_KEY", "")
    get_settings.cache_clear()
    disabled_res = client.post("/api/auth/register", json=payload)
    assert disabled_res.status_code == 403

    # 2. Configure access key & reject invalid accessKey
    monkeypatch.setenv("REGISTER_ACCESS_KEY", "rahasia-tekom-2026")
    get_settings.cache_clear()
    wrong_key = client.post("/api/auth/register", json={**payload, "accessKey": "salah"})
    assert wrong_key.status_code == 403

    # 3. Invalid NIM & short password return 422
    bad_nim = client.post("/api/auth/register", json={**payload, "nim": "abc123"})
    assert bad_nim.status_code == 422
    bad_pwd = client.post("/api/auth/register", json={**payload, "password": "123"})
    assert bad_pwd.status_code == 422

    # 4. Valid registration creates TEKOM account with no session cookie
    ok_res = client.post("/api/auth/register", json=payload)
    assert ok_res.status_code == 201
    ok_json = ok_res.json()
    assert ok_json["ok"] is True
    assert ok_json["data"]["student"]["nim"] == "250210509999"
    assert ok_json["data"]["student"]["prodi"] == "Teknik Komputer"
    assert "sipinat_session" not in ok_res.cookies

    # 5. Duplicate NIM returns 409
    dup_res = client.post("/api/auth/register", json=payload)
    assert dup_res.status_code == 409

    # 6. Newly registered student can log in and call /api/me
    login_res = _login(client, "250210509999", "passwordbaru2026")
    assert login_res.status_code == 200
    assert client.get("/api/me").status_code == 200

    # 7. Rate limiter blocks after 10 failed accessKey attempts
    for _ in range(10):
        fail_res = client.post("/api/auth/register", json={**payload, "accessKey": "tebakan-salah"})
        assert fail_res.status_code == 403
    limited_res = client.post("/api/auth/register", json=payload)
    assert limited_res.status_code == 429


def test_three_attempts_averaging_and_final_lock(client, db_session: Session) -> None:
    import json

    assert _login(client, "250210500014", "tekom2026").status_code == 200
    assert client.patch("/api/preference", json={"preferredCode": "ES-01"}).status_code == 200
    assert (
        client.put(
            "/api/grades",
            json={"preferredCode": "ES-01", "grades": _all_32_grades("A")},
        ).status_code
        == 200
    )

    student = db_session.execute(
        select(Student).where(Student.nim == "250210500014")
    ).scalar_one()

    def answer_packet_with_target(targets: dict[str, int]) -> None:
        db_session.expire_all()
        db_items = db_session.execute(
            select(StudentTestItem)
            .where(StudentTestItem.student_id == student.id)
            .order_by(StudentTestItem.order_no.asc())
        ).scalars().all()
        remaining = dict(targets)
        for db_it in db_items:
            q = QUESTION_BY_CODE[db_it.question_code]
            correct_orig = answer_letter_to_index(q["answer"])
            order = json.loads(db_it.option_order_json)
            if remaining.get(db_it.specialization_code, 0) > 0:
                display_idx = order.index(correct_orig)
                remaining[db_it.specialization_code] -= 1
            else:
                display_idx = next(idx for idx, orig in enumerate(order) if orig != correct_orig)
            assert (
                client.put(
                    "/api/test",
                    json={"itemId": db_it.id, "selectedDisplayIndex": display_idx},
                ).status_code
                == 200
            )

    # Attempt 1: ES=100, SC=0, JDF=50
    s1 = client.post("/api/test")
    assert s1.status_code == 200
    assert s1.json()["data"]["attemptNumber"] == 1
    answer_packet_with_target({"ES-01": 10, "SC-02": 0, "JDF-03": 5})
    c1 = client.post("/api/test/complete", json={"timeout": False}).json()["data"]
    assert c1["attemptCount"] == 1
    assert c1["testLocked"] is False

    # Attempt 2: ES=40, SC=100, JDF=30 -> Cumulative average: ES=70, SC=50, JDF=40
    s2 = client.post("/api/test/retake")
    assert s2.status_code == 200
    assert s2.json()["data"]["attemptNumber"] == 2
    answer_packet_with_target({"ES-01": 4, "SC-02": 10, "JDF-03": 3})
    c2 = client.post("/api/test/complete", json={"timeout": False}).json()["data"]
    assert c2["attemptCount"] == 2
    assert c2["testLocked"] is False

    me2 = client.get("/api/me").json()["data"]
    scores2 = {item["specializationCode"]: item["competencyScore"] for item in me2["lockedTestScores"]}
    assert scores2 == {"ES-01": 70.0, "SC-02": 50.0, "JDF-03": 40.0}
    assert len(me2["testAttempts"]) == 2

    # Attempt 3: ES=40, SC=20, JDF=10 -> Final average: ES=60, SC=40, JDF=30
    s3 = client.post("/api/test/retake")
    assert s3.status_code == 200
    assert s3.json()["data"]["attemptNumber"] == 3
    answer_packet_with_target({"ES-01": 4, "SC-02": 2, "JDF-03": 1})
    c3 = client.post("/api/test/complete", json={"timeout": False}).json()["data"]
    assert c3["attemptCount"] == 3
    assert c3["testLocked"] is True

    me3 = client.get("/api/me").json()["data"]
    assert me3["student"]["testAttemptCount"] == 3
    assert me3["student"]["testLocked"] is True
    assert len(me3["testAttempts"]) == 3
    scores3 = {item["specializationCode"]: item["competencyScore"] for item in me3["lockedTestScores"]}
    assert scores3 == {"ES-01": 60.0, "SC-02": 40.0, "JDF-03": 30.0}

    # 4th attempt is forbidden (403)
    assert client.post("/api/test/retake").status_code == 403
    assert client.post("/api/test").status_code == 403

    # PDF letter succeeds after 3 attempts
    pdf_res = client.get("/api/recommendation/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF-")


