"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

export interface ProjectItem {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description?: string | null;
  created_at?: string;
}

interface ProjectContextValue {
  projects: ProjectItem[];
  activeProject: ProjectItem | null;
  setActiveProject: (project: ProjectItem) => void;
  refreshProjects: () => Promise<ProjectItem[]>;
  loading: boolean;
}

const ProjectContext = createContext<ProjectContextValue>({
  projects: [],
  activeProject: null,
  setActiveProject: () => {},
  refreshProjects: async () => [],
  loading: true,
});

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeProject, setActiveProjectState] = useState<ProjectItem | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProjects = useCallback(async () => {
    try {
      const list = await api.getProjects();
      setProjects(list);
      const savedId =
        typeof window !== "undefined"
          ? localStorage.getItem("veritas_project_id")
          : null;
      const matched = list.find((p) => p.id === savedId) || list[0] || null;
      setActiveProjectState(matched);
      if (matched && typeof window !== "undefined") {
        localStorage.setItem("veritas_project_id", matched.id);
      } else if (typeof window !== "undefined") {
        localStorage.removeItem("veritas_project_id");
      }
      return list;
    } catch {
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const setActiveProject = (project: ProjectItem) => {
    setActiveProjectState(project);
    if (typeof window !== "undefined") {
      localStorage.setItem("veritas_project_id", project.id);
    }
  };

  return (
    <ProjectContext.Provider
      value={{
        projects,
        activeProject,
        setActiveProject,
        refreshProjects,
        loading,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  return useContext(ProjectContext);
}
