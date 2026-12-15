"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PRODUCT_SCREENS } from "@/data/marketing/site-content";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";

export function ProductGallery() {
  const [activeId, setActiveId] = useState<string>(PRODUCT_SCREENS[0].id);
  const active =
    PRODUCT_SCREENS.find((s) => s.id === activeId) ?? PRODUCT_SCREENS[0];

  return (
    <div className="space-y-6">
      {/* Studio View Selector */}
      <div
        role="tablist"
        aria-label="Product interface screens"
        className="flex flex-wrap items-center gap-2"
      >
        {PRODUCT_SCREENS.map((screen) => {
          const selected = screen.id === active.id;
          return (
            <button
              key={screen.id}
              type="button"
              role="tab"
              id={`gallery-tab-${screen.id}`}
              aria-selected={selected}
              aria-controls={`gallery-panel-${screen.id}`}
              onClick={() => setActiveId(screen.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-[3px] border transition-colors whitespace-nowrap ${
                selected
                  ? "bg-primary-bg text-primary-fg border-transparent"
                  : "bg-canvas text-ink-secondary border-line hover:text-ink hover:border-line-strong"
              }`}
            >
              {screen.label}
            </button>
          );
        })}
      </div>

      {/* Synchronized Console Screen + Technical Callout Rail */}
      <div
        role="tabpanel"
        id={`gallery-panel-${active.id}`}
        aria-labelledby={`gallery-tab-${active.id}`}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
      >
        <div className="lg:col-span-8">
          <ProductFrame
            src={active.src}
            darkSrc={active.darkSrc}
            alt={`VERITAS AI screenshot showing ${active.title}`}
            width={active.width}
            height={active.height}
            label={active.eyebrow}
          />
        </div>

        <div className="lg:col-span-4 border border-line bg-canvas rounded-[4px] p-5 sm:p-6 space-y-5">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent">
              {active.eyebrow}
            </p>
            <h3 className="font-serif font-normal text-2xl text-ink mt-2 leading-tight">
              {active.title}
            </h3>
            <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
              {active.caption}
            </p>
          </div>

          <ul className="space-y-2.5 pt-3 border-t border-line">
            {active.highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-xs sm:text-[13px] text-ink-secondary"
              >
                <Check
                  className="w-3.5 h-3.5 text-viridian shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <Link
              href={active.routeHref}
              className="btn-primary w-full text-xs sm:text-sm px-4 py-2.5 justify-center whitespace-nowrap"
            >
              <span>Explore {active.label}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
