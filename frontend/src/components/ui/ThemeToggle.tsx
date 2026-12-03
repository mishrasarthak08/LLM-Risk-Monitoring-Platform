"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeContext";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle color theme"
      aria-pressed={theme === "dark"}
      title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={`h-8 w-8 inline-flex items-center justify-center rounded border border-line-control bg-surface hover:bg-subtle text-ink-secondary hover:text-ink transition-colors ${className}`}
    >
      {theme === "dark" ? (
        <Sun className="w-3.5 h-3.5 text-ochre" aria-hidden="true" />
      ) : (
        <Moon className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
      )}
    </button>
  );
}
