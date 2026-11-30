from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any, Literal

from app.domain.curriculum import (
    COURSES,
    CourseMaster,
    SPECIALIZATION_MAP,
    SPECIALIZATIONS,
    SpecializationCode,
)

FuzzyLabel = Literal["LOW", "MEDIUM", "HIGH"]
InputFuzzyLabel = FuzzyLabel
OutputFuzzyLabel = Literal["VERY_LOW", "LOW", "MEDIUM", "HIGH", "VERY_HIGH"]


@dataclass(frozen=True)
class FuzzySetDefinition:
    code: InputFuzzyLabel | OutputFuzzyLabel
    label_id: str
    shape: Literal["TRAPEZOID", "TRIANGLE"]
    points: tuple[Decimal, ...]


# Model B+ Input Fuzzy Sets — Segitiga UNM / Partisi Ruspini (0-50-100)
INPUT_FUZZY_SETS: dict[InputFuzzyLabel, FuzzySetDefinition] = {
    "LOW": FuzzySetDefinition(
        code="LOW",
        label_id="Rendah",
        shape="TRIANGLE",
        points=(Decimal("0"), Decimal("0"), Decimal("50")),
    ),
    "MEDIUM": FuzzySetDefinition(
        code="MEDIUM",
        label_id="Sedang",
        shape="TRIANGLE",
        points=(Decimal("0"), Decimal("50"), Decimal("100")),
    ),
    "HIGH": FuzzySetDefinition(
        code="HIGH",
        label_id="Tinggi",
        shape="TRIANGLE",
        points=(Decimal("50"), Decimal("100"), Decimal("100")),
    ),
}

# Alias dipertahankan untuk kompatibilitas impor lama
PROPOSAL_FUZZY_SETS = INPUT_FUZZY_SETS

# Model B+ Output Fuzzy Sets — 5 Tingkatan Simetris (0-25-50-75-100)
OUTPUT_FUZZY_SETS: dict[OutputFuzzyLabel, FuzzySetDefinition] = {
    "VERY_LOW": FuzzySetDefinition(
        code="VERY_LOW",
        label_id="Sangat Rendah",
        shape="TRIANGLE",
        points=(Decimal("0"), Decimal("0"), Decimal("25")),
    ),
    "LOW": FuzzySetDefinition(
        code="LOW",
        label_id="Rendah",
        shape="TRIANGLE",
        points=(Decimal("0"), Decimal("25"), Decimal("50")),
    ),
    "MEDIUM": FuzzySetDefinition(
        code="MEDIUM",
        label_id="Sedang",
        shape="TRIANGLE",
        points=(Decimal("25"), Decimal("50"), Decimal("75")),
    ),
    "HIGH": FuzzySetDefinition(
        code="HIGH",
        label_id="Tinggi",
        shape="TRIANGLE",
        points=(Decimal("50"), Decimal("75"), Decimal("100")),
    ),
    "VERY_HIGH": FuzzySetDefinition(
        code="VERY_HIGH",
        label_id="Sangat Tinggi",
        shape="TRIANGLE",
        points=(Decimal("75"), Decimal("100"), Decimal("100")),
    ),
}


@dataclass(frozen=True)
class FuzzyRule:
    code: str
    academic: InputFuzzyLabel
    competency: InputFuzzyLabel
    output: OutputFuzzyLabel
    description: str


