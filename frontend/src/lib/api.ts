/**
 * Veritas — Typed API Client with Automatic Tenant & Auth Header Injection
 */

export const SDK_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const API_BASE_URL = "/api/v1";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  email_verified?: boolean;
  mfa_enabled?: boolean;
}

export interface MFASetupRecord {
  secret: string;
  otpauth_uri: string;
}

export function getErrorMessage(err: unknown, fallback = "Request failed."): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export interface ProjectRecord {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface APIKeyRecord {
  id: string;
  name: string;
  key_prefix: string;
  raw_key?: string | null;
  scopes?: string[] | null;
  is_active: boolean;
  expires_at?: string | null;
  created_at: string;
  last_used_at?: string | null;
}

export interface SpanRecord {
  id: string;
  parent_span_id?: string | null;
  name: string;
  span_type: string;
  input_data?: Record<string, unknown> | null;
  output_data?: Record<string, unknown> | null;
  latency_ms: number;
  tokens: number;
  error_message?: string | null;
  created_at: string;
}

export interface TraceRecord {
  id: string;
  project_id: string;
  feature_name: string;
  trace_type: string;
  prompt_version_id?: string | null;
  input_payload: Record<string, unknown>;
  output_text?: string | null;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost_usd: number;
  latency_ms: number;
  status: string;
  error_message?: string | null;
  metadata_json?: Record<string, unknown> | null;
  created_at: string;
  spans?: SpanRecord[] | null;
}

export interface PromptVersionRecord {
  id: string;
  prompt_id: string;
  version_number: number;
  version_label: string;
  content_hash: string;
  prompt_template: string;
  template_variables?: Record<string, unknown> | null;
  system_instruction?: string | null;
  change_summary?: string | null;
  author_email: string;
  is_published: boolean;
  created_at: string;
}

export interface PromptRecord {
  id: string;
  project_id: string;
  name: string;
  slug: string;
  description?: string | null;
  active_version_id?: string | null;
  created_at: string;
  versions?: PromptVersionRecord[] | null;
}

export interface PromptDiffResponse {
  version_a: {
    id?: string;
    label?: string;
    prompt_template?: string;
    [key: string]: unknown;
  };
  version_b: {
    id?: string;
    label?: string;
    prompt_template?: string;
    [key: string]: unknown;
  };
  diff_text: string;
}

export interface DatasetCaseRecord {
  id: string;
  case_hash: string;
  category: string;
  severity: "minor" | "major" | "blocking" | string;
  input_payload: Record<string, unknown>;
  expected_output?: string | null;
  expected_criteria?: {
    must_mention?: string[];
    must_not?: string[];
    [key: string]: unknown;
  } | null;
  tags?: string[] | null;
  notes?: string | null;
}

export interface DatasetVersionRecord {
  id: string;
  dataset_id: string;
  version_number: number;
  version_label: string;
  content_hash: string;
  case_count: number;
  change_summary: string;
  approved_by: string;
  created_at: string;
  cases?: DatasetCaseRecord[] | null;
}

export interface DatasetRecord {
  id: string;
  project_id: string;
  name: string;
  slug: string;
  description?: string | null;
  active_version_id?: string | null;
  created_at: string;
  versions?: DatasetVersionRecord[] | null;
}

export interface SuiteCaseResult {
  id: string;
  label: string;
  name: string;
  category: string;
  severity: string;
  score: number;
  status: "PASS" | "FAIL" | string;
  output_preview?: string;
  reasoning: string;
}

export interface SuiteEvaluationSummary {
  id: string;
  name: string;
  status: string;
  total_cases: number;
  passed_cases: number;
  failed_cases: number;
  summary_metrics?: {
    pass_rate?: number;
    average_score?: number;
    evaluator_type?: string;
    dimensions?: string[];
    cases?: SuiteCaseResult[];
  } | null;
  created_at?: string | null;
}

export interface SuiteEvaluationRunResponse {
  id: string;
  name: string;
  total_cases: number;
  passed_cases: number;
  failed_cases: number;
  pass_rate: number;
  average_score: number;
  evaluator_provenance: string;
  executed_at: string;
  cases: SuiteCaseResult[];
}

export interface RegressionCaseResult {
  id: string;
  dataset_case_id: string;
  baseline_score: number;
  candidate_score: number;
  delta: number;
  case_verdict: string;
}

export interface RegressionRunRecord {
  id: string;
  project_id: string;
  trigger: string;
  status: string;
  gate_decision: "ALLOW" | "BLOCK" | "ALLOW_WITH_WARNING" | "PENDING" | string;
  decision_reason?: string | null;
  wilcoxon_p_value?: number | null;
  effect_size?: number | null;
  summary_stats?: {
    sample_size?: number;
    p_value?: number;
    effect_size?: number;
    [key: string]: unknown;
  } | null;
  ci_run_url?: string | null;
  created_at: string;
  completed_at?: string | null;
  case_results?: RegressionCaseResult[] | null;
}

export interface DriftEventRecord {
  id: string;
  project_id: string;
  feature_name: string;
  metric_name: string;
  window_start: string;
  window_end: string;
  sample_size: number;
  test_type: string;
  statistic_value: number;
  threshold: number;
  p_value?: number | null;
  severity: string;
  triage_status: string;
  resolution_notes?: string | null;
  acknowledged_by?: string | null;
  resolved_at?: string | null;
  created_at: string;
}

export interface AuditEventRecord {
  id: string;
  project_id: string;
  sequence_number: number;
  actor_email: string;
  event_type: string;
  payload_json: Record<string, unknown>;
  previous_hash: string;
  record_hash: string;
  created_at: string;
}

export interface AuditVerifyRecord {
  is_valid: boolean;
  total_records: number;
  head_hash?: string | null;
  broken_sequence?: number | null;
  tampered_record_id?: string | null;
  message: string;
}

export interface GovernancePackageRecord {
  metadata: {
    platform: string;
    report_type: string;
    project_name: string;
    project_id: string;
    generated_at: string;
    regulatory_pillars: string[];
  };
  audit_chain_verification: AuditVerifyRecord;
  prompt_inventory: Array<Record<string, unknown>>;
  dataset_inventory: Array<Record<string, unknown>>;
  regression_testing_evidence: Array<Record<string, unknown>>;
  continuous_drift_evidence: Array<Record<string, unknown>>;
  evaluator_calibration_evidence: Array<Record<string, unknown>>;
}

const SAFE_HTTP_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const PUBLIC_AUTH_PATHS = new Set(["/", "/login", "/register"]);

let inFlightRefresh: Promise<boolean> | null = null;

export function getCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie ? document.cookie.split("; ") : [];
  for (const item of cookies) {
    const idx = item.indexOf("=");
    if (idx === -1) continue;
    const key = decodeURIComponent(item.slice(0, idx));
    if (key === "veritas_csrf") {
      return decodeURIComponent(item.slice(idx + 1));
    }
  }
  return null;
}

function getTenantHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const headers: Record<string, string> = {};
  const projectId = localStorage.getItem("veritas_project_id");
  if (projectId) headers["X-Project-ID"] = projectId;
  return headers;
}

async function tryRefreshSession(): Promise<boolean> {
  if (inFlightRefresh) return inFlightRefresh;
  inFlightRefresh = (async () => {
    try {
      const headers: Record<string, string> = {};
      const csrf = getCsrfToken();
      if (csrf) headers["X-CSRF-Token"] = csrf;
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers,
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

async function rawFetchApi(
  endpoint: string,
  options: RequestInit = {},
  _retried = false
): Promise<Response> {
  const url = `${API_BASE_URL}${endpoint}`;
  const method = (options.method || "GET").toUpperCase();
  const isPlainText =
    options.headers &&
    (options.headers as Record<string, string>)["Content-Type"] === "text/plain";

  const csrf = !SAFE_HTTP_METHODS.has(method) ? getCsrfToken() : null;
  const headers: Record<string, string> = {
    ...(isPlainText ? {} : { "Content-Type": "application/json" }),
    ...getTenantHeaders(),
    ...(csrf ? { "X-CSRF-Token": csrf } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const response = await fetch(url, {
    ...options,
    credentials: "include",
    headers,
  });

  const hasMachineApiKey = Object.keys(headers).some(
    (k) => k.toLowerCase() === "x-api-key"
  );

  if (
    response.status === 401 &&
    !_retried &&
    !hasMachineApiKey &&
    !endpoint.startsWith("/auth/login") &&
    !endpoint.startsWith("/auth/register") &&
    !endpoint.startsWith("/auth/refresh") &&
    !endpoint.startsWith("/auth/logout")
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return rawFetchApi(endpoint, options, true);
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem("veritas_project_id");
      if (!PUBLIC_AUTH_PATHS.has(window.location.pathname)) {
        window.dispatchEvent(new CustomEvent("veritas:unauthorized"));
      }
    }
  }

  if (!response.ok) {
    const errorBody = await response.text();
    let detail = errorBody;
    try {
      const parsed = JSON.parse(errorBody) as { detail?: string };
      detail = parsed.detail || errorBody;
    } catch {
      // keep raw text
    }
    throw new Error(detail || `${response.status} ${response.statusText}`);
  }

  return response;
}

export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await rawFetchApi(endpoint, options);
  return response.json() as Promise<T>;
}

export async function fetchApiText(
  endpoint: string,
  options: RequestInit = {}
): Promise<string> {
  const response = await rawFetchApi(endpoint, options);
  return response.text();
}

export const api = {
  // Auth & Account Security
  getMe: () => fetchApi<UserProfile>("/auth/me"),
  logout: () => fetchApi<{ status: string }>("/auth/logout", { method: "POST" }),
  requestEmailVerification: (email: string) =>
    fetchApi<{ status: string }>("/auth/request-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  verifyEmail: (token: string) =>
    fetchApi<{ status: string }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),
  forgotPassword: (email: string) =>
    fetchApi<{ status: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, new_password: string) =>
    fetchApi<{ status: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, new_password }),
    }),
  setupMfa: () => fetchApi<MFASetupRecord>("/auth/mfa/setup", { method: "POST" }),
  enableMfa: (code: string) =>
    fetchApi<{ status: string }>("/auth/mfa/enable", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  disableMfa: (code: string, password: string) =>
    fetchApi<{ status: string }>("/auth/mfa/disable", {
      method: "POST",
      body: JSON.stringify({ code, password }),
    }),

  // Projects & Keys
  getProjects: () => fetchApi<ProjectRecord[]>("/projects"),
  createProject: (data: { name: string; slug: string; description?: string }) =>
    fetchApi<ProjectRecord>("/projects", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getProjectKeys: (projectId: string) =>
    fetchApi<APIKeyRecord[]>(`/projects/${projectId}/api-keys`),
  createProjectKey: (
    projectId: string,
    payload:
      | string
      | {
          name: string;
          scopes?: string[];
          expires_in_days?: number | null;
        }
  ) =>
    fetchApi<APIKeyRecord>(`/projects/${projectId}/api-keys`, {
      method: "POST",
      body: JSON.stringify(typeof payload === "string" ? { name: payload } : payload),
    }),
  revokeProjectKey: (projectId: string, keyId: string) =>
    fetchApi<{ status: string; id?: string }>(`/projects/${projectId}/api-keys/${keyId}`, {
      method: "DELETE",
    }),
  sendTestEvent: (projectId: string) =>
    fetchApi<TraceRecord>(`/projects/${projectId}/test-event`, { method: "POST" }),

  // Traces
  getTraces: (feature?: string, status?: string, limit = 100, offset = 0) => {
    const query = new URLSearchParams();
    if (feature) query.append("feature", feature);
    if (status && status !== "ALL") query.append("status", status);
    query.append("limit", String(limit));
    if (offset > 0) query.append("offset", String(offset));
    return fetchApi<TraceRecord[]>(`/traces?${query.toString()}`);
  },
  getTraceDetail: (id: string) => fetchApi<TraceRecord>(`/traces/${id}`),

  // Prompts
  getPrompts: () => fetchApi<PromptRecord[]>("/prompts"),
  getPromptDetail: (id: string) => fetchApi<PromptRecord>(`/prompts/${id}`),
  createPrompt: (data: { name: string; slug: string; description?: string }) =>
    fetchApi<PromptRecord>("/prompts", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  createPromptVersion: (
    promptId: string,
    data: {
      prompt_template: string;
      system_instruction?: string;
      change_summary: string;
      version_label?: string;
      publish?: boolean;
    }
  ) =>
    fetchApi<PromptVersionRecord>(`/prompts/${promptId}/versions`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  publishPromptVersion: (promptId: string, versionId: string) =>
    fetchApi<PromptRecord>(`/prompts/${promptId}/versions/${versionId}/publish`, {
      method: "POST",
    }),
  diffPrompts: (versionAId: string, versionBId: string) =>
    fetchApi<PromptDiffResponse>("/prompts/diff", {
      method: "POST",
      body: JSON.stringify({
        version_a_id: versionAId,
        version_b_id: versionBId,
      }),
    }),

  // Datasets
  getDatasets: () => fetchApi<DatasetRecord[]>("/datasets"),
  getDatasetDetail: (id: string) => fetchApi<DatasetRecord>(`/datasets/${id}`),
  createDataset: (data: { name: string; slug: string; description?: string }) =>
    fetchApi<DatasetRecord>("/datasets", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  importDatasetJsonl: (datasetId: string, jsonlContent: string) =>
    fetchApi<DatasetVersionRecord>(`/datasets/${datasetId}/import-jsonl`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: jsonlContent,
    }),

  // Evaluations & Regressions
  getSuiteEvaluations: () =>
    fetchApi<SuiteEvaluationSummary[]>("/regressions/evaluations"),
  runSuiteEvaluation: (data: {
    dataset_version_id: string;
    prompt_version_id?: string;
    name?: string;
    evaluator_type: string;
    dimensions: string[];
  }) =>
    fetchApi<SuiteEvaluationRunResponse>("/regressions/evaluate-suite", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getRegressions: () => fetchApi<RegressionRunRecord[]>("/regressions"),
  getRegressionDetail: (id: string) =>
    fetchApi<RegressionRunRecord>(`/regressions/${id}`),
  triggerRegression: (data: {
    baseline_prompt_version_id: string;
    candidate_prompt_version_id: string;
    dataset_version_id: string;
    evaluator_version_id?: string;
    trigger?: string;
  }) =>
    fetchApi<RegressionRunRecord>("/regressions/run", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Production Alerts & Drift Detection
  getAlerts: (status?: string) => {
    const query = new URLSearchParams();
    if (status) query.append("status", status);
    return fetchApi<DriftEventRecord[]>(`/drift/events?${query.toString()}`);
  },
  evaluateDrift: (featureName: string, rollingHours = 24) =>
    fetchApi<DriftEventRecord[]>(
      `/drift/evaluate?feature_name=${encodeURIComponent(featureName)}&rolling_hours=${rollingHours}`,
      { method: "POST" }
    ),
  updateAlertStatus: (id: string, new_status: string, notes: string) =>
    fetchApi<DriftEventRecord>(`/drift/events/${id}/triage`, {
      method: "PATCH",
      body: JSON.stringify({ new_status, notes }),
    }),

  // Cryptographic Audit & Governance Reports
  getAuditEvents: (limit = 50, offset = 0) =>
    fetchApi<AuditEventRecord[]>(`/audit/events?limit=${limit}&offset=${offset}`),
  verifyAuditChain: () => fetchApi<AuditVerifyRecord>("/audit/verify"),
  getGovernancePackage: () =>
    fetchApi<GovernancePackageRecord>("/reports/governance-package"),
  exportRegressionsCsv: () => fetchApiText("/reports/regressions-csv"),
};
