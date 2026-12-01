"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  LayoutDashboard,
  Activity,
  FileCode2,
  FlaskConical,
  Settings,
  Globe,
  ArrowRight,
  Sparkles,
} from "lucide-react";

interface CommandItem {
  id: string;
  title: string;
  category: "Pages" | "Actions";
  icon: React.ElementType;
  href: string;
}

const commands: CommandItem[] = [
  { id: "dash", title: "Overview", category: "Pages", icon: LayoutDashboard, href: "/dashboard" },
  { id: "traces", title: "Traces & Logs", category: "Pages", icon: Activity, href: "/traces" },
  { id: "prompts", title: "Prompt Registry", category: "Pages", icon: FileCode2, href: "/prompts" },
  { id: "evals", title: "Evaluations & Datasets", category: "Pages", icon: FlaskConical, href: "/evaluations" },
  { id: "projects", title: "Projects & API Keys", category: "Pages", icon: Settings, href: "/projects" },
  { id: "onboard", title: "SDK Quickstart Wizard", category: "Actions", icon: Sparkles, href: "/onboarding" },
  { id: "mkt", title: "Public Website", category: "Actions", icon: Globe, href: "/" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();

  const filtered = commands.filter(
    (cmd) =>
      cmd.title.toLowerCase().includes(query.toLowerCase()) ||
      cmd.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
      if (!open) return;

      if (e.key === "Escape") {
        setOpen(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length > 0 ? (prev + 1) % filtered.length : 0
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          handleSelect(filtered[selectedIndex].href);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, filtered, selectedIndex]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/55 backdrop-blur-sm animate-panel"
      onClick={() => setOpen(false)}
    >
      <div
        className="animate-modal w-full max-w-lg surface-card shadow-2xl overflow-hidden border-line-strong"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-line flex items-center space-x-3">
          <Search className="w-4 h-4 text-accent" />
          <input
            type="text"
            placeholder="Jump to page or action..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            autoFocus
            className="w-full bg-transparent text-xs text-ink placeholder-ink-muted focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-ink-muted bg-subtle rounded border border-line">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-ink-muted">
              No matching results.
            </div>
          ) : (
            filtered.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.href)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`w-full px-3 py-2 rounded-lg flex items-center justify-between text-xs transition-colors ${
                    isSelected
                      ? "bg-subtle text-ink font-medium"
                      : "text-ink-secondary hover:bg-subtle/60"
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon
                      className={`w-4 h-4 ${
                        isSelected
                          ? item.category === "Pages"
                            ? "text-accent"
                            : "text-cobalt"
                          : "text-ink-muted"
                      }`}
                    />
                    <span>{item.title}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-mono text-ink-muted">
                      {item.category}
                    </span>
                    <ArrowRight
                      className={`w-3 h-3 transition-transform ${
                        isSelected ? "translate-x-0.5 text-ink" : "text-ink-muted"
                      }`}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-line bg-subtle/40 flex items-center justify-between text-[10px] font-mono text-ink-muted">
          <span>↑↓ Navigate</span>
          <span>↵ Open view</span>
        </div>
      </div>
    </div>
  );
}