PROPOSAL_FUZZY_RULES: tuple[FuzzyRule, ...] = (
    FuzzyRule("R1", "LOW", "LOW", "VERY_LOW", "Akademik Rendah AND Tes Rendah -> Kesesuaian Sangat Rendah"),
    FuzzyRule("R2", "LOW", "MEDIUM", "LOW", "Akademik Rendah AND Tes Sedang -> Kesesuaian Rendah"),
    FuzzyRule("R3", "LOW", "HIGH", "MEDIUM", "Akademik Rendah AND Tes Tinggi -> Kesesuaian Sedang"),
    FuzzyRule("R4", "MEDIUM", "LOW", "LOW", "Akademik Sedang AND Tes Rendah -> Kesesuaian Rendah"),
    FuzzyRule("R5", "MEDIUM", "MEDIUM", "MEDIUM", "Akademik Sedang AND Tes Sedang -> Kesesuaian Sedang"),
    FuzzyRule("R6", "MEDIUM", "HIGH", "HIGH", "Akademik Sedang AND Tes Tinggi -> Kesesuaian Tinggi"),
    FuzzyRule("R7", "HIGH", "LOW", "MEDIUM", "Akademik Tinggi AND Tes Rendah -> Kesesuaian Sedang"),
    FuzzyRule("R8", "HIGH", "MEDIUM", "HIGH", "Akademik Tinggi AND Tes Sedang -> Kesesuaian Tinggi"),
    FuzzyRule("R9", "HIGH", "HIGH", "VERY_HIGH", "Akademik Tinggi AND Tes Tinggi -> Kesesuaian Sangat Tinggi"),
)

_ZERO = Decimal("0")
_ONE = Decimal("1")
_TWO = Decimal("2")
_HUNDRED = Decimal("100")


def _to_decimal(val: Decimal | int | float | str) -> Decimal:
    if isinstance(val, Decimal):
        dec = val
    elif isinstance(val, int):
        dec = Decimal(val)
    elif isinstance(val, float):
        dec = Decimal(str(val))
    else:
        try:
            dec = Decimal(str(val).strip())
        except (InvalidOperation, ValueError) as exc:
            raise ValueError("Nilai numerik fuzzy tidak valid.") from exc
    if not dec.is_finite():
        raise ValueError("Nilai input fuzzy tidak valid.")
    return dec


def round_dec(val: Decimal | int | float | str, places: int = 2) -> Decimal:
    """Round using exact Decimal ROUND_HALF_UP arithmetic."""
    dec = _to_decimal(val)
    quantum = Decimal(10) ** -places
    return dec.quantize(quantum, rounding=ROUND_HALF_UP)


def membership_degree(x: Decimal | int | float | str, definition: FuzzySetDefinition) -> Decimal:
    """Compute crisp membership degree in [0, 1] using exact Decimal arithmetic."""
    xd = _to_decimal(x)
    if definition.shape == "TRIANGLE":
        a, b, c = definition.points
        d = c
    else:
        a, b, c, d = definition.points

    if xd < a or xd > d:
        return _ZERO

    if definition.shape == "TRIANGLE":
        if xd == b:
            return _ONE
        if xd < b:
            if b == a:
                return _ONE
            return max(_ZERO, min(_ONE, (xd - a) / (b - a)))
        if c == b:
            return _ONE
        return max(_ZERO, min(_ONE, (c - xd) / (c - b)))

    if b <= xd <= c:
        return _ONE
    if xd < b:
        if b == a:
            return _ONE
        return max(_ZERO, min(_ONE, (xd - a) / (b - a)))
    if d == c:
        return _ONE
    return max(_ZERO, min(_ONE, (d - xd) / (d - c)))


def _build_z_grid(step: Decimal) -> list[Decimal]:
    if step < Decimal("0.01") or step > _ONE:
        raise ValueError("Sampling step fuzzy harus berada dalam rentang 0.01 hingga 1.0.")
    values: list[Decimal] = []
    i = 0
    while True:
        z = i * step
        if z >= _HUNDRED:
            break
        values.append(z)
        i += 1
    if not values or values[-1] < _HUNDRED:
        values.append(_HUNDRED)
    return values


