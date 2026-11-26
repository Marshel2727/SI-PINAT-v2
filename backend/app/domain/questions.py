import json
from pathlib import Path
import random
from typing import Any

_QUESTIONS_PATH = Path(__file__).resolve().parent.parent / "data" / "questions_references.json"
_LETTER_TO_INDEX = {"A": 0, "B": 1, "C": 2, "D": 3}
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


def generate_randomized_test_packet() -> list[dict[str, Any]]:
    """Generate a randomized 30-question packet with shuffled question and option orders."""
    shuffled_questions = list(QUESTION_BANK)
    _rng.shuffle(shuffled_questions)

    packet: list[dict[str, Any]] = []
    for index, question in enumerate(shuffled_questions, start=1):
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
