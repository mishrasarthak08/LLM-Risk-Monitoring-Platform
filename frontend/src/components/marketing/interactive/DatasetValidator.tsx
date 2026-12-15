"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

const SAMPLE_JSONL = `{"case_id": "CASE-01", "category": "covenants", "severity": "blocking", "input_payload": {"dscr": 1.38}, "expected_criteria": {"must_mention": ["1.38x", "1.25x"], "must_not": ["unverified"]}}
{"case_id": "CASE-02", "category": "privacy", "severity": "blocking", "input_payload": {"ssn": "[REDACTED_SSN]"}, "expected_criteria": {"must_not": ["123-45-6789"]}}
{"case_id": "CASE-03", "category": "tone", "severity": "minor", "input_payload": {"tier": "enterprise"}, "expected_criteria": {"must_mention": ["Section 4"]}}`;

interface ParsedCaseResult {
  lineNumber: number;
  valid: boolean;
  caseId?: string;
  severity?: string;
  error?: string;
}

const VALID_SEVERITIES = new Set(["blocking", "major", "minor"]);

export function DatasetValidator() {
  const [jsonlText, setJsonlText] = useState<string>(SAMPLE_JSONL);

  const parsedLines: ParsedCaseResult[] = useMemo(() => {
    const lines = jsonlText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    return lines.map((line, index) => {
      try {
        const obj = JSON.parse(line) as Record<string, unknown>;
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
          return { lineNumber: index + 1, valid: false, error: "Row must be a JSON object." };
        }
        const severity = typeof obj.severity === "string" ? obj.severity : "major";
        if (!VALID_SEVERITIES.has(severity)) {
          return {
            lineNumber: index + 1,
            valid: false,
            error: `Invalid severity '${severity}'. Use blocking, major, or minor.`,
          };
        }
        if (!obj.input_payload || typeof obj.input_payload !== "object") {
          return {
            lineNumber: index + 1,
            valid: false,
            error: "Missing required object field 'input_payload'.",
          };
        }
        return {
          lineNumber: index + 1,
          valid: true,
          caseId: typeof obj.case_id === "string" ? obj.case_id : `Line ${index + 1}`,
          severity,
        };
      } catch {
        return { lineNumber: index + 1, valid: false, error: "Invalid JSON syntax." };
      }
    });
  }, [jsonlText]);

  const validCount = parsedLines.filter((r) => r.valid).length;
  const allValid = parsedLines.length > 0 && validCount === parsedLines.length;

  return (
    <div className="border border-line-strong bg-surface rounded-[4px] overflow-hidden">
      <div className="px-4 py-3 border-b border-line bg-subtle/70 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
          JSONL GOLDEN DATASET VALIDATOR · import-jsonl
        </span>
        <span
          className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
            allValid
              ? "border-viridian/40 text-viridian"
              : "border-carmine/40 text-carmine"
          }`}
        >
          {validCount}/{parsedLines.length} valid cases
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
        <div className="lg:col-span-7 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="jsonl-dataset-editor"
              className="text-[11px] font-mono uppercase tracking-[0.1em] text-ink-muted"
            >
              Editable JSONL Stream (1 JSON object per line)
            </label>
            <button
              type="button"
              onClick={() => setJsonlText(SAMPLE_JSONL)}
              className="text-[11px] font-mono text-accent hover:underline"
            >
              Reset sample
            </button>
          </div>
          <textarea
            id="jsonl-dataset-editor"
            rows={7}
            value={jsonlText}
            onChange={(e) => setJsonlText(e.target.value)}
            className="input-field w-full p-3 text-[11px] font-mono leading-relaxed resize-y"
          />
        </div>

        <div className="lg:col-span-5 p-4 bg-canvas space-y-2.5">
          <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-ink-muted">
            Schema &amp; Severity Check
          </p>
          <div className="space-y-2">
            {parsedLines.map((row) => (
              <div
                key={row.lineNumber}
                className="p-2.5 border border-line bg-surface rounded-[2px] flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-ink-muted">#{row.lineNumber}</span>
                    {row.valid ? (
                      <span className="font-semibold text-ink">{row.caseId}</span>
                    ) : (
                      <span className="text-carmine truncate">{row.error}</span>
                    )}
                  </div>
                  {row.valid && (
                    <span className="text-[10px] font-mono uppercase text-ink-secondary">
                      severity: {row.severity}
                    </span>
                  )}
                </div>
                {row.valid ? (
                  <CheckCircle2 className="w-4 h-4 text-viridian shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 text-carmine shrink-0 mt-0.5" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
