class AppError(Exception):
    """Domain/HTTP application error mapped cleanly by FastAPI exception handlers."""

    def __init__(self, status_code: int, message: str, *, code: str | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.code = code
