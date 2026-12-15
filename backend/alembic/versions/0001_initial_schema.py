"""Initial VERITAS AI schema (28 core tables).

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-04 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from backend.app.models.base import GUID

revision: str = "0001_initial"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. organizations
    op.create_table(
        "organizations",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("slug", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_organizations_created_at", "organizations", ["created_at"], unique=False)
    op.create_index("ix_organizations_slug", "organizations", ["slug"], unique=True)

    # 2. users
    op.create_table(
        "users",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("is_superuser", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_created_at", "users", ["created_at"], unique=False)
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    # 3. memberships
    op.create_table(
        "memberships",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("organization_id", GUID(), nullable=False),
        sa.Column("user_id", GUID(), nullable=False),
        sa.Column("role", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("organization_id", "user_id", name="uq_org_user_membership"),
    )
    op.create_index("ix_memberships_created_at", "memberships", ["created_at"], unique=False)
    op.create_index("ix_memberships_organization_id", "memberships", ["organization_id"], unique=False)
    op.create_index("ix_memberships_user_id", "memberships", ["user_id"], unique=False)

    # 4. projects
    op.create_table(
        "projects",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("organization_id", GUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("slug", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("organization_id", "slug", name="uq_org_project_slug"),
    )
    op.create_index("ix_projects_created_at", "projects", ["created_at"], unique=False)
    op.create_index("ix_projects_organization_id", "projects", ["organization_id"], unique=False)

    # 5. api_keys (pre-Stage-2 base columns)
    op.create_table(
        "api_keys",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("key_prefix", sa.String(length=16), nullable=False),
        sa.Column("hashed_key", sa.String(length=64), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_api_keys_created_at", "api_keys", ["created_at"], unique=False)
    op.create_index("ix_api_keys_hashed_key", "api_keys", ["hashed_key"], unique=True)
    op.create_index("ix_api_keys_key_prefix", "api_keys", ["key_prefix"], unique=False)
    op.create_index("ix_api_keys_project_id", "api_keys", ["project_id"], unique=False)

    # 6. audit_events
    op.create_table(
        "audit_events",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("sequence_number", sa.BigInteger(), nullable=False),
        sa.Column("actor_email", sa.String(length=255), nullable=False),
        sa.Column("event_type", sa.String(length=100), nullable=False),
        sa.Column("payload_json", sa.JSON(), nullable=False),
        sa.Column("previous_hash", sa.String(length=64), nullable=False),
        sa.Column("record_hash", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_audit_events_created_at", "audit_events", ["created_at"], unique=False)
    op.create_index("ix_audit_events_event_type", "audit_events", ["event_type"], unique=False)
    op.create_index("ix_audit_events_project_id", "audit_events", ["project_id"], unique=False)
    op.create_index("ix_audit_events_record_hash", "audit_events", ["record_hash"], unique=False)
    op.create_index("ix_audit_events_sequence_number", "audit_events", ["sequence_number"], unique=False)
    op.create_index("ix_audit_project_seq", "audit_events", ["project_id", "sequence_number"], unique=True)

    # 7. datasets
    op.create_table(
        "datasets",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("slug", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("active_version_id", GUID(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "slug", name="uq_project_dataset_slug"),
    )
    op.create_index("ix_datasets_created_at", "datasets", ["created_at"], unique=False)
    op.create_index("ix_datasets_project_id", "datasets", ["project_id"], unique=False)

    # 8. drift_events
    op.create_table(
        "drift_events",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("feature_name", sa.String(length=100), nullable=False),
        sa.Column("metric_name", sa.String(length=100), nullable=False),
        sa.Column("window_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("window_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sample_size", sa.Integer(), nullable=False),
        sa.Column("test_type", sa.String(length=50), nullable=False),
        sa.Column("statistic_value", sa.Numeric(precision=8, scale=4), nullable=False),
        sa.Column("threshold", sa.Numeric(precision=8, scale=4), nullable=False),
        sa.Column("p_value", sa.Numeric(precision=8, scale=4), nullable=True),
        sa.Column("severity", sa.String(length=50), nullable=False),
        sa.Column("triage_status", sa.String(length=50), nullable=False),
        sa.Column("resolution_notes", sa.Text(), nullable=True),
        sa.Column("acknowledged_by", sa.String(length=255), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_drift_events_created_at", "drift_events", ["created_at"], unique=False)
    op.create_index("ix_drift_events_feature_name", "drift_events", ["feature_name"], unique=False)
    op.create_index("ix_drift_events_metric_name", "drift_events", ["metric_name"], unique=False)
    op.create_index("ix_drift_events_project_id", "drift_events", ["project_id"], unique=False)
    op.create_index("ix_drift_events_triage_status", "drift_events", ["triage_status"], unique=False)

    # 9. drift_reference_distributions
    op.create_table(
        "drift_reference_distributions",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("feature_name", sa.String(length=100), nullable=False),
        sa.Column("metric_name", sa.String(length=100), nullable=False),
        sa.Column("distribution_summary", sa.JSON(), nullable=False),
        sa.Column("window_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("window_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sample_size", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_drift_reference_distributions_created_at", "drift_reference_distributions", ["created_at"], unique=False)
    op.create_index("ix_drift_reference_distributions_project_id", "drift_reference_distributions", ["project_id"], unique=False)

    # 10. gate_policies
    op.create_table(
        "gate_policies",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False),
        sa.Column("allow_blocking_failures", sa.Integer(), nullable=False),
        sa.Column("max_major_failures", sa.Integer(), nullable=False),
        sa.Column("p_value_threshold", sa.Numeric(precision=4, scale=3), nullable=False),
        sa.Column("effect_size_threshold", sa.Numeric(precision=4, scale=3), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_gate_policies_created_at", "gate_policies", ["created_at"], unique=False)
    op.create_index("ix_gate_policies_project_id", "gate_policies", ["project_id"], unique=False)

    # 11. model_configs
    op.create_table(
        "model_configs",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("provider", sa.String(length=50), nullable=False),
        sa.Column("model_name", sa.String(length=100), nullable=False),
        sa.Column("temperature", sa.Numeric(precision=4, scale=2), nullable=False),
        sa.Column("max_tokens", sa.Integer(), nullable=False),
        sa.Column("other_params", sa.JSON(), nullable=True),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_model_configs_content_hash", "model_configs", ["content_hash"], unique=False)
    op.create_index("ix_model_configs_created_at", "model_configs", ["created_at"], unique=False)
    op.create_index("ix_model_configs_project_id", "model_configs", ["project_id"], unique=False)

    # 12. prompts
    op.create_table(
        "prompts",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("slug", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("active_version_id", GUID(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "slug", name="uq_project_prompt_slug"),
    )
    op.create_index("ix_prompts_created_at", "prompts", ["created_at"], unique=False)
    op.create_index("ix_prompts_project_id", "prompts", ["project_id"], unique=False)

    # 13. rubrics
    op.create_table(
        "rubrics",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("slug", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("dimensions", sa.JSON(), nullable=False),
        sa.Column("gating_dimensions", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "slug", name="uq_project_rubric_slug"),
    )
    op.create_index("ix_rubrics_created_at", "rubrics", ["created_at"], unique=False)
    op.create_index("ix_rubrics_project_id", "rubrics", ["project_id"], unique=False)

    # 14. dataset_versions
    op.create_table(
        "dataset_versions",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("dataset_id", GUID(), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("version_label", sa.String(length=50), nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("case_count", sa.Integer(), nullable=False),
        sa.Column("change_summary", sa.Text(), nullable=False),
        sa.Column("approved_by", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["dataset_id"], ["datasets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("dataset_id", "version_number", name="uq_dataset_version_number"),
    )
    op.create_index("ix_dataset_versions_content_hash", "dataset_versions", ["content_hash"], unique=False)
    op.create_index("ix_dataset_versions_created_at", "dataset_versions", ["created_at"], unique=False)
    op.create_index("ix_dataset_versions_dataset_id", "dataset_versions", ["dataset_id"], unique=False)

    # 15. drift_triage_logs
    op.create_table(
        "drift_triage_logs",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("drift_event_id", GUID(), nullable=False),
        sa.Column("author_email", sa.String(length=255), nullable=False),
        sa.Column("previous_status", sa.String(length=50), nullable=False),
        sa.Column("new_status", sa.String(length=50), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["drift_event_id"], ["drift_events.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_drift_triage_logs_created_at", "drift_triage_logs", ["created_at"], unique=False)
    op.create_index("ix_drift_triage_logs_drift_event_id", "drift_triage_logs", ["drift_event_id"], unique=False)

    # 16. evaluators
    op.create_table(
        "evaluators",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("evaluator_type", sa.String(length=50), nullable=False),
        sa.Column("rubric_id", GUID(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["rubric_id"], ["rubrics.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_evaluators_created_at", "evaluators", ["created_at"], unique=False)
    op.create_index("ix_evaluators_project_id", "evaluators", ["project_id"], unique=False)

    # 17. prompt_versions
    op.create_table(
        "prompt_versions",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("prompt_id", GUID(), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("version_label", sa.String(length=50), nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("prompt_template", sa.Text(), nullable=False),
        sa.Column("template_variables", sa.JSON(), nullable=True),
        sa.Column("system_instruction", sa.Text(), nullable=True),
        sa.Column("change_summary", sa.Text(), nullable=True),
        sa.Column("author_email", sa.String(length=255), nullable=False),
        sa.Column("is_published", sa.Boolean(), nullable=False),
        sa.Column("git_commit_sha", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["prompt_id"], ["prompts.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("prompt_id", "version_number", name="uq_prompt_version_number"),
    )
    op.create_index("ix_prompt_versions_content_hash", "prompt_versions", ["content_hash"], unique=False)
    op.create_index("ix_prompt_versions_created_at", "prompt_versions", ["created_at"], unique=False)
    op.create_index("ix_prompt_versions_prompt_id", "prompt_versions", ["prompt_id"], unique=False)

    # 18. dataset_cases
    op.create_table(
        "dataset_cases",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("dataset_version_id", GUID(), nullable=False),
        sa.Column("case_hash", sa.String(length=64), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False),
        sa.Column("severity", sa.String(length=50), nullable=False),
        sa.Column("input_payload", sa.JSON(), nullable=False),
        sa.Column("expected_output", sa.Text(), nullable=True),
        sa.Column("expected_criteria", sa.JSON(), nullable=True),
        sa.Column("tags", sa.JSON(), nullable=True),
        sa.Column("source", sa.String(length=100), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["dataset_version_id"], ["dataset_versions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_dataset_cases_case_hash", "dataset_cases", ["case_hash"], unique=False)
    op.create_index("ix_dataset_cases_created_at", "dataset_cases", ["created_at"], unique=False)
    op.create_index("ix_dataset_cases_dataset_version_id", "dataset_cases", ["dataset_version_id"], unique=False)

    # 19. evaluator_versions
    op.create_table(
        "evaluator_versions",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("evaluator_id", GUID(), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("model_config_id", GUID(), nullable=True),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("calibration_status", sa.String(length=50), nullable=False),
        sa.Column("last_kappa_score", sa.Numeric(precision=4, scale=3), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["evaluator_id"], ["evaluators.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["model_config_id"], ["model_configs.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_evaluator_versions_content_hash", "evaluator_versions", ["content_hash"], unique=False)
    op.create_index("ix_evaluator_versions_created_at", "evaluator_versions", ["created_at"], unique=False)
    op.create_index("ix_evaluator_versions_evaluator_id", "evaluator_versions", ["evaluator_id"], unique=False)

    # 20. traces
    op.create_table(
        "traces",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("feature_name", sa.String(length=100), nullable=False),
        sa.Column("trace_type", sa.String(length=50), nullable=False),
        sa.Column("prompt_version_id", GUID(), nullable=True),
        sa.Column("model_config_id", GUID(), nullable=True),
        sa.Column("input_payload", sa.JSON(), nullable=False),
        sa.Column("output_text", sa.Text(), nullable=True),
        sa.Column("input_tokens", sa.Integer(), nullable=False),
        sa.Column("output_tokens", sa.Integer(), nullable=False),
        sa.Column("total_tokens", sa.Integer(), nullable=False),
        sa.Column("cost_usd", sa.Numeric(precision=12, scale=6), nullable=False),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["model_config_id"], ["model_configs.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["prompt_version_id"], ["prompt_versions.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_traces_created_at", "traces", ["created_at"], unique=False)
    op.create_index("ix_traces_feature_created", "traces", ["feature_name", "created_at"], unique=False)
    op.create_index("ix_traces_feature_name", "traces", ["feature_name"], unique=False)
    op.create_index("ix_traces_project_created", "traces", ["project_id", "created_at"], unique=False)
    op.create_index("ix_traces_project_id", "traces", ["project_id"], unique=False)
    op.create_index("ix_traces_status", "traces", ["status"], unique=False)
    op.create_index("ix_traces_trace_type", "traces", ["trace_type"], unique=False)

    # 21. calibration_runs
    op.create_table(
        "calibration_runs",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("evaluator_version_id", GUID(), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("sample_size", sa.Integer(), nullable=False),
        sa.Column("overall_kappa", sa.Numeric(precision=4, scale=3), nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["evaluator_version_id"], ["evaluator_versions.id"]),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_calibration_runs_created_at", "calibration_runs", ["created_at"], unique=False)
    op.create_index("ix_calibration_runs_evaluator_version_id", "calibration_runs", ["evaluator_version_id"], unique=False)
    op.create_index("ix_calibration_runs_project_id", "calibration_runs", ["project_id"], unique=False)

    # 22. evaluation_runs
    op.create_table(
        "evaluation_runs",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("evaluator_version_id", GUID(), nullable=False),
        sa.Column("dataset_version_id", GUID(), nullable=True),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("total_cases", sa.Integer(), nullable=False),
        sa.Column("passed_cases", sa.Integer(), nullable=False),
        sa.Column("failed_cases", sa.Integer(), nullable=False),
        sa.Column("summary_metrics", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["dataset_version_id"], ["dataset_versions.id"]),
        sa.ForeignKeyConstraint(["evaluator_version_id"], ["evaluator_versions.id"]),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_evaluation_runs_created_at", "evaluation_runs", ["created_at"], unique=False)
    op.create_index("ix_evaluation_runs_evaluator_version_id", "evaluation_runs", ["evaluator_version_id"], unique=False)
    op.create_index("ix_evaluation_runs_project_id", "evaluation_runs", ["project_id"], unique=False)

    # 23. human_annotations
    op.create_table(
        "human_annotations",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("trace_id", GUID(), nullable=True),
        sa.Column("dataset_case_id", GUID(), nullable=True),
        sa.Column("annotator_email", sa.String(length=255), nullable=False),
        sa.Column("dimension", sa.String(length=100), nullable=False),
        sa.Column("human_score", sa.Numeric(precision=6, scale=3), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["dataset_case_id"], ["dataset_cases.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["trace_id"], ["traces.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_human_annotations_annotator_email", "human_annotations", ["annotator_email"], unique=False)
    op.create_index("ix_human_annotations_created_at", "human_annotations", ["created_at"], unique=False)
    op.create_index("ix_human_annotations_project_id", "human_annotations", ["project_id"], unique=False)

    # 24. regression_runs
    op.create_table(
        "regression_runs",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("project_id", GUID(), nullable=False),
        sa.Column("trigger", sa.String(length=100), nullable=False),
        sa.Column("baseline_prompt_version_id", GUID(), nullable=False),
        sa.Column("candidate_prompt_version_id", GUID(), nullable=False),
        sa.Column("dataset_version_id", GUID(), nullable=False),
        sa.Column("evaluator_version_id", GUID(), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("gate_decision", sa.String(length=50), nullable=False),
        sa.Column("decision_reason", sa.Text(), nullable=True),
        sa.Column("wilcoxon_p_value", sa.Numeric(precision=6, scale=4), nullable=True),
        sa.Column("effect_size", sa.Numeric(precision=6, scale=4), nullable=True),
        sa.Column("summary_stats", sa.JSON(), nullable=True),
        sa.Column("ci_run_url", sa.String(length=500), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["baseline_prompt_version_id"], ["prompt_versions.id"]),
        sa.ForeignKeyConstraint(["candidate_prompt_version_id"], ["prompt_versions.id"]),
        sa.ForeignKeyConstraint(["dataset_version_id"], ["dataset_versions.id"]),
        sa.ForeignKeyConstraint(["evaluator_version_id"], ["evaluator_versions.id"]),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_regression_runs_created_at", "regression_runs", ["created_at"], unique=False)
    op.create_index("ix_regression_runs_project_id", "regression_runs", ["project_id"], unique=False)

    # 25. spans
    op.create_table(
        "spans",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("trace_id", GUID(), nullable=False),
        sa.Column("parent_span_id", GUID(), nullable=True),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("span_type", sa.String(length=50), nullable=False),
        sa.Column("input_data", sa.JSON(), nullable=True),
        sa.Column("output_data", sa.JSON(), nullable=True),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("tokens", sa.Integer(), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["trace_id"], ["traces.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_spans_created_at", "spans", ["created_at"], unique=False)
    op.create_index("ix_spans_trace_id", "spans", ["trace_id"], unique=False)

    # 26. calibration_dimension_scores
    op.create_table(
        "calibration_dimension_scores",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("calibration_run_id", GUID(), nullable=False),
        sa.Column("dimension", sa.String(length=100), nullable=False),
        sa.Column("kappa_score", sa.Numeric(precision=4, scale=3), nullable=False),
        sa.Column("threshold", sa.Numeric(precision=4, scale=3), nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=False),
        sa.Column("sample_size", sa.Integer(), nullable=False),
        sa.Column("confusion_matrix", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["calibration_run_id"], ["calibration_runs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_calibration_dimension_scores_calibration_run_id", "calibration_dimension_scores", ["calibration_run_id"], unique=False)
    op.create_index("ix_calibration_dimension_scores_created_at", "calibration_dimension_scores", ["created_at"], unique=False)

    # 27. evaluation_results
    op.create_table(
        "evaluation_results",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("evaluation_run_id", GUID(), nullable=False),
        sa.Column("trace_id", GUID(), nullable=True),
        sa.Column("dataset_case_id", GUID(), nullable=True),
        sa.Column("dimension", sa.String(length=100), nullable=False),
        sa.Column("score", sa.Numeric(precision=6, scale=3), nullable=False),
        sa.Column("max_score", sa.Numeric(precision=6, scale=3), nullable=False),
        sa.Column("is_passing", sa.Boolean(), nullable=False),
        sa.Column("rationale", sa.Text(), nullable=False),
        sa.Column("evidence", sa.Text(), nullable=True),
        sa.Column("raw_evaluator_output", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["dataset_case_id"], ["dataset_cases.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["evaluation_run_id"], ["evaluation_runs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["trace_id"], ["traces.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_evaluation_results_created_at", "evaluation_results", ["created_at"], unique=False)
    op.create_index("ix_evaluation_results_dimension", "evaluation_results", ["dimension"], unique=False)
    op.create_index("ix_evaluation_results_evaluation_run_id", "evaluation_results", ["evaluation_run_id"], unique=False)

    # 28. regression_case_results
    op.create_table(
        "regression_case_results",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("regression_run_id", GUID(), nullable=False),
        sa.Column("dataset_case_id", GUID(), nullable=False),
        sa.Column("baseline_trace_id", GUID(), nullable=True),
        sa.Column("candidate_trace_id", GUID(), nullable=True),
        sa.Column("baseline_score", sa.Numeric(precision=6, scale=3), nullable=False),
        sa.Column("candidate_score", sa.Numeric(precision=6, scale=3), nullable=False),
        sa.Column("delta", sa.Numeric(precision=6, scale=3), nullable=False),
        sa.Column("case_verdict", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["baseline_trace_id"], ["traces.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["candidate_trace_id"], ["traces.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["dataset_case_id"], ["dataset_cases.id"]),
        sa.ForeignKeyConstraint(["regression_run_id"], ["regression_runs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_regression_case_results_created_at", "regression_case_results", ["created_at"], unique=False)
    op.create_index("ix_regression_case_results_dataset_case_id", "regression_case_results", ["dataset_case_id"], unique=False)
    op.create_index("ix_regression_case_results_regression_run_id", "regression_case_results", ["regression_run_id"], unique=False)


def downgrade() -> None:
    op.drop_table("regression_case_results")
    op.drop_table("evaluation_results")
    op.drop_table("calibration_dimension_scores")
    op.drop_table("spans")
    op.drop_table("regression_runs")
    op.drop_table("human_annotations")
    op.drop_table("evaluation_runs")
    op.drop_table("calibration_runs")
    op.drop_table("traces")
    op.drop_table("evaluator_versions")
    op.drop_table("dataset_cases")
    op.drop_table("prompt_versions")
    op.drop_table("evaluators")
    op.drop_table("drift_triage_logs")
    op.drop_table("dataset_versions")
    op.drop_table("rubrics")
    op.drop_table("prompts")
    op.drop_table("model_configs")
    op.drop_table("gate_policies")
    op.drop_table("drift_reference_distributions")
    op.drop_table("drift_events")
    op.drop_table("datasets")
    op.drop_table("audit_events")
    op.drop_table("api_keys")
    op.drop_table("projects")
    op.drop_table("memberships")
    op.drop_table("users")
    op.drop_table("organizations")
