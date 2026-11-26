import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.models import Student
from app.db.session import SessionLocal

_SEED_PATH = Path(__file__).resolve().parent.parent / "data" / "students_seed.json"


def seed_students(db: Session | None = None) -> int:
    """Idempotently seed students from students_seed.json preserving workflow/test state."""
    with _SEED_PATH.open("r", encoding="utf-8") as fh:
        records = json.load(fh)

    owns_session = db is None
    session = db or SessionLocal()
    processed = 0

    try:
        for item in records:
            nim = str(item["nim"]).strip()
            existing = session.execute(
                select(Student).where(Student.nim == nim).limit(1)
            ).scalar_one_or_none()

            if existing is None:
                student = Student(
                    nim=nim,
                    full_name=str(item["full_name"]).strip(),
                    prodi=str(item.get("prodi") or "Teknik Komputer").strip(),
                    class_name=item.get("class_name"),
                    angkatan=int(item.get("angkatan", 2025)),
                    semester=int(item.get("semester", 4)),
                    password_hash=hash_password(str(item["password_plain"])),
                )
                session.add(student)
            else:
                existing.full_name = str(item["full_name"]).strip()
                existing.prodi = str(item.get("prodi") or "Teknik Komputer").strip()
                existing.class_name = item.get("class_name")
                existing.angkatan = int(item.get("angkatan", existing.angkatan))
                existing.semester = int(item.get("semester", existing.semester))
                # Preserve existing Argon2 password hash and never reset workflow/test state
                if not existing.password_hash.startswith("$argon2"):
                    existing.password_hash = hash_password(str(item["password_plain"]))
            processed += 1

        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        if owns_session:
            session.close()

    return processed


def main() -> None:
    count = seed_students()
    print(f"Seeded/updated {count} student accounts.")


if __name__ == "__main__":
    main()
