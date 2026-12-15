"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { LIFECYCLE_STAGES } from "@/data/marketing/site-content";

export function LifecycleDiagram() {
  const [selectedStep, setSelectedStep] = useState<string>(LIFECYCLE_STAGES[0].step);
  const current =
    LIFECYCLE_STAGES.find((s) => s.step === selectedStep) ?? LIFECYCLE_STAGES[0];

  return (
    <div className="space-y-6">
      {/* Connected 5-Stage Pipeline Strip */}
      <div
        role="tablist"
        aria-label="VERITAS governance lifecycle stages"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        {LIFECYCLE_STAGES.map((stage) => {
          const active = stage.step === current.step;
          return (
            <button
              key={stage.step}
              type="button"
              role="tab"
              id={`stage-tab-${stage.step}`}
              aria-selected={active}
              aria-controls={`stage-panel-${stage.step}`}
              onClick={() => setSelectedStep(stage.step)}
              className={`text-left p-4 rounded-[3px] border transition-colors flex flex-col justify-between gap-3 ${
                active
                  ? "border-accent bg-surface shadow-sm"
                  : "border-line bg-canvas hover:bg-surface hover:border-line-strong"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-xs font-semibold ${
                    active ? "text-accent" : "text-ink-muted"
                  }`}
                >
                  {stage.step}
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      active ? "bg-accent" : "bg-line-strong"
                    }`}
                    aria-hidden="true"
                  />
                  <ChevronRight
                    className={`w-3.5 h-3.5 hidden lg:block ${
                      active ? "text-accent" : "text-line-strong"
                    }`}
                    aria-hidden="true"
                  />
                </div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink">{stage.title}</h3>
                <p className="mt-1.5 text-xs text-ink-secondary leading-relaxed">
                  {stage.summary}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Synchronized Contract Inspector */}
      <div
        role="tabpanel"
        id={`stage-panel-${current.step}`}
        aria-labelledby={`stage-tab-${current.step}`}
        className="border border-line-strong bg-surface rounded-[4px] p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
      >
        <div className="lg:col-span-8 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent">
              STAGE {current.step} SPECIFICATION
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-line bg-canvas text-ink-secondary">
              {current.contract}
            </span>
          </div>
          <h3 className="font-serif font-normal text-2xl sm:text-3xl text-ink">
            {current.title}
          </h3>
          <p className="text-sm text-ink-secondary leading-relaxed max-w-2xl">
            {current.detail}
          </p>
        </div>

        <div className="lg:col-span-4 flex lg:justify-end">
          <Link
            href={current.href}
            className="btn-secondary text-xs sm:text-sm px-4 py-2.5 whitespace-nowrap"
          >
            <span>Inspect {current.title}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
