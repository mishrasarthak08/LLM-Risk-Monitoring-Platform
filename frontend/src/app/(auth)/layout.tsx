import React from "react";
import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen bg-canvas text-ink flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 dot-grid" />

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-sm text-center animate-enter">
        <Link href="/" className="inline-flex items-center space-x-2.5 group">
          <BrandMark className="w-7 h-7 transition-transform duration-200 group-hover:scale-105" />
          <span className="font-semibold tracking-tight text-ink text-lg">
            Veritas
          </span>
        </Link>
      </div>

      <div className="relative z-10 mt-6 sm:mx-auto sm:w-full sm:max-w-md animate-enter-1">
        <div className="surface-card overflow-hidden shadow-lg">
          <div className="h-[3px] w-full bg-accent" />
          <div className="py-8 px-6 sm:px-8">{children}</div>
        </div>
      </div>

      <div className="relative z-10 mt-6 text-center animate-enter-2">
        <Link
          href="/"
          className="text-xs text-ink-muted hover:text-ink transition-colors"
        >
          &larr; Return to overview
        </Link>
      </div>
    </div>
  );
}
