from collections.abc import Sequence
import csv
from functools import lru_cache
import io
from pathlib import Path
import re
from typing import Any
import zipfile

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from pypdf import PdfReader

from app.domain.curriculum import (
    COURSES,
    CourseMaster,
    normalize_course_name_text,
    normalize_letter_grade,
)

_MAX_ZIP_ENTRIES = 1000
_MAX_ZIP_UNCOMPRESSED_BYTES = 40 * 1024 * 1024  # 40 MB
_MAX_XLSX_ROWS = 1000
_MAX_PDF_PAGES = 30
_FORMULA_PREFIXES = ("=", "+", "-", "@")

_CODE_REGEX = re.compile(r"\b21B(?:01|10)C\d{3}\b", re.IGNORECASE)
_ANY_CODE_REGEX = re.compile(r"\b[A-Z0-9][A-Z0-9._-]{2,19}\b")
_GRADE_TOKEN_REGEX = re.compile(
    r"(?:^|[\s|;:,])(A-|A|B\+|B-|B|C\+|C-|C|D\+|D-|D|E)(?=$|[\s|;:,])"
)


def _build_lookup(active_courses: Sequence[CourseMaster]) -> dict[str, CourseMaster]:
    lookup: dict[str, CourseMaster] = {}
    for c in active_courses:
        lookup[c.code.upper()] = c
        for alias in c.aliases:
            lookup[alias.upper()] = c
    return lookup


def safe_spreadsheet_text(value: Any) -> str:
    """Prefix dangerous spreadsheet formula triggers with a single quote."""
    text = str("" if value is None else value).strip()
    if text.lstrip().startswith(_FORMULA_PREFIXES):
        return "'" + text
    return text


@lru_cache(maxsize=16)
def _build_cached_template_xlsx(
    course_rows: tuple[tuple[int, str, str, int], ...],
) -> bytes:
    wb = Workbook()
    wb.properties.creator = "SI-PINAT TEKOM UNM"
    wb.properties.title = "Template Transkrip Nilai SI-PINAT"

    sheet = wb.active
    sheet.title = "Transkrip Nilai"
    sheet.freeze_panes = "A2"

    headers = ["Semester", "Kode MK", "Nama Mata Kuliah", "SKS", "Nilai Huruf"]
    sheet.append(headers)
    sheet.row_dimensions[1].height = 24

    header_fill = PatternFill(fill_type="solid", start_color="011E60", end_color="011E60")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    header_align = Alignment(vertical="center", horizontal="center")
    thin_border_side = Side(style="thin", color="CBD5E1")
    gold_bottom_side = Side(style="medium", color="F7B700")
    header_border = Border(
        top=thin_border_side,
        bottom=gold_bottom_side,
        left=thin_border_side,
        right=thin_border_side,
    )

    for col_idx in range(1, 6):
        cell = sheet.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = header_align
        cell.border = header_border

    body_font = Font(name="Calibri", size=10.5, color="0F172A")
    cell_side = Side(style="thin", color="E2E8F0")
    cell_border = Border(top=cell_side, bottom=cell_side, left=cell_side, right=cell_side)
    zebra_fills = (
        PatternFill(fill_type="solid", start_color="FFFFFF", end_color="FFFFFF"),
        PatternFill(fill_type="solid", start_color="F2F1EF", end_color="F2F1EF"),
    )

    for idx, (semester, code, name, credits) in enumerate(course_rows):
        row_num = idx + 2
        sheet.append(
            [
                semester,
                safe_spreadsheet_text(code),
                safe_spreadsheet_text(name),
                credits,
                "",
            ]
        )
        sheet.row_dimensions[row_num].height = 20
        fill = zebra_fills[idx % 2]
        for col_idx in range(1, 6):
            cell = sheet.cell(row=row_num, column=col_idx)
            cell.fill = fill
            cell.font = body_font
            cell.border = cell_border
            cell.alignment = Alignment(
                vertical="center",
                horizontal="left" if col_idx == 3 else "center",
            )

    last_row = len(course_rows) + 1
    dv = DataValidation(
        type="list",
        formula1='"A,A-,B+,B,B-,C+,C,C-,D+,D,D-,E"',
        allow_blank=False,
        showErrorMessage=True,
        errorTitle="Nilai Tidak Valid",
        error="Pilih nilai huruf resmi UNM: A, A-, B+, B, B-, C+, C, C-, D+, D, D-, atau E.",
    )
    sheet.add_data_validation(dv)
    dv.add(f"E2:E{last_row}")

    sheet.column_dimensions["A"].width = 12
    sheet.column_dimensions["B"].width = 16
    sheet.column_dimensions["C"].width = 40
    sheet.column_dimensions["D"].width = 10
    sheet.column_dimensions["E"].width = 15

    buf = io.BytesIO()
    wb.save(buf)
    wb.close()
    return buf.getvalue()


