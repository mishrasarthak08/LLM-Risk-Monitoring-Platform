"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getErrorMessage } from "@/lib/api";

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
  resetProjects: () => void;
  loading: boolean;
  error: string | null;
}

const ProjectContext = createContext<ProjectContextValue>({
  projects: [],
  activeProject: null,
  setActiveProject: () => {},
  refreshProjects: async () => [],
  resetProjects: () => {},
  loading: true,
  error: null,
});

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeProject, setActiveProjectState] = useState<ProjectItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshProjects = useCallback(async () => {
    try {
      const list = await api.getProjects();
      setError(null);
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
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to load workspace projects."));
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void refreshProjects();
    }, 0);
    return () => window.clearTimeout(id);
  }, [refreshProjects]);

  useEffect(() => {
    const onUnauthorized = () => {
      setProjects([]);
      setActiveProjectState(null);
      router.replace("/login");
    };
    window.addEventListener("veritas:unauthorized", onUnauthorized);
    return () => window.removeEventListener("veritas:unauthorized", onUnauthorized);
  }, [router]);

  const setActiveProject = (project: ProjectItem) => {
    setActiveProjectState(project);
    if (typeof window !== "undefined") {
      localStorage.setItem("veritas_project_id", project.id);
    }
  };

  const resetProjects = useCallback(() => {
    setProjects([]);
    setActiveProjectState(null);
    setError(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("veritas_project_id");
    }
  }, []);

  return (
    <ProjectContext.Provider
      value={{
        projects,
        activeProject,
        setActiveProject,
        refreshProjects,
        resetProjects,
        loading,
        error,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  return useContext(ProjectContext);
}
