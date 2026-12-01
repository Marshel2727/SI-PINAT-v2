from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.mysql import LONGTEXT
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

_MYSQL_TABLE_ARGS = {
    "mysql_engine": "InnoDB",
    "mysql_charset": "utf8mb4",
    "mysql_collate": "utf8mb4_unicode_ci",
}


class Base(DeclarativeBase):
    pass


class Student(Base):
    __tablename__ = "students"
    __table_args__ = (_MYSQL_TABLE_ARGS,)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nim: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    prodi: Mapped[str] = mapped_column(
        String(80), nullable=False, default="Teknik Komputer", server_default="Teknik Komputer"
    )
    class_name: Mapped[str | None] = mapped_column(String(40), nullable=True)
    angkatan: Mapped[int] = mapped_column(Integer, nullable=False, default=2025, server_default="2025")
    semester: Mapped[int] = mapped_column(Integer, nullable=False, default=4, server_default="4")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    has_seen_onboarding: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("0")
    )
    preferred_specialization_code: Mapped[str | None] = mapped_column(String(16), nullable=True)
    workflow_status: Mapped[str] = mapped_column(
        Enum("NOT_STARTED", "GRADES_READY", "TESTING", "COMPLETED", name="workflow_status_enum"),
        nullable=False,
        default="NOT_STARTED",
        server_default="NOT_STARTED",
    )
    test_locked: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("0")
    )
    test_attempt_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    test_started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    test_completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_calculated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    sessions: Mapped[list["StudentSession"]] = relationship(
        back_populates="student", cascade="all, delete-orphan"
    )
    grades: Mapped[list["StudentGrade"]] = relationship(
        back_populates="student", cascade="all, delete-orphan"
    )
    test_items: Mapped[list["StudentTestItem"]] = relationship(
        back_populates="student", cascade="all, delete-orphan"
    )
    test_scores: Mapped[list["StudentTestScore"]] = relationship(
        back_populates="student", cascade="all, delete-orphan"
    )
    test_attempts: Mapped[list["StudentTestAttempt"]] = relationship(
        back_populates="student", cascade="all, delete-orphan"
    )
    recommendations: Mapped[list["StudentRecommendation"]] = relationship(
        back_populates="student", cascade="all, delete-orphan"
    )


class StudentSession(Base):
    __tablename__ = "student_sessions"
    __table_args__ = (_MYSQL_TABLE_ARGS,)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )

    student: Mapped[Student] = relationship(back_populates="sessions")


class StudentGrade(Base):
    __tablename__ = "student_grades"
    __table_args__ = (
        UniqueConstraint("student_id", "course_code", name="uq_student_course"),
        _MYSQL_TABLE_ARGS,
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    course_code: Mapped[str] = mapped_column(String(20), nullable=False)
    letter_grade: Mapped[str] = mapped_column(String(4), nullable=False)
    grade_points: Mapped[Decimal] = mapped_column(Numeric(4, 2), nullable=False)
    normalized_score: Mapped[Decimal] = mapped_column(Numeric(6, 2), nullable=False)
    source: Mapped[str] = mapped_column(
        Enum("MANUAL", "EXCEL", "PDF", name="grade_source_enum"),
        nullable=False,
        default="MANUAL",
        server_default="MANUAL",
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    student: Mapped[Student] = relationship(back_populates="grades")


class StudentTestItem(Base):
    __tablename__ = "student_test_items"
    __table_args__ = (
        UniqueConstraint("student_id", "order_no", name="uq_student_order"),
        UniqueConstraint("student_id", "question_code", name="uq_student_question"),
        _MYSQL_TABLE_ARGS,
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    order_no: Mapped[int] = mapped_column(Integer, nullable=False)
    question_code: Mapped[str] = mapped_column(String(32), nullable=False)
    specialization_code: Mapped[str] = mapped_column(String(16), nullable=False)
    option_order_json: Mapped[str] = mapped_column(String(32), nullable=False)
    selected_display_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    answered_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    student: Mapped[Student] = relationship(back_populates="test_items")


class StudentTestScore(Base):
    __tablename__ = "student_test_scores"
    __table_args__ = (
        UniqueConstraint("student_id", "specialization_code", name="uq_student_spec_score"),
        _MYSQL_TABLE_ARGS,
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    specialization_code: Mapped[str] = mapped_column(String(16), nullable=False)
    correct_count: Mapped[int] = mapped_column(Integer, nullable=False)
    total_questions: Mapped[int] = mapped_column(
        Integer, nullable=False, default=10, server_default="10"
    )
    competency_score: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)
    locked_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )

    student: Mapped[Student] = relationship(back_populates="test_scores")


class StudentTestAttempt(Base):
    __tablename__ = "student_test_attempts"
    __table_args__ = (
        UniqueConstraint("student_id", "attempt_number", name="uq_student_attempt_no"),
        _MYSQL_TABLE_ARGS,
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True
    )
    attempt_number: Mapped[int] = mapped_column(Integer, nullable=False)
    es_correct: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    es_total: Mapped[int] = mapped_column(Integer, nullable=False, default=10, server_default="10")
    es_score: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)
    sc_correct: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    sc_total: Mapped[int] = mapped_column(Integer, nullable=False, default=10, server_default="10")
    sc_score: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)
    jdf_correct: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    jdf_total: Mapped[int] = mapped_column(Integer, nullable=False, default=10, server_default="10")
    jdf_score: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )

    student: Mapped[Student] = relationship(back_populates="test_attempts")


