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
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        className="fill-primary-bg"
      />
      <path
        d="M7.5 8.5L12 16L16.5 8.5"
        className="stroke-primary-fg"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="8" r="1.1" className="fill-accent" />
    </svg>
  );
}
