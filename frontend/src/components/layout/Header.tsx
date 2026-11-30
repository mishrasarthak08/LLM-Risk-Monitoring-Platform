"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, LogOut, Sun, Moon, LogIn } from "lucide-react";

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export function Header({ title, subtitle }: HeaderProps) {
  const [userName, setUserName] = useState<string>("Demo Workspace");
  const [userEmail, setUserEmail] = useState<string>("Guest preview");
  const [initials, setInitials] = useState<string>("VW");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const router = useRouter();

  useEffect(() => {
    try {
      const token = localStorage.getItem("veritas_token");
      const stored = localStorage.getItem("veritas_user");
      if (token && stored) {
        const user = JSON.parse(stored);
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
      }

      const savedTheme =
        (localStorage.getItem("veritas_theme") as "dark" | "light") || "dark";
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    } catch {
      // keep defaults
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("veritas_theme", nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
  };

  const handleSignOut = () => {
    localStorage.removeItem("veritas_token");
    localStorage.removeItem("veritas_user");
    localStorage.removeItem("veritas_project_id");
    setShowMenu(false);
    router.push("/login");
  };

  const triggerCommandPalette = () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
  };

  return (
    <header className="h-14 border-b border-line bg-canvas/85 backdrop-blur sticky top-0 z-30 px-6 lg:px-8 flex items-center justify-between">
      <div className="min-w-0">
        <h1 className="text-sm font-semibold text-ink tracking-tight truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-ink-muted truncate hidden sm:block">
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex items-center space-x-2.5 shrink-0">
        <button
          onClick={triggerCommandPalette}
          className="hidden md:flex items-center space-x-2 text-xs text-ink-secondary bg-surface hover:bg-subtle border border-line px-2.5 py-1.5 rounded-md transition-colors"
        >
          <Search className="w-3.5 h-3.5 text-ink-muted" />
          <span>Jump to...</span>
          <kbd className="text-[10px] font-mono text-ink-muted bg-canvas px-1.5 py-0.5 rounded border border-line">
            ⌘K
          </kbd>
        </button>

        <button
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="p-1.5 text-ink-secondary hover:text-ink bg-surface hover:bg-subtle border border-line rounded-md transition-colors"
          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {theme === "dark" ? (
            <Sun className="w-3.5 h-3.5" />
          ) : (
            <Moon className="w-3.5 h-3.5" />
          )}
        </button>

        <div className="relative pl-2 border-l border-line">
          <button
            onClick={() => setShowMenu((prev) => !prev)}
            className="flex items-center space-x-2 hover:opacity-85 transition-opacity focus:outline-none"
          >
            <div className="w-7 h-7 rounded-full bg-subtle border border-line-strong flex items-center justify-center text-[11px] font-semibold text-ink">
              {initials}
            </div>
            <div className="hidden lg:block text-left">
              <span className="block text-xs font-medium text-ink leading-tight">
                {userName}
              </span>
              <span className="block text-[10px] text-ink-muted truncate max-w-[130px]">
                {userEmail}
              </span>
            </div>
          </button>

          {showMenu && (
            <div className="absolute right-0 mt-2 w-48 surface-card shadow-lg p-1 z-50">
              <div className="px-3 py-2 border-b border-line text-xs">
                <span className="block font-medium text-ink truncate">
                  {userName}
                </span>
                <span className="block text-[10px] text-ink-muted truncate">
                  {userEmail}
                </span>
              </div>

              {isLoggedIn ? (
                <button
                  onClick={handleSignOut}
                  className="w-full text-left flex items-center space-x-2 px-3 py-2 text-xs text-rose-400 hover:bg-subtle rounded-md transition-colors mt-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setShowMenu(false)}
                  className="w-full text-left flex items-center space-x-2 px-3 py-2 text-xs text-ink hover:bg-subtle rounded-md transition-colors mt-1"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
