from typing import Any

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.security import (
    clear_admin_session_cookie,
    get_admin_session_token_from_request,
    get_client_ip,
    require_admin,
    set_admin_session_cookie,
)
from app.db.models import AdminUser
from app.db.session import get_db
from app.schemas.admin import (
    AdminCourseCreateRequest,
    AdminCourseUpdateRequest,
    AdminCourseWeightsBulkRequest,
    AdminLoginRequest,
    AdminProfilePatchRequest,
    AdminQuestionCreateRequest,
    AdminQuestionUpdateRequest,
    AdminResetPasswordRequest,
    AdminSimulatorRequest,
    AdminStudentCreateRequest,
    AdminStudentPatchRequest,
)
from app.services.admin_service import (
    admin_login,
    admin_logout,
    create_student,
    delete_student,
    export_students_xlsx,
    get_dashboard_summary,
    get_reference_data,
    get_student_assessment,
    list_audit_logs,
    list_students,
    reset_student_password,
    reset_student_test,
    run_simulator,
    serialize_admin_profile,
    update_admin_profile,
    update_student,
)
from app.services.course_service import (
    bulk_update_course_weights,
    create_course,
    delete_course,
    list_admin_courses,
    recalculate_completed_students,
    update_course,
)
from app.services.question_service import (
    MAX_QUESTIONS_PER_TRACK,
    compute_test_packet_size,
    create_question,
    delete_question,
    list_admin_questions,
    update_question,
)

admin_router = APIRouter(prefix="/api/admin")


@admin_router.post("/auth/login")
def post_admin_login(
    body: AdminLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    raw_token, data = admin_login(
        db,
        body.email,
        body.password,
        get_client_ip(request),
        request.headers.get("user-agent"),
    )
    set_admin_session_cookie(response, raw_token)
    return {"ok": True, "data": data}


@admin_router.post("/auth/logout")
def post_admin_logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    raw_token = get_admin_session_token_from_request(request)
    admin_logout(db, raw_token, get_client_ip(request))
    clear_admin_session_cookie(response)
    response.headers["Clear-Site-Data"] = '"cookies", "storage", "cache"'
    return {"ok": True, "data": {"loggedOut": True}}


@admin_router.get("/me")
def get_admin_me(admin: AdminUser = Depends(require_admin)) -> dict[str, Any]:
    return {"ok": True, "data": {"admin": serialize_admin_profile(admin)}}


@admin_router.patch("/profile")
def patch_admin_profile(
    body: AdminProfilePatchRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = update_admin_profile(db, admin, body, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.get("/dashboard")
def get_admin_dashboard(
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    del admin
    return {"ok": True, "data": get_dashboard_summary(db)}


@admin_router.get("/export/xlsx")
def get_admin_export_xlsx(
    search: str = Query(""),
    status: str = Query(""),
    prodi: str = Query(""),
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    del admin
    xlsx_bytes = export_students_xlsx(db, search=search, status=status, prodi=prodi)
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="rekap-sipinat-v2.xlsx"'},
    )


@admin_router.get("/students")
def get_admin_students(
    search: str = Query(""),
    status: str = Query(""),
    prodi: str = Query(""),
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    del admin
    data = list_students(
        db,
        search=search,
        status=status,
        prodi=prodi,
        page=page,
        page_size=pageSize,
    )
    return {"ok": True, "data": data}


@admin_router.post("/students", status_code=201)
def post_admin_student(
    body: AdminStudentCreateRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = create_student(db, admin, body, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.patch("/students/{student_id}")
def patch_admin_student(
    student_id: int,
    body: AdminStudentPatchRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = update_student(db, admin, student_id, body, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.post("/students/{student_id}/reset-password")
def post_admin_reset_password(
    student_id: int,
    body: AdminResetPasswordRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = reset_student_password(
        db, admin, student_id, body.newPassword, get_client_ip(request)
    )
    return {"ok": True, "data": data}


@admin_router.post("/students/{student_id}/reset-test")
def post_admin_reset_test(
    student_id: int,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = reset_student_test(db, admin, student_id, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.delete("/students/{student_id}")
def delete_admin_student(
    student_id: int,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = delete_student(db, admin, student_id, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.get("/students/{student_id}/assessment")
def get_admin_student_assessment(
    student_id: int,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    del admin
    return {"ok": True, "data": get_student_assessment(db, student_id)}


@admin_router.get("/reference")
def get_admin_reference(
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    del admin
    return {"ok": True, "data": get_reference_data(db)}


@admin_router.get("/courses")
def get_admin_courses(
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    del admin
    return {"ok": True, "data": {"courses": list_admin_courses(db)}}


@admin_router.post("/courses", status_code=201)
def post_admin_course(
    body: AdminCourseCreateRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = create_course(db, admin, body, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.put("/courses/weights")
def put_admin_course_weights(
    body: AdminCourseWeightsBulkRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = bulk_update_course_weights(db, admin, body, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.post("/courses/recalculate")
def post_admin_recalculate_courses(
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = recalculate_completed_students(db, admin, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.patch("/courses/{course_id}")
def patch_admin_course(
    course_id: int,
    body: AdminCourseUpdateRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = update_course(db, admin, course_id, body, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.delete("/courses/{course_id}")
def delete_admin_course(
    course_id: int,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = delete_course(db, admin, course_id, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.get("/questions")
def get_admin_questions(
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    del admin
    return {
        "ok": True,
        "data": {
            "questions": list_admin_questions(db),
            "maxPerTrack": MAX_QUESTIONS_PER_TRACK,
            "effectivePacketCount": compute_test_packet_size(db),
        },
    }


@admin_router.post("/questions", status_code=201)
def post_admin_question(
    body: AdminQuestionCreateRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = create_question(db, admin, body, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.patch("/questions/{question_id}")
def patch_admin_question(
    question_id: int,
    body: AdminQuestionUpdateRequest,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = update_question(db, admin, question_id, body, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.delete("/questions/{question_id}")
def delete_admin_question(
    question_id: int,
    request: Request,
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    data = delete_question(db, admin, question_id, get_client_ip(request))
    return {"ok": True, "data": data}


@admin_router.post("/simulator")
def post_admin_simulator(
    body: AdminSimulatorRequest,
    admin: AdminUser = Depends(require_admin),
) -> dict[str, Any]:
    del admin
    return {"ok": True, "data": run_simulator(body)}


@admin_router.get("/audit-logs")
def get_admin_audit_logs(
    limit: int = Query(100, ge=1, le=500),
    admin: AdminUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    del admin
    return {"ok": True, "data": list_audit_logs(db, limit=limit)}