class StudentRecommendation(Base):
    __tablename__ = "student_recommendations"
    __table_args__ = (
        UniqueConstraint("student_id", "specialization_code", name="uq_student_spec_rec"),
        _MYSQL_TABLE_ARGS,
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    specialization_code: Mapped[str] = mapped_column(String(16), nullable=False)
    academic_score: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)
    competency_score: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)
    suitability_score: Mapped[Decimal] = mapped_column(Numeric(8, 5), nullable=False)
    rank_position: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    advice: Mapped[str] = mapped_column(Text, nullable=False)
    trace_json: Mapped[str] = mapped_column(
        Text().with_variant(LONGTEXT(), "mysql"), nullable=False
    )
    calculated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )

    student: Mapped[Student] = relationship(back_populates="recommendations")


class AdminUser(Base):
    __tablename__ = "admin_users"
    __table_args__ = (_MYSQL_TABLE_ARGS,)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(160), nullable=False, unique=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("1")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    sessions: Mapped[list["AdminSession"]] = relationship(
        back_populates="admin_user", cascade="all, delete-orphan"
    )
    audit_logs: Mapped[list["AdminAuditLog"]] = relationship(back_populates="admin_user")


class AdminSession(Base):
    __tablename__ = "admin_sessions"
    __table_args__ = (_MYSQL_TABLE_ARGS,)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    admin_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("admin_users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(255), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )

    admin_user: Mapped[AdminUser] = relationship(back_populates="sessions")


class AdminAuditLog(Base):
    __tablename__ = "admin_audit_logs"
    __table_args__ = (_MYSQL_TABLE_ARGS,)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    admin_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("admin_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    action: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    target_type: Mapped[str] = mapped_column(String(64), nullable=False)
    target_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    detail_json: Mapped[str] = mapped_column(
        Text().with_variant(LONGTEXT(), "mysql"), nullable=False, default="{}"
    )
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), index=True
    )

    admin_user: Mapped[AdminUser | None] = relationship(back_populates="audit_logs")


class Course(Base):
    __tablename__ = "courses"
    __table_args__ = (_MYSQL_TABLE_ARGS,)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    no: Mapped[int] = mapped_column(Integer, nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    semester: Mapped[int] = mapped_column(Integer, nullable=False)
    credits: Mapped[int] = mapped_column(Integer, nullable=False)
    weight_es: Mapped[Decimal] = mapped_column(
        Numeric(4, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    weight_sc: Mapped[Decimal] = mapped_column(
        Numeric(4, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    weight_jdf: Mapped[Decimal] = mapped_column(
        Numeric(4, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    aliases_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )


class TestQuestion(Base):
    __tablename__ = "questions"
    __table_args__ = (
        Index("ix_questions_spec_active", "specialization_code", "is_active"),
        _MYSQL_TABLE_ARGS,
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(32), nullable=False, unique=True)
    specialization_code: Mapped[str] = mapped_column(String(16), nullable=False)
    topic: Mapped[str] = mapped_column(String(120), nullable=False, default="", server_default="")
    level: Mapped[str] = mapped_column(
        String(32), nullable=False, default="Menengah", server_default="Menengah"
    )
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    options_json: Mapped[str] = mapped_column(Text, nullable=False)
    answer_letter: Mapped[str] = mapped_column(String(2), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("1")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )
