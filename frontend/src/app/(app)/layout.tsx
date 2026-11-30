import React from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { ProjectProvider } from "@/components/providers/ProjectContext";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProjectProvider>
      <div className="flex min-h-screen bg-canvas text-ink">
        <Sidebar />
        <div className="flex-1 lg:ml-56 flex flex-col min-w-0 bg-canvas">
          <CommandPalette />
          {children}
        </div>
      </div>
    </ProjectProvider>
  );
}
