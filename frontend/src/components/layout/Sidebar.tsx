"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Activity,
  FileCode2,
  FlaskConical,
  Settings,
  ChevronsUpDown,
  Check,
  ArrowUpRight,
  Menu,
  X,
  Plus,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { useProject } from "@/components/providers/ProjectContext";

const primaryNav = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Traces", href: "/traces", icon: Activity },
  { label: "Prompts", href: "/prompts", icon: FileCode2 },
  { label: "Evaluations", href: "/evaluations", icon: FlaskConical },
  { label: "Projects & Keys", href: "/projects", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { projects, activeProject, setActiveProject } = useProject();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <div className="flex flex-col h-full bg-surface border-r border-line select-none">
      {/* Top Brand */}
      <div className="h-14 px-4 border-b border-line flex items-center justify-between shrink-0">
        <Link href="/dashboard" className="flex items-center space-x-2.5 group">
          <BrandMark className="w-6 h-6 transition-transform duration-200 group-hover:scale-105" />
          <span className="font-semibold tracking-tight text-sm text-ink">
            Veritas
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-ink-muted hover:text-ink rounded-md transition-colors"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Real Active Project Switcher */}
      <div className="px-3 pt-3.5 pb-2 relative">
        <span className="block px-1.5 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-ink-muted">
          Workspace Project
        </span>
        <button
          type="button"
          onClick={() => setSwitcherOpen((o) => !o)}
          className="w-full px-2.5 py-2 rounded-lg border border-line bg-canvas hover:border-line-strong flex items-center justify-between text-xs transition-all duration-150 active:scale-[0.99]"
        >
          <div className="flex items-center space-x-2 truncate">
            <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
            <span className="truncate font-medium text-ink">
              {activeProject ? activeProject.name : "Select project"}
            </span>
          </div>
          <ChevronsUpDown className="w-3.5 h-3.5 text-ink-muted shrink-0" />
        </button>

        {switcherOpen && (
          <div className="animate-modal absolute left-3 right-3 mt-1.5 bg-surface border border-line-strong rounded-xl shadow-xl p-1.5 z-50 max-h-60 overflow-y-auto">
            {projects.length === 0 ? (
              <div className="px-2.5 py-2 text-[11px] text-ink-muted">
                No projects yet
              </div>
            ) : (
              projects.map((p) => {
                const isSelected = activeProject?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActiveProject(p);
                      setSwitcherOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition-colors ${
                      isSelected
                        ? "bg-subtle text-ink font-medium"
                        : "text-ink-secondary hover:bg-subtle/60 hover:text-ink"
                    }`}
                  >
                    <span className="truncate">{p.name}</span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-accent shrink-0" />
                    )}
                  </button>
                );
              })
            )}
            <Link
              href="/projects"
              onClick={() => {
                setSwitcherOpen(false);
                setMobileOpen(false);
              }}
              className="mt-1 pt-1.5 border-t border-line flex items-center space-x-1.5 px-2.5 py-1.5 text-[11px] font-medium text-accent hover:opacity-85 transition-opacity"
            >
              <Plus className="w-3 h-3" />
              <span>Manage or create project</span>
            </Link>
          </div>
        )}
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {primaryNav.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`group relative flex items-center space-x-2.5 px-3 py-2 rounded-lg text-xs transition-all duration-150 ${
                isActive
                  ? "bg-subtle text-ink font-medium shadow-sm"
                  : "text-ink-secondary hover:text-ink hover:bg-subtle/50"
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-accent" />
              )}
              <Icon
                className={`w-4 h-4 shrink-0 transition-colors ${
                  isActive
                    ? "text-accent"
                    : "text-ink-muted group-hover:text-ink-secondary"
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Minimal Bottom Footer */}
      <div className="p-3 border-t border-line space-y-2">
        <div className="px-2.5 py-1.5 rounded-lg bg-canvas border border-line flex items-center justify-between text-[11px]">
          <span className="flex items-center space-x-1.5 text-ink-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-sage" />
            <span>Ingestion Active</span>
          </span>
          <span className="font-mono text-[10px] text-ink-muted">v1</span>
        </div>
        <Link
          href="/"
          className="flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle/50 transition-colors"
        >
          <span>Marketing site</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Menu Trigger */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
        className="lg:hidden fixed bottom-4 right-4 z-50 p-3 rounded-full bg-primary-bg text-primary-fg shadow-xl border border-line-strong transition-transform active:scale-95"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Mobile Overlay Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-sm animate-panel"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-64 h-full animate-enter"
            onClick={(e) => e.stopPropagation()}
          >
            {navContent}
          </div>
        </div>
      )}

      {/* Desktop Fixed Rail */}
      <aside className="hidden lg:block w-56 h-screen fixed left-0 top-0 z-40">
        {navContent}
      </aside>
    </>
  );
}
