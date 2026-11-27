from typing import Literal

from pydantic import BaseModel, ConfigDict


class StrictBaseModel(BaseModel):
    """Strict Pydantic v2 base schema forbidding extra fields and non-finite floats."""

    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class LoginRequest(StrictBaseModel):
    nim: str
    password: str


class RegisterRequest(StrictBaseModel):
    accessKey: str
    nim: str
    fullName: str
    className: str | None = None
    angkatan: int = 2025
    semester: int = 4
    password: str


class PreferencePatchRequest(StrictBaseModel):
    preferredCode: str


class GradeInputItem(StrictBaseModel):
    courseCode: str
    letterGrade: str
    source: Literal["MANUAL", "EXCEL", "PDF"] = "MANUAL"


class GradesPutRequest(StrictBaseModel):
    preferredCode: str | None = None
    grades: list[GradeInputItem]


class TestAnswerPutRequest(StrictBaseModel):
    itemId: int
    selectedDisplayIndex: Literal[0, 1, 2, 3]


class TestCompletePostRequest(StrictBaseModel):
    timeout: bool = False
