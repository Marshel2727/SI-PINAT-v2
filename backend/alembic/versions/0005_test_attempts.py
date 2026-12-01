"""Add test_attempt_count and student_test_attempts table for 3x averaged competency tests.

Revision ID: 0005_test_attempts
Revises: 0004_questions_bank
Create Date: 2026-12-01 17:10:00
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0005_test_attempts"
down_revision: str | None = "0004_questions_bank"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "students",
        sa.Column("test_attempt_count", sa.Integer(), nullable=False, server_default="0"),
    )

    op.create_table(
        "student_test_attempts",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("attempt_number", sa.Integer(), nullable=False),
        sa.Column("es_correct", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("es_total", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("es_score", sa.Numeric(precision=7, scale=4), nullable=False),
        sa.Column("sc_correct", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("sc_total", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("sc_score", sa.Numeric(precision=7, scale=4), nullable=False),
        sa.Column("jdf_correct", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jdf_total", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("jdf_score", sa.Numeric(precision=7, scale=4), nullable=False),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("student_id", "attempt_number", name="uq_student_attempt_no"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index(
        "ix_student_test_attempts_student_id",
        "student_test_attempts",
        ["student_id"],
    )

    # Backfill existing students who already completed 1 attempt under the old 1x rule:
    # preserve their existing score as Attempt #1 and unlock remaining 2 attempts.
    conn = op.get_bind()
    students_rows = conn.execute(
        sa.text(
            "SELECT id, test_started_at, test_completed_at "
            "FROM students "
            "WHERE test_locked = 1 OR id IN (SELECT DISTINCT student_id FROM student_test_scores)"
        )
    ).mappings().all()

    for st in students_rows:
        scores = conn.execute(
            sa.text(
                "SELECT specialization_code, correct_count, total_questions, competency_score, locked_at "
                "FROM student_test_scores WHERE student_id = :sid"
            ),
            {"sid": st["id"]},
        ).mappings().all()
        if not scores:
            continue
        by_code = {row["specialization_code"]: row for row in scores}
        es = by_code.get("ES-01")
        sc = by_code.get("SC-02")
        jdf = by_code.get("JDF-03")
        completed_at = st["test_completed_at"] or (es["locked_at"] if es else None)

        conn.execute(
            sa.text(
                "INSERT INTO student_test_attempts ("
                "student_id, attempt_number, "
                "es_correct, es_total, es_score, "
                "sc_correct, sc_total, sc_score, "
                "jdf_correct, jdf_total, jdf_score, "
                "started_at, completed_at"
                ") VALUES ("
                ":sid, 1, "
                ":es_c, :es_t, :es_s, "
                ":sc_c, :sc_t, :sc_s, "
                ":jdf_c, :jdf_t, :jdf_s, "
                ":started_at, :completed_at"
                ")"
            ),
            {
                "sid": st["id"],
                "es_c": int(es["correct_count"]) if es else 0,
                "es_t": int(es["total_questions"]) if es else 10,
                "es_s": es["competency_score"] if es else 0,
                "sc_c": int(sc["correct_count"]) if sc else 0,
                "sc_t": int(sc["total_questions"]) if sc else 10,
                "sc_s": sc["competency_score"] if sc else 0,
                "jdf_c": int(jdf["correct_count"]) if jdf else 0,
                "jdf_t": int(jdf["total_questions"]) if jdf else 10,
                "jdf_s": jdf["competency_score"] if jdf else 0,
                "started_at": st["test_started_at"],
                "completed_at": completed_at,
            },
        )
        conn.execute(
            sa.text(
                "UPDATE students SET test_attempt_count = 1, test_locked = 0 WHERE id = :sid"
            ),
            {"sid": st["id"]},
        )


def downgrade() -> None:
    op.drop_index("ix_student_test_attempts_student_id", table_name="student_test_attempts")
    op.drop_table("student_test_attempts")
    op.drop_column("students", "test_attempt_count")
