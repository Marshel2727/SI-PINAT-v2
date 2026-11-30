from collections.abc import Sequence
import json
from pathlib import Path
import random
from typing import Any

_QUESTIONS_PATH = Path(__file__).resolve().parent.parent / "data" / "questions_references.json"
_LETTER_TO_INDEX = {"A": 0, "B": 1, "C": 2, "D": 3}
_TRACK_ORDER: tuple[str, ...] = ("ES-01", "SC-02", "JDF-03")
_rng = random.SystemRandom()


def _load_questions() -> list[dict[str, Any]]:
    with _QUESTIONS_PATH.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    questions = payload.get("questions", [])
    if not isinstance(questions, list) or not questions:
        raise RuntimeError(f"Bank soal tidak valid di {_QUESTIONS_PATH}")
    return questions


QUESTION_BANK: list[dict[str, Any]] = _load_questions()
QUESTION_BY_CODE: dict[str, dict[str, Any]] = {q["code"]: q for q in QUESTION_BANK}


def answer_letter_to_index(letter: str) -> int:
    idx = _LETTER_TO_INDEX.get(letter.strip().upper())
    if idx is None:
        raise ValueError(f"Huruf kunci jawaban tidak valid: {letter}")
    return idx


def generate_randomized_test_packet(
    questions: Sequence[dict[str, Any]] | None = None,
    max_per_track: int = 10,
) -> list[dict[str, Any]]:
    """Generate a randomized packet sampling up to max_per_track active questions per track."""
    pool = list(questions) if questions is not None else list(QUESTION_BANK)
    limit = max(1, int(max_per_track))

    by_track: dict[str, list[dict[str, Any]]] = {code: [] for code in _TRACK_ORDER}
    for question in pool:
        spec_code = str(question["specialization_code"])
        by_track.setdefault(spec_code, []).append(question)

    selected: list[dict[str, Any]] = []
    for spec_code in _TRACK_ORDER:
        track_pool = list(by_track.get(spec_code, []))
        _rng.shuffle(track_pool)
        selected.extend(track_pool[:limit])

    for spec_code, track_pool in by_track.items():
        if spec_code not in _TRACK_ORDER and track_pool:
            extra = list(track_pool)
            _rng.shuffle(extra)
            selected.extend(extra[:limit])

    _rng.shuffle(selected)

    packet: list[dict[str, Any]] = []
    for index, question in enumerate(selected, start=1):
        option_order = [0, 1, 2, 3]
        _rng.shuffle(option_order)
        packet.append(
            {
                "orderNo": index,
                "questionCode": question["code"],
                "specializationCode": question["specialization_code"],
                "optionOrder": option_order,
            }
        )
    return packet
