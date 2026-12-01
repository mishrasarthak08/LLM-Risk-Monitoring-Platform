import React from "react";

export function BrandMark({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="24"
        height="24"
        rx="7"
        className="fill-primary-bg"
      />
      <path
        d="M8.5 9.5L13.5 19L19.5 9.5"
        className="stroke-primary-fg"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="19.5" cy="9.5" r="2.1" className="fill-accent" />
    </svg>
  );
}
