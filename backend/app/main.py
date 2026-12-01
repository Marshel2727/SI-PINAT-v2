from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.gzip import GZipMiddleware
from starlette.responses import Response

from app.api.admin_routes import admin_router
from app.api.routes import router as api_router
from app.core.config import get_settings
from app.core.errors import AppError

_MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
_VARY_FETCH_METADATA = "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site"


def _apply_security_headers(response: Response) -> Response:
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Content-Security-Policy"] = "frame-ancestors 'none'"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), geolocation=(), microphone=()"
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups"
    response.headers["Cross-Origin-Resource-Policy"] = "same-origin"
    if "cache-control" not in response.headers:
        response.headers["Cache-Control"] = "no-store"

    existing_vary = response.headers.get("Vary", "")
    vary_items = [v.strip() for v in existing_vary.split(",") if v.strip()]
    for required in ("Sec-Fetch-Dest", "Sec-Fetch-Mode", "Sec-Fetch-Site"):
        if required not in vary_items:
            vary_items.append(required)
    response.headers["Vary"] = ", ".join(vary_items) if vary_items else _VARY_FETCH_METADATA
    return response


def _allowed_origins() -> set[str]:
    raw = get_settings().public_origin
    return {item.strip().rstrip("/") for item in raw.split(",") if item.strip()}


def create_app() -> FastAPI:
    app = FastAPI(
        title="SI-PINAT v2 API",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )

    @app.middleware("http")
    async def security_middleware(request: Request, call_next) -> Response:
        cfg = get_settings()

        # 1. Fetch Metadata (§3.7) BEFORE route/auth
        sec_fetch_site = request.headers.get("sec-fetch-site")
        if sec_fetch_site is not None:
            site_norm = sec_fetch_site.strip().lower()
            if site_norm not in ("same-origin", "none"):
                mode_norm = (request.headers.get("sec-fetch-mode") or "").strip().lower()
                dest_norm = (request.headers.get("sec-fetch-dest") or "").strip().lower()
                is_allowed_cross_site_nav = (
                    site_norm == "cross-site"
                    and mode_norm == "navigate"
                    and request.method == "GET"
                    and dest_norm not in ("object", "embed")
                )
                if not is_allowed_cross_site_nav:
                    resp = JSONResponse(
                        status_code=403,
                        content={"ok": False, "error": "Permintaan lintas situs ditolak."},
                    )
                    return _apply_security_headers(resp)

        # 2. Origin check on mutating methods
        if request.method in _MUTATING_METHODS:
            origin = request.headers.get("origin")
            if origin is not None:
                origin_norm = origin.strip().rstrip("/")
                if origin_norm not in _allowed_origins():
                    resp = JSONResponse(
                        status_code=403,
                        content={"ok": False, "error": "Origin permintaan tidak diizinkan."},
                    )
                    return _apply_security_headers(resp)

        # 3. Request body size limit
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                cl_int = int(content_length)
            except ValueError:
                resp = JSONResponse(
                    status_code=400,
                    content={"ok": False, "error": "Header Content-Length tidak valid."},
                )
                return _apply_security_headers(resp)
            if cl_int > cfg.max_body_bytes:
                resp = JSONResponse(
                    status_code=413,
                    content={"ok": False, "error": "Ukuran permintaan melebihi batas maksimal."},
                )
                return _apply_security_headers(resp)

        if request.method in _MUTATING_METHODS:
            body = await request.body()
            if len(body) > cfg.max_body_bytes:
                resp = JSONResponse(
                    status_code=413,
                    content={"ok": False, "error": "Ukuran permintaan melebihi batas maksimal."},
                )
                return _apply_security_headers(resp)

        response = await call_next(request)
        return _apply_security_headers(response)

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> Response:
        resp = JSONResponse(
            status_code=exc.status_code,
            content={"ok": False, "error": exc.message},
        )
        return _apply_security_headers(resp)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, _exc: RequestValidationError) -> Response:
        resp = JSONResponse(
            status_code=422,
            content={"ok": False, "error": "Format atau isi data permintaan tidak valid."},
        )
        return _apply_security_headers(resp)

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(_request: Request, exc: StarletteHTTPException) -> Response:
        message = str(exc.detail) if exc.status_code < 500 else "Terjadi kesalahan pada server."
        resp = JSONResponse(
            status_code=exc.status_code,
            content={"ok": False, "error": message},
        )
        return _apply_security_headers(resp)

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, _exc: Exception) -> Response:
        resp = JSONResponse(
            status_code=500,
            content={"ok": False, "error": "Terjadi kesalahan internal pada server."},
        )
        return _apply_security_headers(resp)

    # Register GZipMiddleware after security_middleware so it wraps outside (LIFO):
    # security headers + Vary are applied first, then GZip compresses and appends Accept-Encoding to Vary.
    app.add_middleware(GZipMiddleware, minimum_size=500)

    app.include_router(api_router)
    app.include_router(admin_router)
    return app


app = create_app()
