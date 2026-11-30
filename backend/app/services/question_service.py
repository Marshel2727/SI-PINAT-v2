from collections.abc import Sequence
import json
import re
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models import AdminAuditLog, AdminUser, Student, StudentTestItem, TestQuestion
from app.db.session import SessionLocal
from app.domain.curriculum import SPECIALIZATION_MAP, SPECIALIZATIONS
from app.domain.questions import QUESTION_BANK, QUESTION_BY_CODE, answer_letter_to_index
from app.schemas.admin import AdminQuestionCreateRequest, AdminQuestionUpdateRequest

MAX_QUESTIONS_PER_TRACK = 10
_VALID_ANSWERS = {"A", "B", "C", "D"}


def seed_questions(db: Session | None = None) -> int:
    """Idempotently seed default questions from QUESTION_BANK when questions table is empty."""
    owns_session = db is None
    session = db or SessionLocal()
    created = 0

    try:
        existing_count = int(
            session.execute(select(func.count(TestQuestion.id))).scalar_one()
        )
        if existing_count == 0:
            for q in QUESTION_BANK:
                session.add(
                    TestQuestion(
                        code=str(q["code"]).strip().upper(),
                        specialization_code=str(q["specialization_code"]).strip(),
                        topic=str(q.get("topic") or "").strip(),
                        level=str(q.get("level") or "Menengah").strip() or "Menengah",
                        prompt=str(q["prompt"]).strip(),
                        options_json=json.dumps(list(q["options"]), ensure_ascii=False),
                        answer_letter=str(q["answer"]).strip().upper(),
                        explanation=str(q.get("explanation") or "").strip(),
                        is_active=True,
                    )
                )
            session.commit()
            created = len(QUESTION_BANK)
    except Exception:
        session.rollback()
        raise
    finally:
        if owns_session:
            session.close()

    return created


def ensure_questions_seeded(db: Session) -> None:
    """Seed default questions if the questions table is currently empty."""
    count = int(db.execute(select(func.count(TestQuestion.id))).scalar_one())
    if count == 0:
        seed_questions(db)


def _parse_options(raw_json: str) -> list[str]:
    try:
        parsed = json.loads(raw_json or "[]")
        if isinstance(parsed, list):
            return [str(opt) for opt in parsed]
    except (json.JSONDecodeError, TypeError):
        pass
    return []


def _row_to_question_dict(row: TestQuestion) -> dict[str, Any]:
    return {
        "code": row.code,
        "specialization_code": row.specialization_code,
        "topic": row.topic,
        "level": row.level,
        "prompt": row.prompt,
        "options": _parse_options(row.options_json),
        "answer": row.answer_letter.strip().upper(),
        "explanation": row.explanation,
        "is_active": bool(row.is_active),
    }


def list_active_questions(db: Session) -> list[dict[str, Any]]:
    """Return all active competency test questions ordered by insertion id."""
    ensure_questions_seeded(db)
    rows = db.execute(
        select(TestQuestion)
        .where(TestQuestion.is_active.is_(True))
        .order_by(TestQuestion.id.asc())
    ).scalars().all()
    return [_row_to_question_dict(row) for row in rows]


def get_question_map(db: Session) -> dict[str, dict[str, Any]]:
    """Return all DB questions keyed by uppercase code, with QUESTION_BY_CODE fallback."""
    ensure_questions_seeded(db)
    question_map: dict[str, dict[str, Any]] = {
        code.upper(): dict(item) for code, item in QUESTION_BY_CODE.items()
    }
    rows = db.execute(select(TestQuestion)).scalars().all()
    for row in rows:
        question_map[row.code.upper()] = _row_to_question_dict(row)
    return question_map


def compute_test_packet_size(db: Session) -> int:
    """Compute effective student test packet size under Mode 2 (max 10 active per track)."""
    ensure_questions_seeded(db)
    rows = db.execute(
        select(TestQuestion.specialization_code, func.count(TestQuestion.id))
        .where(TestQuestion.is_active.is_(True))
        .group_by(TestQuestion.specialization_code)
    ).all()
    counts = {str(spec_code): int(cnt) for spec_code, cnt in rows}
    return sum(min(MAX_QUESTIONS_PER_TRACK, counts.get(spec.code, 0)) for spec in SPECIALIZATIONS)