def build_transcript_template_xlsx(courses: Sequence[CourseMaster] | None = None) -> bytes:
    """Build the official Excel (.xlsx) transcript template with grade dropdown."""
    active_courses = list(courses if courses is not None else COURSES)
    key = tuple((c.semester, c.code, c.name, c.credits) for c in active_courses)
    return _build_cached_template_xlsx(key)


@lru_cache(maxsize=16)
def _build_cached_template_csv(
    course_rows: tuple[tuple[int, str, str, int], ...],
) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\r\n", quoting=csv.QUOTE_MINIMAL)
    writer.writerow(["semester", "kode_mk", "nama_mk", "sks", "nilai_huruf"])
    for semester, code, name, credits in course_rows:
        writer.writerow(
            [
                safe_spreadsheet_text(semester),
                safe_spreadsheet_text(code),
                safe_spreadsheet_text(name),
                safe_spreadsheet_text(credits),
                "",
            ]
        )
    return ("\ufeff" + buf.getvalue()).encode("utf-8")


def build_transcript_template_csv(courses: Sequence[CourseMaster] | None = None) -> bytes:
    """Build the UTF-8 BOM CSV transcript template with formula-safe cells."""
    active_courses = list(courses if courses is not None else COURSES)
    key = tuple((c.semester, c.code, c.name, c.credits) for c in active_courses)
    return _build_cached_template_csv(key)


def _detect_column_indices(headers: list[str]) -> dict[str, int]:
    norm = [
        re.sub(r"[^a-z0-9]+", "_", str(h).lower()).strip("_")
        for h in headers
    ]

    def find_col(candidates: tuple[str, ...]) -> int:
        for idx, col in enumerate(norm):
            if col in candidates:
                return idx
        return -1

    return {
        "codeIdx": find_col(("kode_mk", "kode", "code", "kd_mk")),
        "nameIdx": find_col(("nama_mk", "nama_mata_kuliah", "mata_kuliah", "nama", "name")),
        "gradeIdx": find_col(("nilai_huruf", "nilai", "huruf", "hm", "grade")),
        "semIdx": find_col(("semester", "sem", "smt")),
    }


def _resolve_course(
    raw_code: str,
    raw_name: str,
    active_courses: Sequence[CourseMaster],
    code_lookup: dict[str, CourseMaster],
) -> tuple[CourseMaster, str] | None:
    clean_code = raw_code.strip().lstrip("'").upper()
    if clean_code and clean_code in code_lookup:
        return code_lookup[clean_code], "CODE"

    norm_name = normalize_course_name_text(raw_name.lstrip("'"))
    if norm_name:
        for course in active_courses:
            if normalize_course_name_text(course.name) == norm_name:
                return course, "NAME"
        if len(norm_name) >= 5:
            for course in active_courses:
                norm_course = normalize_course_name_text(course.name)
                if norm_name in norm_course or norm_course in norm_name:
                    return course, "NAME"
    return None


def _empty_result(
    source_type: str,
    errors: list[str],
    warnings: list[str] | None = None,
    *,
    active_courses: Sequence[CourseMaster] | None = None,
    is_scanned_pdf: bool = False,
    raw_text_preview: str | None = None,
) -> dict[str, Any]:
    course_list = active_courses if active_courses is not None else COURSES
    res: dict[str, Any] = {
        "ok": False,
        "isScannedPdf": is_scanned_pdf,
        "sourceType": source_type,
        "matchedRows": [],
        "missingCourseCodes": [c.code for c in course_list],
        "errors": errors,
        "warnings": warnings or [],
    }
    if raw_text_preview is not None:
        res["rawTextPreview"] = raw_text_preview
    return res


