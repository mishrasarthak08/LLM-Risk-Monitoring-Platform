"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Moon, Sun } from "lucide-react";

interface ProductFrameProps {
  src: string;
  darkSrc?: string;
  alt: string;
  width: number;
  height: number;
  label?: string;
  caption?: string;
  priority?: boolean;
}

export function ProductFrame({
  src,
  darkSrc,
  alt,
  width,
  height,
  label = "VERITAS CONSOLE CAPTURE",
  caption,
  priority = false,
}: ProductFrameProps) {
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("light");
  const activeSrc = previewTheme === "dark" && darkSrc ? darkSrc : src;

  return (
    <figure className="border border-line-strong bg-surface rounded-[4px] overflow-hidden shadow-sm">
      <figcaption className="px-3.5 py-2 border-b border-line bg-subtle/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full bg-viridian shrink-0"
            aria-hidden="true"
          />
          <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-ink-muted">
            {label}
          </span>
        </div>
        {darkSrc && (
          <div
            role="group"
            aria-label="Preview screenshot theme"
            className="inline-flex items-center rounded border border-line bg-surface p-0.5"
          >
            <button
              type="button"
              onClick={() => setPreviewTheme("light")}
              aria-pressed={previewTheme === "light"}
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono rounded-[2px] transition-colors ${
                previewTheme === "light"
                  ? "bg-primary-bg text-primary-fg font-medium"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <Sun className="w-2.5 h-2.5" aria-hidden="true" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewTheme("dark")}
              aria-pressed={previewTheme === "dark"}
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono rounded-[2px] transition-colors ${
                previewTheme === "dark"
                  ? "bg-primary-bg text-primary-fg font-medium"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <Moon className="w-2.5 h-2.5" aria-hidden="true" />
              <span>Dark</span>
            </button>
          </div>
        )}
      </figcaption>
      <div className="bg-canvas relative w-full overflow-hidden">
        <Image
          src={activeSrc}
          alt={alt}
          width={width}
          height={height}
          priority={priority}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 90vw, 1100px"
          className="w-full h-auto block"
        />
      </div>
      {caption && (
        <div className="px-4 py-2.5 border-t border-line bg-surface text-xs text-ink-secondary leading-relaxed">
          {caption}
        </div>
      )}
    </figure>
  );
}
