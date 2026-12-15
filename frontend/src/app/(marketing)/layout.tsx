import React from "react";
import { MarketingNavbar } from "@/components/marketing/chrome/MarketingNavbar";
import { MarketingFooter } from "@/components/marketing/chrome/MarketingFooter";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-primary-bg focus:text-primary-fg focus:text-xs focus:font-medium"
      >
        Skip to main content
      </a>
      <MarketingNavbar />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <MarketingFooter />
    </div>
  );
}
