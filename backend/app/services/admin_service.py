from collections import defaultdict
from collections.abc import Mapping
from datetime import timedelta
import io
import json
import math
import re
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from sqlalchemy import Select, delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import (
    admin_rate_limiter,
    generate_session_token,
    hash_password,
    hash_session_token,
    needs_rehash,
    utcnow_naive,
    verify_dummy,
    verify_password,
)
from app.db.models import (
    AdminAuditLog,
    AdminSession,
    AdminUser,
    Student,
    StudentGrade,
    StudentRecommendation,
    StudentSession,
    StudentTestAttempt,
    StudentTestItem,
    StudentTestScore,
)
from app.domain.curriculum import SPECIALIZATION_MAP, SPECIALIZATIONS
from app.domain.fuzzy import (
    FuzzySetDefinition,
    INPUT_FUZZY_SETS,
    OUTPUT_FUZZY_SETS,
    PROPOSAL_FUZZY_RULES,
    SUGENO_OUTPUT_CONSTANTS,
    compute_recommendations_from_track_scores,
    round_dec,
)
from app.domain.transcript_parser import safe_spreadsheet_text
from app.services.course_service import list_admin_courses, list_course_masters
from app.services.question_service import list_active_questions, list_admin_questions
from app.schemas.admin import (
    AdminProfilePatchRequest,
    AdminSimulatorRequest,
    AdminStudentCreateRequest,
    AdminStudentPatchRequest,
)
from app.services.auth_service import _to_iso_utc, get_me_payload

_NIM_PATTERN = re.compile(r"^[0-9]{8,20}$")
_VALID_WORKFLOW_STATUSES = {"NOT_STARTED", "GRADES_READY", "TESTING", "COMPLETED"}


def serialize_admin_profile(admin: AdminUser) -> dict[str, Any]:
    return {
        "id": admin.id,
        "email": admin.email,
        "fullName": admin.full_name,
        "isActive": bool(admin.is_active),
        "createdAt": _to_iso_utc(admin.created_at),
    }


def record_audit_log(
    db: Session,
    *,
    admin_user_id: int | None,
    action: str,
    target_type: str,
    target_id: str | None = None,
    detail: dict[str, Any] | None = None,
    ip_address: str | None = None,
) -> None:
    db.add(
        AdminAuditLog(
            admin_user_id=admin_user_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            detail_json=json.dumps(detail or {}, ensure_ascii=False),
            ip_address=ip_address,
        )
    )


def admin_login(
    db: Session,
    email: str,
    password: str,
    client_ip: str,
    user_agent: str | None,
) -> tuple[str, dict[str, Any]]:
    email_clean = email.strip().lower()
    if not email_clean or not password:
        raise AppError(400, "Email dan kata sandi wajib diisi.")

    if admin_rate_limiter.is_limited(client_ip, email_clean):
        raise AppError(
            429,
            "Terlalu banyak percobaan login admin gagal. Silakan tunggu beberapa menit lalu coba lagi.",
        )

    admin = db.execute(
        select(AdminUser).where(AdminUser.email == email_clean).limit(1)
    ).scalar_one_or_none()

    if admin is None:
        verify_dummy(password)
        admin_rate_limiter.record_failure(client_ip, email_clean)
        raise AppError(401, "Email atau kata sandi administrator tidak sesuai.")

    if not verify_password(admin.password_hash, password):
        admin_rate_limiter.record_failure(client_ip, email_clean)
        raise AppError(401, "Email atau kata sandi administrator tidak sesuai.")

    if not admin.is_active:
        raise AppError(403, "Akun administrator dinonaktifkan.")

    if needs_rehash(admin.password_hash):
        admin.password_hash = hash_password(password)

    admin_rate_limiter.reset(client_ip, email_clean)

    raw_token, token_hash = generate_session_token()
    expires_at = utcnow_naive() + timedelta(days=get_settings().session_ttl_days)
    ua_clean = (user_agent or "").strip()[:255] or None
    db.add(
        AdminSession(
            admin_user_id=admin.id,
            token_hash=token_hash,
            ip_address=client_ip,
            user_agent=ua_clean,
            expires_at=expires_at,
        )
    )
    record_audit_log(
        db,
        admin_user_id=admin.id,
        action="ADMIN_LOGIN",
        target_type="admin_user",
        target_id=str(admin.id),
        detail={"email": admin.email},
        ip_address=client_ip,
    )
    db.commit()
    db.refresh(admin)

    return raw_token, {"admin": serialize_admin_profile(admin)}


