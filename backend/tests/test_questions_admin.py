import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import AdminAuditLog, Student, StudentTestItem
from app.domain.curriculum import COURSES
from app.domain.questions import answer_letter_to_index
from app.services.question_service import get_question_map, seed_questions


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


def _all_32_grades(letter: str = "A") -> list[dict[str, str]]:
    return [
        {"courseCode": course.code, "letterGrade": letter, "source": "MANUAL"}
        for course in COURSES
    ]


def test_admin_questions_crud_mode2_sampling_and_guards(client, db_session: Session) -> None:
    # Unauthenticated & student sessions cannot access admin question endpoints
    assert client.get("/api/admin/questions").status_code == 401
    assert _student_login(client).status_code == 200
    assert client.get("/api/admin/questions").status_code == 401
    assert client.post("/api/auth/logout").status_code == 200

    # Idempotent seeding returns 0 when already seeded
    assert seed_questions(db_session) == 0

    # Admin inspects 30 seeded questions (10 active per track -> effectivePacketCount=30)
    assert _admin_login(client).status_code == 200
    list_res = client.get("/api/admin/questions")
    assert list_res.status_code == 200
    list_data = list_res.json()["data"]
    assert list_data["maxPerTrack"] == 10
    assert list_data["effectivePacketCount"] == 30
    assert len(list_data["questions"]) == 30
    assert all(q["isActive"] is True for q in list_data["questions"])
    assert all(q["usageCount"] == 0 and q["activeTestingCount"] == 0 for q in list_data["questions"])

    # Validation 422 checks
    bad_options = client.post(
        "/api/admin/questions",
        json={
            "code": "CUSTOM-ES-01",
            "specializationCode": "ES-01",
            "prompt": "Pertanyaan uji opsi tidak lengkap?",
            "options": ["Opsi 1", "Opsi 2", "Opsi 3"],
            "answerLetter": "A",
        },
    )
    assert bad_options.status_code == 422

    bad_answer = client.post(
        "/api/admin/questions",
        json={
            "code": "CUSTOM-ES-01",
            "specializationCode": "ES-01",
            "prompt": "Pertanyaan uji kunci tidak valid?",
            "options": ["A", "B", "C", "D"],
            "answerLetter": "E",
        },
    )
    assert bad_answer.status_code == 422

    bad_code_space = client.post(
        "/api/admin/questions",
        json={
            "code": "BAD CODE",
            "specializationCode": "ES-01",
            "prompt": "Pertanyaan uji kode spasi?",
            "options": ["A", "B", "C", "D"],
            "answerLetter": "A",
        },
    )
    assert bad_code_space.status_code == 422

    # Duplicate code -> 409
    dup_res = client.post(
        "/api/admin/questions",
        json={
            "code": "REF-ES-01-001",
            "specializationCode": "ES-01",
            "prompt": "Duplikat kode soal",
            "options": ["A", "B", "C", "D"],
            "answerLetter": "A",
        },
    )
    assert dup_res.status_code == 409

    # Create 2 extra active ES-01 questions (total bank = 32: 12 ES, 10 SC, 10 JDF)
    created_ids: list[int] = []
    for idx in (1, 2):
        create_res = client.post(
            "/api/admin/questions",
            json={
                "code": f"custom-es-extra-{idx}",
                "specializationCode": "ES-01",
                "topic": f"Mikrokontroler Extra {idx}",
                "level": "Lanjut",
                "prompt": f"Pertanyaan tambahan ES #{idx}?",
                "options": ["Pilihan A", "Pilihan B", "Pilihan C", "Pilihan D"],
                "answerLetter": "c",
                "explanation": "Penjelasan ringkas.",
                "isActive": True,
            },
        )
        assert create_res.status_code == 201
        q_created = create_res.json()["data"]["question"]
        assert q_created["code"] == f"CUSTOM-ES-EXTRA-{idx}"
        assert q_created["correctLetter"] == "C"
        assert q_created["correctIndex"] == 2
        created_ids.append(q_created["id"])

    # Edit first created question
    edit_res = client.patch(
        f"/api/admin/questions/{created_ids[0]}",
        json={
            "topic": "RTOS & Interrupt",
            "prompt": "Pertanyaan tambahan ES #1 (Revisi)?",
            "answerLetter": "B",
        },
    )
    assert edit_res.status_code == 200
    edited_q = edit_res.json()["data"]["question"]
    assert edited_q["topic"] == "RTOS & Interrupt"
    assert edited_q["correctLetter"] == "B"
    assert edited_q["correctIndex"] == 1

    # Mode 2 bank summary: 32 active questions in bank, effectivePacketCount still 30
    after_add = client.get("/api/admin/questions").json()["data"]
    assert len(after_add["questions"]) == 32
    assert after_add["effectivePacketCount"] == 30
    dash = client.get("/api/admin/dashboard").json()["data"]
    assert dash["summary"]["totalQuestions"] == 32
    assert client.post("/api/admin/auth/logout").status_code == 200

    # Student checks /api/me activeQuestionCount == 30 and starts test -> gets 30 items (10 per track)
    assert _student_login(client).status_code == 200
    me_before = client.get("/api/me").json()["data"]
    assert me_before["activeQuestionCount"] == 30
    assert client.patch("/api/preference", json={"preferredCode": "ES-01"}).status_code == 200
    assert client.put(
        "/api/grades",
        json={"preferredCode": "ES-01", "grades": _all_32_grades("A")},
    ).status_code == 200

    start_res = client.post("/api/test")
    assert start_res.status_code == 200
    packet_items = start_res.json()["data"]["items"]
    assert len(packet_items) == 30

    student = db_session.execute(
        select(Student).where(Student.nim == "250210500014")
    ).scalar_one()
    db_items = db_session.execute(
        select(StudentTestItem)
        .where(StudentTestItem.student_id == student.id)
        .order_by(StudentTestItem.order_no.asc())
    ).scalars().all()
    assert len(db_items) == 30
    for spec_code in ("ES-01", "SC-02", "JDF-03"):
        assert sum(1 for it in db_items if it.specialization_code == spec_code) == 10

    active_item_code = db_items[0].question_code
    assert client.post("/api/auth/logout").status_code == 200

    # Admin checks usageCount & activeTestingCount while student is TESTING
    assert _admin_login(client).status_code == 200
    bank_during_test = client.get("/api/admin/questions").json()["data"]["questions"]
    target_q = next(q for q in bank_during_test if q["code"] == active_item_code)
    assert target_q["usageCount"] == 1
    assert target_q["activeTestingCount"] == 1

    # Cannot rename code of a used question -> 409
    rename_used = client.patch(
        f"/api/admin/questions/{target_q['id']}",
        json={"code": "RENAMED-USED-01"},
    )
    assert rename_used.status_code == 409

    # Cannot delete a question while student is actively TESTING -> 409
    del_while_testing = client.delete(f"/api/admin/questions/{target_q['id']}")
    assert del_while_testing.status_code == 409
    assert client.post("/api/admin/auth/logout").status_code == 200

    # Student answers all 30 items and completes test
    assert _student_login(client).status_code == 200
    question_map = get_question_map(db_session)
    for db_it in db_items:
        q_meta = question_map[db_it.question_code.upper()]
        correct_orig = answer_letter_to_index(q_meta["answer"])
        order = json.loads(db_it.option_order_json)
        disp_idx = order.index(correct_orig)
        assert client.put(
            "/api/test",
            json={"itemId": db_it.id, "selectedDisplayIndex": disp_idx},
        ).status_code == 200
    assert client.post("/api/test/complete", json={"timeout": False}).status_code == 200
    assert client.post("/api/auth/logout").status_code == 200

    # Now activeTestingCount == 0 so delete succeeds 200
    assert _admin_login(client).status_code == 200
    bank_after_complete = client.get("/api/admin/questions").json()["data"]["questions"]
    target_q_after = next(q for q in bank_after_complete if q["code"] == active_item_code)
    assert target_q_after["usageCount"] == 1
    assert target_q_after["activeTestingCount"] == 0

    del_after_complete = client.delete(f"/api/admin/questions/{target_q_after['id']}")
    assert del_after_complete.status_code == 200
    assert del_after_complete.json()["data"]["deleted"] is True

    # Last-active-per-track 422 guards on SC-02
    current_bank = client.get("/api/admin/questions").json()["data"]["questions"]
    sc_questions = [q for q in current_bank if q["specializationCode"] == "SC-02" and q["isActive"]]
    for sc_q in sc_questions[:-1]:
        assert client.patch(
            f"/api/admin/questions/{sc_q['id']}",
            json={"isActive": False},
        ).status_code == 200

    last_sc = sc_questions[-1]
    assert client.patch(
        f"/api/admin/questions/{last_sc['id']}",
        json={"isActive": False},
    ).status_code == 422
    assert client.patch(
        f"/api/admin/questions/{last_sc['id']}",
        json={"specializationCode": "ES-01"},
    ).status_code == 422
    assert client.delete(f"/api/admin/questions/{last_sc['id']}").status_code == 422

    # Check effectivePacketCount updated when SC-02 only has 1 active question
    updated_summary = client.get("/api/admin/questions").json()["data"]
    expected_packet = sum(
        min(10, sum(1 for q in updated_summary["questions"] if q["specializationCode"] == sc and q["isActive"]))
        for sc in ("ES-01", "SC-02", "JDF-03")
    )
    assert updated_summary["effectivePacketCount"] == expected_packet
    assert expected_packet < 30

    # Student /api/me activeQuestionCount matches updated effectivePacketCount
    assert client.post("/api/admin/auth/logout").status_code == 200
    assert _student_login(client).status_code == 200
    assert client.get("/api/me").json()["data"]["activeQuestionCount"] == expected_packet

    # Audit log actions recorded
    audit_actions = set(
        db_session.execute(select(AdminAuditLog.action)).scalars().all()
    )
    assert {
        "ADMIN_QUESTION_CREATE",
        "ADMIN_QUESTION_UPDATE",
        "ADMIN_QUESTION_DELETE",
    }.issubset(audit_actions)
