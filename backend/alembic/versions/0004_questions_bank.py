"""Add questions table for dynamic competency test bank management.

Revision ID: 0004_questions_bank
Revises: 0003_courses_catalog
Create Date: 2026-11-30 13:55:00
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0004_questions_bank"
down_revision: str | None = "0003_courses_catalog"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "questions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("specialization_code", sa.String(length=16), nullable=False),
        sa.Column("topic", sa.String(length=120), server_default="", nullable=False),
        sa.Column("level", sa.String(length=32), server_default="Menengah", nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("options_json", sa.Text(), nullable=False),
        sa.Column("answer_letter", sa.String(length=2), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("1"), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index(
        "ix_questions_spec_active",
        "questions",
        ["specialization_code", "is_active"],
    )


def downgrade() -> None:
    op.drop_index("ix_questions_spec_active", table_name="questions")
    op.drop_table("questions")
