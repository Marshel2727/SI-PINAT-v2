from dataclasses import dataclass
from decimal import Decimal
import re
from typing import Literal

SpecializationCode = Literal["ES-01", "SC-02", "JDF-03"]


@dataclass(frozen=True)
class SpecializationInfo:
    code: SpecializationCode
    name: str
    short_name: str
    tagline: str
    description: str
    career_focus: tuple[str, ...]
    accent_color: str


SPECIALIZATIONS: tuple[SpecializationInfo, ...] = (
    SpecializationInfo(
        code="ES-01",
        name="Embedded System",
        short_name="Embedded",
        tagline="Perangkat Keras, Mikrokontroler & IoT",
        description=(
            "Berfokus pada perancangan sistem tertanam, elektronika digital, mikrokontroler, "
            "RTOS, antarmuka sensor-aktuator, serta integrasi Internet of Things."
        ),
        career_focus=(
            "Embedded Firmware Engineer",
            "IoT Hardware Architect",
            "Robotics & Control Developer",
        ),
        accent_color="#011E60",
    ),
    SpecializationInfo(
        code="SC-02",
        name="Sistem Cerdas",
        short_name="Sistem Cerdas",
        tagline="Kecerdasan Buatan, Data & Algoritme",
        description=(
            "Berfokus pada pembelajaran mesin, logika fuzzy, pengolahan citra/pola, "
            "pemodelan matematis, dan sistem pendukung keputusan berbasis data."
        ),
        career_focus=(
            "Machine Learning Engineer",
            "AI / Data Scientist",
            "Intelligent Decision Systems Developer",
        ),
        accent_color="#6A7FC0",
    ),
    SpecializationInfo(
        code="JDF-03",
        name="Jaringan & Digital Forensik",
        short_name="Jaringan & Forensik",
        tagline="Infrastruktur Jaringan, Keamanan & Forensik",
        description=(
            "Berfokus pada arsitektur jaringan komputer, sistem operasi, kriptografi, "
            "keamanan informasi/aplikasi, serta investigasi bukti digital."
        ),
        career_focus=(
            "Network Security Engineer",
            "Digital Forensics Analyst",
            "Cybersecurity & Infrastructure Specialist",
        ),
        accent_color="#B38000",
    ),
)

SPECIALIZATION_MAP: dict[str, SpecializationInfo] = {s.code: s for s in SPECIALIZATIONS}


@dataclass(frozen=True)
class GradeConversion:
    letter: str
    points: Decimal
    normalized: Decimal
    passing: bool


# Konversi resmi nilai huruf UNM 12 tingkat mengacu pada
# Peraturan Rektor UNM Nomor 2 Tahun 2025 Pasal 37 ayat (6) & (7).
# Nilai C-, D+, D, D-, dan E dinyatakan tidak lulus.
UNM_GRADE_CONVERSIONS: tuple[GradeConversion, ...] = (
    GradeConversion(letter="A", points=Decimal("4.00"), normalized=Decimal("100.00"), passing=True),
    GradeConversion(letter="A-", points=Decimal("3.75"), normalized=Decimal("93.75"), passing=True),
    GradeConversion(letter="B+", points=Decimal("3.25"), normalized=Decimal("81.25"), passing=True),
    GradeConversion(letter="B", points=Decimal("3.00"), normalized=Decimal("75.00"), passing=True),
    GradeConversion(letter="B-", points=Decimal("2.75"), normalized=Decimal("68.75"), passing=True),
    GradeConversion(letter="C+", points=Decimal("2.25"), normalized=Decimal("56.25"), passing=True),
    GradeConversion(letter="C", points=Decimal("2.00"), normalized=Decimal("50.00"), passing=True),
    GradeConversion(letter="C-", points=Decimal("1.75"), normalized=Decimal("43.75"), passing=False),
    GradeConversion(letter="D+", points=Decimal("1.25"), normalized=Decimal("31.25"), passing=False),
    GradeConversion(letter="D", points=Decimal("1.00"), normalized=Decimal("25.00"), passing=False),
    GradeConversion(letter="D-", points=Decimal("0.75"), normalized=Decimal("18.75"), passing=False),
    GradeConversion(letter="E", points=Decimal("0.00"), normalized=Decimal("0.00"), passing=False),
)

GRADE_MAP: dict[str, GradeConversion] = {g.letter: g for g in UNM_GRADE_CONVERSIONS}


def normalize_letter_grade(raw: str) -> GradeConversion | None:
    if not isinstance(raw, str):
        raw = str(raw)
    cleaned = re.sub(r"[\u2212\u2013\u2014]", "-", raw.strip().upper())
    cleaned = re.sub(r"\s+", "", cleaned)
    return GRADE_MAP.get(cleaned)


@dataclass(frozen=True)
class CourseMaster:
    no: int
    code: str
    name: str
    semester: int
    credits: int
    weights: dict[str, Decimal]
    aliases: tuple[str, ...] = ()


def _w(es: str, sc: str, jdf: str) -> dict[str, Decimal]:
    return {
        "ES-01": Decimal(es),
        "SC-02": Decimal(sc),
        "JDF-03": Decimal(jdf),
    }


