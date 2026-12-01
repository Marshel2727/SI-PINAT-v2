from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models import Student, StudentGrade, StudentRecommendation


def _lock_student(db: Session, student_id: int) -> Student:
    stmt = select(Student).where(Student.id == student_id)
    if db.bind is not None and db.bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    student = db.execute(stmt).scalar_one_or_none()
    if student is None:
        raise AppError(404, "Data mahasiswa tidak ditemukan.")
    return student


def reset_history_keep_locked_test(db: Session, student_id: int) -> dict[str, Any]:
    """Delete stored grades and recommendations while keeping locked test items and scores."""
    student = _lock_student(db, student_id)

    db.execute(delete(StudentGrade).where(StudentGrade.student_id == student.id))
    db.execute(delete(StudentRecommendation).where(StudentRecommendation.student_id == student.id))

    student.preferred_specialization_code = None
    student.workflow_status = "NOT_STARTED"
    student.last_calculated_at = None
    db.commit()

    return {
        "reset": True,
        "testLocked": bool(student.test_locked),
        "testAttemptCount": int(student.test_attempt_count),
    }
