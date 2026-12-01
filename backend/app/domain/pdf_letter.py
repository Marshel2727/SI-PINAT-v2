from collections.abc import Sequence
from datetime import datetime
from html import escape
import io
from pathlib import Path
from typing import Any

from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

from app.domain.curriculum import SPECIALIZATION_MAP

_LOGO_PATH = Path(__file__).resolve().parent.parent / "data" / "logo-unm-black.png"

_INDONESIAN_MONTHS = {
    1: "Januari",
    2: "Februari",
    3: "Maret",
    4: "April",
    5: "Mei",
    6: "Juni",
    7: "Juli",
    8: "Agustus",
    9: "September",
    10: "Oktober",
    11: "November",
    12: "Desember",
}


def _format_score(val: float | int) -> str:
    return f"{float(val):.2f}".replace(".", ",")


def _format_indonesian_date(dt: datetime) -> str:
    month_name = _INDONESIAN_MONTHS.get(dt.month, "")
    return f"{dt.day} {month_name} {dt.year}"


def _draw_centered(c: canvas.Canvas, text: str, x_center: float, y: float, font: str, size: float) -> None:
    c.setFont(font, size)
    c.drawCentredString(x_center, y, text)


def _draw_paragraph(
    c: canvas.Canvas,
    markup: str,
    x: float,
    y_top: float,
    width: float,
    style: ParagraphStyle,
) -> float:
    para = Paragraph(markup, style)
    _, height = para.wrapOn(c, width, 1000)
    para.drawOn(c, x, y_top - height)
    return y_top - height