def admin_logout(db: Session, raw_token: str | None, client_ip: str) -> None:
    if not raw_token:
        return
    token_hash = hash_session_token(raw_token)
    session_row = db.execute(
        select(AdminSession)
        .where(
            AdminSession.token_hash == token_hash,
            AdminSession.revoked_at.is_(None),
        )
        .limit(1)
    ).scalar_one_or_none()
    if session_row is not None:
        session_row.revoked_at = utcnow_naive()
        record_audit_log(
            db,
            admin_user_id=session_row.admin_user_id,
            action="ADMIN_LOGOUT",
            target_type="admin_user",
            target_id=str(session_row.admin_user_id),
            detail={},
            ip_address=client_ip,
        )
        db.commit()


def update_admin_profile(
    db: Session,
    admin: AdminUser,
    body: AdminProfilePatchRequest,
    client_ip: str,
) -> dict[str, Any]:
    changed_name = False
    changed_password = False

    if body.fullName is not None:
        name_clean = re.sub(r"\s+", " ", body.fullName.strip())
        if len(name_clean) < 2 or len(name_clean) > 120:
            raise AppError(422, "Nama lengkap harus terdiri dari 2 hingga 120 karakter.")
        admin.full_name = name_clean
        changed_name = True

    if body.newPassword is not None:
        if not body.currentPassword:
            raise AppError(400, "Kata sandi saat ini wajib diisi untuk mengubah kata sandi.")
        if not verify_password(admin.password_hash, body.currentPassword):
            raise AppError(400, "Kata sandi saat ini tidak sesuai.")
        if len(body.newPassword) < 8 or len(body.newPassword) > 128:
            raise AppError(422, "Kata sandi baru harus terdiri dari 8 hingga 128 karakter.")
        admin.password_hash = hash_password(body.newPassword)
        changed_password = True
    elif body.currentPassword is not None and body.currentPassword.strip():
        raise AppError(422, "Kata sandi baru wajib diisi.")

    if not changed_name and not changed_password:
        raise AppError(400, "Tidak ada perubahan profil yang dikirim.")

    record_audit_log(
        db,
        admin_user_id=admin.id,
        action="ADMIN_PROFILE_UPDATE",
        target_type="admin_user",
        target_id=str(admin.id),
        detail={"changedName": changed_name, "changedPassword": changed_password},
        ip_address=client_ip,
    )
    db.commit()
    db.refresh(admin)
    return {"admin": serialize_admin_profile(admin)}


def _compute_preference_status(
    preferred_code: str | None,
    recs: list[StudentRecommendation],
) -> str | None:
    if not recs:
        return None
    if not preferred_code or preferred_code not in SPECIALIZATION_MAP:
        return "TANPA_PREFERENSI"
    pref_rec = next((r for r in recs if r.specialization_code == preferred_code), None)
    if pref_rec is None:
        return "TANPA_PREFERENSI"
    return "SANGAT_SESUAI" if pref_rec.rank_position == 1 else "EVALUASI_MINAT"


