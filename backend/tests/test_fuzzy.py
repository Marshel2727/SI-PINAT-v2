from decimal import Decimal

from app.domain.curriculum import COURSES
from app.domain.fuzzy import (
    INPUT_FUZZY_SETS,
    OUTPUT_FUZZY_SETS,
    PROPOSAL_FUZZY_RULES,
    PROPOSAL_FUZZY_SETS,
    _build_advice,
    _build_z_grid,
    compute_full_recommendations,
    evaluate_mamdani,
    round_dec,
)


def test_curriculum_has_32_courses_and_90_sks() -> None:
    assert len(COURSES) == 32
    assert sum(course.credits for course in COURSES) == 90


def test_model_b_plus_exclusive_weights_5_8_5_and_14_zeros() -> None:
    es_courses = [c for c in COURSES if c.weights["ES-01"] > Decimal("0")]
    sc_courses = [c for c in COURSES if c.weights["SC-02"] > Decimal("0")]
    jdf_courses = [c for c in COURSES if c.weights["JDF-03"] > Decimal("0")]
    zero_courses = [c for c in COURSES if all(w == Decimal("0") for w in c.weights.values())]

    assert len(es_courses) == 5
    assert sum(c.credits for c in es_courses) == 15
    assert len(sc_courses) == 8
    assert sum(c.credits for c in sc_courses) == 24
    assert len(jdf_courses) == 5
    assert sum(c.credits for c in jdf_courses) == 15
    assert len(zero_courses) == 14

    # Exclusivity: each core course belongs to exactly one track
    es_codes = {c.code for c in es_courses}
    sc_codes = {c.code for c in sc_courses}
    jdf_codes = {c.code for c in jdf_courses}
    assert es_codes.isdisjoint(sc_codes)
    assert es_codes.isdisjoint(jdf_codes)
    assert sc_codes.isdisjoint(jdf_codes)

    # Critical course checks
    by_code = {c.code: c for c in COURSES}
    assert by_code["21B01C403"].weights == {
        "ES-01": Decimal("0.0"),
        "SC-02": Decimal("0.9"),
        "JDF-03": Decimal("0.0"),
    }
    assert by_code["21B01C102"].weights == {
        "ES-01": Decimal("0.0"),
        "SC-02": Decimal("0.0"),
        "JDF-03": Decimal("0.0"),
    }


def test_model_b_plus_fuzzy_sets_and_rules_definition() -> None:
    assert PROPOSAL_FUZZY_SETS is INPUT_FUZZY_SETS
    assert list(INPUT_FUZZY_SETS.keys()) == ["LOW", "MEDIUM", "HIGH"]
    assert all(fs.shape == "TRIANGLE" for fs in INPUT_FUZZY_SETS.values())
    assert INPUT_FUZZY_SETS["LOW"].points == (Decimal("0"), Decimal("0"), Decimal("50"))
    assert INPUT_FUZZY_SETS["MEDIUM"].points == (Decimal("0"), Decimal("50"), Decimal("100"))
    assert INPUT_FUZZY_SETS["HIGH"].points == (Decimal("50"), Decimal("100"), Decimal("100"))

    assert list(OUTPUT_FUZZY_SETS.keys()) == ["VERY_LOW", "LOW", "MEDIUM", "HIGH", "VERY_HIGH"]
    assert all(fs.shape == "TRIANGLE" for fs in OUTPUT_FUZZY_SETS.values())
    assert OUTPUT_FUZZY_SETS["VERY_LOW"].points == (Decimal("0"), Decimal("0"), Decimal("25"))
    assert OUTPUT_FUZZY_SETS["LOW"].points == (Decimal("0"), Decimal("25"), Decimal("50"))
    assert OUTPUT_FUZZY_SETS["MEDIUM"].points == (Decimal("25"), Decimal("50"), Decimal("75"))
    assert OUTPUT_FUZZY_SETS["HIGH"].points == (Decimal("50"), Decimal("75"), Decimal("100"))
    assert OUTPUT_FUZZY_SETS["VERY_HIGH"].points == (Decimal("75"), Decimal("100"), Decimal("100"))

    assert len(PROPOSAL_FUZZY_RULES) == 9
    assert PROPOSAL_FUZZY_RULES[0].output == "VERY_LOW"
    assert PROPOSAL_FUZZY_RULES[-1].output == "VERY_HIGH"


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


