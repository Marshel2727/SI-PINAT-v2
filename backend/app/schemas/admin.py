from pydantic import Field

from app.domain.curriculum import SpecializationCode
from app.schemas.api import StrictBaseModel


class AdminLoginRequest(StrictBaseModel):
    email: str
    password: str


class AdminProfilePatchRequest(StrictBaseModel):
    fullName: str | None = None
    currentPassword: str | None = None
    newPassword: str | None = None


class AdminStudentCreateRequest(StrictBaseModel):
    nim: str
    fullName: str
    prodi: str = "Teknik Komputer"
    className: str | None = None
    angkatan: int = 2025
    semester: int = 4
    password: str


class AdminStudentPatchRequest(StrictBaseModel):
    fullName: str | None = None
    prodi: str | None = None
    className: str | None = None
    angkatan: int | None = None
    semester: int | None = None


class AdminResetPasswordRequest(StrictBaseModel):
    newPassword: str


class AdminCourseCreateRequest(StrictBaseModel):
    code: str
    name: str
    semester: int
    credits: int
    weightEs: float
    weightSc: float
    weightJdf: float
    no: int | None = None
    aliases: list[str] = Field(default_factory=list)


class AdminCourseUpdateRequest(StrictBaseModel):
    code: str | None = None
    name: str | None = None
    semester: int | None = None
    credits: int | None = None
    weightEs: float | None = None
    weightSc: float | None = None
    weightJdf: float | None = None
    no: int | None = None
    aliases: list[str] | None = None


class AdminCourseWeightItem(StrictBaseModel):
    id: int
    weightEs: float
    weightSc: float
    weightJdf: float


class AdminCourseWeightsBulkRequest(StrictBaseModel):
    items: list[AdminCourseWeightItem]
    recalculateCompleted: bool = False


class SimulatorTrackInput(StrictBaseModel):
    specializationCode: SpecializationCode
    academicScore: float
    competencyScore: float


class AdminSimulatorRequest(StrictBaseModel):
    tracks: list[SimulatorTrackInput]
    preferredCode: SpecializationCode | None = None