def _build_student_list_items(db: Session, students: list[Student]) -> list[dict[str, Any]]:
    if not students:
        return []

    student_ids = [s.id for s in students]

    grade_counts_rows = db.execute(
        select(StudentGrade.student_id, func.count(StudentGrade.id))
        .where(StudentGrade.student_id.in_(student_ids))
        .group_by(StudentGrade.student_id)
    ).all()
    grades_count_map = {sid: int(cnt) for sid, cnt in grade_counts_rows}

    rec_rows = db.execute(
        select(StudentRecommendation)
        .where(StudentRecommendation.student_id.in_(student_ids))
        .order_by(
            StudentRecommendation.student_id.asc(),
            StudentRecommendation.rank_position.asc(),
            StudentRecommendation.suitability_score.desc(),
            StudentRecommendation.competency_score.desc(),
            StudentRecommendation.academic_score.desc(),
            StudentRecommendation.specialization_code.asc(),
        )
    ).scalars().all()

    recs_by_student: dict[int, list[StudentRecommendation]] = defaultdict(list)
    for rec in rec_rows:
        recs_by_student[rec.student_id].append(rec)

    items: list[dict[str, Any]] = []
    for student in students:
        recs = recs_by_student.get(student.id, [])
        top_rec = recs[0] if recs else None
        top_code = top_rec.specialization_code if top_rec else None
        top_spec = SPECIALIZATION_MAP.get(top_code) if top_code else None
        top_name = top_spec.name if top_spec else top_code
        top_score = float(round_dec(top_rec.suitability_score, 2)) if top_rec else None
        pref_status = _compute_preference_status(student.preferred_specialization_code, recs)

        items.append(
            {
                "id": student.id,
                "nim": student.nim,
                "fullName": student.full_name,
                "prodi": student.prodi,
                "className": student.class_name,
                "angkatan": student.angkatan,
                "semester": student.semester,
                "workflowStatus": student.workflow_status,
                "testLocked": bool(student.test_locked),
                "testAttemptCount": int(student.test_attempt_count),
                "maxTestAttempts": 3,
                "preferredSpecializationCode": student.preferred_specialization_code,
                "topSpecializationCode": top_code,
                "topSpecializationName": top_name,
                "topSuitabilityScore": top_score,
                "preferenceStatus": pref_status,
                "gradesCount": grades_count_map.get(student.id, 0),
                "lastCalculatedAt": _to_iso_utc(student.last_calculated_at),
                "updatedAt": _to_iso_utc(student.updated_at),
            }
        )
    return items


def _apply_student_filters(
    stmt: Select[Any],
    *,
    search: str,
    status: str,
    prodi: str,
) -> Select[Any]:
    search_clean = search.strip()
    if search_clean:
        pattern = f"%{search_clean}%"
        stmt = stmt.where(
            or_(
                Student.nim.ilike(pattern),
                Student.full_name.ilike(pattern),
                Student.class_name.ilike(pattern),
            )
        )

    status_clean = status.strip().upper()
    if status_clean:
        if status_clean not in _VALID_WORKFLOW_STATUSES:
            raise AppError(422, f"Filter status tidak valid: {status}")
        stmt = stmt.where(Student.workflow_status == status_clean)

    prodi_clean = prodi.strip()
    if prodi_clean:
        stmt = stmt.where(Student.prodi == prodi_clean)

    return stmt