def generate_recommendation_letter_pdf(
    *,
    nim: str,
    full_name: str,
    prodi: str,
    class_name: str | None,
    angkatan: int,
    semester: int,
    preferred_code: str | None,
    recommendations: Sequence[dict[str, Any]],
    preference_status: str,
    gap_to_top: float | None,
    calculated_at: datetime | None = None,
    test_attempt_count: int = 1,
) -> bytes:
    """Generate the formal JTIK FT-UNM academic specialization recommendation letter PDF."""
    del semester  # Kept in signature for caller convenience and parity with LetterPdfInput
    calc_dt = calculated_at or datetime.now()

    buf = io.BytesIO()
    page_w, page_h = A4
    margin = 46.0
    content_w = page_w - 2 * margin
    left = margin
    right = page_w - margin

    pdf = canvas.Canvas(buf, pagesize=A4)
    pdf.setTitle(f"Surat Rekomendasi Peminatan - {nim}")
    pdf.setAuthor("Jurusan Teknik Informatika dan Komputer - FT UNM")

    # Kop Surat Resmi JTIK FT-UNM
    kop_top = page_h - margin
    has_logo = _LOGO_PATH.exists()
    if has_logo:
        img = ImageReader(str(_LOGO_PATH))
        iw, ih = img.getSize()
        logo_w = 70.0
        logo_h = logo_w * (ih / iw) if iw else 70.0
        pdf.drawImage(
            img,
            left + 2,
            kop_top - logo_h,
            width=logo_w,
            height=logo_h,
            mask="auto",
        )

    header_left = left + 78.0 if has_logo else left
    header_center = header_left + (right - header_left) / 2.0

    pdf.setFillColorRGB(0, 0, 0)
    y = kop_top - 10.0
    _draw_centered(pdf, "KEMENTERIAN PENDIDIKAN TINGGI, SAINS, DAN TEKNOLOGI", header_center, y, "Times-Roman", 10.5)
    y -= 13.0
    _draw_centered(pdf, "UNIVERSITAS NEGERI MAKASSAR", header_center, y, "Times-Roman", 11.5)
    y -= 13.0
    _draw_centered(pdf, "FAKULTAS TEKNIK", header_center, y, "Times-Roman", 11.5)
    y -= 14.0
    _draw_centered(pdf, "JURUSAN TEKNIK INFORMATIKA DAN KOMPUTER", header_center, y, "Times-Bold", 12.0)
    y -= 12.0
    _draw_centered(pdf, "Alamat: JL. Daeng Tata Raya Parangtambung Makassar - 90224", header_center, y, "Times-Roman", 8.5)
    y -= 10.0
    _draw_centered(
        pdf,
        "Telp. 0411-864935, Fax. 0411 - 861507, HP. 0853-1122-4040, Email: jtik@unm.ac.id | Laman tik.ft.unm.ac.id",
        header_center,
        y,
        "Times-Roman",
        8.0,
    )

    line_y = min(y - 8.0, kop_top - 78.0)
    pdf.setStrokeColorRGB(0, 0, 0)
    pdf.setLineWidth(1.6)
    pdf.line(left, line_y, right, line_y)

    # Judul Surat (Tebal + Garis Bawah) & Nomor Surat
    y = line_y - 24.0
    title_text = "SURAT REKOMENDASI JALUR PEMINATAN AKADEMIK"
    pdf.setFont("Times-Bold", 12.5)
    pdf.drawCentredString(left + content_w / 2.0, y, title_text)
    title_w = pdf.stringWidth(title_text, "Times-Bold", 12.5)
    pdf.setLineWidth(0.9)
    pdf.line(
        left + content_w / 2.0 - title_w / 2.0,
        y - 2.0,
        left + content_w / 2.0 + title_w / 2.0,
        y - 2.0,
    )

    y -= 15.0
    _draw_centered(
        pdf,
        f"Nomor: SIPINAT/{angkatan}/{nim}",
        left + content_w / 2.0,
        y,
        "Times-Roman",
        10.5,
    )

    body_style = ParagraphStyle(
        "Body",
        fontName="Times-Roman",
        fontSize=10.5,
        leading=14.0,
        alignment=TA_LEFT,
    )
    summary_style = ParagraphStyle(
        "Summary",
        fontName="Times-Roman",
        fontSize=10.0,
        leading=13.5,
        alignment=TA_LEFT,
    )

    y -= 18.0
    y = _draw_paragraph(
        pdf,
        "Berdasarkan hasil evaluasi nilai transkrip akademik dan tes kompetensi pada Sistem Rekomendasi "
        "Jalur Peminatan (SI-PINAT) Jurusan Teknik Informatika dan Komputer Fakultas Teknik Universitas "
        "Negeri Makassar, diterangkan bahwa:",
        left,
        y,
        content_w,
        body_style,
    )

    # Blok Biodata
    pref_info = SPECIALIZATION_MAP.get(preferred_code) if preferred_code else None
    pref_name = pref_info.name if pref_info else "-"
    prodi_label = f"{prodi} ({class_name})" if class_name else prodi

    bio_rows = [
        ("Nama", full_name, True),
        ("NIM", nim, False),
        ("Program Studi", prodi_label, False),
        ("Peminatan Awal", pref_name, False),
        ("Keperluan", "Konsultasi Pemilihan Jalur Peminatan dengan Dosen PA", False),
    ]

    y -= 10.0
    for label, val, is_bold in bio_rows:
        pdf.setFont("Times-Roman", 10.5)
        pdf.drawString(left + 18.0, y - 10.0, label)
        val_font = "Times-Bold" if is_bold else "Times-Roman"
        val_style = ParagraphStyle(
            f"BioVal_{label}",
            fontName=val_font,
            fontSize=10.5,
            leading=13.0,
            alignment=TA_LEFT,
        )
        next_y = _draw_paragraph(
            pdf,
            f": {escape(str(val))}",
            left + 132.0,
            y,
            content_w - 132.0,
            val_style,
        )
        y = next_y - 3.0

    y -= 8.0
    test_source_phrase = (
        f"rata-rata {test_attempt_count} percobaan tes kompetensi"
        if test_attempt_count > 1
        else "tes kompetensi"
    )
    y = _draw_paragraph(
        pdf,
        "Hasil perhitungan kesesuaian menggunakan metode Fuzzy Sugeno Orde-0 berdasarkan capaian "
        f"mata kuliah Semester 1–4 dan {test_source_phrase} disajikan pada tabel berikut:",
        left,
        y,
        content_w,
        body_style,
    )

    # Tabel Resmi 6 Kolom Bergaris Hitam
    y -= 10.0
    col_widths = [34.0, content_w - 322.0, 78.0, 64.0, 74.0, 72.0]
    headers = ["No.", "Jalur Peminatan", "Skor Akademik", "Skor Tes", "Kesesuaian", "Peringkat"]
    row_height = 22.0

    def draw_table_row(cells: list[str], top_y: float, bold: bool) -> float:
        cx = left
        font_name = "Times-Bold" if bold else "Times-Roman"
        pdf.setLineWidth(0.7)
        for idx_col, txt in enumerate(cells):
            w_col = col_widths[idx_col]
            pdf.rect(cx, top_y - row_height, w_col, row_height, stroke=1, fill=0)
            pdf.setFont(font_name, 9.5)
            text_y = top_y - 14.5
            if idx_col == 1:
                pdf.drawString(cx + 5.0, text_y, txt)
            else:
                pdf.drawCentredString(cx + w_col / 2.0, text_y, txt)
            cx += w_col
        return top_y - row_height

    y = draw_table_row(headers, y, bold=True)
    for idx, rec in enumerate(recommendations, start=1):
        is_winner = int(rec["rankPosition"]) == 1
        row_cells = [
            f"{idx}.",
            str(rec["specializationName"]),
            _format_score(rec["academicScore"]),
            _format_score(rec["competencyScore"]),
            f"{_format_score(rec['suitabilityScore'])}%",
            f"#{rec['rankPosition']}",
        ]
        y = draw_table_row(row_cells, y, bold=is_winner)

    # Ringkasan Rekomendasi & Keterangan
    y -= 12.0
    top_recs = [r for r in recommendations if int(r["rankPosition"]) == 1]
    top_names = ", ".join(
        f"{r['specializationName']} ({_format_score(r['suitabilityScore'])}%)"
        for r in top_recs
    )
    if preference_status == "SANGAT_SESUAI":
        status_text = (
            "Sesuai rekomendasi — pilihan peminatan awal sejalan dengan hasil tertinggi sistem."
        )
    elif preference_status == "EVALUASI_MINAT":
        status_text = (
            f"Perlu pertimbangan PA — terdapat selisih {_format_score(gap_to_top or 0)} "
            f"poin dari pilihan awal ({pref_name})."
        )
    else:
        status_text = "Belum ada pilihan peminatan awal sebagai pembanding."

    y = _draw_paragraph(
        pdf,
        f"<b>Rekomendasi Utama:</b> {escape(top_names)}",
        left,
        y,
        content_w,
        summary_style,
    )
    y -= 4.0
    y = _draw_paragraph(
        pdf,
        f"<b>Evaluasi Pilihan Awal:</b> {escape(status_text)}",
        left,
        y,
        content_w,
        summary_style,
    )

    y -= 12.0
    y = _draw_paragraph(
        pdf,
        "Demikian surat rekomendasi ini diberikan untuk dipergunakan sebagai bahan konsultasi "
        "akademik sebagaimana mestinya.",
        left,
        y,
        content_w,
        body_style,
    )

    # Tanggal Kanan & Blok Tanda Tangan
    sig_top_y = min(y - 20.0, 140.0 + margin)
    if y - 20.0 > 186.0:
        sig_top_y = y - 20.0
    right_col_x = left + content_w - 220.0
    date_str = _format_indonesian_date(calc_dt)

    pdf.setFont("Times-Roman", 10.5)
    pdf.drawString(right_col_x, sig_top_y, f"Makassar, {date_str}")
    pdf.drawString(left, sig_top_y - 18.0, "Mahasiswa Yang Bersangkutan,")
    pdf.drawString(right_col_x, sig_top_y - 18.0, "Dosen Penasehat Akademik (PA),")

    pdf.setFont("Times-Bold", 10.5)
    pdf.drawString(left, sig_top_y - 72.0, full_name)
    pdf.setFont("Times-Roman", 10.5)
    pdf.drawString(left, sig_top_y - 86.0, f"NIM. {nim}")

    pdf.drawString(right_col_x, sig_top_y - 72.0, "_____________________________")
    pdf.drawString(right_col_x, sig_top_y - 86.0, "NIP.")

    pdf.showPage()
    pdf.save()
    return buf.getvalue()