def parse_spreadsheet_transcript(
    content: bytes,
    filename: str,
    courses: Sequence[CourseMaster] | None = None,
) -> dict[str, Any]:
    """Parse an uploaded .xlsx or .csv transcript into a TranscriptParseResult dict."""
    active_courses = list(courses if courses is not None else COURSES)
    code_lookup = _build_lookup(active_courses)
    is_csv = filename.lower().endswith(".csv")
    source_type = "CSV" if is_csv else "EXCEL"
    errors: list[str] = []
    warnings: list[str] = []
    raw_rows: list[tuple[int, list[str]]] = []

    if is_csv:
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError:
            return _empty_result(
                source_type,
                ["Berkas CSV harus menggunakan encoding UTF-8."],
                active_courses=active_courses,
            )

        lines = [line for line in text.splitlines() if line.strip()]
        if len(lines) < 2:
            return _empty_result(
                source_type,
                ["Berkas CSV kosong atau hanya berisi baris header."],
                active_courses=active_courses,
            )
        delimiter = ";" if (";" in lines[0] and "," not in lines[0]) else ","
        try:
            parsed_csv = list(csv.reader(lines, delimiter=delimiter))
        except csv.Error:
            return _empty_result(
                source_type,
                ["Format berkas CSV tidak valid."],
                active_courses=active_courses,
            )

        for idx, cells in enumerate(parsed_csv, start=1):
            cleaned_cells = [str(c).strip() for c in cells]
            if any(cleaned_cells):
                raw_rows.append((idx, cleaned_cells))
    else:
        buf = io.BytesIO(content)
        if not zipfile.is_zipfile(buf):
            return _empty_result(
                source_type,
                ["File Excel (.xlsx) tidak dapat dibaca atau rusak."],
                active_courses=active_courses,
            )
        try:
            with zipfile.ZipFile(buf) as archive:
                entries = archive.infolist()
                if len(entries) > _MAX_ZIP_ENTRIES:
                    return _empty_result(
                        source_type,
                        ["Struktur arsip Excel melebihi batas jumlah entri yang diizinkan."],
                        active_courses=active_courses,
                    )
                if sum(e.file_size for e in entries) > _MAX_ZIP_UNCOMPRESSED_BYTES:
                    return _empty_result(
                        source_type,
                        ["Ukuran dekompresi file Excel terlalu besar (maksimal 40 MB)."],
                        active_courses=active_courses,
                    )
                for entry in entries:
                    lower_name = entry.filename.lower()
                    if (
                        "vbaproject" in lower_name
                        or ".." in Path(entry.filename).parts
                        or entry.filename.startswith(("/", "\\"))
                    ):
                        return _empty_result(
                            source_type,
                            ["File Excel mengandung makro atau struktur arsip yang tidak diizinkan."],
                            active_courses=active_courses,
                        )
                names = set(archive.namelist())
                if "[Content_Types].xml" not in names or "xl/workbook.xml" not in names:
                    return _empty_result(
                        source_type,
                        ["Berkas bukan workbook XLSX yang valid."],
                        active_courses=active_courses,
                    )
        except zipfile.BadZipFile:
            return _empty_result(
                source_type,
                ["File Excel (.xlsx) tidak dapat dibaca atau rusak."],
                active_courses=active_courses,
            )

        wb = None
        try:
            buf.seek(0)
            wb = load_workbook(buf, read_only=True, data_only=False, keep_links=False)
            if not wb.worksheets:
                return _empty_result(
                    source_type,
                    ["Workbook Excel tidak memiliki worksheet."],
                    active_courses=active_courses,
                )
            sheet = wb.worksheets[0]
            for row_idx, row in enumerate(sheet.iter_rows(), start=1):
                if row_idx > _MAX_XLSX_ROWS:
                    return _empty_result(
                        source_type,
                        [f"Jumlah baris Excel melebihi batas maksimal ({_MAX_XLSX_ROWS} baris)."],
                        active_courses=active_courses,
                    )
                vals: list[str] = []
                for cell in row:
                    if cell.data_type == "f":
                        return _empty_result(
                            source_type,
                            [f"Baris {row_idx}: formula spreadsheet tidak diperbolehkan."],
                            active_courses=active_courses,
                        )
                    vals.append("" if cell.value is None else str(cell.value).strip())
                if any(vals):
                    raw_rows.append((row_idx, vals))
        except Exception:
            return _empty_result(
                source_type,
                ["File Excel (.xlsx) tidak dapat dibaca atau rusak."],
                active_courses=active_courses,
            )
        finally:
            if wb is not None:
                wb.close()

    if len(raw_rows) < 2:
        return _empty_result(
            source_type,
            ["Tidak ditemukan baris data mata kuliah setelah header."],
            active_courses=active_courses,
        )

    col_indices = _detect_column_indices(raw_rows[0][1])
    code_idx = col_indices["codeIdx"]
    name_idx = col_indices["nameIdx"]
    grade_idx = col_indices["gradeIdx"]

    if (code_idx == -1 and name_idx == -1) or grade_idx == -1:
        return _empty_result(
            source_type,
            [
                "Kolom wajib tidak ditemukan. Gunakan template resmi dengan kolom: "
                "semester, kode_mk, nama_mk, nilai_huruf."
            ],
            active_courses=active_courses,
        )

    seen: set[str] = set()
    matched_rows: list[dict[str, Any]] = []

    for row_number, cells in raw_rows[1:]:
        raw_code = cells[code_idx] if 0 <= code_idx < len(cells) else ""
        raw_name = cells[name_idx] if 0 <= name_idx < len(cells) else ""
        raw_grade = cells[grade_idx] if 0 <= grade_idx < len(cells) else ""

        if not raw_code and not raw_name and not raw_grade:
            continue

        if any(str(val).lstrip().startswith(_FORMULA_PREFIXES) for val in cells):
            errors.append(f"Baris {row_number}: formula spreadsheet tidak diperbolehkan.")
            continue

        resolved = _resolve_course(raw_code, raw_name, active_courses, code_lookup)
        if resolved is None:
            label = raw_code or raw_name
            warnings.append(
                f'Baris {row_number}: mata kuliah "{label}" di luar kurikulum aktif ({len(active_courses)} MK Semester 1–4, dilewati).'
            )
            continue

        course, matched_by = resolved
        if course.code in seen:
            errors.append(
                f"Baris {row_number}: kode mata kuliah {course.code} ({course.name}) duplikat."
            )
            continue

        if not raw_grade:
            warnings.append(
                f"Baris {row_number}: nilai huruf untuk {course.code} ({course.name}) masih kosong."
            )
            continue

        conv = normalize_letter_grade(raw_grade)
        if conv is None:
            errors.append(
                f'Baris {row_number}: nilai huruf "{raw_grade}" pada {course.name} tidak valid. '
                "Gunakan skala UNM: A, A-, B+, B, B-, C+, C, C-, D+, D, D-, E."
            )
            continue

        seen.add(course.code)
        matched_rows.append(
            {
                "rowNumber": row_number,
                "semester": course.semester,
                "courseCode": course.code,
                "courseName": course.name,
                "credits": course.credits,
                "letterGrade": conv.letter,
                "gradePoints": float(conv.points),
                "normalizedScore": float(conv.normalized),
                "matchedBy": matched_by,
            }
        )

    missing_course_codes = [c.code for c in active_courses if c.code not in seen]

    return {
        "ok": len(errors) == 0 and len(matched_rows) > 0,
        "isScannedPdf": False,
        "sourceType": source_type,
        "matchedRows": matched_rows,
        "missingCourseCodes": missing_course_codes,
        "errors": errors,
        "warnings": warnings,
    }