def _evaluate_mamdani_core(
    academic: Decimal | int | float | str,
    competency: Decimal | int | float | str,
    sampling_step: Decimal | int | float | str = Decimal("0.1"),
) -> tuple[dict[str, Any], Decimal, Decimal, Decimal]:
    acad_raw = _to_decimal(academic)
    comp_raw = _to_decimal(competency)
    step_dec = _to_decimal(sampling_step)

    if acad_raw < _ZERO or acad_raw > _HUNDRED or comp_raw < _ZERO or comp_raw > _HUNDRED:
        raise ValueError("Skor masukan fuzzy harus berada dalam rentang 0 hingga 100.")

    # Quantize crisp inputs to 4 decimals before fuzzification
    acad_q = round_dec(acad_raw, 4)
    comp_q = round_dec(comp_raw, 4)

    acad_raw_degrees: dict[InputFuzzyLabel, Decimal] = {
        label: membership_degree(acad_q, fs)
        for label, fs in INPUT_FUZZY_SETS.items()
    }
    comp_raw_degrees: dict[InputFuzzyLabel, Decimal] = {
        label: membership_degree(comp_q, fs)
        for label, fs in INPUT_FUZZY_SETS.items()
    }

    acad_degrees = {k: float(round_dec(v, 4)) for k, v in acad_raw_degrees.items()}
    comp_degrees = {k: float(round_dec(v, 4)) for k, v in comp_raw_degrees.items()}

    # Use unrounded alpha values for output aggregation; round only for trace output
    max_alpha_by_output: dict[OutputFuzzyLabel, Decimal] = {
        label: _ZERO for label in OUTPUT_FUZZY_SETS
    }
    rule_activations: list[dict[str, Any]] = []

    for rule in PROPOSAL_FUZZY_RULES:
        da = acad_raw_degrees[rule.academic]
        dc = comp_raw_degrees[rule.competency]
        alpha = min(da, dc)
        if alpha > max_alpha_by_output[rule.output]:
            max_alpha_by_output[rule.output] = alpha
        rule_activations.append(
            {
                "ruleCode": rule.code,
                "academicSet": rule.academic,
                "competencySet": rule.competency,
                "outputSet": rule.output,
                "academicDegree": float(round_dec(da, 4)),
                "competencyDegree": float(round_dec(dc, 4)),
                "alpha": float(round_dec(alpha, 4)),
                "description": rule.description,
            }
        )

    def _aggregated_output_mu(z_val: Decimal) -> Decimal:
        return max(
            min(max_alpha_by_output[label], membership_degree(z_val, fs))
            for label, fs in OUTPUT_FUZZY_SETS.items()
        )

    z_grid = _build_z_grid(step_dec)
    mu_grid: list[Decimal] = [_aggregated_output_mu(z) for z in z_grid]

    area = _ZERO
    moment = _ZERO
    for i in range(len(z_grid) - 1):
        z0 = z_grid[i]
        z1 = z_grid[i + 1]
        dx = z1 - z0
        y0 = mu_grid[i]
        y1 = mu_grid[i + 1]
        area += dx * ((y0 + y1) / _TWO)
        moment += dx * ((z0 * y0 + z1 * y1) / _TWO)

    if area <= _ZERO:
        raise ValueError("Centroid tidak terdefinisi karena seluruh aturan memiliki aktivasi nol.")

    z_star_5dp = round_dec(moment / area, 5)
    z_star_2dp = round_dec(z_star_5dp, 2)

    # Always produce 101 points (z = 0, 1, ..., 100) for UI SVG visualizer
    chart_z: list[float] = []
    chart_mu: list[float] = []
    for zi in range(101):
        zd = Decimal(zi)
        chart_z.append(float(zi))
        chart_mu.append(float(round_dec(_aggregated_output_mu(zd), 4)))

    trace: dict[str, Any] = {
        "academicInput": float(round_dec(acad_q, 2)),
        "competencyInput": float(round_dec(comp_q, 2)),
        "suitabilityScore": float(z_star_2dp),
        "memberships": {
            "academic": acad_degrees,
            "competency": comp_degrees,
        },
        "ruleActivations": rule_activations,
        "centroidNumerator": float(round_dec(moment, 4)),
        "centroidDenominator": float(round_dec(area, 4)),
        "samplingStep": float(step_dec),
        "aggregatedCurve": {
            "z": chart_z,
            "mu": chart_mu,
        },
    }
    return trace, acad_q, comp_q, z_star_5dp