def list_students(
    db: Session,
    *,
    search: str = "",
    status: str = "",
    prodi: str = "",
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    count_stmt = _apply_student_filters(
        select(func.count(Student.id)),
        search=search,
        status=status,
        prodi=prodi,
    )
    total = int(db.execute(count_stmt).scalar_one())
    total_pages = max(1, math.ceil(total / page_size))

    data_stmt = _apply_student_filters(
        select(Student),
        search=search,
        status=status,
        prodi=prodi,
    )
    students = db.execute(
        data_stmt.order_by(Student.updated_at.desc(), Student.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).scalars().all()

    return {
        "items": _build_student_list_items(db, list(students)),
        "total": total,
        "page": page,
        "pageSize": page_size,
        "totalPages": total_pages,
    }


def _validate_student_fields(
    *,
    full_name: str,
    prodi: str,
    class_name: str | None,
    angkatan: int,
    semester: int,
) -> tuple[str, str, str | None, int, int]:
    name_clean = re.sub(r"\s+", " ", full_name.strip())
    if len(name_clean) < 2 or len(name_clean) > 120:
        raise AppError(422, "Nama lengkap harus terdiri dari 2 hingga 120 karakter.")

    prodi_clean = re.sub(r"\s+", " ", prodi.strip())
    if len(prodi_clean) < 2 or len(prodi_clean) > 80:
        raise AppError(422, "Program studi harus terdiri dari 2 hingga 80 karakter.")

    class_clean = (
        re.sub(r"\s+", " ", class_name.strip()) if class_name and class_name.strip() else None
    )
    if class_clean is not None and len(class_clean) > 40:
        raise AppError(422, "Nama kelas maksimal 40 karakter.")

    if angkatan < 2015 or angkatan > 2035:
        raise AppError(422, "Angkatan harus berada dalam rentang 2015 hingga 2035.")

    if semester < 1 or semester > 14:
        raise AppError(422, "Semester harus berada dalam rentang 1 hingga 14.")

    return name_clean, prodi_clean, class_clean, angkatan, semester


def create_student(
    db: Session,
    admin: AdminUser,
    body: AdminStudentCreateRequest,
    client_ip: str,
) -> dict[str, Any]:
    nim_clean = body.nim.strip()
    if not _NIM_PATTERN.fullmatch(nim_clean):
        raise AppError(422, "NIM harus terdiri dari 8 hingga 20 digit angka.")

    if len(body.password) < 8 or len(body.password) > 128:
        raise AppError(422, "Kata sandi harus terdiri dari 8 hingga 128 karakter.")

    name_clean, prodi_clean, class_clean, angkatan, semester = _validate_student_fields(
        full_name=body.fullName,
        prodi=body.prodi,
        class_name=body.className,
        angkatan=body.angkatan,
        semester=body.semester,
    )

    existing = db.execute(
        select(Student.id).where(Student.nim == nim_clean).limit(1)
    ).scalar_one_or_none()
    if existing is not None:
        raise AppError(409, "NIM tersebut sudah terdaftar.")

    student = Student(
        nim=nim_clean,
        full_name=name_clean,
        prodi=prodi_clean,
        class_name=class_clean,
        angkatan=angkatan,
        semester=semester,
        password_hash=hash_password(body.password),
    )
    db.add(student)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(409, "NIM tersebut sudah terdaftar.") from exc

    record_audit_log(
        db,
        admin_user_id=admin.id,
        action="ADMIN_STUDENT_CREATE",
        target_type="student",
        target_id=str(student.id),
        detail={"nim": student.nim, "fullName": student.full_name, "prodi": student.prodi},
        ip_address=client_ip,
    )
    db.commit()
    db.refresh(student)

    return {"student": _build_student_list_items(db, [student])[0]}


def update_student(
    db: Session,
    admin: AdminUser,
    student_id: int,
    body: AdminStudentPatchRequest,
    client_ip: str,
) -> dict[str, Any]:
    student = db.execute(
        select(Student).where(Student.id == student_id).limit(1)
    ).scalar_one_or_none()
    if student is None:
        raise AppError(404, "Data mahasiswa tidak ditemukan.")

    fields_set = body.model_fields_set
    if not fields_set:
        raise AppError(400, "Tidak ada data mahasiswa yang diubah.")

    next_name = body.fullName if body.fullName is not None else student.full_name
    next_prodi = body.prodi if body.prodi is not None else student.prodi
    next_class = body.className if "className" in fields_set else student.class_name
    next_angkatan = body.angkatan if body.angkatan is not None else student.angkatan
    next_semester = body.semester if body.semester is not None else student.semester

    name_clean, prodi_clean, class_clean, angkatan, semester = _validate_student_fields(
        full_name=next_name,
        prodi=next_prodi,
        class_name=next_class,
        angkatan=next_angkatan,
        semester=next_semester,
    )

    student.full_name = name_clean
    student.prodi = prodi_clean
    student.class_name = class_clean
    student.angkatan = angkatan
    student.semester = semester

    record_audit_log(
        db,
        admin_user_id=admin.id,
        action="ADMIN_STUDENT_UPDATE",
        target_type="student",
        target_id=str(student.id),
        detail={
            "nim": student.nim,
            "fullName": student.full_name,
            "prodi": student.prodi,
            "className": student.class_name,
            "angkatan": student.angkatan,
            "semester": student.semester,
        },
        ip_address=client_ip,
    )
    db.commit()
    db.refresh(student)

    return {"student": _build_student_list_items(db, [student])[0]}


def reset_student_password(
    db: Session,
    admin: AdminUser,
    student_id: int,
    new_password: str,
    client_ip: str,
) -> dict[str, Any]:
    if len(new_password) < 8 or len(new_password) > 128:
        raise AppError(422, "Kata sandi baru harus terdiri dari 8 hingga 128 karakter.")

    student = db.execute(
        select(Student).where(Student.id == student_id).limit(1)
    ).scalar_one_or_none()
    if student is None:
        raise AppError(404, "Data mahasiswa tidak ditemukan.")

    student.password_hash = hash_password(new_password)
    now = utcnow_naive()
    revoke_result = db.execute(
        update(StudentSession)
        .where(
            StudentSession.student_id == student.id,
            StudentSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    revoked_count = int(revoke_result.rowcount or 0)

    record_audit_log(
        db,
        admin_user_id=admin.id,
        action="ADMIN_STUDENT_RESET_PASSWORD",
        target_type="student",
        target_id=str(student.id),
        detail={"nim": student.nim, "revokedSessions": revoked_count},
        ip_address=client_ip,
    )
    db.commit()

    return {"reset": True, "nim": student.nim}


def reset_student_test(
    db: Session,
    admin: AdminUser,
    student_id: int,
    client_ip: str,
) -> dict[str, Any]:
    student = db.execute(
        select(Student).where(Student.id == student_id).limit(1)
    ).scalar_one_or_none()
    if student is None:
        raise AppError(404, "Data mahasiswa tidak ditemukan.")

    db.execute(delete(StudentTestItem).where(StudentTestItem.student_id == student.id))
    db.execute(delete(StudentTestAttempt).where(StudentTestAttempt.student_id == student.id))
    db.execute(delete(StudentTestScore).where(StudentTestScore.student_id == student.id))
    db.execute(
        delete(StudentRecommendation).where(StudentRecommendation.student_id == student.id)
    )

    active_codes = {c.code for c in list_course_masters(db)}
    grade_codes = set(
        db.execute(
            select(StudentGrade.course_code).where(StudentGrade.student_id == student.id)
        ).scalars().all()
    )
    has_all_grades = len(active_codes) > 0 and len(grade_codes & active_codes) >= len(active_codes)

    student.test_locked = False
    student.test_attempt_count = 0
    student.test_started_at = None
    student.test_completed_at = None
    student.last_calculated_at = None
    student.workflow_status = "GRADES_READY" if has_all_grades else "NOT_STARTED"

    record_audit_log(
        db,
        admin_user_id=admin.id,
        action="ADMIN_STUDENT_RESET_TEST",
        target_type="student",
        target_id=str(student.id),
        detail={"nim": student.nim, "workflowStatus": student.workflow_status},
        ip_address=client_ip,
    )
    db.commit()
    db.refresh(student)

    return {"student": _build_student_list_items(db, [student])[0]}


def delete_student(
    db: Session,
    admin: AdminUser,
    student_id: int,
    client_ip: str,
) -> dict[str, Any]:
    student = db.execute(
        select(Student).where(Student.id == student_id).limit(1)
    ).scalar_one_or_none()
    if student is None:
        raise AppError(404, "Data mahasiswa tidak ditemukan.")

    nim = student.nim
    full_name = student.full_name
    db.delete(student)

    record_audit_log(
        db,
        admin_user_id=admin.id,
        action="ADMIN_STUDENT_DELETE",
        target_type="student",
        target_id=str(student_id),
        detail={"nim": nim, "fullName": full_name},
        ip_address=client_ip,
    )
    db.commit()

    return {"deleted": True, "id": student_id, "nim": nim}


def get_student_assessment(db: Session, student_id: int) -> dict[str, Any]:
    student = db.execute(
        select(Student).where(Student.id == student_id).limit(1)
    ).scalar_one_or_none()
    if student is None:
        raise AppError(404, "Data mahasiswa tidak ditemukan.")

    me_payload = get_me_payload(db, student)
    course_meta_by_code = {c["code"].upper(): c for c in me_payload.get("courses", [])}
    enriched_grades = []
    for g in me_payload["grades"]:
        meta = course_meta_by_code.get(g["courseCode"].upper())
        enriched_grades.append(
            {
                **g,
                "courseNo": meta["no"] if meta else None,
                "courseName": meta["name"] if meta else g["courseCode"],
                "semester": meta["semester"] if meta else None,
                "credits": meta["credits"] if meta else None,
            }
        )

    test_item_rows = db.execute(
        select(StudentTestItem)
        .where(StudentTestItem.student_id == student.id)
        .order_by(StudentTestItem.order_no.asc())
    ).scalars().all()

    test_items = [
        {
            "orderNo": it.order_no,
            "questionCode": it.question_code,
            "specializationCode": it.specialization_code,
            "isCorrect": it.is_correct,
            "answeredAt": _to_iso_utc(it.answered_at),
        }
        for it in test_item_rows
    ]

    return {
        "student": {**me_payload["student"], "id": student.id},
        "grades": enriched_grades,
        "testItems": test_items,
        "lockedTestScores": me_payload["lockedTestScores"],
        "testAttempts": me_payload["testAttempts"],
        "recommendations": me_payload["recommendations"],
        "preferenceComparison": me_payload["preferenceComparison"],
    }


def get_dashboard_summary(db: Session) -> dict[str, Any]:
    all_students = db.execute(select(Student)).scalars().all()
    total_students = len(all_students)
    tekom_students = sum(1 for s in all_students if s.prodi == "Teknik Komputer")
    completed_count = sum(1 for s in all_students if s.workflow_status == "COMPLETED")
    in_progress_count = sum(
        1 for s in all_students if s.workflow_status in ("GRADES_READY", "TESTING")
    )
    not_started_count = sum(1 for s in all_students if s.workflow_status == "NOT_STARTED")

    rec_rows = db.execute(
        select(StudentRecommendation).order_by(
            StudentRecommendation.student_id.asc(),
            StudentRecommendation.rank_position.asc(),
            StudentRecommendation.suitability_score.desc(),
            StudentRecommendation.competency_score.desc(),
            StudentRecommendation.academic_score.desc(),
            StudentRecommendation.specialization_code.asc(),
        )
    ).scalars().all()

    recs_by_student: dict[int, list[StudentRecommendation]] = defaultdict(list)
    for rec in rec_rows:
        recs_by_student[rec.student_id].append(rec)

    students_by_id = {s.id: s for s in all_students}
    top_counts: dict[str, int] = {spec.code: 0 for spec in SPECIALIZATIONS}
    sangat_sesuai = 0
    evaluasi_minat = 0
    tanpa_preferensi = 0

    completed_with_recs = 0
    for sid, recs in recs_by_student.items():
        student = students_by_id.get(sid)
        if student is None or not recs:
            continue
        completed_with_recs += 1
        top_code = recs[0].specialization_code
        if top_code in top_counts:
            top_counts[top_code] += 1

        pref_status = _compute_preference_status(student.preferred_specialization_code, recs)
        if pref_status == "SANGAT_SESUAI":
            sangat_sesuai += 1
        elif pref_status == "EVALUASI_MINAT":
            evaluasi_minat += 1
        else:
            tanpa_preferensi += 1

    top_distribution = []
    for spec in SPECIALIZATIONS:
        cnt = top_counts[spec.code]
        pct = round((cnt / completed_with_recs) * 100, 1) if completed_with_recs > 0 else 0.0
        top_distribution.append(
            {
                "code": spec.code,
                "name": spec.name,
                "count": cnt,
                "percentage": pct,
            }
        )

    recent_students = db.execute(
        select(Student)
        .where(
            or_(
                Student.workflow_status == "COMPLETED",
                Student.last_calculated_at.is_not(None),
            )
        )
        .order_by(Student.last_calculated_at.desc(), Student.id.desc())
        .limit(8)
    ).scalars().all()

    return {
        "summary": {
            "totalStudents": total_students,
            "tekomStudents": tekom_students,
            "completedCount": completed_count,
            "inProgressCount": in_progress_count,
            "notStartedCount": not_started_count,
            "totalCourses": len(list_course_masters(db)),
            "totalQuestions": len(list_active_questions(db)),
            "totalRules": len(PROPOSAL_FUZZY_RULES),
        },
        "topDistribution": top_distribution,
        "preferenceStats": {
            "sangatSesuai": sangat_sesuai,
            "evaluasiMinat": evaluasi_minat,
            "tanpaPreferensi": tanpa_preferensi,
        },
        "recentAssessments": _build_student_list_items(db, list(recent_students)),
    }


def export_students_xlsx(
    db: Session,
    *,
    search: str = "",
    status: str = "",
    prodi: str = "",
) -> bytes:
    data_stmt = _apply_student_filters(
        select(Student),
        search=search,
        status=status,
        prodi=prodi,
    )
    students = db.execute(data_stmt.order_by(Student.nim.asc(), Student.id.asc())).scalars().all()
    items = _build_student_list_items(db, list(students))

    wb = Workbook()
    wb.properties.creator = "SI-PINAT v2 Admin"
    wb.properties.title = "Rekap Asesmen Peminatan SI-PINAT v2"

    sheet = wb.active
    sheet.title = "Rekap Asesmen"
    sheet.freeze_panes = "A2"

    headers = [
        "No",
        "NIM",
        "Nama Lengkap",
        "Program Studi",
        "Kelas",
        "Angkatan",
        "Semester",
        "Status Workflow",
        "Tes Terkunci",
        "Jumlah Nilai MK",
        "Peminatan Awal",
        "Rekomendasi Utama",
        "Nama Peminatan Utama",
        "Skor Kesesuaian (%)",
        "Status Preferensi",
        "Terakhir Dihitung",
    ]
    sheet.append(headers)
    sheet.row_dimensions[1].height = 24

    header_fill = PatternFill(fill_type="solid", start_color="011E60", end_color="011E60")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    header_align = Alignment(vertical="center", horizontal="center")
    thin_side = Side(style="thin", color="CBD5E1")
    gold_side = Side(style="medium", color="F7B700")
    header_border = Border(top=thin_side, bottom=gold_side, left=thin_side, right=thin_side)

    for col_idx in range(1, len(headers) + 1):
        cell = sheet.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = header_align
        cell.border = header_border

    body_font = Font(name="Calibri", size=10.5, color="0F172A")
    cell_side = Side(style="thin", color="E2E8F0")
    cell_border = Border(top=cell_side, bottom=cell_side, left=cell_side, right=cell_side)
    zebra_fills = (
        PatternFill(fill_type="solid", start_color="FFFFFF", end_color="FFFFFF"),
        PatternFill(fill_type="solid", start_color="F2F1EF", end_color="F2F1EF"),
    )

    for idx, item in enumerate(items, start=1):
        row_num = idx + 1
        row_values = [
            idx,
            safe_spreadsheet_text(item["nim"]),
            safe_spreadsheet_text(item["fullName"]),
            safe_spreadsheet_text(item["prodi"]),
            safe_spreadsheet_text(item["className"] or "-"),
            item["angkatan"],
            item["semester"],
            safe_spreadsheet_text(item["workflowStatus"]),
            "Ya" if item["testLocked"] else "Belum",
            item["gradesCount"],
            safe_spreadsheet_text(item["preferredSpecializationCode"] or "-"),
            safe_spreadsheet_text(item["topSpecializationCode"] or "-"),
            safe_spreadsheet_text(item["topSpecializationName"] or "-"),
            item["topSuitabilityScore"] if item["topSuitabilityScore"] is not None else "-",
            safe_spreadsheet_text(item["preferenceStatus"] or "-"),
            safe_spreadsheet_text(item["lastCalculatedAt"] or "-"),
        ]
        sheet.append(row_values)
        sheet.row_dimensions[row_num].height = 20
        fill = zebra_fills[(idx - 1) % 2]
        for col_idx in range(1, len(headers) + 1):
            cell = sheet.cell(row=row_num, column=col_idx)
            cell.fill = fill
            cell.font = body_font
            cell.border = cell_border
            cell.alignment = Alignment(
                vertical="center",
                horizontal="left" if col_idx in (3, 4, 13) else "center",
            )

    col_widths = [6, 16, 28, 24, 12, 10, 10, 16, 13, 15, 15, 18, 28, 19, 18, 24]
    for col_idx, width in enumerate(col_widths, start=1):
        col_letter = sheet.cell(row=1, column=col_idx).column_letter
        sheet.column_dimensions[col_letter].width = width

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _serialize_fuzzy_sets(fuzzy_sets: Mapping[Any, FuzzySetDefinition]) -> list[dict[str, Any]]:
    return [
        {
            "code": fs.code,
            "labelId": fs.label_id,
            "shape": fs.shape,
            "points": [float(p) for p in fs.points],
        }
        for fs in fuzzy_sets.values()
    ]


def get_reference_data(db: Session) -> dict[str, Any]:
    return {
        "specializations": [
            {
                "code": s.code,
                "name": s.name,
                "shortName": s.short_name,
                "tagline": s.tagline,
            }
            for s in SPECIALIZATIONS
        ],
        "courses": list_admin_courses(db),
        "questions": list_admin_questions(db),
        "fuzzySets": _serialize_fuzzy_sets(INPUT_FUZZY_SETS),
        "outputFuzzySets": _serialize_fuzzy_sets(OUTPUT_FUZZY_SETS),
        "fuzzyRules": [
            {
                "code": r.code,
                "academic": r.academic,
                "competency": r.competency,
                "output": r.output,
                "consequentZ": float(SUGENO_OUTPUT_CONSTANTS[r.output]),
                "description": r.description,
            }
            for r in PROPOSAL_FUZZY_RULES
        ],
    }


def run_simulator(body: AdminSimulatorRequest) -> dict[str, Any]:
    expected_codes = {spec.code for spec in SPECIALIZATIONS}
    seen_codes: set[str] = set()
    academic_scores: dict[str, float] = {}
    competency_scores: dict[str, float] = {}

    for track in body.tracks:
        if track.specializationCode in seen_codes:
            raise AppError(422, f"Duplikat jalur peminatan: {track.specializationCode}.")
        if track.academicScore < 0 or track.academicScore > 100:
            raise AppError(
                422,
                f"Skor akademik {track.specializationCode} harus berada dalam rentang 0 hingga 100.",
            )
        if track.competencyScore < 0 or track.competencyScore > 100:
            raise AppError(
                422,
                f"Skor kompetensi {track.specializationCode} harus berada dalam rentang 0 hingga 100.",
            )
        seen_codes.add(track.specializationCode)
        academic_scores[track.specializationCode] = track.academicScore
        competency_scores[track.specializationCode] = track.competencyScore

    if seen_codes != expected_codes:
        raise AppError(
            422,
            "Simulasi wajib menyertakan ketiga jalur peminatan (ES-01, SC-02, JDF-03).",
        )

    calc = compute_recommendations_from_track_scores(
        academic_scores,
        competency_scores,
        body.preferredCode,
    )

    recommendations = [
        {
            "specializationCode": r["specializationCode"],
            "specializationName": r["specializationName"],
            "academicScore": r["academicScore"],
            "competencyScore": r["competencyScore"],
            "suitabilityScore": r["suitabilityScore"],
            "rankPosition": r["rankPosition"],
            "reason": r["reason"],
            "advice": r["advice"],
            "trace": r["trace"],
        }
        for r in calc["recommendations"]
    ]

    return {
        "recommendations": recommendations,
        "topCodes": calc["topCodes"],
        "hasTie": calc["hasTie"],
        "preferenceStatus": calc["preferenceStatus"],
        "gapToTop": calc["gapToTop"],
    }


def list_audit_logs(db: Session, limit: int = 100) -> dict[str, Any]:
    rows = db.execute(
        select(AdminAuditLog, AdminUser.email, AdminUser.full_name)
        .outerjoin(AdminUser, AdminAuditLog.admin_user_id == AdminUser.id)
        .order_by(AdminAuditLog.created_at.desc(), AdminAuditLog.id.desc())
        .limit(limit)
    ).all()

    items: list[dict[str, Any]] = []
    for log_row, admin_email, admin_name in rows:
        try:
            detail = json.loads(log_row.detail_json) if log_row.detail_json else {}
            if not isinstance(detail, dict):
                detail = {}
        except (ValueError, TypeError):
            detail = {}

        items.append(
            {
                "id": log_row.id,
                "adminEmail": admin_email,
                "adminName": admin_name,
                "action": log_row.action,
                "targetType": log_row.target_type,
                "targetId": log_row.target_id,
                "detail": detail,
                "ipAddress": log_row.ip_address,
                "createdAt": _to_iso_utc(log_row.created_at),
            }
        )

    return {"items": items}
