"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (opts: { title: string; description?: string; tone?: ToastTone }) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      tone = "success",
    }: {
      title: string;
      description?: string;
      tone?: ToastTone;
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setItems((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      setTimeout(() => dismiss(id), 3600);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {items.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-full sm:max-w-sm z-[70] flex flex-col gap-2 pointer-events-none"
        >
          {items.map((item) => (
            <div
              key={item.id}
              className="pointer-events-auto animate-toast overlay-surface px-4 py-3 flex items-start gap-3"
            >
              <span className="mt-0.5 shrink-0">
                {item.tone === "success" && (
                  <CheckCircle2 className="w-4 h-4 text-viridian" aria-hidden="true" />
                )}
                {item.tone === "error" && (
                  <AlertCircle className="w-4 h-4 text-carmine" aria-hidden="true" />
                )}
                {item.tone === "info" && (
                  <Info className="w-4 h-4 text-accent" aria-hidden="true" />
                )}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-ink leading-snug">
                  {item.title}
                </p>
                {item.description && (
                  <p className="text-[11px] text-ink-secondary mt-0.5 leading-snug">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="text-ink-muted hover:text-ink transition-colors p-0.5 rounded"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
