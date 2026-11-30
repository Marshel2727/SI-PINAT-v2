from collections.abc import Mapping
from decimal import Decimal
import json
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import utcnow_naive
from app.db.models import (
    Student,
    StudentGrade,
    StudentRecommendation,
    StudentTestItem,
    StudentTestScore,
)
from app.domain.curriculum import SPECIALIZATION_MAP, SPECIALIZATIONS
from app.domain.fuzzy import compute_full_recommendations, round_dec
from app.domain.questions import (
    QUESTION_BY_CODE,
    answer_letter_to_index,
    generate_randomized_test_packet,
)
from app.services.course_service import list_course_masters
from app.services.question_service import (
    MAX_QUESTIONS_PER_TRACK,
    get_question_map,
    list_active_questions,
)

DURATION_SECONDS = 900
TIMEOUT_GRACE_SECONDS = 5


def _lock_student(db: Session, student_id: int) -> Student:
    stmt = select(Student).where(Student.id == student_id)
    if db.bind is not None and db.bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    student = db.execute(stmt).scalar_one_or_none()
    if student is None:
        raise AppError(404, "Data mahasiswa tidak ditemukan.")
    return student


def _resolve_question(
    question_code: str,
    question_map: Mapping[str, dict[str, Any]],
) -> dict[str, Any]:
    question = question_map.get(question_code.upper()) or QUESTION_BY_CODE.get(question_code)
    if question is None:
        raise AppError(404, f"Data soal {question_code} tidak ditemukan.")
    return question


def _serialize_client_item(
    item: StudentTestItem,
    question_map: Mapping[str, dict[str, Any]],
) -> dict[str, Any]:
    question = _resolve_question(item.question_code, question_map)
    option_order: list[int] = json.loads(item.option_order_json)
    raw_options: list[str] = question["options"]
    shuffled_options = [raw_options[idx] for idx in option_order]
    return {
        "id": item.id,
        "orderNo": item.order_no,
        "prompt": question["prompt"],
        "options": shuffled_options,
        "selectedDisplayIndex": item.selected_display_index,
    }


def start_or_load_test(db: Session, student_id: int) -> dict[str, Any]:
    """Start a randomized competency test packet (max 10 per track) or resume the active attempt."""
    student = _lock_student(db, student_id)
    if student.test_locked:
        raise AppError(403, "Tes kompetensi sudah selesai dan terkunci permanen.")

    active_courses = list_course_masters(db)
    if not student.preferred_specialization_code or student.preferred_specialization_code not in SPECIALIZATION_MAP:
        raise AppError(
            400,
            f"Pilih peminatan awal dan simpan seluruh {len(active_courses)} nilai mata kuliah sebelum memulai tes.",
        )

    active_codes = {c.code for c in active_courses}
    grade_codes = set(
        db.execute(
            select(StudentGrade.course_code).where(StudentGrade.student_id == student.id)
        ).scalars().all()
    )
    if len(grade_codes & active_codes) < len(active_courses):
        raise AppError(
            400,
            f"Seluruh {len(active_courses)} nilai mata kuliah wajib disimpan sebelum memulai tes kompetensi.",
        )

    items = db.execute(
        select(StudentTestItem)
        .where(StudentTestItem.student_id == student.id)
        .order_by(StudentTestItem.order_no.asc())
    ).scalars().all()

    if not items:
        active_questions = list_active_questions(db)
        packet = generate_randomized_test_packet(
            active_questions,
            max_per_track=MAX_QUESTIONS_PER_TRACK,
        )
        if not packet:
            raise AppError(400, "Bank soal tes kompetensi belum tersedia.")
        for entry in packet:
            db.add(
                StudentTestItem(
                    student_id=student.id,
                    order_no=entry["orderNo"],
                    question_code=entry["questionCode"],
                    specialization_code=entry["specializationCode"],
                    option_order_json=json.dumps(entry["optionOrder"]),
                )
            )
        student.workflow_status = "TESTING"
        student.test_started_at = utcnow_naive()
        db.commit()

        items = db.execute(
            select(StudentTestItem)
            .where(StudentTestItem.student_id == student.id)
            .order_by(StudentTestItem.order_no.asc())
        ).scalars().all()
    else:
        changed = False
        if student.test_started_at is None:
            student.test_started_at = utcnow_naive()
            changed = True
        if student.workflow_status != "TESTING":
            student.workflow_status = "TESTING"
            changed = True
        if changed:
            db.commit()

    question_map = get_question_map(db)
    elapsed = max(
        0,
        int((utcnow_naive() - student.test_started_at).total_seconds())
        if student.test_started_at is not None
        else 0,
    )
    remaining_seconds = max(0, DURATION_SECONDS - elapsed)

    return {
        "items": [_serialize_client_item(it, question_map) for it in items],
        "startedAt": student.test_started_at.isoformat() + "Z" if student.test_started_at else None,
        "remainingSeconds": remaining_seconds,
    }


