"use client";

import React, { useState } from "react";
import { Check, Copy, ArrowUpRight } from "lucide-react";
import { DOC_SECTIONS } from "@/data/marketing/docs-sections";
import { GITHUB_REPO_URL } from "@/lib/site";

export function DocsPortal() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
      {/* Sticky Left Anchor Menu */}
      <aside className="lg:col-span-3 lg:sticky lg:top-24 border border-line bg-surface rounded-[4px] p-4 space-y-4">
        <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
          Documentation Sections
        </p>
        <nav aria-label="Documentation chapters" className="flex flex-col gap-1">
          {DOC_SECTIONS.map((sec) => (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              className="px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-subtle rounded-[2px] transition-colors"
            >
              {sec.title}
            </a>
          ))}
        </nav>

        <div className="pt-3 border-t border-line space-y-2">
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
            Repository Guides
          </p>
          <a
            href={`${GITHUB_REPO_URL}/blob/main/docs/compliance/SR11_7_Mapping.md`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between text-xs text-accent hover:underline"
          >
            <span>SR11_7_Mapping.md</span>
            <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
          </a>
          <a
            href={`${GITHUB_REPO_URL}/tree/main/docs/audit`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between text-xs text-accent hover:underline"
          >
            <span>Security Audit &amp; Roadmap</span>
            <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </aside>

      {/* Main Typographic Reference Column */}
      <div className="lg:col-span-9 space-y-10">
        {DOC_SECTIONS.map((sec) => (
          <section
            key={sec.id}
            id={sec.id}
            className="scroll-mt-24 border-b border-line pb-10 last:border-b-0 space-y-4"
          >
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              {sec.kicker}
            </p>
            <h2 className="font-serif font-normal text-2xl sm:text-3xl text-ink">
              {sec.title}
            </h2>
            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
              {sec.summary}
            </p>

            {sec.paragraphs.map((p) => (
              <p key={p} className="text-sm text-ink-secondary leading-relaxed">
                {p}
              </p>
            ))}

            {sec.bullets && (
              <ul className="space-y-2 border border-line bg-surface rounded-[3px] p-4 text-xs sm:text-[13px] font-mono text-ink-secondary">
                {sec.bullets.map((bullet) => (
                  <li key={bullet}>- {bullet}</li>
                ))}
              </ul>
            )}

            {sec.code && (
              <div className="border border-line-strong bg-surface rounded-[4px] overflow-hidden">
                <div className="px-3.5 py-2 border-b border-line bg-subtle/70 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-ink-muted">
                    {sec.codeTitle ?? sec.codeLanguage}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(sec.id, sec.code!)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono rounded border border-line bg-canvas text-ink-secondary hover:text-ink"
                  >
                    {copiedId === sec.id ? (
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
                <pre className="p-4 overflow-x-auto text-xs font-mono leading-relaxed text-ink bg-canvas">
                  <code>{sec.code}</code>
                </pre>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
