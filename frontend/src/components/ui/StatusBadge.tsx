"use client";

import React from "react";

export type StatusTone =
  | "viridian"
  | "ochre"
  | "carmine"
  | "accent"
  | "mineral"
  | "neutral";

const TONE_STYLES: Record<StatusTone, string> = {
  viridian:
    "bg-viridian/10 text-viridian border-viridian/25",
  ochre:
    "bg-ochre/10 text-ochre border-ochre/25",
  carmine:
    "bg-carmine/10 text-carmine border-carmine/25",
  accent:
    "bg-accent/10 text-accent border-accent/25",
  mineral:
    "bg-mineral/10 text-mineral border-mineral/25",
  neutral:
    "bg-subtle text-ink-secondary border-line",
};

const DOT_STYLES: Record<StatusTone, string> = {
  viridian: "bg-viridian",
  ochre: "bg-ochre",
  carmine: "bg-carmine",
  accent: "bg-accent",
  mineral: "bg-mineral",
  neutral: "bg-ink-muted",
};

interface StatusBadgeProps {
  tone?: StatusTone;
  dot?: boolean;
  mono?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function StatusBadge({
  tone = "neutral",
  dot = false,
  mono = true,
  children,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 border rounded-[2px] text-[10px] font-medium leading-4 whitespace-nowrap ${
        mono ? "font-mono uppercase tracking-[0.04em]" : "font-sans"
      } ${TONE_STYLES[tone]} ${className}`}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${DOT_STYLES[tone]}`}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