def save_test_answer(
    db: Session,
    student_id: int,
    item_id: int,
    selected_display_index: int,
) -> dict[str, Any]:
    """Persist a single answer choice while enforcing server-side lock and timer limits."""
    student = _lock_student(db, student_id)
    if student.test_locked:
        raise AppError(409, "Tes kompetensi sudah terkunci dan jawaban tidak dapat diubah.")

    if student.test_started_at is not None:
        elapsed = (utcnow_naive() - student.test_started_at).total_seconds()
        if elapsed > DURATION_SECONDS + TIMEOUT_GRACE_SECONDS:
            raise AppError(409, "Waktu tes 15 menit telah habis. Silakan selesaikan tes.")

    item = db.execute(
        select(StudentTestItem)
        .where(StudentTestItem.id == item_id, StudentTestItem.student_id == student.id)
        .limit(1)
    ).scalar_one_or_none()
    if item is None:
        raise AppError(404, "Item soal tes tidak ditemukan.")

    question_map = get_question_map(db)
    question = _resolve_question(item.question_code, question_map)
    option_order: list[int] = json.loads(item.option_order_json)
    correct_orig_idx = answer_letter_to_index(question["answer"])
    chosen_orig_idx = option_order[selected_display_index]

    item.selected_display_index = selected_display_index
    item.is_correct = chosen_orig_idx == correct_orig_idx
    item.answered_at = utcnow_naive()
    db.commit()

    return {
        "itemId": item.id,
        "selectedDisplayIndex": item.selected_display_index,
    }


def complete_test_and_compute(
    db: Session,
    student_id: int,
    allow_incomplete_on_timeout: bool,
) -> dict[str, Any]:
    """Finalize competency test, lock scores, and compute Fuzzy Sugeno Orde-0 recommendations."""
    student = _lock_student(db, student_id)
    if student.test_locked and student.workflow_status == "COMPLETED":
        return {"completed": True, "alreadyCompleted": True}

    items = db.execute(
        select(StudentTestItem)
        .where(StudentTestItem.student_id == student.id)
        .order_by(StudentTestItem.order_no.asc())
    ).scalars().all()
    if not items:
        raise AppError(400, "Paket soal tes kompetensi belum lengkap atau belum dimulai.")

    active_courses = list_course_masters(db)
    active_codes = {c.code for c in active_courses}
    grade_rows = db.execute(
        select(StudentGrade).where(StudentGrade.student_id == student.id)
    ).scalars().all()
    active_grade_rows = [g for g in grade_rows if g.course_code in active_codes]
    if len(active_grade_rows) != len(active_courses):
        raise AppError(400, f"Data nilai {len(active_courses)} mata kuliah belum lengkap.")

    unanswered = sum(1 for it in items if it.selected_display_index is None)
    elapsed = (
        (utcnow_naive() - student.test_started_at).total_seconds()
        if student.test_started_at is not None
        else 0.0
    )

    if unanswered > 0:
        if not allow_incomplete_on_timeout:
            raise AppError(
                422,
                f"Masih ada {unanswered} soal yang belum dijawab. Lengkapi seluruh {len(items)} soal sebelum menyelesaikan tes.",
            )
        if elapsed < DURATION_SECONDS:
            raise AppError(
                422,
                f"Waktu tes belum habis dan masih ada {unanswered} soal yang belum dijawab.",
            )
        for it in items:
            if it.selected_display_index is None and it.is_correct is None:
                it.is_correct = False

    now = utcnow_naive()
    db.execute(delete(StudentTestScore).where(StudentTestScore.student_id == student.id))
    db.flush()

    competency_scores: dict[str, Decimal] = {}
    for spec in SPECIALIZATIONS:
        spec_items = [it for it in items if it.specialization_code == spec.code]
        total_q = len(spec_items)
        correct_cnt = sum(1 for it in spec_items if it.is_correct is True)
        score_4dp = (
            round_dec((Decimal(correct_cnt) / Decimal(total_q)) * Decimal("100"), 4)
            if total_q > 0
            else Decimal("0.0000")
        )
        competency_scores[spec.code] = score_4dp
        db.add(
            StudentTestScore(
                student_id=student.id,
                specialization_code=spec.code,
                correct_count=correct_cnt,
                total_questions=total_q,
                competency_score=score_4dp,
                locked_at=now,
            )
        )

    grades_by_course_code = {g.course_code: g.normalized_score for g in active_grade_rows}
    calc = compute_full_recommendations(
        grades_by_course_code,
        competency_scores,
        student.preferred_specialization_code,
        courses=active_courses,
    )

    db.execute(
        delete(StudentRecommendation).where(StudentRecommendation.student_id == student.id)
    )
    db.flush()

    for rec in calc["recommendations"]:
        db.add(
            StudentRecommendation(
                student_id=student.id,
                specialization_code=rec["specializationCode"],
                academic_score=rec["academicScoreExact"],
                competency_score=rec["competencyScoreExact"],
                suitability_score=rec["suitabilityScoreExact"],
                rank_position=rec["rankPosition"],
                reason=rec["reason"],
                advice=rec["advice"],
                trace_json=json.dumps(rec["trace"]),
                calculated_at=now,
            )
        )

    student.workflow_status = "COMPLETED"
    student.test_locked = True
    student.test_completed_at = now
    student.last_calculated_at = now
    db.commit()

    return {"completed": True, "alreadyCompleted": False}
