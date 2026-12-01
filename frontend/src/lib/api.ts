/**
 * Veritas — Typed API Client with Automatic Tenant & Auth Header Injection
 */

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";

function getAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const headers: Record<string, string> = {};
  const token = localStorage.getItem("veritas_token");
  const projectId = localStorage.getItem("veritas_project_id");
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (projectId) headers["X-Project-ID"] = projectId;
  return headers;
}

export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const isPlainText =
    options.headers &&
    (options.headers as Record<string, string>)["Content-Type"] === "text/plain";

  const headers: Record<string, string> = {
    ...(isPlainText ? {} : { "Content-Type": "application/json" }),
    ...getAuthHeaders(),
    ...((options.headers as Record<string, string>) || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.text();
    let detail = errorBody;
    try {
      const parsed = JSON.parse(errorBody);
      detail = parsed.detail || errorBody;
    } catch {
      // keep raw text
    }
    throw new Error(detail || `${response.status} ${response.statusText}`);
  }

  return response.json();
}

export const api = {
  // Projects & Keys
  getProjects: () => fetchApi<any[]>("/projects"),
  createProject: (data: { name: string; slug: string; description?: string }) =>
    fetchApi<any>("/projects", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getProjectKeys: (projectId: string) =>
    fetchApi<any[]>(`/projects/${projectId}/api-keys`),
  createProjectKey: (projectId: string, name: string) =>
    fetchApi<any>(`/projects/${projectId}/api-keys`, {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  revokeProjectKey: (projectId: string, keyId: string) =>
    fetchApi<any>(`/projects/${projectId}/api-keys/${keyId}`, {
      method: "DELETE",
    }),
  sendTestEvent: (projectId: string) =>
    fetchApi<any>(`/projects/${projectId}/test-event`, { method: "POST" }),

  // Traces
  getTraces: (feature?: string, status?: string, limit = 100) => {
    const query = new URLSearchParams();
    if (feature) query.append("feature", feature);
    if (status && status !== "ALL") query.append("status", status);
    query.append("limit", String(limit));
    return fetchApi<any[]>(`/traces?${query.toString()}`);
  },
  getTraceDetail: (id: string) => fetchApi<any>(`/traces/${id}`),

  // Prompts
  getPrompts: () => fetchApi<any[]>("/prompts"),
  getPromptDetail: (id: string) => fetchApi<any>(`/prompts/${id}`),
  createPrompt: (data: { name: string; slug: string; description?: string }) =>
    fetchApi<any>("/prompts", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  createPromptVersion: (
    promptId: string,
    data: {
      prompt_template: string;
      change_summary: string;
      version_label?: string;
      publish?: boolean;
    }
  ) =>
    fetchApi<any>(`/prompts/${promptId}/versions`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  publishPromptVersion: (promptId: string, versionId: string) =>
    fetchApi<any>(`/prompts/${promptId}/versions/${versionId}/publish`, {
      method: "POST",
    }),
  diffPrompts: (versionAId: string, versionBId: string) =>
    fetchApi<any>("/prompts/diff", {
      method: "POST",
      body: JSON.stringify({
        version_a_id: versionAId,
        version_b_id: versionBId,
      }),
    }),

  // Datasets
  getDatasets: () => fetchApi<any[]>("/datasets"),
  getDatasetDetail: (id: string) => fetchApi<any>(`/datasets/${id}`),
  createDataset: (data: { name: string; slug: string; description?: string }) =>
    fetchApi<any>("/datasets", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  importDatasetJsonl: (datasetId: string, jsonlContent: string) =>
    fetchApi<any>(`/datasets/${datasetId}/import-jsonl`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: jsonlContent,
    }),

  // Evaluations & Regressions
  getSuiteEvaluations: () => fetchApi<any[]>("/regressions/evaluations"),
  runSuiteEvaluation: (data: {
    dataset_version_id: string;
    prompt_version_id?: string;
    name?: string;
    evaluator_type: string;
    dimensions: string[];
  }) =>
    fetchApi<any>("/regressions/evaluate-suite", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getRegressions: () => fetchApi<any[]>("/regressions"),
  getRegressionDetail: (id: string) => fetchApi<any>(`/regressions/${id}`),
  triggerRegression: (data: {
    baseline_prompt_version_id: string;
    candidate_prompt_version_id: string;
    dataset_version_id: string;
    evaluator_version_id?: string;
    trigger?: string;
  }) =>
    fetchApi<any>("/regressions/run", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Production Alerts & Drift Detection
  getAlerts: (status?: string) => {
    const query = new URLSearchParams();
    if (status) query.append("status", status);
    return fetchApi<any[]>(`/drift/events?${query.toString()}`);
  },
  evaluateDrift: (featureName: string, rollingHours = 24) =>
    fetchApi<any[]>(
      `/drift/evaluate?feature_name=${encodeURIComponent(featureName)}&rolling_hours=${rollingHours}`,
      { method: "POST" }
    ),
  updateAlertStatus: (id: string, new_status: string, notes: string) =>
    fetchApi<any>(`/drift/events/${id}/triage`, {
      method: "PATCH",
      body: JSON.stringify({ new_status, notes }),
    }),
};
