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
    StudentTestScore,
)
from app.domain.curriculum import (
    SPECIALIZATION_MAP,
    normalize_letter_grade,
)
from app.domain.fuzzy import compute_full_recommendations
from app.schemas.api import GradeInputItem
from app.services.course_service import build_course_lookup, list_course_masters


def _lock_student(db: Session, student_id: int) -> Student:
    stmt = select(Student).where(Student.id == student_id)
    if db.bind is not None and db.bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    student = db.execute(stmt).scalar_one_or_none()
    if student is None:
        raise AppError(404, "Data mahasiswa tidak ditemukan.")
    return student


def save_preference(db: Session, student_id: int, preferred_code: str) -> dict[str, Any]:
    """Update student's initial specialization preference if results are not yet locked."""
    code = preferred_code.strip()
    if code not in SPECIALIZATION_MAP:
        raise AppError(400, "Kode jalur peminatan tidak valid.")

    student = _lock_student(db, student_id)
    if (student.test_attempt_count > 0 or student.test_locked) and student.workflow_status == "COMPLETED":
        raise AppError(
            409,
            "Asesmen sudah selesai sehingga pilihan peminatan awal terkunci.",
        )

    student.preferred_specialization_code = code
    db.commit()
    return {"preferredSpecializationCode": code}


def save_grades_and_maybe_recalculate(
    db: Session,
    student_id: int,
    preferred_code: str | None,
    grades: list[GradeInputItem],
) -> dict[str, Any]:
    """Validate and store all active course grades; recalculate Sugeno Orde-0 output if test is locked."""
    active_courses = list_course_masters(db)
    course_lookup = build_course_lookup(active_courses)

    canonical_items: list[tuple[str, str, Any, str]] = []
    seen_codes: set[str] = set()

    for item in grades:
        course = course_lookup.get(item.courseCode.strip().upper())
        if course is None:
            raise AppError(400, f"Kode mata kuliah tidak dikenal: {item.courseCode}.")
        if course.code in seen_codes:
            raise AppError(400, f"Kode mata kuliah duplikat: {course.code}.")
        conv = normalize_letter_grade(item.letterGrade)
        if conv is None:
            raise AppError(
                400,
                f'Nilai huruf "{item.letterGrade}" untuk {course.name} tidak valid.',
            )
        seen_codes.add(course.code)
        canonical_items.append((course.code, conv.letter, conv, item.source))

    if len(seen_codes) != len(active_courses):
        raise AppError(
            400,
            f"Seluruh {len(active_courses)} mata kuliah Semester 1–4 wajib diisi lengkap.",
        )

    student = _lock_student(db, student_id)

    clean_pref: str | None = None
    if preferred_code is not None and preferred_code.strip():
        clean_pref = preferred_code.strip()
        if clean_pref not in SPECIALIZATION_MAP:
            raise AppError(400, "Kode jalur peminatan tidak valid.")

    next_preference = (
        clean_pref
        if (student.workflow_status != "COMPLETED" and clean_pref)
        else student.preferred_specialization_code
    )

    has_completed_test = (
        student.test_attempt_count > 0 or student.test_locked
    ) and student.workflow_status != "TESTING"

    if has_completed_test and next_preference is None:
        raise AppError(
            422,
            "Silakan pilih peminatan awal terlebih dahulu sebelum menghitung ulang rekomendasi.",
        )

    db.execute(delete(StudentGrade).where(StudentGrade.student_id == student.id))
    db.flush()

    grades_by_course_code = {}
    for course_code, letter, conv, source in canonical_items:
        db.add(
            StudentGrade(
                student_id=student.id,
                course_code=course_code,
                letter_grade=letter,
                grade_points=conv.points,
                normalized_score=conv.normalized,
                source=source,
            )
        )
        grades_by_course_code[course_code] = conv.normalized

    if has_completed_test:
        score_rows = db.execute(
            select(StudentTestScore).where(StudentTestScore.student_id == student.id)
        ).scalars().all()
        if len(score_rows) < 3:
            raise AppError(409, "Skor tes kompetensi yang terkunci tidak lengkap.")

        competency_scores = {
            s.specialization_code: s.competency_score for s in score_rows
        }
        calc = compute_full_recommendations(
            grades_by_course_code,
            competency_scores,
            next_preference,
            courses=active_courses,
        )

        now = utcnow_naive()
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

        student.preferred_specialization_code = next_preference
        student.workflow_status = "COMPLETED"
        student.last_calculated_at = now
        db.commit()
        return {"recalculated": True}

    student.preferred_specialization_code = next_preference
    student.workflow_status = "TESTING" if student.workflow_status == "TESTING" else "GRADES_READY"
    db.commit()
    return {"recalculated": False}
