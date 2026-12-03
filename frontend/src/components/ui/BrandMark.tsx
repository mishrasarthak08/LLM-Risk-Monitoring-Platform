import React from "react";

export function BrandMark({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        rx="2"
        className="stroke-line-strong fill-surface"
        strokeWidth="1.25"
      />
      <path
        d="M6.5 7.5L12 17L17.5 7.5"
        className="stroke-ink"
        strokeWidth="2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <rect x="10.75" y="5.5" width="2.5" height="2.5" className="fill-accent" />
    </svg>
  );
}
