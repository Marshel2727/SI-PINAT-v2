from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, Body, Depends, File, Query, Request, Response, UploadFile
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import (
    clear_session_cookie,
    get_client_ip,
    get_session_token_from_request,
    require_tekom_student,
    set_session_cookie,
)
from app.db.models import Student
from app.db.session import get_db
from app.domain.pdf_letter import generate_recommendation_letter_pdf
from app.domain.transcript_parser import (
    build_transcript_template_csv,
    build_transcript_template_xlsx,
    parse_pdf_transcript,
    parse_spreadsheet_transcript,
)
from app.schemas.api import (
    GradesPutRequest,
    LoginRequest,
    PreferencePatchRequest,
    RegisterRequest,
    TestAnswerPutRequest,
    TestCompletePostRequest,
)
from app.services.auth_service import get_me_payload, login, logout, register_student
from app.services.course_service import get_cached_public_courses, list_course_masters
from app.services.grades_service import save_grades_and_maybe_recalculate, save_preference
from app.services.history_service import reset_history_keep_locked_test
from app.services.test_service import (
    complete_test_and_compute,
    retake_test,
    save_test_answer,
    start_or_load_test,
)

router = APIRouter(prefix="/api")

_MAX_IMPORT_BYTES = 8 * 1024 * 1024  # 8 MB
_PUBLIC_COURSES_CACHE_CONTROL = "public, max-age=60, s-maxage=60, stale-while-revalidate=300"


def _if_none_match_matches(header_value: str | None, etag: str) -> bool:
    if not header_value:
        return False
    for raw_tag in header_value.split(","):
        tag = raw_tag.strip()
        if not tag:
            continue
        if tag == "*":
            return True
        if tag.startswith("W/"):
            tag = tag[2:].strip()
        if tag == etag:
            return True
    return False


@router.get("/health")
def health_check(db: Session = Depends(get_db)) -> dict[str, Any]:
    db.execute(text("SELECT 1"))
    return {"ok": True, "status": "healthy"}


