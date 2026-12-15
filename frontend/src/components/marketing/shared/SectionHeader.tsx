import React from "react";

interface SectionHeaderProps {
  kicker: string;
  title: React.ReactNode;
  description?: string;
  layout?: "stacked" | "split";
  action?: React.ReactNode;
}

export function SectionHeader({
  kicker,
  title,
  description,
  layout = "stacked",
  action,
}: SectionHeaderProps) {
  if (layout === "split") {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end mb-10 sm:mb-12">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
            {kicker}
          </p>
          <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] tracking-[-0.02em] text-ink mt-2.5">
            {title}
          </h2>
        </div>
        <div className="lg:col-span-5 flex flex-col items-start gap-4">
          {description && (
            <p className="text-sm sm:text-[15px] text-ink-secondary leading-relaxed">
              {description}
            </p>
          )}
          {action}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mb-10 sm:mb-12">
      <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
        {kicker}
      </p>
      <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] tracking-[-0.02em] text-ink mt-2.5">
        {title}
      </h2>
      {description && (
        <p className="text-sm sm:text-[15px] text-ink-secondary leading-relaxed mt-3.5 max-w-2xl">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
