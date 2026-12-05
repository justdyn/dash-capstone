from fastapi import Request, status
from fastapi.responses import JSONResponse


class AppException(Exception):
    def __init__(self, status_code: int, detail: str | list[dict[str, str]]) -> None:
        self.status_code = status_code
        self.detail = detail


class UserNotFoundError(AppException):
    def __init__(self) -> None:
        super().__init__(status.HTTP_404_NOT_FOUND, "Akun tidak ditemukan.")


class UserAlreadyExistsError(AppException):
    def __init__(self) -> None:
        super().__init__(status.HTTP_409_CONFLICT, "Email sudah terdaftar untuk akun lain.")


class InvalidCredentialsError(AppException):
    def __init__(self) -> None:
        super().__init__(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")


class RegistrationDisabledError(AppException):
    def __init__(self) -> None:
        super().__init__(status.HTTP_403_FORBIDDEN, "Registration is disabled")


class ForbiddenError(AppException):
    def __init__(self, detail: str = "Not allowed") -> None:
        super().__init__(status.HTTP_403_FORBIDDEN, detail)


class ImportValidationError(AppException):
    def __init__(self, errors: list[dict]) -> None:
        super().__init__(status.HTTP_422_UNPROCESSABLE_ENTITY, "Import validation failed")
        self.errors = errors


async def app_exception_handler(request: Request, exc: AppException) -> JSONResponse:
    content: dict = {"detail": exc.detail}
    errors = getattr(exc, "errors", None)
    if errors is not None:
        content["errors"] = errors
    return JSONResponse(status_code=exc.status_code, content=content)