@router.get("/courses")
def get_public_courses(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> Any:
    courses_data, etag = get_cached_public_courses(db)
    if _if_none_match_matches(request.headers.get("if-none-match"), etag):
        return Response(
            status_code=304,
            headers={
                "ETag": etag,
                "Cache-Control": _PUBLIC_COURSES_CACHE_CONTROL,
            },
        )
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = _PUBLIC_COURSES_CACHE_CONTROL
    return {"ok": True, "data": {"courses": courses_data}}


@router.post("/auth/login")
def post_login(
    body: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    raw_token, login_data = login(db, body.nim, body.password, get_client_ip(request))
    set_session_cookie(response, raw_token)
    return {"ok": True, "data": login_data}


@router.post("/auth/register", status_code=201)
def post_register(
    body: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = register_student(
        db,
        access_key=body.accessKey,
        nim=body.nim,
        full_name=body.fullName,
        class_name=body.className,
        angkatan=body.angkatan,
        semester=body.semester,
        password=body.password,
        client_ip=get_client_ip(request),
    )
    return {"ok": True, "data": data}


@router.post("/auth/logout")
def post_logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    raw_token = get_session_token_from_request(request)
    logout(db, raw_token)
    clear_session_cookie(response)
    response.headers["Clear-Site-Data"] = '"cookies", "storage", "cache"'
    return {"ok": True, "data": {"loggedOut": True}}


@router.get("/me")
def get_me(
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return {"ok": True, "data": get_me_payload(db, student)}


@router.post("/onboarding/complete")
def post_onboarding_complete(
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if not student.has_seen_onboarding:
        student.has_seen_onboarding = True
        db.commit()
    return {"ok": True, "data": {"hasSeenOnboarding": True}}


@router.patch("/preference")
def patch_preference(
    body: PreferencePatchRequest,
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = save_preference(db, student.id, body.preferredCode)
    return {"ok": True, "data": data}


@router.put("/grades")
def put_grades(
    body: GradesPutRequest,
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = save_grades_and_maybe_recalculate(
        db,
        student.id,
        body.preferredCode,
        body.grades,
    )
    return {"ok": True, "data": data}


@router.post("/grades/import")
async def post_grades_import(
    file: UploadFile = File(...),
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    del student  # Authenticated TEKOM guard
    filename = (file.filename or "").strip()
    lower_name = filename.lower()
    if not lower_name.endswith((".xlsx", ".csv", ".pdf")):
        raise AppError(
            400,
            "Format berkas tidak didukung. Unggah file Excel (.xlsx), CSV (.csv), atau PDF (.pdf).",
        )

    chunks: list[bytes] = []
    total_size = 0
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > _MAX_IMPORT_BYTES:
            raise AppError(413, "Ukuran berkas transkrip melebihi batas maksimal 8 MB.")
        chunks.append(chunk)

    content = b"".join(chunks)
    if not content:
        raise AppError(400, "Berkas yang diunggah kosong.")

    active_courses = list_course_masters(db)
    if lower_name.endswith(".pdf"):
        parsed = parse_pdf_transcript(content, courses=active_courses)
    else:
        parsed = parse_spreadsheet_transcript(content, filename, courses=active_courses)

    return {"ok": True, "data": parsed}


@router.get("/grades/template")
def get_grades_template(
    format: Literal["xlsx", "csv"] = Query("xlsx"),
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> Response:
    del student  # Authenticated TEKOM guard
    active_courses = list_course_masters(db)
    if format == "csv":
        content = build_transcript_template_csv(courses=active_courses)
        return Response(
            content=content,
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="template-transkrip-sipinat-tekom-unm.csv"'
            },
        )
    content = build_transcript_template_xlsx(courses=active_courses)
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": 'attachment; filename="template-transkrip-sipinat-tekom-unm.xlsx"'
        },
    )


@router.post("/test")
def post_test(
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = start_or_load_test(db, student.id)
    return {"ok": True, "data": data}


@router.put("/test")
def put_test(
    body: TestAnswerPutRequest,
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = save_test_answer(db, student.id, body.itemId, body.selectedDisplayIndex)
    return {"ok": True, "data": data}


@router.post("/test/complete")
def post_test_complete(
    body: TestCompletePostRequest = Body(default_factory=TestCompletePostRequest),
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = complete_test_and_compute(db, student.id, body.timeout)
    return {"ok": True, "data": data}


@router.post("/test/retake")
def post_test_retake(
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = retake_test(db, student.id)
    return {"ok": True, "data": data}


@router.delete("/history")
def delete_history(
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = reset_history_keep_locked_test(db, student.id)
    return {"ok": True, "data": data}


@router.get("/recommendation/pdf")
def get_recommendation_pdf(
    student: Student = Depends(require_tekom_student),
    db: Session = Depends(get_db),
) -> Response:
    if student.workflow_status != "COMPLETED":
        raise AppError(
            400,
            "Surat rekomendasi belum tersedia. Selesaikan seluruh asesmen terlebih dahulu.",
        )

    payload = get_me_payload(db, student)
    recommendations = payload["recommendations"]
    if not recommendations:
        raise AppError(
            400,
            "Data rekomendasi tidak ditemukan. Silakan hitung ulang nilai atau hubungi administrator.",
        )

    pref_comp = payload["preferenceComparison"]
    pref_status = pref_comp["status"] if pref_comp else "TANPA_PREFERENSI"
    gap_to_top = pref_comp["gapToTop"] if pref_comp else None
    calc_at: datetime | None = student.last_calculated_at

    pdf_bytes = generate_recommendation_letter_pdf(
        nim=student.nim,
        full_name=student.full_name,
        prodi=student.prodi,
        class_name=student.class_name,
        angkatan=student.angkatan,
        semester=student.semester,
        preferred_code=student.preferred_specialization_code,
        recommendations=recommendations,
        preference_status=pref_status,
        gap_to_top=gap_to_top,
        calculated_at=calc_at,
        test_attempt_count=max(1, int(student.test_attempt_count or 1)),
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="surat-rekomendasi-sipinat-{student.nim}.pdf"'
        },
    )
