import React from "react";
import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-sm text-center">
        <Link href="/" className="inline-flex items-center space-x-2.5">
          <BrandMark className="w-7 h-7" />
          <span className="font-semibold tracking-tight text-ink text-lg">
            Veritas
          </span>
        </Link>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="surface-card py-8 px-6 sm:px-8 shadow-sm">
          {children}
        </div>
      </div>
    </div>
  );
}