def evaluate_mamdani(
    academic: Decimal | int | float | str,
    competency: Decimal | int | float | str,
    sampling_step: Decimal | int | float | str = Decimal("0.1"),
) -> dict[str, Any]:
    """Evaluate Mamdani inference (MIN -> MAX -> Centroid) and return FuzzyCalculationTrace."""
    trace, _, _, _ = _evaluate_mamdani_core(academic, competency, sampling_step)
    return trace


def compute_academic_scores_by_track(
    grades_by_course_code: Mapping[str, Decimal | int | float | str],
    courses: Sequence[CourseMaster] | None = None,
) -> dict[SpecializationCode, Decimal]:
    """Compute weighted academic scores (quantized to 4 decimals) per specialization track."""
    active_courses = courses if courses is not None else COURSES
    normalized_lookup = {k.upper(): _to_decimal(v) for k, v in grades_by_course_code.items()}
    result: dict[SpecializationCode, Decimal] = {}

    for spec in SPECIALIZATIONS:
        weighted_sum = _ZERO
        weight_total = _ZERO
        for course in active_courses:
            normalized = normalized_lookup.get(course.code.upper())
            if normalized is None:
                continue
            w = course.weights[spec.code]
            if w > _ZERO:
                cw = Decimal(course.credits) * w
                weighted_sum += normalized * cw
                weight_total += cw
        if weight_total > _ZERO:
            result[spec.code] = round_dec(weighted_sum / weight_total, 4)
        else:
            result[spec.code] = Decimal("0.0000")

    return result


def _build_advice(spec_name: str, academic: Decimal, competency: Decimal) -> str:
    acad_2 = round_dec(academic, 2)
    comp_2 = round_dec(competency, 2)
    fifty = Decimal("50")
    seventy_five = Decimal("75")

    if academic < fifty and competency < fifty:
        return (
            f"Nilai mata kuliah dan skor tes {spec_name} masih rendah. "
            "Sebaiknya konsultasikan dengan Dosen PA sebelum memilih jalur ini."
        )
    if academic < fifty and competency >= seventy_five:
        return (
            f"Hasil tes {spec_name} sudah kuat, namun nilai mata kuliah terkait "
            f"masih perlu ditingkatkan (akademik {acad_2:.2f})."
        )
    if academic < fifty:
        return (
            f"Skor tes {spec_name} cukup ({comp_2:.2f}), namun nilai mata kuliah terkait "
            f"masih rendah ({acad_2:.2f}) dan perlu ditingkatkan."
        )
    if academic >= seventy_five and competency < fifty:
        return (
            f"Nilai mata kuliah {spec_name} sudah tinggi ({acad_2:.2f}), "
            f"namun hasil tes kompetensinya masih rendah ({comp_2:.2f})."
        )
    if competency < fifty:
        return (
            f"Nilai mata kuliah {spec_name} cukup ({acad_2:.2f}), namun hasil tes "
            f"kompetensinya masih rendah ({comp_2:.2f}) sehingga perlu pendalaman materi."
        )
    if academic < seventy_five and competency < seventy_five:
        return (
            f"Capaian akademik ({acad_2:.2f}) dan tes kompetensi ({comp_2:.2f}) pada jalur "
            f"{spec_name} cukup seimbang, namun masih berpeluang ditingkatkan."
        )
    if academic < seventy_five:
        return (
            f"Hasil tes {spec_name} sudah kuat ({comp_2:.2f}) dan nilai mata kuliah cukup baik "
            f"({acad_2:.2f}); pertahankan konsistensi belajar Anda."
        )
    if competency < seventy_five:
        return (
            f"Nilai mata kuliah {spec_name} sudah tinggi ({acad_2:.2f}) dengan skor tes cukup "
            f"({comp_2:.2f}); perkuat latihan teknis pada jalur ini."
        )
    return f"Konsistensi nilai dan kompetensi Anda pada jalur {spec_name} sudah baik."