# Katalog 32 Mata Kuliah Teknik Komputer UNM Semester 1-4 (90 SKS)
# Kode & SKS mengikuti Buku Panduan ACO JTIK UNM Vol. 8,
# Bobot relevansi mengikuti Fuzzy Sugeno Orde-0 Opsi 1 (eksklusif 5 MK ES / 8 MK SC / 5 MK JDF,
# dan 14 MK umum/fondasi berbobot 0.0).
COURSES: tuple[CourseMaster, ...] = (
    # Semester 1 (22 SKS)
    CourseMaster(1, "21B01C105", "Pendidikan Pancasila", 1, 2, _w("0.0", "0.0", "0.0")),
    CourseMaster(2, "21B01C104", "Aljabar Linear I", 1, 3, _w("0.0", "0.9", "0.0")),
    CourseMaster(3, "21B01C103", "Bahasa Indonesia", 1, 2, _w("0.0", "0.0", "0.0")),
    CourseMaster(4, "21B01C108", "Sistem Digital", 1, 3, _w("1.0", "0.0", "0.0")),
    CourseMaster(5, "21B01C102", "Algoritme & Pemrograman Dasar", 1, 3, _w("0.0", "0.0", "0.0")),
    CourseMaster(6, "21B01C107", "Bahasa Inggris", 1, 3, _w("0.0", "0.0", "0.0")),
    CourseMaster(
        7,
        "21B10C101",
        "Rangkaian Elektronika",
        1,
        3,
        _w("1.0", "0.0", "0.0"),
        aliases=("21B01C101",),
    ),
    CourseMaster(8, "21B01C106", "Pengantar Teknik Komputer", 1, 3, _w("0.0", "0.0", "0.0")),
    # Semester 2 (22 SKS)
    CourseMaster(9, "21B01C202", "Aljabar Linear II", 2, 3, _w("0.0", "0.9", "0.0")),
    CourseMaster(10, "21B01C207", "Sistem Operasi", 2, 3, _w("0.0", "0.0", "0.9")),
    CourseMaster(11, "21B01C201", "Arsitektur & Organisasi Komputer", 2, 3, _w("1.0", "0.0", "0.0")),
    CourseMaster(12, "21B01C206", "Basis Data + Lab", 2, 3, _w("0.0", "0.0", "0.7")),
    CourseMaster(13, "21B01C205", "Pendidikan Agama", 2, 2, _w("0.0", "0.0", "0.0")),
    CourseMaster(14, "21B01C204", "Struktur Data + Lab", 2, 3, _w("0.0", "1.0", "0.0")),
    CourseMaster(15, "21B01C203", "Pendidikan Kewarganegaraan", 2, 2, _w("0.0", "0.0", "0.0")),
    CourseMaster(16, "21B01C208", "Jaringan Komputer + Lab", 2, 3, _w("0.0", "0.0", "1.0")),
    # Semester 3 (23 SKS)
    CourseMaster(17, "21B01C305", "Inovasi Teknologi", 3, 2, _w("0.0", "0.0", "0.0")),
    CourseMaster(18, "21B01C304", "Matematika Diskrit", 3, 3, _w("0.0", "0.0", "0.0")),
    CourseMaster(19, "21B01C303", "Analisis & Desain Algoritme", 3, 3, _w("0.0", "1.0", "0.0")),
    CourseMaster(20, "21B01C308", "Desain Antarmuka Pengguna", 3, 3, _w("0.0", "0.0", "0.0")),
    CourseMaster(21, "21B01C302", "Sistem Mikroprosesor + Lab", 3, 3, _w("1.0", "0.0", "0.0")),
    CourseMaster(22, "21B01C307", "Pemrograman Web", 3, 3, _w("0.0", "0.0", "0.8")),
    CourseMaster(23, "21B01C301", "Pemrograman Lanjut", 3, 3, _w("0.0", "0.0", "0.0")),
    CourseMaster(24, "21B01C306", "Kecerdasan Buatan", 3, 3, _w("0.0", "1.0", "0.0")),
    # Semester 4 (23 SKS)
    CourseMaster(25, "21B01C402", "Statistik & Probabilitas", 4, 3, _w("0.0", "1.0", "0.0")),
    CourseMaster(26, "21B01C407", "Pemrograman Mobile", 4, 3, _w("0.0", "0.0", "0.0")),
    CourseMaster(27, "21B01C401", "Etika Profesi", 4, 2, _w("0.0", "0.0", "0.0")),
    CourseMaster(28, "21B01C406", "Rekayasa Perangkat Lunak", 4, 3, _w("0.0", "0.0", "0.0")),
    CourseMaster(29, "21B01C405", "Internet of Things (IoT)", 4, 3, _w("1.0", "0.0", "0.0")),
    CourseMaster(30, "21B01C404", "Keamanan Informasi", 4, 3, _w("0.0", "0.0", "1.0")),
    CourseMaster(31, "21B01C403", "Pemodelan & Metode Numerik", 4, 3, _w("0.0", "0.9", "0.0")),
    CourseMaster(32, "21B01C408", "Logika Fuzzy", 4, 3, _w("0.0", "1.0", "0.0")),
)

COURSE_BY_CODE: dict[str, CourseMaster] = {}
for _course in COURSES:
    COURSE_BY_CODE[_course.code.upper()] = _course
    for _alias in _course.aliases:
        COURSE_BY_CODE[_alias.upper()] = _course


def normalize_course_name_text(name: str) -> str:
    text = name.lower()
    text = re.sub(r"\+\s*lab", "", text)
    text = re.sub(r"\(iot\)", "iot", text)
    text = text.replace("&", " dan ")
    text = text.replace("mikroprosessor", "mikroprosesor")
    text = text.replace("algoritma", "algoritme")
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return text.strip()
