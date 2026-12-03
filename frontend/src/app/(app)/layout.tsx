import React from "react";
import { NavigationProvider, Sidebar } from "@/components/layout/Sidebar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { ProjectProvider } from "@/components/providers/ProjectContext";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProjectProvider>
      <NavigationProvider>
        <div className="flex min-h-screen bg-canvas text-ink overflow-x-hidden">
          <Sidebar />
          <div className="flex-1 flex flex-col min-w-0 bg-canvas">
            <CommandPalette />
            {children}
          </div>
        </div>
      </NavigationProvider>
    </ProjectProvider>
  );
}
