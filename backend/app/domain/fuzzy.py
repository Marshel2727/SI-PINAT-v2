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
    shape: Literal["TRAPEZOID", "TRIANGLE", "SINGLETON"]
    points: tuple[Decimal, ...]


# Input Fuzzy Sets — Segitiga UNM / Partisi Ruspini (0-50-100)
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

# Sugeno Orde-0 Output Constants — 5 Konstanta Singleton (0, 25, 50, 75, 100)
SUGENO_OUTPUT_CONSTANTS: dict[OutputFuzzyLabel, Decimal] = {
    "VERY_LOW": Decimal("0"),
    "LOW": Decimal("25"),
    "MEDIUM": Decimal("50"),
    "HIGH": Decimal("75"),
    "VERY_HIGH": Decimal("100"),
}

_OUTPUT_ORDER: tuple[OutputFuzzyLabel, ...] = (
    "VERY_LOW",
    "LOW",
    "MEDIUM",
    "HIGH",
    "VERY_HIGH",
)

# Sugeno Orde-0 Output Fuzzy Sets (5 Singleton Constants)
OUTPUT_FUZZY_SETS: dict[OutputFuzzyLabel, FuzzySetDefinition] = {
    "VERY_LOW": FuzzySetDefinition(
        code="VERY_LOW",
        label_id="Sangat Rendah",
        shape="SINGLETON",
        points=(SUGENO_OUTPUT_CONSTANTS["VERY_LOW"],),
    ),
    "LOW": FuzzySetDefinition(
        code="LOW",
        label_id="Rendah",
        shape="SINGLETON",
        points=(SUGENO_OUTPUT_CONSTANTS["LOW"],),
    ),
    "MEDIUM": FuzzySetDefinition(
        code="MEDIUM",
        label_id="Sedang",
        shape="SINGLETON",
        points=(SUGENO_OUTPUT_CONSTANTS["MEDIUM"],),
    ),
    "HIGH": FuzzySetDefinition(
        code="HIGH",
        label_id="Tinggi",
        shape="SINGLETON",
        points=(SUGENO_OUTPUT_CONSTANTS["HIGH"],),
    ),
    "VERY_HIGH": FuzzySetDefinition(
        code="VERY_HIGH",
        label_id="Sangat Tinggi",
        shape="SINGLETON",
        points=(SUGENO_OUTPUT_CONSTANTS["VERY_HIGH"],),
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
    FuzzyRule("R1", "LOW", "LOW", "VERY_LOW", "Akademik Rendah AND Tes Rendah -> Kesesuaian Sangat Rendah (z = 0)"),
    FuzzyRule("R2", "LOW", "MEDIUM", "LOW", "Akademik Rendah AND Tes Sedang -> Kesesuaian Rendah (z = 25)"),
    FuzzyRule("R3", "LOW", "HIGH", "MEDIUM", "Akademik Rendah AND Tes Tinggi -> Kesesuaian Sedang (z = 50)"),
    FuzzyRule("R4", "MEDIUM", "LOW", "LOW", "Akademik Sedang AND Tes Rendah -> Kesesuaian Rendah (z = 25)"),
    FuzzyRule("R5", "MEDIUM", "MEDIUM", "MEDIUM", "Akademik Sedang AND Tes Sedang -> Kesesuaian Sedang (z = 50)"),
    FuzzyRule("R6", "MEDIUM", "HIGH", "HIGH", "Akademik Sedang AND Tes Tinggi -> Kesesuaian Tinggi (z = 75)"),
    FuzzyRule("R7", "HIGH", "LOW", "MEDIUM", "Akademik Tinggi AND Tes Rendah -> Kesesuaian Sedang (z = 50)"),
    FuzzyRule("R8", "HIGH", "MEDIUM", "HIGH", "Akademik Tinggi AND Tes Sedang -> Kesesuaian Tinggi (z = 75)"),
    FuzzyRule("R9", "HIGH", "HIGH", "VERY_HIGH", "Akademik Tinggi AND Tes Tinggi -> Kesesuaian Sangat Tinggi (z = 100)"),
)

_ZERO = Decimal("0")
_ONE = Decimal("1")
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
    if definition.shape == "SINGLETON":
        (z_const,) = definition.points
        return _ONE if xd == z_const else _ZERO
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


def _evaluate_sugeno_core(
    academic: Decimal | int | float | str,
    competency: Decimal | int | float | str,
) -> tuple[dict[str, Any], Decimal, Decimal, Decimal]:
    acad_raw = _to_decimal(academic)
    comp_raw = _to_decimal(competency)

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

    # Use unrounded alpha values for Weighted Average aggregation; round only for trace output
    alpha_sum: dict[OutputFuzzyLabel, Decimal] = {label: _ZERO for label in _OUTPUT_ORDER}
    alpha_max: dict[OutputFuzzyLabel, Decimal] = {label: _ZERO for label in _OUTPUT_ORDER}
    rule_activations: list[dict[str, Any]] = []
    numerator = _ZERO
    denominator = _ZERO

    for rule in PROPOSAL_FUZZY_RULES:
        da = acad_raw_degrees[rule.academic]
        dc = comp_raw_degrees[rule.competency]
        alpha = min(da, dc)
        z_i = SUGENO_OUTPUT_CONSTANTS[rule.output]
        weighted = alpha * z_i

        numerator += weighted
        denominator += alpha
        alpha_sum[rule.output] += alpha
        if alpha > alpha_max[rule.output]:
            alpha_max[rule.output] = alpha

        rule_activations.append(
            {
                "ruleCode": rule.code,
                "academicSet": rule.academic,
                "competencySet": rule.competency,
                "outputSet": rule.output,
                "academicDegree": float(round_dec(da, 4)),
                "competencyDegree": float(round_dec(dc, 4)),
                "alpha": float(round_dec(alpha, 4)),
                "consequentZ": float(z_i),
                "weightedContribution": float(round_dec(weighted, 4)),
                "description": rule.description,
            }
        )

    if denominator <= _ZERO:
        raise ValueError(
            "Weighted average Sugeno tidak terdefinisi karena total aktivasi aturan bernilai nol."
        )

    z_star_5dp = round_dec(numerator / denominator, 5)
    z_star_2dp = round_dec(z_star_5dp, 2)

    singletons = [
        {
            "code": label,
            "labelId": OUTPUT_FUZZY_SETS[label].label_id,
            "z": float(SUGENO_OUTPUT_CONSTANTS[label]),
            "alphaSum": float(round_dec(alpha_sum[label], 4)),
            "alphaMax": float(round_dec(alpha_max[label], 4)),
        }
        for label in _OUTPUT_ORDER
    ]

    trace: dict[str, Any] = {
        "method": "SUGENO_ZERO",
        "academicInput": float(round_dec(acad_q, 2)),
        "competencyInput": float(round_dec(comp_q, 2)),
        "suitabilityScore": float(z_star_2dp),
        "memberships": {
            "academic": acad_degrees,
            "competency": comp_degrees,
        },
        "ruleActivations": rule_activations,
        "singletons": singletons,
        "centroidNumerator": float(round_dec(numerator, 4)),
        "centroidDenominator": float(round_dec(denominator, 4)),
        "samplingStep": 0.0,
        "aggregatedCurve": {
            "z": [float(SUGENO_OUTPUT_CONSTANTS[k]) for k in _OUTPUT_ORDER],
            "mu": [float(round_dec(alpha_sum[k], 4)) for k in _OUTPUT_ORDER],
        },
    }
    return trace, acad_q, comp_q, z_star_5dp


def evaluate_sugeno(
    academic: Decimal | int | float | str,
    competency: Decimal | int | float | str,
) -> dict[str, Any]:
    """Evaluate Zero-Order Sugeno inference (MIN -> Weighted Average) and return FuzzyCalculationTrace."""
    trace, _, _, _ = _evaluate_sugeno_core(academic, competency)
    return trace


def evaluate_mamdani(
    academic: Decimal | int | float | str,
    competency: Decimal | int | float | str,
    sampling_step: Decimal | int | float | str = Decimal("0.1"),
) -> dict[str, Any]:
    """Compatibility wrapper delegating to Zero-Order Sugeno inference."""
    del sampling_step
    return evaluate_sugeno(academic, competency)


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
    """Compute Sugeno Orde-0 recommendations, exact tie-breaker ranks, and preference comparison."""
    raw_items: list[dict[str, Any]] = []

    for spec in SPECIALIZATIONS:
        acad_4dp = round_dec(academic_scores.get(spec.code, _ZERO), 4)
        comp_4dp = round_dec(competency_scores.get(spec.code, _ZERO), 4)
        trace, acad_q, comp_q, suit_5dp = _evaluate_sugeno_core(acad_4dp, comp_4dp)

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
    """Compute weighted academic scores from grades and evaluate full Sugeno Orde-0 recommendations."""
    academic_scores = compute_academic_scores_by_track(grades_by_course_code, courses=courses)
    return compute_recommendations_from_track_scores(
        academic_scores,
        competency_scores,
        preferred_code,
    )
