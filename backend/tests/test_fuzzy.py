from decimal import Decimal

from app.domain.curriculum import COURSES
from app.domain.fuzzy import (
    _build_advice,
    _build_z_grid,
    compute_full_recommendations,
    evaluate_mamdani,
    round_dec,
)


def test_curriculum_has_32_courses_and_90_sks() -> None:
    assert len(COURSES) == 32
    assert sum(course.credits for course in COURSES) == 90


def test_round_dec_half_up_precision() -> None:
    assert round_dec("35.855", 2) == Decimal("35.86")
    assert round_dec("35.854", 2) == Decimal("35.85")


def test_mamdani_sampling_step_0_3_includes_z_100() -> None:
    grid = _build_z_grid(Decimal("0.3"))
    assert grid[0] == Decimal("0")
    assert grid[-1] == Decimal("100")

    trace = evaluate_mamdani(Decimal("75"), Decimal("80"), sampling_step=Decimal("0.3"))
    assert trace["samplingStep"] == 0.3
    assert trace["aggregatedCurve"]["z"][-1] == 100.0
    assert len(trace["aggregatedCurve"]["z"]) == 101
    assert 0.0 <= trace["suitabilityScore"] <= 100.0


def test_advice_covers_60_to_70_without_dead_zone() -> None:
    sample_points = [Decimal("55"), Decimal("65"), Decimal("75")]
    outputs = set()
    for acad in sample_points:
        for comp in sample_points:
            msg = _build_advice("Embedded System", acad, comp)
            assert isinstance(msg, str) and len(msg) > 20
            outputs.add(msg)
    assert len(outputs) == 9


def test_tie_breaker_exact_decimal_and_true_tie() -> None:
    # Equal grades across all courses and equal competency scores produce a true 3-way tie
    all_b_grades = {course.code: Decimal("75.00") for course in COURSES}
    equal_comp = {"ES-01": Decimal("70"), "SC-02": Decimal("70"), "JDF-03": Decimal("70")}
    tied = compute_full_recommendations(all_b_grades, equal_comp, "ES-01")
    assert tied["hasTie"] is True
    assert tied["topCodes"] == ["ES-01", "JDF-03", "SC-02"]
    assert all(r["rankPosition"] == 1 for r in tied["recommendations"])
    assert tied["preferenceStatus"] == "SANGAT_SESUAI"
    assert tied["gapToTop"] == 0.0

    # Slightly higher competency breaks tie deterministically using exact Decimal
    broken_comp = {"ES-01": Decimal("70.00"), "SC-02": Decimal("70.05"), "JDF-03": Decimal("70.00")}
    resolved = compute_full_recommendations(all_b_grades, broken_comp, "ES-01")
    assert resolved["hasTie"] is False
    assert resolved["topCodes"] == ["SC-02"]
    assert resolved["recommendations"][0]["specializationCode"] == "SC-02"
    assert resolved["recommendations"][0]["rankPosition"] == 1
    assert resolved["preferenceStatus"] == "EVALUASI_MINAT"
