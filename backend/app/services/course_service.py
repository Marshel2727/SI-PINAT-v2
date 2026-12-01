from collections.abc import Sequence
from decimal import Decimal
import hashlib
import json
import re
import threading
import time
from typing import Any

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.cli.seed import seed_courses
from app.core.errors import AppError
from app.core.security import utcnow_naive
from app.db.models import (
    AdminAuditLog,
    AdminUser,
    Course,
    Student,
    StudentGrade,
    StudentRecommendation,
    StudentTestScore,
)
from app.domain.curriculum import CourseMaster, SPECIALIZATION_MAP
from app.domain.fuzzy import compute_full_recommendations, round_dec
from app.schemas.admin import (
    AdminCourseCreateRequest,
    AdminCourseUpdateRequest,
    AdminCourseWeightsBulkRequest,
)

_COURSE_CODE_RE = re.compile(r"^[A-Z0-9][A-Z0-9._-]{2,19}$")
_COURSE_CACHE_TTL_SECONDS = 300.0
_course_cache_lock = threading.RLock()
_course_cache: dict[
    int, tuple[float, tuple[CourseMaster, ...], list[dict[str, Any]], str]
] = {}


def invalidate_course_cache() -> None:
    """Clear in-memory course catalog cache after course mutations or resets."""
    with _course_cache_lock:
        _course_cache.clear()


def ensure_courses_seeded(db: Session) -> None:
    """Seed default courses if the courses table is currently empty."""
    count = int(db.execute(select(func.count(Course.id))).scalar_one())
    if count == 0:
        seed_courses(db)
        invalidate_course_cache()


def _row_to_course_master(row: Course) -> CourseMaster:
    try:
        raw_aliases = json.loads(row.aliases_json or "[]")
        aliases = tuple(str(a).strip().upper() for a in raw_aliases if str(a).strip())
    except (json.JSONDecodeError, TypeError):
        aliases = ()

    return CourseMaster(
        no=row.no,
        code=row.code,
        name=row.name,
        semester=row.semester,
        credits=row.credits,
        weights={
            "ES-01": Decimal(row.weight_es),
            "SC-02": Decimal(row.weight_sc),
            "JDF-03": Decimal(row.weight_jdf),
        },
        aliases=aliases,
    )


