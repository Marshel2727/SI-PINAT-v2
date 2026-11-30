"""Add courses catalog table for dynamic curriculum and weights management.

Revision ID: 0003_courses_catalog
Revises: 0002_admin_panel
Create Date: 2026-11-30 10:55:00
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0003_courses_catalog"
down_revision: str | None = "0002_admin_panel"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "courses",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("no", sa.Integer(), nullable=False),
        sa.Column("code", sa.String(length=20), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("semester", sa.Integer(), nullable=False),
        sa.Column("credits", sa.Integer(), nullable=False),
        sa.Column("weight_es", sa.Numeric(precision=4, scale=2), server_default="0.00", nullable=False),
        sa.Column("weight_sc", sa.Numeric(precision=4, scale=2), server_default="0.00", nullable=False),
        sa.Column("weight_jdf", sa.Numeric(precision=4, scale=2), server_default="0.00", nullable=False),
        sa.Column("aliases_json", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_courses_semester_no", "courses", ["semester", "no"])


def downgrade() -> None:
    op.drop_index("ix_courses_semester_no", table_name="courses")
    op.drop_table("courses")
