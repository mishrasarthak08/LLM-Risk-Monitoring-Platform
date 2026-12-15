"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Check,
  ChevronsUpDown,
  FileCode2,
  FlaskConical,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { useProject } from "@/components/providers/ProjectContext";

const navSections = [
  {
    title: "Observe",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { label: "Traces", href: "/traces", icon: Activity },
    ],
  },
  {
    title: "Engineer",
    items: [
      { label: "Prompts", href: "/prompts", icon: FileCode2 },
      { label: "Evaluations", href: "/evaluations", icon: FlaskConical },
    ],
  },
  {
    title: "Workspace",
    items: [{ label: "Projects & Keys", href: "/projects", icon: Settings }],
  },
];

interface NavigationContextValue {
  mobileOpen: boolean;
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>;
  collapsed: boolean;
  setCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
}

const NavigationContext = createContext<NavigationContextValue>({
  mobileOpen: false,
  setMobileOpen: () => {},
  collapsed: false,
  setCollapsed: () => {},
});

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <NavigationContext.Provider
      value={{ mobileOpen, setMobileOpen, collapsed, setCollapsed }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  return useContext(NavigationContext);
}

export function Sidebar() {
  const pathname = usePathname();
  const { projects, activeProject, setActiveProject } = useProject();
  const { mobileOpen, setMobileOpen, collapsed, setCollapsed } = useNavigation();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  // Close project switcher on outside pointerdown or Escape
  useEffect(() => {
    if (!switcherOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSwitcherOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [switcherOpen]);

  // Lock body scroll, manage initial focus, Tab focus trap, Escape & focus restore on mobile drawer
  useEffect(() => {
    if (!mobileOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const getDrawerFocusable = () => {
      if (!mobileDrawerRef.current) return [] as HTMLElement[];
      return Array.from(
        mobileDrawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    };

    const focusRaf = requestAnimationFrame(() => {
      const items = getDrawerFocusable();
      const closeBtn = mobileDrawerRef.current?.querySelector<HTMLElement>(
        'button[aria-label="Close navigation"]'
      );
      (closeBtn || items[0] || mobileDrawerRef.current)?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (e.key === "Tab" && mobileDrawerRef.current) {
        const items = getDrawerFocusable();
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (!mobileDrawerRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
          return;
        }
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(focusRaf);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        requestAnimationFrame(() => previouslyFocused.focus());
      }
    };
  }, [mobileOpen, setMobileOpen]);

  const renderRailContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full bg-surface border-r border-line select-none">
      {/* Brand Row */}
      <div
        className={`h-14 border-b border-line flex items-center shrink-0 ${
          isCompact ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <Link
          href="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center space-x-2.5 min-w-0"
          title="Veritas"
        >
          <BrandMark className="w-6 h-6 shrink-0" />
          {!isCompact && (
            <span className="font-semibold tracking-tight text-sm text-ink truncate">
              Veritas
            </span>
          )}
        </Link>

        {/* Desktop collapse toggle */}
        {!mobileOpen && !isCompact && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden lg:inline-flex p-1.5 text-ink-muted hover:text-ink rounded transition-colors"
            aria-label="Collapse sidebar"
            title="Collapse navigation (⌘\)"
          >
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Mobile drawer close button */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-ink-muted hover:text-ink rounded transition-colors"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Expand button when collapsed */}
      {isCompact && (
        <div className="py-2.5 flex justify-center border-b border-line">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="p-1.5 text-ink-muted hover:text-ink rounded transition-colors"
            aria-label="Expand sidebar"
            title="Expand navigation (⌘\)"
          >
            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Workspace Project Switcher */}
      {!isCompact && (
        <div ref={switcherRef} className="px-3 pt-3.5 pb-2.5 border-b border-line relative">
          <span className="block px-1 pb-1.5 text-[10px] font-mono uppercase tracking-[0.08em] text-ink-muted">
            Project
          </span>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={switcherOpen}
            onClick={() => setSwitcherOpen((o) => !o)}
            className="w-full px-2.5 py-2 rounded-[3px] border border-line bg-canvas hover:bg-subtle hover:border-line-control flex items-center justify-between gap-2 text-left transition-colors"
          >
            <div className="min-w-0">
              <div className="flex items-center space-x-2 min-w-0">
                <span className="w-2 h-2 rounded-[1px] bg-accent shrink-0" aria-hidden="true" />
                <span className="truncate text-xs font-medium text-ink">
                  {activeProject ? activeProject.name : "Select project"}
                </span>
              </div>
              {activeProject && (
                <span className="block pl-4 truncate font-mono text-[10px] text-ink-muted">
                  {activeProject.slug}
                </span>
              )}
            </div>
            <ChevronsUpDown className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
          </button>

          {switcherOpen && (
            <div
              role="listbox"
              aria-label="Workspace projects"
              className="animate-modal overlay-surface absolute left-3 right-3 mt-1.5 p-1 z-50 max-h-60 overflow-y-auto"
            >
              {projects.length === 0 ? (
                <div className="px-2.5 py-2 text-xs text-ink-muted">
                  No projects yet
                </div>
              ) : (
                projects.map((p) => {
                  const isSelected = activeProject?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setActiveProject(p);
                        setSwitcherOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-[3px] text-xs flex items-center justify-between transition-colors ${
                        isSelected
                          ? "bg-subtle text-ink font-medium"
                          : "text-ink-secondary hover:bg-subtle/60 hover:text-ink"
                      }`}
                    >
                      <span className="truncate">{p.name}</span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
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
                className="mt-1 pt-1.5 border-t border-line flex items-center space-x-1.5 px-2.5 py-1.5 text-xs font-medium text-accent hover:underline"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Manage projects</span>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Primary Navigation */}
      <nav aria-label="Primary workspace navigation" className="flex-1 py-3 overflow-y-auto space-y-4">
        {navSections.map((section) => (
          <div key={section.title}>
            {!isCompact && (
              <div className="px-4 pb-1.5 eyebrow-label">{section.title}</div>
            )}
            <ul className="space-y-0.5 px-2">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={isCompact ? item.label : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={`relative flex items-center rounded-[3px] ${
                        isCompact
                          ? "justify-center py-2.5 px-1"
                          : "space-x-2.5 px-3 py-2 min-h-[36px]"
                      } text-xs transition-colors ${
                        isActive
                          ? "bg-subtle text-ink font-medium before:content-[''] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[2px] before:bg-accent"
                          : "text-ink-secondary hover:text-ink hover:bg-subtle/55"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? "text-accent" : "text-ink-muted"
                        }`}
                        aria-hidden="true"
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Minimal Status & Public Site Link */}
      <div className={`border-t border-line ${isCompact ? "p-2" : "p-3 space-y-1.5"}`}>
        {!isCompact && (
          <div className="px-2.5 py-1 flex items-center justify-between text-[11px]">
            <span className="flex items-center space-x-2 text-ink-secondary">
              <span className="w-1.5 h-1.5 bg-viridian" aria-hidden="true" />
              <span>Telemetry active</span>
            </span>
            <span className="font-mono text-[10px] text-ink-muted">v1</span>
          </div>
        )}
        <Link
          href="/"
          title={isCompact ? "Marketing site" : undefined}
          className={`flex items-center ${
            isCompact ? "justify-center p-2" : "justify-between px-2.5 py-1.5"
          } text-xs text-ink-secondary hover:text-ink hover:bg-subtle/55 transition-colors`}
        >
          {!isCompact && <span>Marketing site</span>}
          <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-ink/40 dark:bg-black/65"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Workspace navigation"
            tabIndex={-1}
            className="w-64 max-w-[85vw] h-full animate-modal shadow-2xl outline-none"
          >
            {renderRailContent(false)}
          </div>
        </div>
      )}

      {/* Desktop Sticky Architectural Rail (224px expanded / 56px collapsed) */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-[width] duration-150 ${
          collapsed ? "w-14" : "w-56"
        }`}
      >
        {renderRailContent(collapsed)}
      </aside>
    </>
  );
}
