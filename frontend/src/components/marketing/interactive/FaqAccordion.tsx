"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

export interface FaqItem {
  question: string;
  answer: string;
}

export function FaqAccordion({ items }: { items: readonly FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="border-t border-line divide-y divide-line">
      {items.map((item, idx) => {
        const expanded = openIndex === idx;
        const panelId = `faq-panel-${idx}`;
        return (
          <div key={item.question} className="py-4 sm:py-5">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={panelId}
              onClick={() => setOpenIndex((prev) => (prev === idx ? null : idx))}
              className="w-full flex items-start justify-between gap-4 text-left group"
            >
              <span className="text-sm sm:text-base font-medium text-ink group-hover:text-accent transition-colors">
                {item.question}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-ink-muted shrink-0 mt-1 transition-transform duration-150 ${
                  expanded ? "rotate-180 text-accent" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {expanded && (
              <div
                id={panelId}
                className="mt-3 pr-6 text-sm text-ink-secondary leading-relaxed"
              >
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
