import React from "react";

export type BandTone = "canvas" | "surface" | "stone" | "inkwell" | "prussian";

interface EditorialSectionProps {
  id?: string;
  tone?: BandTone;
  bordered?: boolean;
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}

const TONE_CLASSES: Record<BandTone, string> = {
  canvas: "bg-canvas text-ink",
  surface: "bg-surface text-ink",
  stone: "warm-stone-band",
  inkwell: "inkwell-band",
  prussian: "prussian-band",
};

export function EditorialSection({
  id,
  tone = "canvas",
  bordered = true,
  className = "",
  innerClassName = "",
  children,
}: EditorialSectionProps) {
  return (
    <section
      id={id}
      className={`${TONE_CLASSES[tone]} ${
        bordered ? "border-b border-line" : ""
      } ${className}`}
    >
      <div
        className={`max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 ${innerClassName}`}
      >
        {children}
      </div>
    </section>
  );
}
