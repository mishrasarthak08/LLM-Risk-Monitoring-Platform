"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Check,
  FileCode2,
  FlaskConical,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { useProject } from "@/components/providers/ProjectContext";

interface CommandItem {
  id: string;
  title: string;
  category: "Pages" | "Actions" | "Switch Project";
  icon: React.ElementType;
  href?: string;
  projectId?: string;
  active?: boolean;
}

const staticCommands: CommandItem[] = [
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
  const listboxId = useId();
  const { projects, activeProject, setActiveProject } = useProject();

  const commands = useMemo<CommandItem[]>(() => {
    const projectItems: CommandItem[] =
      projects.length > 1
        ? projects.map((p) => ({
            id: `proj-${p.id}`,
            title: `Switch to ${p.name}`,
            category: "Switch Project",
            icon: FolderKanban,
            projectId: p.id,
            active: activeProject?.id === p.id,
          }))
        : [];
    return [...staticCommands, ...projectItems];
  }, [projects, activeProject]);

  const filtered = commands.filter(
    (cmd) =>
      cmd.title.toLowerCase().includes(query.toLowerCase()) ||
      cmd.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = useCallback(
    (item: CommandItem) => {
      setOpen(false);
      setQuery("");
      if (item.projectId) {
        const matched = projects.find((p) => p.id === item.projectId);
        if (matched) setActiveProject(matched);
        return;
      }
      if (item.href) router.push(item.href);
    },
    [projects, router, setActiveProject]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
      if (!open) return;

      if (e.key === "Escape") {
        e.preventDefault();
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
          handleSelect(filtered[selectedIndex]);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, filtered, selectedIndex, handleSelect]);

  if (!open) return null;

  const activeItem = filtered[selectedIndex];

  return (
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center pt-20 px-4 bg-ink/40 dark:bg-black/65"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="animate-modal overlay-surface w-full max-w-lg overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-line flex items-center space-x-3 focus-within:bg-subtle/30">
          <Search className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={activeItem ? `cmd-${activeItem.id}` : undefined}
            aria-label="Search workspace pages and actions"
            placeholder="Jump to page or action..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            autoFocus
            className="w-full bg-transparent text-xs text-ink placeholder-ink-muted focus-visible:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-ink-muted bg-subtle rounded-[2px] border border-line">
            ESC
          </kbd>
        </div>

        <div
          id={listboxId}
          role="listbox"
          aria-label="Matching workspace views"
          className="max-h-72 overflow-y-auto p-1.5 space-y-0.5"
        >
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
                  id={`cmd-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`w-full px-3 py-2 rounded-[3px] flex items-center justify-between text-xs transition-colors ${
                    isSelected
                      ? "bg-subtle text-ink font-medium"
                      : "text-ink-secondary hover:bg-subtle/60"
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isSelected
                          ? item.category === "Pages"
                            ? "text-accent"
                            : "text-mineral"
                          : "text-ink-muted"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.title}</span>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    {item.active && (
                      <Check className="w-3.5 h-3.5 text-viridian" aria-hidden="true" />
                    )}
                    <span className="text-[10px] font-mono text-ink-muted">
                      {item.category}
                    </span>
                    <ArrowRight
                      className={`w-3 h-3 ${
                        isSelected ? "text-ink" : "text-ink-muted"
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div
          aria-live="polite"
          className="px-3.5 py-2 border-t border-line bg-subtle/40 flex items-center justify-between text-[10px] font-mono text-ink-muted"
        >
          <span>{filtered.length} available</span>
          <span>↑↓ Navigate · ↵ Open</span>
        </div>
      </div>
    </div>
  );
}