def _load_course_cache_entry(
    db: Session,
) -> tuple[tuple[CourseMaster, ...], list[dict[str, Any]], str]:
    bind_key = id(db.get_bind())
    now = time.monotonic()
    with _course_cache_lock:
        cached = _course_cache.get(bind_key)
        if cached is not None and now < cached[0]:
            return cached[1], cached[2], cached[3]

    ensure_courses_seeded(db)
    rows = db.execute(
        select(Course).order_by(Course.semester.asc(), Course.no.asc(), Course.id.asc())
    ).scalars().all()
    masters = tuple(_row_to_course_master(r) for r in rows)
    serialized = [serialize_course_master(m) for m in masters]
    digest = hashlib.sha256(
        json.dumps(serialized, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()[:16]
    etag = f'"{digest}"'

    with _course_cache_lock:
        _course_cache[bind_key] = (
            time.monotonic() + _COURSE_CACHE_TTL_SECONDS,
            masters,
            serialized,
            etag,
        )

    return masters, serialized, etag


def list_course_masters(db: Session) -> list[CourseMaster]:
    """Return active courses ordered by semester, display number, and id."""
    masters, _serialized, _etag = _load_course_cache_entry(db)
    return list(masters)


def get_cached_public_courses(db: Session) -> tuple[list[dict[str, Any]], str]:
    """Return cached serialized public courses along with a deterministic ETag."""
    _masters, serialized, etag = _load_course_cache_entry(db)
    return list(serialized), etag


def build_course_lookup(courses: Sequence[CourseMaster]) -> dict[str, CourseMaster]:
    """Build case-insensitive lookup table from active courses and their aliases."""
    lookup: dict[str, CourseMaster] = {}
    for course in courses:
        lookup[course.code.upper()] = course
        for alias in course.aliases:
            lookup[alias.upper()] = course
    return lookup


def serialize_course_master(course: CourseMaster) -> dict[str, Any]:
    return {
        "no": course.no,
        "code": course.code,
        "name": course.name,
        "semester": course.semester,
        "credits": course.credits,
        "weights": {k: float(v) for k, v in course.weights.items()},
        "aliases": list(course.aliases),
    }


def serialize_course_row(row: Course, grades_count: int = 0) -> dict[str, Any]:
    try:
        raw_aliases = json.loads(row.aliases_json or "[]")
        aliases = [str(a).strip().upper() for a in raw_aliases if str(a).strip()]
    except (json.JSONDecodeError, TypeError):
        aliases = []

    return {
        "id": row.id,
        "no": row.no,
        "code": row.code,
        "name": row.name,
        "semester": row.semester,
        "credits": row.credits,
        "weights": {
            "ES-01": float(row.weight_es),
            "SC-02": float(row.weight_sc),
            "JDF-03": float(row.weight_jdf),
        },
        "aliases": aliases,
        "gradesCount": int(grades_count),
    }


def _record_course_audit(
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
            target_type="course",
            target_id=target_id,
            detail_json=json.dumps(detail, ensure_ascii=False),
            ip_address=client_ip,
        )
    )


def _normalize_code(raw: str) -> str:
    cleaned = raw.strip().upper()
    if not _COURSE_CODE_RE.match(cleaned):
        raise AppError(
            422,
            "Kode mata kuliah harus 3–20 karakter huruf besar, angka, titik, garis bawah, atau tanda hubung.",
        )
    return cleaned


def _normalize_name(raw: str) -> str:
    cleaned = raw.strip()
    if len(cleaned) < 2 or len(cleaned) > 160:
        raise AppError(422, "Nama mata kuliah wajib diisi (2–160 karakter).")
    return cleaned


def _normalize_semester(val: int) -> int:
    if val < 1 or val > 4:
        raise AppError(422, "Semester harus berada antara 1 hingga 4.")
    return int(val)


def _normalize_credits(val: int) -> int:
    if val < 1 or val > 6:
        raise AppError(422, "Jumlah SKS harus berada antara 1 hingga 6.")
    return int(val)


def _normalize_weight(val: float, label: str) -> Decimal:
    dec = round_dec(val, 2)
    if dec < Decimal("0") or dec > Decimal("1"):
        raise AppError(422, f"Bobot {label} harus berada dalam rentang 0.0 hingga 1.0.")
    return dec


def _normalize_aliases(raw_aliases: Sequence[str] | None, own_code: str) -> list[str]:
    if not raw_aliases:
        return []
    seen: set[str] = set()
    cleaned: list[str] = []
    for item in raw_aliases:
        code = str(item).strip().upper()
        if not code or code == own_code:
            continue
        if not _COURSE_CODE_RE.match(code):
            raise AppError(422, f"Alias kode mata kuliah tidak valid: {item}.")
        if code not in seen:
            seen.add(code)
            cleaned.append(code)
    return cleaned


def _ensure_unique_code_and_aliases(
    db: Session,
    *,
    code: str,
    aliases: list[str],
    exclude_id: int | None = None,
) -> None:
    rows = db.execute(select(Course)).scalars().all()
    candidate_tokens = {code, *aliases}
    for row in rows:
        if exclude_id is not None and row.id == exclude_id:
            continue
        if row.code.upper() in candidate_tokens:
            raise AppError(409, f"Kode mata kuliah {row.code} sudah terdaftar.")
        try:
            existing_aliases = {
                str(a).strip().upper()
                for a in json.loads(row.aliases_json or "[]")
                if str(a).strip()
            }
        except (json.JSONDecodeError, TypeError):
            existing_aliases = set()
        overlap = existing_aliases & candidate_tokens
        if overlap:
            raise AppError(
                409,
                f"Kode/alias {', '.join(sorted(overlap))} bentrok dengan mata kuliah {row.code}.",
            )


def _ensure_all_tracks_have_weight_values(
    weight_tuples: Sequence[tuple[Decimal, Decimal, Decimal]],
) -> None:
    if not weight_tuples:
        raise AppError(422, "Minimal harus ada 1 mata kuliah dalam kurikulum.")
    totals = {
        "ES-01": sum((w[0] for w in weight_tuples), Decimal("0")),
        "SC-02": sum((w[1] for w in weight_tuples), Decimal("0")),
        "JDF-03": sum((w[2] for w in weight_tuples), Decimal("0")),
    }
    empty_tracks = [
        f"{SPECIALIZATION_MAP[code].name} ({code})"
        for code, total in totals.items()
        if total <= Decimal("0")
    ]
    if empty_tracks:
        raise AppError(
            422,
            f"Setiap peminatan wajib memiliki minimal 1 MK berbobot > 0. Jalur tanpa bobot: {', '.join(empty_tracks)}.",
        )


def _ensure_all_tracks_have_weight(rows: Sequence[Course]) -> None:
    _ensure_all_tracks_have_weight_values(
        [(Decimal(r.weight_es), Decimal(r.weight_sc), Decimal(r.weight_jdf)) for r in rows]
    )


def list_admin_courses(db: Session) -> list[dict[str, Any]]:
    ensure_courses_seeded(db)
    rows = db.execute(
        select(Course).order_by(Course.semester.asc(), Course.no.asc(), Course.id.asc())
    ).scalars().all()

    grade_counts_rows = db.execute(
        select(StudentGrade.course_code, func.count(StudentGrade.id)).group_by(
            StudentGrade.course_code
        )
    ).all()
    counts_by_code = {str(code).upper(): int(cnt) for code, cnt in grade_counts_rows}

    return [
        serialize_course_row(row, grades_count=counts_by_code.get(row.code.upper(), 0))
        for row in rows
    ]


def create_course(
    db: Session,
    admin: AdminUser,
    body: AdminCourseCreateRequest,
    client_ip: str,
) -> dict[str, Any]:
    ensure_courses_seeded(db)
    code = _normalize_code(body.code)
    name = _normalize_name(body.name)
    semester = _normalize_semester(body.semester)
    credits = _normalize_credits(body.credits)
    w_es = _normalize_weight(body.weightEs, "ES-01")
    w_sc = _normalize_weight(body.weightSc, "SC-02")
    w_jdf = _normalize_weight(body.weightJdf, "JDF-03")
    aliases = _normalize_aliases(body.aliases, code)

    _ensure_unique_code_and_aliases(db, code=code, aliases=aliases)

    if body.no is not None:
        if body.no < 1:
            raise AppError(422, "Nomor urut mata kuliah minimal 1.")
        course_no = int(body.no)
    else:
        max_no = db.execute(select(func.max(Course.no))).scalar_one()
        course_no = int(max_no or 0) + 1

    course = Course(
        no=course_no,
        code=code,
        name=name,
        semester=semester,
        credits=credits,
        weight_es=w_es,
        weight_sc=w_sc,
        weight_jdf=w_jdf,
        aliases_json=json.dumps(aliases),
    )
    db.add(course)
    db.flush()

    _record_course_audit(
        db,
        admin_user_id=admin.id,
        action="ADMIN_COURSE_CREATE",
        target_id=str(course.id),
        detail={
            "code": course.code,
            "name": course.name,
            "semester": course.semester,
            "credits": course.credits,
            "weights": {
                "ES-01": float(w_es),
                "SC-02": float(w_sc),
                "JDF-03": float(w_jdf),
            },
        },
        client_ip=client_ip,
    )
    db.commit()
    invalidate_course_cache()
    db.refresh(course)
    return {"course": serialize_course_row(course, grades_count=0)}


def update_course(
    db: Session,
    admin: AdminUser,
    course_id: int,
    body: AdminCourseUpdateRequest,
    client_ip: str,
) -> dict[str, Any]:
    ensure_courses_seeded(db)
    course = db.execute(select(Course).where(Course.id == course_id).limit(1)).scalar_one_or_none()
    if course is None:
        raise AppError(404, "Mata kuliah tidak ditemukan.")

    old_code = course.code
    next_code = _normalize_code(body.code) if body.code is not None else course.code
    next_name = _normalize_name(body.name) if body.name is not None else course.name
    next_semester = _normalize_semester(body.semester) if body.semester is not None else course.semester
    next_credits = _normalize_credits(body.credits) if body.credits is not None else course.credits
    next_es = _normalize_weight(body.weightEs, "ES-01") if body.weightEs is not None else Decimal(course.weight_es)
    next_sc = _normalize_weight(body.weightSc, "SC-02") if body.weightSc is not None else Decimal(course.weight_sc)
    next_jdf = _normalize_weight(body.weightJdf, "JDF-03") if body.weightJdf is not None else Decimal(course.weight_jdf)

    if body.no is not None:
        if body.no < 1:
            raise AppError(422, "Nomor urut mata kuliah minimal 1.")
        next_no = int(body.no)
    else:
        next_no = course.no

    if body.aliases is not None:
        next_aliases = _normalize_aliases(body.aliases, next_code)
    else:
        try:
            existing_aliases = json.loads(course.aliases_json or "[]")
        except (json.JSONDecodeError, TypeError):
            existing_aliases = []
        next_aliases = _normalize_aliases(existing_aliases, next_code)

    _ensure_unique_code_and_aliases(db, code=next_code, aliases=next_aliases, exclude_id=course.id)

    all_rows = db.execute(select(Course)).scalars().all()
    simulated_weights = [
        (next_es, next_sc, next_jdf)
        if r.id == course.id
        else (Decimal(r.weight_es), Decimal(r.weight_sc), Decimal(r.weight_jdf))
        for r in all_rows
    ]
    _ensure_all_tracks_have_weight_values(simulated_weights)

    course.no = next_no
    course.code = next_code
    course.name = next_name
    course.semester = next_semester
    course.credits = next_credits
    course.weight_es = next_es
    course.weight_sc = next_sc
    course.weight_jdf = next_jdf
    course.aliases_json = json.dumps(next_aliases)

    if next_code != old_code:
        db.execute(
            update(StudentGrade)
            .where(StudentGrade.course_code == old_code)
            .values(course_code=next_code)
        )

    db.flush()

    grades_count = int(
        db.execute(
            select(func.count(StudentGrade.id)).where(StudentGrade.course_code == next_code)
        ).scalar_one()
    )

    _record_course_audit(
        db,
        admin_user_id=admin.id,
        action="ADMIN_COURSE_UPDATE",
        target_id=str(course.id),
        detail={
            "oldCode": old_code,
            "code": next_code,
            "name": next_name,
            "semester": next_semester,
            "credits": next_credits,
            "weights": {
                "ES-01": float(next_es),
                "SC-02": float(next_sc),
                "JDF-03": float(next_jdf),
            },
        },
        client_ip=client_ip,
    )
    db.commit()
    invalidate_course_cache()
    db.refresh(course)
    return {"course": serialize_course_row(course, grades_count=grades_count)}


def _recalculate_completed_students_in_tx(db: Session) -> tuple[int, int]:
    active_courses = list_course_masters(db)
    active_codes = {c.code.upper() for c in active_courses}

    completed_students = db.execute(
        select(Student).where(Student.workflow_status == "COMPLETED")
    ).scalars().all()

    recalculated_count = 0
    skipped_count = 0
    now = utcnow_naive()

    for student in completed_students:
        score_rows = db.execute(
            select(StudentTestScore).where(StudentTestScore.student_id == student.id)
        ).scalars().all()
        if len(score_rows) < 3:
            skipped_count += 1
            continue

        grade_rows = db.execute(
            select(StudentGrade).where(StudentGrade.student_id == student.id)
        ).scalars().all()
        grades_by_code = {
            g.course_code: g.normalized_score
            for g in grade_rows
            if g.course_code.upper() in active_codes
        }
        if not grades_by_code:
            skipped_count += 1
            continue

        competency_scores = {
            s.specialization_code: s.competency_score for s in score_rows
        }
        calc = compute_full_recommendations(
            grades_by_code,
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
        student.last_calculated_at = now
        recalculated_count += 1

    return recalculated_count, skipped_count


def recalculate_completed_students(
    db: Session,
    admin: AdminUser,
    client_ip: str,
) -> dict[str, Any]:
    ensure_courses_seeded(db)
    all_rows = db.execute(select(Course)).scalars().all()
    _ensure_all_tracks_have_weight(all_rows)

    recalculated_count, skipped_count = _recalculate_completed_students_in_tx(db)

    _record_course_audit(
        db,
        admin_user_id=admin.id,
        action="ADMIN_RECOMMENDATIONS_RECALCULATE",
        target_id=None,
        detail={
            "recalculatedCount": recalculated_count,
            "skippedCount": skipped_count,
        },
        client_ip=client_ip,
    )
    db.commit()

    return {
        "recalculatedCount": recalculated_count,
        "skippedCount": skipped_count,
    }


def bulk_update_course_weights(
    db: Session,
    admin: AdminUser,
    body: AdminCourseWeightsBulkRequest,
    client_ip: str,
) -> dict[str, Any]:
    ensure_courses_seeded(db)
    if not body.items:
        raise AppError(422, "Daftar pembaruan bobot mata kuliah tidak boleh kosong.")

    seen_ids: set[int] = set()
    rows = db.execute(select(Course)).scalars().all()
    rows_by_id = {r.id: r for r in rows}

    # Validate everything and check track weight coverage BEFORE mutating any ORM row
    pending_updates: dict[int, tuple[Decimal, Decimal, Decimal]] = {}
    updated_codes: list[str] = []
    for item in body.items:
        if item.id in seen_ids:
            raise AppError(422, f"Duplikat ID mata kuliah pada payload: {item.id}.")
        seen_ids.add(item.id)
        row = rows_by_id.get(item.id)
        if row is None:
            raise AppError(404, f"Mata kuliah dengan ID {item.id} tidak ditemukan.")

        pending_updates[item.id] = (
            _normalize_weight(item.weightEs, f"ES-01 ({row.code})"),
            _normalize_weight(item.weightSc, f"SC-02 ({row.code})"),
            _normalize_weight(item.weightJdf, f"JDF-03 ({row.code})"),
        )
        updated_codes.append(row.code)

    simulated_weights = [
        pending_updates.get(r.id, (Decimal(r.weight_es), Decimal(r.weight_sc), Decimal(r.weight_jdf)))
        for r in rows
    ]
    _ensure_all_tracks_have_weight_values(simulated_weights)

    for row_id, (w_es, w_sc, w_jdf) in pending_updates.items():
        row = rows_by_id[row_id]
        row.weight_es = w_es
        row.weight_sc = w_sc
        row.weight_jdf = w_jdf

    db.flush()

    recalculated_count = 0
    skipped_count = 0
    if body.recalculateCompleted:
        recalculated_count, skipped_count = _recalculate_completed_students_in_tx(db)

    _record_course_audit(
        db,
        admin_user_id=admin.id,
        action="ADMIN_COURSE_WEIGHTS_UPDATE",
        target_id=None,
        detail={
            "updatedCount": len(updated_codes),
            "updatedCodes": updated_codes[:20],
            "recalculateCompleted": body.recalculateCompleted,
            "recalculatedCount": recalculated_count,
        },
        client_ip=client_ip,
    )
    db.commit()
    invalidate_course_cache()

    return {
        "updatedCount": len(updated_codes),
        "recalculatedCount": recalculated_count,
        "skippedCount": skipped_count,
        "courses": list_admin_courses(db),
    }


def delete_course(
    db: Session,
    admin: AdminUser,
    course_id: int,
    client_ip: str,
) -> dict[str, Any]:
    ensure_courses_seeded(db)
    all_rows = db.execute(select(Course)).scalars().all()
    course = next((r for r in all_rows if r.id == course_id), None)
    if course is None:
        raise AppError(404, "Mata kuliah tidak ditemukan.")

    remaining_rows = [r for r in all_rows if r.id != course_id]
    _ensure_all_tracks_have_weight(remaining_rows)

    deleted_grades = db.execute(
        delete(StudentGrade).where(StudentGrade.course_code == course.code)
    ).rowcount or 0

    code = course.code
    name = course.name
    db.delete(course)

    _record_course_audit(
        db,
        admin_user_id=admin.id,
        action="ADMIN_COURSE_DELETE",
        target_id=str(course_id),
        detail={"code": code, "name": name, "deletedGradesCount": int(deleted_grades)},
        client_ip=client_ip,
    )
    db.commit()
    invalidate_course_cache()

    return {
        "deleted": True,
        "id": course_id,
        "code": code,
        "deletedGradesCount": int(deleted_grades),
    }
