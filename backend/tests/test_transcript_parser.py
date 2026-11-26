import io
import zipfile

from openpyxl import Workbook
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from app.domain.transcript_parser import (
    build_transcript_template_csv,
    build_transcript_template_xlsx,
    parse_pdf_transcript,
    parse_spreadsheet_transcript,
)


def _xlsx_bytes_from_rows(rows: list[list[object]]) -> bytes:
    wb = Workbook()
    ws = wb.active
    for row in rows:
        ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    wb.close()
    return buf.getvalue()


def test_xlsx_blocks_formula_in_course_name() -> None:
    xlsx = _xlsx_bytes_from_rows(
        [
            ["semester", "kode_mk", "nama_mk", "sks", "nilai_huruf"],
            [1, "21B01C105", "=1+1", 2, "A"],
        ]
    )
    res = parse_spreadsheet_transcript(xlsx, "transkrip.xlsx")
    assert res["ok"] is False
    assert any("formula" in err.lower() for err in res["errors"])

    xlsx_plus = _xlsx_bytes_from_rows(
        [
            ["semester", "kode_mk", "nama_mk", "sks", "nilai_huruf"],
            [1, "21B01C105", "+CMD|' /C calc'!A0", 2, "A"],
        ]
    )
    res_plus = parse_spreadsheet_transcript(xlsx_plus, "transkrip.xlsx")
    assert res_plus["ok"] is False
    assert any("formula" in err.lower() for err in res_plus["errors"])


def test_xlsx_blocks_macro_or_bad_zip() -> None:
    template = build_transcript_template_xlsx()
    buf = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(template), "r") as zin, zipfile.ZipFile(buf, "w") as zout:
        for item in zin.infolist():
            zout.writestr(item, zin.read(item.filename))
        zout.writestr("xl/vbaProject.bin", b"dummy-macro-payload")

    res = parse_spreadsheet_transcript(buf.getvalue(), "macro.xlsx")
    assert res["ok"] is False
    assert any("makro" in err.lower() for err in res["errors"])

    corrupt = parse_spreadsheet_transcript(b"not-a-zip-file", "broken.xlsx")
    assert corrupt["ok"] is False


def test_csv_blocks_formula_injection() -> None:
    csv_text = "semester,kode_mk,nama_mk,sks,nilai_huruf\r\n1,21B01C105,=HYPERLINK(\"http://x\"),2,A\r\n"
    res = parse_spreadsheet_transcript(csv_text.encode("utf-8"), "transkrip.csv")
    assert res["ok"] is False
    assert any("formula" in err.lower() for err in res["errors"])

    # Official CSV template parses cleanly (with empty grade warnings, not formula errors)
    tpl_csv = build_transcript_template_csv()
    res_tpl = parse_spreadsheet_transcript(tpl_csv, "template.csv")
    assert res_tpl["errors"] == []


def test_pdf_detects_scanned_pdf() -> None:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.drawString(72, 720, "Scan")
    c.showPage()
    c.save()

    res = parse_pdf_transcript(buf.getvalue())
    assert res["ok"] is False
    assert res["isScannedPdf"] is True


def test_pdf_retaken_course_takes_latest_grade() -> None:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setFont("Helvetica", 10)
    c.drawString(50, 760, "TRANSKRIP AKADEMIK MAHASISWA TEKNIK KOMPUTER UNM")
    c.drawString(50, 740, "1  21B01C105  Pendidikan Pancasila  2  C")
    c.drawString(50, 720, "2  21B01C104  Aljabar Linear I      3  B+")
    c.drawString(50, 700, "3  21B01C105  Pendidikan Pancasila  2  A")
    c.showPage()
    c.save()

    res = parse_pdf_transcript(buf.getvalue())
    assert res["ok"] is True
    assert res["isScannedPdf"] is False
    pancasila = next(r for r in res["matchedRows"] if r["courseCode"] == "21B01C105")
    assert pancasila["letterGrade"] == "A"
    assert any("kemunculan terakhir" in w.lower() for w in res["warnings"])