def test_model_b_plus_boundary_values_and_monotonicity() -> None:
    boundary_cases = [
        (0, 0, 8.33),
        (50, 50, 50.00),
        (75, 75, 65.53),
        (80, 80, 67.30),
        (100, 100, 91.67),
    ]
    for acad, comp, expected in boundary_cases:
        trace = evaluate_mamdani(acad, comp)
        assert trace["suitabilityScore"] == expected

    # Monotonicity on Tes=80 across Akad=50,60,70,75,80,90,100
    mono_inputs = [50, 60, 70, 75, 80, 90, 100]
    mono_scores = [evaluate_mamdani(acad, 80)["suitabilityScore"] for acad in mono_inputs]
    assert mono_scores[0] == 64.52
    assert mono_scores[-1] == 79.39
    assert all(mono_scores[i] < mono_scores[i + 1] for i in range(len(mono_scores) - 1))


def test_model_b_plus_ips_4_00_no_tie_and_no_rank_inversion() -> None:
    all_a_grades = {course.code: Decimal("100.00") for course in COURSES}
    comp_scores = {
        "ES-01": Decimal("50"),
        "SC-02": Decimal("100"),
        "JDF-03": Decimal("70"),
    }
    res = compute_full_recommendations(all_a_grades, comp_scores, "SC-02")
    assert res["hasTie"] is False
    assert res["topCodes"] == ["SC-02"]
    assert res["preferenceStatus"] == "SANGAT_SESUAI"
    assert res["gapToTop"] == 0.0

    recs = res["recommendations"]
    assert [(r["specializationCode"], r["suitabilityScore"], r["rankPosition"]) for r in recs] == [
        ("SC-02", 91.67, 1),
        ("JDF-03", 76.88, 2),
        ("ES-01", 75.00, 3),
    ]


def test_model_b_plus_failing_all_5_core_es_courses() -> None:
    es_core_codes = {"21B01C108", "21B10C101", "21B01C201", "21B01C302", "21B01C405"}
    grades = {
        course.code: (Decimal("25.00") if course.code in es_core_codes else Decimal("100.00"))
        for course in COURSES
    }
    comp_scores = {"ES-01": Decimal("80"), "SC-02": Decimal("80"), "JDF-03": Decimal("80")}
    res = compute_full_recommendations(grades, comp_scores, "ES-01")
    es_rec = next(r for r in res["recommendations"] if r["specializationCode"] == "ES-01")

    assert es_rec["academicScore"] == 25.00
    assert es_rec["suitabilityScore"] == 51.59
    assert es_rec["rankPosition"] == 3
    assert res["preferenceStatus"] == "EVALUASI_MINAT"


def test_advice_covers_unm_50_to_75_buckets_without_dead_zone() -> None:
    sample_points = [Decimal("40"), Decimal("60"), Decimal("80")]
    outputs = set()
    for acad in sample_points:
        for comp in sample_points:
            msg = _build_advice("Embedded System", acad, comp)
            assert isinstance(msg, str) and len(msg) > 20
            outputs.add(msg)
    assert len(outputs) == 9

    # Boundary check at 50 (passing C) and 75 (B)
    assert _build_advice("Embedded System", Decimal("49.99"), Decimal("49.99")) != _build_advice(
        "Embedded System", Decimal("50.00"), Decimal("50.00")
    )
    assert _build_advice("Embedded System", Decimal("74.99"), Decimal("74.99")) != _build_advice(
        "Embedded System", Decimal("75.00"), Decimal("75.00")
    )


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