def compute_recommendations_from_track_scores(
    academic_scores: Mapping[str, Decimal | int | float | str],
    competency_scores: Mapping[str, Decimal | int | float | str],
    preferred_code: str | None,
) -> dict[str, Any]:
    """Compute Mamdani recommendations, exact tie-breaker ranks, and preference comparison."""
    raw_items: list[dict[str, Any]] = []

    for spec in SPECIALIZATIONS:
        acad_4dp = round_dec(academic_scores.get(spec.code, _ZERO), 4)
        comp_4dp = round_dec(competency_scores.get(spec.code, _ZERO), 4)
        trace, acad_q, comp_q, suit_5dp = _evaluate_mamdani_core(acad_4dp, comp_4dp)

        acad_2dp = round_dec(acad_q, 2)
        comp_2dp = round_dec(comp_q, 2)
        suit_2dp = round_dec(suit_5dp, 2)

        active_summary = ", ".join(
            f"{r['ruleCode']} ({r['alpha']:.2f})"
            for r in trace["ruleActivations"]
            if r["alpha"] > 0
        )
        reason = (
            f"Skor akademik {acad_2dp:.2f} dan skor tes {comp_2dp:.2f} "
            f"mengaktifkan aturan {active_summary} dengan nilai kesesuaian {suit_2dp:.2f}%."
        )
        advice = _build_advice(spec.name, acad_q, comp_q)

        raw_items.append(
            {
                "specializationCode": spec.code,
                "specializationName": spec.name,
                "academicScore": float(acad_2dp),
                "competencyScore": float(comp_2dp),
                "suitabilityScore": float(suit_2dp),
                "academicScoreExact": acad_q,
                "competencyScoreExact": comp_q,
                "suitabilityScoreExact": suit_5dp,
                "reason": reason,
                "advice": advice,
                "trace": trace,
            }
        )

    raw_items.sort(
        key=lambda item: (
            -item["suitabilityScoreExact"],
            -item["competencyScoreExact"],
            -item["academicScoreExact"],
            item["specializationCode"],
        )
    )

    recommendations: list[dict[str, Any]] = []
    current_rank = 1
    for idx, item in enumerate(raw_items):
        if idx > 0:
            prev = raw_items[idx - 1]
            differs = (
                prev["suitabilityScoreExact"] != item["suitabilityScoreExact"]
                or prev["competencyScoreExact"] != item["competencyScoreExact"]
                or prev["academicScoreExact"] != item["academicScoreExact"]
            )
            if differs:
                current_rank = idx + 1
        recommendations.append({**item, "rankPosition": current_rank})

    top_codes = [r["specializationCode"] for r in recommendations if r["rankPosition"] == 1]
    has_tie = len(top_codes) > 1

    preference_status: Literal["SANGAT_SESUAI", "EVALUASI_MINAT", "TANPA_PREFERENSI"] = (
        "TANPA_PREFERENSI"
    )
    gap_to_top: float | None = None

    if preferred_code and preferred_code in SPECIALIZATION_MAP:
        pref_item = next(
            (r for r in recommendations if r["specializationCode"] == preferred_code),
            None,
        )
        if pref_item is not None:
            gap_dec = round_dec(
                recommendations[0]["suitabilityScoreExact"] - pref_item["suitabilityScoreExact"],
                2,
            )
            gap_to_top = float(gap_dec)
            preference_status = (
                "SANGAT_SESUAI" if pref_item["rankPosition"] == 1 else "EVALUASI_MINAT"
            )

    return {
        "recommendations": recommendations,
        "topCodes": top_codes,
        "hasTie": has_tie,
        "preferenceStatus": preference_status,
        "gapToTop": gap_to_top,
    }


def compute_full_recommendations(
    grades_by_course_code: Mapping[str, Decimal | int | float | str],
    competency_scores: Mapping[str, Decimal | int | float | str],
    preferred_code: str | None,
    courses: Sequence[CourseMaster] | None = None,
) -> dict[str, Any]:
    """Compute weighted academic scores from grades and evaluate full Mamdani recommendations."""
    academic_scores = compute_academic_scores_by_track(grades_by_course_code, courses=courses)
    return compute_recommendations_from_track_scores(
        academic_scores,
        competency_scores,
        preferred_code,
    )
