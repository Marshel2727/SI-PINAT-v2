from collections import defaultdict, deque
from datetime import datetime, timezone
import hashlib
import secrets
import threading
import time

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.db.models import AdminSession, AdminUser, Student, StudentSession
from app.db.session import get_db

_password_hasher = PasswordHasher()
_DUMMY_HASH = _password_hasher.hash("sipinat-dummy-password-timing-guard")


def utcnow_naive() -> datetime:
    """Return current UTC timestamp as naive datetime for MySQL DATETIME comparison."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    if not password_hash or not password:
        return False
    try:
        return bool(_password_hasher.verify(password_hash, password))
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def needs_rehash(password_hash: str) -> bool:
    try:
        return _password_hasher.check_needs_rehash(password_hash)
    except InvalidHashError:
        return True


def verify_dummy(password: str = "sipinat-dummy-password-timing-guard") -> bool:
    """Run Argon2 verification against a dummy hash to equalize unknown-NIM latency."""
    try:
        _password_hasher.verify(_DUMMY_HASH, password)
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        pass
    return False


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def generate_session_token() -> tuple[str, str]:
    raw_token = secrets.token_urlsafe(32)
    return raw_token, hash_session_token(raw_token)


def _cookie_name_for(base_name: str, cfg: Settings | None = None) -> str:
    active_cfg = cfg or get_settings()
    return f"__Host-{base_name}" if active_cfg.cookie_secure else base_name


def get_session_cookie_name(cfg: Settings | None = None) -> str:
    return _cookie_name_for("sipinat_session", cfg)


def get_admin_session_cookie_name(cfg: Settings | None = None) -> str:
    return _cookie_name_for("sipinat_admin_session", cfg)


def get_session_token_from_request(request: Request, cfg: Settings | None = None) -> str | None:
    cookie_name = get_session_cookie_name(cfg)
    token = request.cookies.get(cookie_name)
    return token or None


def get_admin_session_token_from_request(
    request: Request, cfg: Settings | None = None
) -> str | None:
    cookie_name = get_admin_session_cookie_name(cfg)
    token = request.cookies.get(cookie_name)
    return token or None


def _set_cookie(
    response: Response, cookie_name: str, token: str, cfg: Settings | None = None
) -> None:
    active_cfg = cfg or get_settings()
    response.set_cookie(
        key=cookie_name,
        value=token,
        max_age=active_cfg.session_ttl_days * 86400,
        httponly=True,
        samesite="lax",
        path="/",
        secure=active_cfg.cookie_secure,
    )


def _clear_cookie(response: Response, cookie_name: str, cfg: Settings | None = None) -> None:
    active_cfg = cfg or get_settings()
    response.delete_cookie(
        key=cookie_name,
        path="/",
        httponly=True,
        samesite="lax",
        secure=active_cfg.cookie_secure,
    )


def set_session_cookie(response: Response, token: str, cfg: Settings | None = None) -> None:
    _set_cookie(response, get_session_cookie_name(cfg), token, cfg)


def clear_session_cookie(response: Response, cfg: Settings | None = None) -> None:
    _clear_cookie(response, get_session_cookie_name(cfg), cfg)


def set_admin_session_cookie(response: Response, token: str, cfg: Settings | None = None) -> None:
    _set_cookie(response, get_admin_session_cookie_name(cfg), token, cfg)


def clear_admin_session_cookie(response: Response, cfg: Settings | None = None) -> None:
    _clear_cookie(response, get_admin_session_cookie_name(cfg), cfg)


class LoginRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by (ip, nim)."""

    def __init__(self, max_attempts: int = 10, window_seconds: int = 300) -> None:
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self._attempts: dict[tuple[str, str], deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, bucket: deque[float], now: float) -> None:
        cutoff = now - self.window_seconds
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

    def is_limited(self, ip: str, nim: str) -> bool:
        key = (ip.strip() or "unknown", nim.strip())
        now = time.monotonic()
        with self._lock:
            bucket = self._attempts[key]
            self._prune(bucket, now)
            if not bucket:
                self._attempts.pop(key, None)
                return False
            return len(bucket) >= self.max_attempts

    def record_failure(self, ip: str, nim: str) -> int:
        key = (ip.strip() or "unknown", nim.strip())
        now = time.monotonic()
        with self._lock:
            bucket = self._attempts[key]
            self._prune(bucket, now)
            bucket.append(now)
            return len(bucket)

    def reset(self, ip: str, nim: str) -> None:
        key = (ip.strip() or "unknown", nim.strip())
        with self._lock:
            self._attempts.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._attempts.clear()


_cfg = get_settings()
login_rate_limiter = LoginRateLimiter(
    max_attempts=_cfg.login_rate_limit,
    window_seconds=_cfg.login_rate_window_seconds,
)
register_rate_limiter = LoginRateLimiter(
    max_attempts=_cfg.login_rate_limit,
    window_seconds=_cfg.login_rate_window_seconds,
)
admin_rate_limiter = LoginRateLimiter(
    max_attempts=_cfg.login_rate_limit,
    window_seconds=_cfg.login_rate_window_seconds,
)


def get_client_ip(request: Request) -> str:
    forwarded_for = request.headers.get("x-forwarded-for", "")
    if forwarded_for:
        first_hop = forwarded_for.split(",", 1)[0].strip()
        if first_hop:
            return first_hop
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def require_tekom_student(
    request: Request,
    db: Session = Depends(get_db),
) -> Student:
    """Validate active DB session cookie and enforce Teknik Komputer prodi restriction."""
    token = get_session_token_from_request(request)
    if not token:
        raise AppError(401, "Sesi login tidak ditemukan atau telah berakhir. Silakan masuk kembali.")

    token_hash = hash_session_token(token)
    now = utcnow_naive()

    stmt = (
        select(Student)
        .join(StudentSession, StudentSession.student_id == Student.id)
        .where(
            StudentSession.token_hash == token_hash,
            StudentSession.revoked_at.is_(None),
            StudentSession.expires_at > now,
        )
        .limit(1)
    )
    student = db.execute(stmt).scalar_one_or_none()
    if student is None:
        raise AppError(401, "Sesi login tidak valid atau telah kedaluwarsa. Silakan masuk kembali.")

    if student.prodi != "Teknik Komputer":
        raise AppError(
            403,
            f'Akses ditolak: Akun dengan NIM {student.nim} terdaftar pada prodi "{student.prodi}". '
            "Aplikasi SI-PINAT hanya diperuntukkan bagi Program Studi Teknik Komputer UNM.",
        )

    return student


def require_admin(
    request: Request,
    db: Session = Depends(get_db),
) -> AdminUser:
    """Validate active AdminSession cookie and enforce active administrator flag."""
    token = get_admin_session_token_from_request(request)
    if not token:
        raise AppError(401, "Sesi admin tidak ditemukan atau telah berakhir. Silakan masuk kembali.")

    token_hash = hash_session_token(token)
    now = utcnow_naive()

    stmt = (
        select(AdminUser)
        .join(AdminSession, AdminSession.admin_user_id == AdminUser.id)
        .where(
            AdminSession.token_hash == token_hash,
            AdminSession.revoked_at.is_(None),
            AdminSession.expires_at > now,
        )
        .limit(1)
    )
    admin = db.execute(stmt).scalar_one_or_none()
    if admin is None:
        raise AppError(401, "Sesi admin tidak valid atau telah kedaluwarsa. Silakan masuk kembali.")

    if not admin.is_active:
        raise AppError(403, "Akun administrator tidak aktif.")

    return admin
