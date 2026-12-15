"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, LogOut, Menu, Search, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { AccountSecurityModal } from "@/components/layout/AccountSecurityModal";
import { useNavigation } from "@/components/layout/Sidebar";
import { useProject } from "@/components/providers/ProjectContext";
import { api, UserProfile } from "@/lib/api";

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function Header({ title, subtitle, actions }: HeaderProps) {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userName, setUserName] = useState<string>("Workspace");
  const [userEmail, setUserEmail] = useState<string>("Authenticated session");
  const [initials, setInitials] = useState<string>("VW");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { mobileOpen, setMobileOpen } = useNavigation();
  const { activeProject, resetProjects } = useProject();

  const applyUserProfile = (user: UserProfile) => {
    setUserProfile(user);
    setIsLoggedIn(true);
    if (user.full_name) {
      setUserName(user.full_name);
      const parts = user.full_name.trim().split(/\s+/);
      const init =
        parts.length >= 2
          ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
          : user.full_name.slice(0, 2).toUpperCase();
      setInitials(init);
    }
    if (user.email) setUserEmail(user.email);
  };

  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((user) => {
        if (!active) return;
        applyUserProfile(user);
      })
      .catch(() => {
        if (!active) return;
        setIsLoggedIn(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!showMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowMenu(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showMenu]);

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session state even if network logout fails
    } finally {
      resetProjects();
      setShowMenu(false);
      router.push("/login");
      router.refresh();
    }
  };

  const triggerCommandPalette = () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3 min-w-0">
          {/* Mobile menu button cleanly anchored in top bar (eliminates bottom FAB clash) */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded border border-line-control bg-canvas hover:bg-subtle text-ink shrink-0"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h1 className="font-serif font-normal text-[26px] sm:text-[28px] leading-none tracking-[-0.01em] text-ink truncate">
                {title}
              </h1>
              {activeProject && (
                <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-[2px] border border-line bg-canvas font-mono text-[10px] text-ink-muted">
                  {activeProject.slug}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-ink-secondary truncate mt-1 hidden sm:block">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {actions}

          <button
            type="button"
            onClick={triggerCommandPalette}
            className="hidden md:inline-flex items-center space-x-2 text-xs text-ink-secondary bg-canvas hover:bg-subtle border border-line-control px-2.5 h-8 rounded transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            <span>Jump to...</span>
            <kbd className="text-[10px] font-mono text-ink-muted bg-surface px-1.5 py-0.5 rounded-[2px] border border-line">
              ⌘K
            </kbd>
          </button>

          <ThemeToggle />

          <div ref={menuRef} className="relative pl-2 border-l border-line">
            <button
              type="button"
              onClick={() => setShowMenu((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={showMenu}
              aria-label="Account menu"
              className="flex items-center space-x-2 hover:opacity-85 transition-opacity"
            >
              <div className="w-7 h-7 rounded-[3px] bg-primary-bg text-primary-fg flex items-center justify-center text-[10px] font-mono font-semibold">
                {initials}
              </div>
              <div className="hidden xl:block text-left">
                <span className="block text-xs font-medium text-ink leading-tight">
                  {userName}
                </span>
                <span className="block text-[10px] text-ink-muted truncate max-w-[130px]">
                  {userEmail}
                </span>
              </div>
            </button>

            {showMenu && (
              <div
                role="menu"
                aria-label="Workspace account"
                className="animate-modal overlay-surface absolute right-0 mt-2 w-48 p-1 z-50"
              >
                <div className="px-3 py-2 border-b border-line text-xs">
                  <span className="block font-medium text-ink truncate">
                    {userName}
                  </span>
                  <span className="block text-[10px] text-ink-muted truncate">
                    {userEmail}
                  </span>
                </div>

                {isLoggedIn ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowMenu(false);
                        setShowSecurityModal(true);
                      }}
                      className="w-full text-left flex items-center justify-between px-3 py-2 text-xs text-ink hover:bg-subtle rounded-[3px] transition-colors mt-1"
                    >
                      <span className="flex items-center space-x-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                        <span>Security & MFA</span>
                      </span>
                      {userProfile?.mfa_enabled && (
                        <span className="font-mono text-[9px] uppercase text-viridian">ON</span>
                      )}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="w-full text-left flex items-center space-x-2 px-3 py-2 text-xs text-carmine hover:bg-subtle rounded-[3px] transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    role="menuitem"
                    onClick={() => setShowMenu(false)}
                    className="w-full text-left flex items-center space-x-2 px-3 py-2 text-xs text-ink hover:bg-subtle rounded-[3px] transition-colors mt-1"
                  >
                    <LogIn className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    <span>Sign in</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <AccountSecurityModal
        open={showSecurityModal}
        onClose={() => setShowSecurityModal(false)}
        user={userProfile}
        onUserUpdated={applyUserProfile}
      />
    </header>
  );
}
