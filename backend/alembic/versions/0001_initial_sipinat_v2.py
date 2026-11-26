"""Initial SI-PINAT v2 schema with 6 InnoDB utf8mb4_unicode_ci tables.

Revision ID: 0001_initial_sipinat_v2
Revises:
Create Date: 2026-11-26 23:10:00
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

revision: str = "0001_initial_sipinat_v2"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "students",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("nim", sa.String(length=20), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("prodi", sa.String(length=80), server_default="Teknik Komputer", nullable=False),
        sa.Column("class_name", sa.String(length=40), nullable=True),
        sa.Column("angkatan", sa.Integer(), server_default="2025", nullable=False),
        sa.Column("semester", sa.Integer(), server_default="4", nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column(
            "has_seen_onboarding",
            sa.Boolean(),
            server_default=sa.text("0"),
            nullable=False,
        ),
        sa.Column("preferred_specialization_code", sa.String(length=16), nullable=True),
        sa.Column(
            "workflow_status",
            sa.Enum("NOT_STARTED", "GRADES_READY", "TESTING", "COMPLETED", name="workflow_status_enum"),
            server_default="NOT_STARTED",
            nullable=False,
        ),
        sa.Column("test_locked", sa.Boolean(), server_default=sa.text("0"), nullable=False),
        sa.Column("test_started_at", sa.DateTime(), nullable=True),
        sa.Column("test_completed_at", sa.DateTime(), nullable=True),
        sa.Column("last_calculated_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("nim"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )

    op.create_table(
        "student_sessions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_student_sessions_student_id", "student_sessions", ["student_id"])

    op.create_table(
        "student_grades",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("course_code", sa.String(length=20), nullable=False),
        sa.Column("letter_grade", sa.String(length=4), nullable=False),
        sa.Column("grade_points", sa.Numeric(precision=4, scale=2), nullable=False),
        sa.Column("normalized_score", sa.Numeric(precision=6, scale=2), nullable=False),
        sa.Column(
            "source",
            sa.Enum("MANUAL", "EXCEL", "PDF", name="grade_source_enum"),
            server_default="MANUAL",
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("student_id", "course_code", name="uq_student_course"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )

    op.create_table(
        "student_test_items",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("order_no", sa.Integer(), nullable=False),
        sa.Column("question_code", sa.String(length=32), nullable=False),
        sa.Column("specialization_code", sa.String(length=16), nullable=False),
        sa.Column("option_order_json", sa.String(length=32), nullable=False),
        sa.Column("selected_display_index", sa.Integer(), nullable=True),
        sa.Column("is_correct", sa.Boolean(), nullable=True),
        sa.Column("answered_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("student_id", "order_no", name="uq_student_order"),
        sa.UniqueConstraint("student_id", "question_code", name="uq_student_question"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )

    op.create_table(
        "student_test_scores",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("specialization_code", sa.String(length=16), nullable=False),
        sa.Column("correct_count", sa.Integer(), nullable=False),
        sa.Column("total_questions", sa.Integer(), server_default="10", nullable=False),
        sa.Column("competency_score", sa.Numeric(precision=7, scale=4), nullable=False),
        sa.Column("locked_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("student_id", "specialization_code", name="uq_student_spec_score"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )

    op.create_table(
        "student_recommendations",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("specialization_code", sa.String(length=16), nullable=False),
        sa.Column("academic_score", sa.Numeric(precision=7, scale=4), nullable=False),
        sa.Column("competency_score", sa.Numeric(precision=7, scale=4), nullable=False),
        sa.Column("suitability_score", sa.Numeric(precision=8, scale=5), nullable=False),
        sa.Column("rank_position", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("advice", sa.Text(), nullable=False),
        sa.Column(
            "trace_json",
            sa.Text().with_variant(mysql.LONGTEXT(), "mysql"),
            nullable=False,
        ),
        sa.Column("calculated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("student_id", "specialization_code", name="uq_student_spec_rec"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )


def downgrade() -> None:
    op.drop_table("student_recommendations")
    op.drop_table("student_test_scores")
    op.drop_table("student_test_items")
    op.drop_table("student_grades")
    op.drop_index("ix_student_sessions_student_id", table_name="student_sessions")
    op.drop_table("student_sessions")
    op.drop_table("students")
