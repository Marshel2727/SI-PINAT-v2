from datetime import datetime, timedelta
import hmac
import json
import re
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import (
    generate_session_token,
    hash_password,
    hash_session_token,
    login_rate_limiter,
    needs_rehash,
    register_rate_limiter,
    utcnow_naive,
    verify_dummy,
    verify_password,
)
from app.db.models import (
    Student,
    StudentGrade,
    StudentRecommendation,
    StudentSession,
    StudentTestAttempt,
    StudentTestScore,
)
from app.domain.curriculum import SPECIALIZATION_MAP
from app.domain.fuzzy import round_dec
from app.services.course_service import list_course_masters, serialize_course_master
from app.services.question_service import compute_test_packet_size

_SPEC_ORDER = {"ES-01": 0, "SC-02": 1, "JDF-03": 2}
_MAX_TEST_ATTEMPTS = 3
_NIM_PATTERN = re.compile(r"^[0-9]{8,20}$")
_REGISTER_RATE_KEY = "__register__"


def _to_iso_utc(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.isoformat() + "Z"


def serialize_student_profile(student: Student) -> dict[str, Any]:
    """Serialize Student ORM model into StudentProfile camelCase payload."""
    return {
        "nim": student.nim,
        "fullName": student.full_name,
        "prodi": student.prodi,
        "className": student.class_name,
        "angkatan": student.angkatan,
        "semester": student.semester,
        "hasSeenOnboarding": bool(student.has_seen_onboarding),
        "preferredSpecializationCode": student.preferred_specialization_code,
        "workflowStatus": student.workflow_status,
        "testLocked": bool(student.test_locked),
        "testAttemptCount": int(student.test_attempt_count),
        "maxTestAttempts": _MAX_TEST_ATTEMPTS,
        "testCompletedAt": _to_iso_utc(student.test_completed_at),
        "lastCalculatedAt": _to_iso_utc(student.last_calculated_at),
    }


def login(db: Session, nim: str, password: str, client_ip: str) -> tuple[str, dict[str, Any]]:
    """Authenticate student credentials, enforce TEKOM prodi gate, and issue DB session."""
    nim_clean = nim.strip()
    if not nim_clean or not password:
        raise AppError(400, "NIM dan kata sandi wajib diisi.")

    if login_rate_limiter.is_limited(client_ip, nim_clean):
        raise AppError(
            429,
            "Terlalu banyak percobaan login gagal. Silakan tunggu beberapa menit lalu coba lagi.",
        )

    student = db.execute(
        select(Student).where(Student.nim == nim_clean).limit(1)
    ).scalar_one_or_none()

    if student is None:
        verify_dummy(password)
        login_rate_limiter.record_failure(client_ip, nim_clean)
        raise AppError(401, "NIM atau kata sandi tidak sesuai.")

    # Verify password BEFORE checking prodi to avoid prodi enumeration on unauthenticated guesses
    if not verify_password(student.password_hash, password):
        login_rate_limiter.record_failure(client_ip, nim_clean)
        raise AppError(401, "NIM atau kata sandi tidak sesuai.")

    if student.prodi != "Teknik Komputer":
        raise AppError(
            403,
            "Akses ditolak: Aplikasi SI-PINAT hanya diperuntukkan bagi Program Studi Teknik Komputer UNM.",
        )

    if needs_rehash(student.password_hash):
        student.password_hash = hash_password(password)

    login_rate_limiter.reset(client_ip, nim_clean)

    raw_token, token_hash = generate_session_token()
    expires_at = utcnow_naive() + timedelta(days=get_settings().session_ttl_days)
    db.add(
        StudentSession(
            student_id=student.id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
    )
    db.commit()
    db.refresh(student)

    return raw_token, {"student": serialize_student_profile(student)}


def register_student(
    db: Session,
    *,
    access_key: str,
    nim: str,
    full_name: str,
    class_name: str | None,
    angkatan: int,
    semester: int,
    password: str,
    client_ip: str,
) -> dict[str, Any]:
    """Create a Teknik Komputer student account after validating access key and fields."""
    if register_rate_limiter.is_limited(client_ip, _REGISTER_RATE_KEY):
        raise AppError(
            429,
            "Terlalu banyak percobaan kode akses gagal. Silakan tunggu beberapa menit lalu coba lagi.",
        )

    configured_key = get_settings().register_access_key.strip()
    if not configured_key:
        raise AppError(403, "Pendaftaran akun sedang dinonaktifkan pada server ini.")

    if not hmac.compare_digest(access_key.strip(), configured_key):
        register_rate_limiter.record_failure(client_ip, _REGISTER_RATE_KEY)
        raise AppError(403, "Kode akses registrasi tidak valid.")

    nim_clean = nim.strip()
    if not _NIM_PATTERN.fullmatch(nim_clean):
        raise AppError(422, "NIM harus terdiri dari 8 hingga 20 digit angka.")

    name_clean = re.sub(r"\s+", " ", full_name.strip())
    if len(name_clean) < 2 or len(name_clean) > 120:
        raise AppError(422, "Nama lengkap harus terdiri dari 2 hingga 120 karakter.")

    class_clean = re.sub(r"\s+", " ", class_name.strip()) if class_name and class_name.strip() else None
    if class_clean is not None and len(class_clean) > 40:
        raise AppError(422, "Nama kelas maksimal 40 karakter.")

    if angkatan < 2015 or angkatan > 2035:
        raise AppError(422, "Angkatan harus berada dalam rentang 2015 hingga 2035.")

    if semester < 1 or semester > 14:
        raise AppError(422, "Semester harus berada dalam rentang 1 hingga 14.")

    if len(password) < 8 or len(password) > 128:
        raise AppError(422, "Kata sandi harus terdiri dari 8 hingga 128 karakter.")

    existing = db.execute(
        select(Student.id).where(Student.nim == nim_clean).limit(1)
    ).scalar_one_or_none()
    if existing is not None:
        raise AppError(409, "NIM tersebut sudah terdaftar.")

    student = Student(
        nim=nim_clean,
        full_name=name_clean,
        prodi="Teknik Komputer",
        class_name=class_clean,
        angkatan=angkatan,
        semester=semester,
        password_hash=hash_password(password),
    )
    db.add(student)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(409, "NIM tersebut sudah terdaftar.") from exc

    db.refresh(student)
    register_rate_limiter.reset(client_ip, _REGISTER_RATE_KEY)
    return {"student": serialize_student_profile(student)}


def logout(db: Session, raw_token: str | None) -> None:
    """Revoke active session token in the database if present."""
    if not raw_token:
        return
    token_hash = hash_session_token(raw_token)
    session_row = db.execute(
        select(StudentSession)
        .where(
            StudentSession.token_hash == token_hash,
            StudentSession.revoked_at.is_(None),
        )
        .limit(1)
    ).scalar_one_or_none()
    if session_row is not None:
        session_row.revoked_at = utcnow_naive()
        db.commit()


def get_me_payload(db: Session, student: Student) -> dict[str, Any]:
    """Build exact StudentDashboardPayload for the authenticated TEKOM student."""
    active_courses = list_course_masters(db)
    course_order = {c.code: idx for idx, c in enumerate(active_courses)}

    grade_rows = db.execute(
        select(StudentGrade).where(StudentGrade.student_id == student.id)
    ).scalars().all()
    grade_rows_sorted = sorted(
        grade_rows,
        key=lambda g: course_order.get(g.course_code, 999),
    )

    score_rows = db.execute(
        select(StudentTestScore).where(StudentTestScore.student_id == student.id)
    ).scalars().all()
    score_rows_sorted = sorted(
        score_rows,
        key=lambda s: _SPEC_ORDER.get(s.specialization_code, 99),
    )

    attempt_rows = db.execute(
        select(StudentTestAttempt)
        .where(StudentTestAttempt.student_id == student.id)
        .order_by(StudentTestAttempt.attempt_number.asc())
    ).scalars().all()

    test_attempts = [
        {
            "attemptNumber": int(att.attempt_number),
            "scores": {
                "ES-01": float(round_dec(att.es_score, 2)),
                "SC-02": float(round_dec(att.sc_score, 2)),
                "JDF-03": float(round_dec(att.jdf_score, 2)),
            },
            "correctCounts": {
                "ES-01": int(att.es_correct),
                "SC-02": int(att.sc_correct),
                "JDF-03": int(att.jdf_correct),
            },
            "totalQuestions": {
                "ES-01": int(att.es_total),
                "SC-02": int(att.sc_total),
                "JDF-03": int(att.jdf_total),
            },
            "completedAt": _to_iso_utc(att.completed_at),
        }
        for att in attempt_rows
    ]

    rec_rows = db.execute(
        select(StudentRecommendation)
        .where(StudentRecommendation.student_id == student.id)
        .order_by(
            StudentRecommendation.rank_position.asc(),
            StudentRecommendation.specialization_code.asc(),
        )
    ).scalars().all()

    grades = [
        {
            "courseCode": g.course_code,
            "letterGrade": g.letter_grade,
            "gradePoints": float(round_dec(g.grade_points, 2)),
            "normalizedScore": float(round_dec(g.normalized_score, 2)),
            "source": g.source,
        }
        for g in grade_rows_sorted
    ]

    locked_test_scores = [
        {
            "specializationCode": s.specialization_code,
            "correctCount": s.correct_count,
            "totalQuestions": s.total_questions,
            "competencyScore": float(round_dec(s.competency_score, 2)),
        }
        for s in score_rows_sorted
    ]

    recommendations = []
    for r in rec_rows:
        spec_info = SPECIALIZATION_MAP.get(r.specialization_code)
        recommendations.append(
            {
                "specializationCode": r.specialization_code,
                "specializationName": spec_info.name if spec_info else r.specialization_code,
                "academicScore": float(round_dec(r.academic_score, 2)),
                "competencyScore": float(round_dec(r.competency_score, 2)),
                "suitabilityScore": float(round_dec(r.suitability_score, 2)),
                "rankPosition": r.rank_position,
                "reason": r.reason,
                "advice": r.advice,
                "trace": json.loads(r.trace_json),
            }
        )

    preference_comparison: dict[str, Any] | None = None
    pref_code = student.preferred_specialization_code
    if pref_code and pref_code in SPECIALIZATION_MAP and rec_rows:
        pref_row = next(
            (r for r in rec_rows if r.specialization_code == pref_code),
            None,
        )
        if pref_row is not None:
            top_row = rec_rows[0]
            gap_dec = round_dec(top_row.suitability_score - pref_row.suitability_score, 2)
            preference_comparison = {
                "preferredCode": pref_code,
                "preferredName": SPECIALIZATION_MAP[pref_code].name,
                "status": "SANGAT_SESUAI" if pref_row.rank_position == 1 else "EVALUASI_MINAT",
                "gapToTop": float(gap_dec),
            }

    return {
        "student": serialize_student_profile(student),
        "courses": [serialize_course_master(c) for c in active_courses],
        "activeQuestionCount": compute_test_packet_size(db),
        "grades": grades,
        "lockedTestScores": locked_test_scores,
        "testAttempts": test_attempts,
        "recommendations": recommendations,
        "preferenceComparison": preference_comparison,
    }
