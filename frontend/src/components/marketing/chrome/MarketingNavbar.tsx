"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
  HEADER_DIRECT_LINKS,
  PRODUCT_NAV_ITEMS,
  SOLUTIONS_NAV_ITEMS,
  type NavItem,
} from "@/data/marketing/site-content";

type DropdownKey = "product" | "solutions" | null;

export function MarketingNavbar() {
  const pathname = usePathname();
  const [dropdownState, setDropdownState] = useState<{
    key: DropdownKey;
    path: string;
  }>({ key: null, path: pathname });
  const [mobileState, setMobileState] = useState<{
    open: boolean;
    path: string;
  }>({ open: false, path: pathname });
  const [mobileAccordion, setMobileAccordion] = useState<DropdownKey>("product");
  const navRef = useRef<HTMLElement>(null);

  const openDropdown: DropdownKey =
    dropdownState.path === pathname ? dropdownState.key : null;
  const mobileOpen: boolean =
    mobileState.path === pathname ? mobileState.open : false;

  const setOpenDropdown = (
    updater: DropdownKey | ((prev: DropdownKey) => DropdownKey)
  ) => {
    setDropdownState((prev) => {
      const current = prev.path === pathname ? prev.key : null;
      const next = typeof updater === "function" ? updater(current) : updater;
      return { key: next, path: pathname };
    });
  };

  const setMobileOpen = (updater: boolean | ((prev: boolean) => boolean)) => {
    setMobileState((prev) => {
      const current = prev.path === pathname ? prev.open : false;
      const next = typeof updater === "function" ? updater(current) : updater;
      return { open: next, path: pathname };
    });
  };

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDropdownState((prev) => ({ ...prev, key: null }));
        setMobileState((prev) => ({ ...prev, open: false }));
      }
    }
    function handleClickOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setDropdownState((prev) => ({ ...prev, key: null }));
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const isProductActive = pathname.startsWith("/product");
  const isSolutionsActive = pathname.startsWith("/solutions");

  const renderDropdownPanel = (
    items: NavItem[],
    heading: string,
    columnsClass: string
  ) => (
    <div className="absolute left-0 top-full pt-2 z-50 w-max min-w-[340px] max-w-[640px]">
      <div className="overlay-surface p-4">
        <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-ink-muted px-2 pb-2 border-b border-line">
          {heading}
        </p>
        <div className={`grid gap-1 pt-2 ${columnsClass}`}>
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpenDropdown(null)}
                className={`group flex flex-col gap-0.5 rounded-[3px] px-2.5 py-2 transition-colors ${
                  active
                    ? "bg-subtle text-ink"
                    : "hover:bg-subtle/75 text-ink"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium group-hover:text-accent transition-colors">
                    {item.label}
                  </span>
                  {item.tag && (
                    <span className="text-[10px] font-mono tracking-[0.08em] text-ink-muted">
                      {item.tag}
                    </span>
                  )}
                </div>
                <span className="text-xs text-ink-secondary leading-snug">
                  {item.description}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-md"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0 rounded-sm group"
        >
          <BrandMark className="w-6 h-6 shrink-0" />
          <span className="text-[13px] font-semibold tracking-[0.08em] text-ink whitespace-nowrap">
            VERITAS AI
          </span>
        </Link>

        {/* Desktop Nav (>=1024px) */}
        <nav
          aria-label="Primary marketing navigation"
          className="hidden lg:flex items-center gap-4 xl:gap-6"
        >
          {/* Product Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === "product"}
              aria-controls="nav-product-panel"
              onClick={() =>
                setOpenDropdown((prev) => (prev === "product" ? null : "product"))
              }
              className={`inline-flex items-center gap-1 py-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
                isProductActive || openDropdown === "product"
                  ? "text-accent"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <span>Product</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  openDropdown === "product" ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {openDropdown === "product" && (
              <div id="nav-product-panel">
                {renderDropdownPanel(
                  PRODUCT_NAV_ITEMS,
                  "Platform Architecture",
                  "grid-cols-2 w-[560px]"
                )}
              </div>
            )}
          </div>

          {/* Solutions Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openDropdown === "solutions"}
              aria-controls="nav-solutions-panel"
              onClick={() =>
                setOpenDropdown((prev) =>
                  prev === "solutions" ? null : "solutions"
                )
              }
              className={`inline-flex items-center gap-1 py-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
                isSolutionsActive || openDropdown === "solutions"
                  ? "text-accent"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <span>Solutions</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  openDropdown === "solutions" ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {openDropdown === "solutions" && (
              <div id="nav-solutions-panel">
                {renderDropdownPanel(
                  SOLUTIONS_NAV_ITEMS,
                  "Workflows & Compliance",
                  "grid-cols-1 w-[380px]"
                )}
              </div>
            )}
          </div>

          {HEADER_DIRECT_LINKS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`py-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "text-accent"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />

          <Link
            href="/login"
            className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
          >
            Sign in
          </Link>

          <Link
            href="/register"
            className="hidden md:inline-flex btn-secondary text-xs px-3 py-1.5 whitespace-nowrap"
          >
            Start Free
          </Link>

          <Link
            href="/contact"
            className="hidden lg:inline-flex btn-primary text-xs px-3.5 py-1.5 whitespace-nowrap"
          >
            <span>Book a Demo</span>
          </Link>

          {/* Mobile Drawer Toggle (<1024px) */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-marketing-nav"
            className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded border border-line-control bg-surface text-ink hover:bg-subtle transition-colors"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          id="mobile-marketing-nav"
          className="lg:hidden fixed inset-x-0 top-16 bottom-0 z-50 bg-surface border-t border-line overflow-y-auto px-4 py-5"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-3 max-w-lg mx-auto">
            {/* Product Accordion */}
            <div className="border-b border-line pb-3">
              <button
                type="button"
                aria-expanded={mobileAccordion === "product"}
                onClick={() =>
                  setMobileAccordion((p) => (p === "product" ? null : "product"))
                }
                className="w-full min-h-[44px] flex items-center justify-between text-sm font-semibold text-ink"
              >
                <span>Product</span>
                <ChevronDown
                  className={`w-4 h-4 text-ink-muted transition-transform ${
                    mobileAccordion === "product" ? "rotate-180" : ""
                  }`}
                />
              </button>
              {mobileAccordion === "product" && (
                <div className="mt-1 flex flex-col gap-1 pl-2">
                  {PRODUCT_NAV_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="min-h-[44px] flex flex-col justify-center py-2 px-2.5 rounded hover:bg-subtle"
                    >
                      <span className="text-sm font-medium text-ink">
                        {item.label}
                      </span>
                      <span className="text-xs text-ink-secondary">
                        {item.description}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Solutions Accordion */}
            <div className="border-b border-line pb-3">
              <button
                type="button"
                aria-expanded={mobileAccordion === "solutions"}
                onClick={() =>
                  setMobileAccordion((p) =>
                    p === "solutions" ? null : "solutions"
                  )
                }
                className="w-full min-h-[44px] flex items-center justify-between text-sm font-semibold text-ink"
              >
                <span>Solutions</span>
                <ChevronDown
                  className={`w-4 h-4 text-ink-muted transition-transform ${
                    mobileAccordion === "solutions" ? "rotate-180" : ""
                  }`}
                />
              </button>
              {mobileAccordion === "solutions" && (
                <div className="mt-1 flex flex-col gap-1 pl-2">
                  {SOLUTIONS_NAV_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="min-h-[44px] flex flex-col justify-center py-2 px-2.5 rounded hover:bg-subtle"
                    >
                      <span className="text-sm font-medium text-ink">
                        {item.label}
                      </span>
                      <span className="text-xs text-ink-secondary">
                        {item.description}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Direct Links */}
            <div className="flex flex-col border-b border-line pb-3">
              {HEADER_DIRECT_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="min-h-[44px] flex items-center text-sm font-medium text-ink hover:text-accent"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            {/* Mobile CTAs */}
            <div className="pt-2 flex flex-col gap-2.5">
              <Link
                href="/contact"
                onClick={() => setMobileOpen(false)}
                className="btn-primary min-h-[44px] w-full text-sm px-4 py-2.5 justify-center"
              >
                <span>Book a Demo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="btn-secondary min-h-[44px] w-full text-sm px-4 py-2.5 justify-center"
              >
                Start Free
              </Link>
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="min-h-[44px] w-full flex items-center justify-center text-sm font-medium text-ink-secondary hover:text-ink"
              >
                Sign in to existing workspace
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