def _get_usage_maps(
    db: Session,
    code_filter: str | None = None,
) -> tuple[dict[str, int], dict[str, int]]:
    usage_stmt = select(StudentTestItem.question_code, func.count(StudentTestItem.id))
    testing_stmt = (
        select(StudentTestItem.question_code, func.count(StudentTestItem.id))
        .join(Student, StudentTestItem.student_id == Student.id)
        .where(Student.workflow_status == "TESTING")
    )
    if code_filter is not None:
        usage_stmt = usage_stmt.where(StudentTestItem.question_code == code_filter)
        testing_stmt = testing_stmt.where(StudentTestItem.question_code == code_filter)

    usage_rows = db.execute(usage_stmt.group_by(StudentTestItem.question_code)).all()
    testing_rows = db.execute(testing_stmt.group_by(StudentTestItem.question_code)).all()

    usage_map = {str(code).upper(): int(cnt) for code, cnt in usage_rows}
    testing_map = {str(code).upper(): int(cnt) for code, cnt in testing_rows}
    return usage_map, testing_map


def serialize_question_row(
    row: TestQuestion,
    *,
    usage_count: int = 0,
    active_testing_count: int = 0,
) -> dict[str, Any]:
    letter = row.answer_letter.strip().upper()
    return {
        "id": row.id,
        "code": row.code,
        "specializationCode": row.specialization_code,
        "topic": row.topic,
        "level": row.level,
        "prompt": row.prompt,
        "options": _parse_options(row.options_json),
        "correctIndex": answer_letter_to_index(letter),
        "correctLetter": letter,
        "explanation": row.explanation,
        "isActive": bool(row.is_active),
        "usageCount": int(usage_count),
        "activeTestingCount": int(active_testing_count),
    }


def list_admin_questions(db: Session) -> list[dict[str, Any]]:
    """Return all questions in bank with historical and active-testing usage counts."""
    ensure_questions_seeded(db)
    rows = db.execute(select(TestQuestion).order_by(TestQuestion.id.asc())).scalars().all()
    usage_map, testing_map = _get_usage_maps(db)
    return [
        serialize_question_row(
            row,
            usage_count=usage_map.get(row.code.upper(), 0),
            active_testing_count=testing_map.get(row.code.upper(), 0),
        )
        for row in rows
    ]


def _record_question_audit(
    db: Session,
    *,
    admin_user_id: int | None,
    action: str,
    target_id: str | None,
    detail: dict[str, Any],
    client_ip: str | None,
) -> None:
    db.add(
        AdminAuditLog(
            admin_user_id=admin_user_id,
            action=action,
            target_type="question",
            target_id=target_id,
            detail_json=json.dumps(detail, ensure_ascii=False),
            ip_address=client_ip,
        )
    )


def _normalize_code(raw: str) -> str:
    cleaned = raw.strip().upper()
    if len(cleaned) < 2 or len(cleaned) > 32 or re.search(r"\s", cleaned):
        raise AppError(
            422,
            "Kode soal harus terdiri dari 2 hingga 32 karakter tanpa spasi.",
        )
    return cleaned


