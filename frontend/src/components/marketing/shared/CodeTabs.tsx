"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { CodeTabItem } from "@/data/marketing/sdk-snippets";

export function CodeTabs({ tabs }: { tabs: CodeTabItem[] }) {
  const [activeId, setActiveId] = useState<string>(tabs[0]?.id ?? "");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];

  const handleCopy = async () => {
    if (!activeTab) return;
    try {
      await navigator.clipboard.writeText(activeTab.code);
      setCopiedId(activeTab.id);
      setTimeout(() => {
        setCopiedId((current) => (current === activeTab.id ? null : current));
      }, 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  if (!activeTab) return null;

  return (
    <div className="border border-line-strong bg-surface rounded-[4px] overflow-hidden">
      <div className="px-3 py-2 border-b border-line bg-subtle/60 flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Code examples" className="flex flex-wrap items-center gap-1">
          {tabs.map((tab) => {
            const selected = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`codetab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`codepanel-${tab.id}`}
                onClick={() => setActiveId(tab.id)}
                className={`px-2.5 py-1 text-xs font-mono rounded-[3px] transition-colors whitespace-nowrap ${
                  selected
                    ? "bg-primary-bg text-primary-fg font-medium"
                    : "text-ink-secondary hover:text-ink hover:bg-surface/60"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy snippet"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded border border-line bg-canvas text-ink-secondary hover:text-ink transition-colors"
        >
          {copiedId === activeTab.id ? (
            <>
              <Check className="w-3 h-3 text-viridian" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <div
        role="tabpanel"
        id={`codepanel-${activeTab.id}`}
        aria-labelledby={`codetab-${activeTab.id}`}
      >
        <div className="px-4 py-2 border-b border-line flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-ink-muted bg-canvas/50">
          <span>{activeTab.filename}</span>
          {activeTab.note && <span>{activeTab.note}</span>}
        </div>
        <pre className="p-4 sm:p-5 overflow-x-auto text-xs font-mono leading-relaxed text-ink bg-surface">
          <code>{activeTab.code}</code>
        </pre>
      </div>
    </div>
  );
}