def parse_pdf_transcript(
    content: bytes,
    courses: Sequence[CourseMaster] | None = None,
) -> dict[str, Any]:
    """Extract course grades from a digital SIAKAD UNM PDF transcript."""
    active_courses = list(courses if courses is not None else COURSES)
    code_lookup = _build_lookup(active_courses)

    if not content.startswith(b"%PDF-"):
        return _empty_result(
            "PDF",
            ["File PDF tidak dapat dibaca atau rusak."],
            active_courses=active_courses,
        )

    try:
        reader = PdfReader(io.BytesIO(content))
    except Exception:
        return _empty_result(
            "PDF",
            ["File PDF tidak dapat dibaca atau rusak."],
            active_courses=active_courses,
        )

    if reader.is_encrypted:
        return _empty_result(
            "PDF",
            ["File PDF terenkripsi atau terkunci kata sandi tidak didukung."],
            active_courses=active_courses,
        )

    if len(reader.pages) > _MAX_PDF_PAGES:
        return _empty_result(
            "PDF",
            [f"File PDF terlalu panjang (maksimal {_MAX_PDF_PAGES} halaman)."],
            active_courses=active_courses,
        )

    try:
        full_text = "\n".join((page.extract_text() or "") for page in reader.pages).strip()
    except Exception:
        return _empty_result(
            "PDF",
            ["File PDF tidak dapat dibaca atau rusak."],
            active_courses=active_courses,
        )

    meaningful_chars = re.sub(r"[^a-zA-Z0-9]", "", full_text)
    if len(meaningful_chars) < 40:
        return _empty_result(
            "PDF",
            [
                "PDF ini terdeteksi sebagai hasil scan/foto (tidak memiliki lapisan teks digital). "
                "Sistem hanya membaca PDF Transkrip digital asli dari SIAKAD ('Save as PDF')."
            ],
            warnings=[
                "Cara membedakan: coba blok/salin teks di PDF tersebut. Jika teks tidak bisa diblok, "
                "berarti itu gambar scan — silakan unduh PDF asli dari SIAKAD, gunakan template Excel, "
                "atau isi secara manual."
            ],
            active_courses=active_courses,
            is_scanned_pdf=True,
        )

    lines = [
        re.sub(r"\s+", " ", raw_line).strip()
        for raw_line in full_text.splitlines()
    ]
    lines = [line for line in lines if line]

    matched_map: dict[str, dict[str, Any]] = {}
    warnings: list[str] = []
    course_order = {c.code: idx for idx, c in enumerate(active_courses)}

    for idx, line in enumerate(lines):
        code_matches = _CODE_REGEX.findall(line)
        resolved: tuple[CourseMaster, str] | None = None
        matched_code_token: str | None = None

        if code_matches:
            candidate = code_lookup.get(code_matches[0].upper())
            if candidate is not None:
                resolved = (candidate, "CODE")
                matched_code_token = code_matches[0].upper()

        if resolved is None:
            for tok in _ANY_CODE_REGEX.findall(line.upper()):
                candidate = code_lookup.get(tok)
                if candidate is not None:
                    resolved = (candidate, "CODE")
                    matched_code_token = tok
                    break

        if resolved is None:
            norm_line = normalize_course_name_text(line)
            for course in active_courses:
                nc = normalize_course_name_text(course.name)
                if len(nc) >= 6 and nc in norm_line:
                    resolved = (course, "NAME")
                    break

        if resolved is None:
            continue

        course, matched_by = resolved
        search_segment = line
        if matched_code_token:
            pos = line.upper().find(matched_code_token)
            if pos >= 0:
                search_segment = line[pos + len(matched_code_token) :]

        normalized_segment = re.sub(r"[\u2212\u2013\u2014]", "-", search_segment)
        tokens = _GRADE_TOKEN_REGEX.findall(normalized_segment)

        if not tokens and idx + 1 < len(lines):
            next_segment = re.sub(r"[\u2212\u2013\u2014]", "-", lines[idx + 1])
            next_tokens = _GRADE_TOKEN_REGEX.findall(next_segment)
            if 0 < len(next_tokens) <= 2:
                tokens.append(next_tokens[-1])

        if not tokens:
            if course.code not in matched_map:
                warnings.append(
                    f"Mata kuliah {course.code} ({course.name}) ditemukan di PDF, "
                    "tetapi nilai hurufnya tidak terbaca otomatis."
                )
            continue

        conv = normalize_letter_grade(tokens[-1])
        if conv is None:
            continue

        if course.code in matched_map:
            warnings.append(
                f"Mata kuliah {course.code} ({course.name}) muncul lebih dari sekali di PDF "
                f"(mata kuliah ulang); menggunakan nilai kemunculan terakhir ({conv.letter})."
            )

        matched_map[course.code] = {
            "rowNumber": idx + 1,
            "semester": course.semester,
            "courseCode": course.code,
            "courseName": course.name,
            "credits": course.credits,
            "letterGrade": conv.letter,
            "gradePoints": float(conv.points),
            "normalizedScore": float(conv.normalized),
            "matchedBy": matched_by,
        }

    matched_rows = sorted(matched_map.values(), key=lambda r: course_order[r["courseCode"]])
    missing_course_codes = [c.code for c in active_courses if c.code not in matched_map]

    if not matched_rows:
        return {
            "ok": False,
            "isScannedPdf": False,
            "sourceType": "PDF",
            "matchedRows": [],
            "missingCourseCodes": missing_course_codes,
            "errors": [
                "Teks PDF terbaca, namun tidak ada mata kuliah Kurikulum Teknik Komputer UNM "
                "(Semester 1–4) yang cocok. Pastikan dokumen yang diunggah adalah Transkrip Nilai "
                "Teknik Komputer UNM atau gunakan template Excel."
            ],
            "warnings": warnings,
            "rawTextPreview": "\n".join(lines[:8]),
        }

    return {
        "ok": True,
        "isScannedPdf": False,
        "sourceType": "PDF",
        "matchedRows": matched_rows,
        "missingCourseCodes": missing_course_codes,
        "errors": [],
        "warnings": warnings,
    }