def _normalize_spec_code(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned not in SPECIALIZATION_MAP:
        raise AppError(422, f"Kode jalur peminatan tidak valid: {raw}.")
    return cleaned


def _normalize_topic(raw: str) -> str:
    cleaned = raw.strip()
    if len(cleaned) > 120:
        raise AppError(422, "Topik soal maksimal 120 karakter.")
    return cleaned


def _normalize_level(raw: str) -> str:
    cleaned = raw.strip()
    if not cleaned:
        raise AppError(422, "Tingkat kesulitan soal wajib diisi.")
    if len(cleaned) > 32:
        raise AppError(422, "Tingkat kesulitan maksimal 32 karakter.")
    return cleaned


def _normalize_prompt(raw: str) -> str:
    cleaned = raw.strip()
    if not cleaned:
        raise AppError(422, "Teks pertanyaan soal wajib diisi.")
    return cleaned


def _normalize_options(raw_options: Sequence[str]) -> list[str]:
    if (
        not isinstance(raw_options, Sequence)
        or isinstance(raw_options, (str, bytes))
        or len(raw_options) != 4
    ):
        raise AppError(422, "Pilihan jawaban harus berjumlah tepat 4 opsi (A, B, C, D).")
    cleaned: list[str] = []
    for idx, opt in enumerate(raw_options):
        text_val = str(opt).strip() if opt is not None else ""
        if not text_val:
            letter = ("A", "B", "C", "D")[idx]
            raise AppError(422, f"Teks Opsi {letter} tidak boleh kosong.")
        cleaned.append(text_val)
    return cleaned


def _normalize_answer_letter(raw: str) -> str:
    cleaned = raw.strip().upper()
    if cleaned not in _VALID_ANSWERS:
        raise AppError(422, "Kunci jawaban harus berupa huruf A, B, C, atau D.")
    return cleaned


def _validate_question_fields(
    *,
    code: str,
    specialization_code: str,
    topic: str,
    level: str,
    prompt: str,
    options: Sequence[str],
    answer_letter: str,
    explanation: str,
) -> tuple[str, str, str, str, str, list[str], str, str]:
    return (
        _normalize_code(code),
        _normalize_spec_code(specialization_code),
        _normalize_topic(topic),
        _normalize_level(level),
        _normalize_prompt(prompt),
        _normalize_options(options),
        _normalize_answer_letter(answer_letter),
        explanation.strip(),
    )


def _ensure_unique_code(
    db: Session,
    *,
    code: str,
    exclude_id: int | None = None,
) -> None:
    stmt = select(TestQuestion).where(TestQuestion.code == code)
    if exclude_id is not None:
        stmt = stmt.where(TestQuestion.id != exclude_id)
    existing = db.execute(stmt.limit(1)).scalar_one_or_none()
    if existing is not None:
        raise AppError(409, f"Kode soal {code} sudah terdaftar.")


def _ensure_all_tracks_have_active_questions(
    spec_active_pairs: Sequence[tuple[str, bool]],
) -> None:
    counts = {spec.code: 0 for spec in SPECIALIZATIONS}
    for spec_code, is_active in spec_active_pairs:
        if is_active and spec_code in counts:
            counts[spec_code] += 1

    empty_tracks = [
        f"{SPECIALIZATION_MAP[spec.code].name} ({spec.code})"
        for spec in SPECIALIZATIONS
        if counts[spec.code] < 1
    ]
    if empty_tracks:
        raise AppError(
            422,
            f"Setiap jalur peminatan wajib memiliki minimal 1 soal aktif. "
            f"Jalur tanpa soal aktif: {', '.join(empty_tracks)}.",
        )


def create_question(
    db: Session,
    admin: AdminUser,
    body: AdminQuestionCreateRequest,
    client_ip: str,
) -> dict[str, Any]:
    ensure_questions_seeded(db)
    code, spec_code, topic, level, prompt, options, answer_letter, explanation = (
        _validate_question_fields(
            code=body.code,
            specialization_code=body.specializationCode,
            topic=body.topic,
            level=body.level,
            prompt=body.prompt,
            options=body.options,
            answer_letter=body.answerLetter,
            explanation=body.explanation,
        )
    )
    _ensure_unique_code(db, code=code)

    question = TestQuestion(
        code=code,
        specialization_code=spec_code,
        topic=topic,
        level=level,
        prompt=prompt,
        options_json=json.dumps(options, ensure_ascii=False),
        answer_letter=answer_letter,
        explanation=explanation,
        is_active=bool(body.isActive),
    )
    db.add(question)
    db.flush()

    _record_question_audit(
        db,
        admin_user_id=admin.id,
        action="ADMIN_QUESTION_CREATE",
        target_id=str(question.id),
        detail={
            "code": question.code,
            "specializationCode": question.specialization_code,
            "isActive": bool(question.is_active),
        },
        client_ip=client_ip,
    )
    db.commit()
    db.refresh(question)
    return {"question": serialize_question_row(question)}


def update_question(
    db: Session,
    admin: AdminUser,
    question_id: int,
    body: AdminQuestionUpdateRequest,
    client_ip: str,
) -> dict[str, Any]:
    ensure_questions_seeded(db)
    question = db.execute(
        select(TestQuestion).where(TestQuestion.id == question_id).limit(1)
    ).scalar_one_or_none()
    if question is None:
        raise AppError(404, "Soal tes tidak ditemukan.")

    usage_map, testing_map = _get_usage_maps(db, code_filter=question.code)
    usage_count = usage_map.get(question.code.upper(), 0)
    active_testing_count = testing_map.get(question.code.upper(), 0)

    next_code, next_spec, next_topic, next_level, next_prompt, next_options, next_answer, next_expl = (
        _validate_question_fields(
            code=body.code if body.code is not None else question.code,
            specialization_code=(
                body.specializationCode
                if body.specializationCode is not None
                else question.specialization_code
            ),
            topic=body.topic if body.topic is not None else question.topic,
            level=body.level if body.level is not None else question.level,
            prompt=body.prompt if body.prompt is not None else question.prompt,
            options=(
                body.options
                if body.options is not None
                else _parse_options(question.options_json)
            ),
            answer_letter=(
                body.answerLetter if body.answerLetter is not None else question.answer_letter
            ),
            explanation=(
                body.explanation if body.explanation is not None else question.explanation
            ),
        )
    )
    next_is_active = bool(body.isActive) if body.isActive is not None else bool(question.is_active)

    if next_code != question.code:
        if usage_count > 0:
            raise AppError(
                409,
                "Kode soal yang sudah pernah digunakan pada tes mahasiswa tidak dapat diubah.",
            )
        _ensure_unique_code(db, code=next_code, exclude_id=question.id)

    all_rows = db.execute(select(TestQuestion)).scalars().all()
    simulated_pairs = [
        (next_spec, next_is_active)
        if r.id == question.id
        else (r.specialization_code, bool(r.is_active))
        for r in all_rows
    ]
    _ensure_all_tracks_have_active_questions(simulated_pairs)

    old_code = question.code
    question.code = next_code
    question.specialization_code = next_spec
    question.topic = next_topic
    question.level = next_level
    question.prompt = next_prompt
    question.options_json = json.dumps(next_options, ensure_ascii=False)
    question.answer_letter = next_answer
    question.explanation = next_expl
    question.is_active = next_is_active

    _record_question_audit(
        db,
        admin_user_id=admin.id,
        action="ADMIN_QUESTION_UPDATE",
        target_id=str(question.id),
        detail={
            "oldCode": old_code,
            "code": question.code,
            "specializationCode": question.specialization_code,
            "isActive": bool(question.is_active),
        },
        client_ip=client_ip,
    )
    db.commit()
    db.refresh(question)
    return {
        "question": serialize_question_row(
            question,
            usage_count=usage_count,
            active_testing_count=active_testing_count,
        )
    }


def delete_question(
    db: Session,
    admin: AdminUser,
    question_id: int,
    client_ip: str,
) -> dict[str, Any]:
    ensure_questions_seeded(db)
    all_rows = db.execute(select(TestQuestion)).scalars().all()
    question = next((r for r in all_rows if r.id == question_id), None)
    if question is None:
        raise AppError(404, "Soal tes tidak ditemukan.")

    usage_map, testing_map = _get_usage_maps(db, code_filter=question.code)
    usage_count = usage_map.get(question.code.upper(), 0)
    active_testing_count = testing_map.get(question.code.upper(), 0)

    if active_testing_count > 0:
        raise AppError(
            409,
            f"Soal {question.code} sedang dikerjakan oleh {active_testing_count} mahasiswa "
            "(status TESTING) sehingga belum dapat dihapus.",
        )

    remaining_pairs = [
        (r.specialization_code, bool(r.is_active))
        for r in all_rows
        if r.id != question.id
    ]
    _ensure_all_tracks_have_active_questions(remaining_pairs)

    code = question.code
    spec_code = question.specialization_code
    db.delete(question)

    _record_question_audit(
        db,
        admin_user_id=admin.id,
        action="ADMIN_QUESTION_DELETE",
        target_id=str(question_id),
        detail={
            "code": code,
            "specializationCode": spec_code,
            "usageCount": usage_count,
        },
        client_ip=client_ip,
    )
    db.commit()

    return {
        "deleted": True,
        "id": question_id,
        "code": code,
    }
