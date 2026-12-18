"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";

export type ThemeName = "light" | "dark" | "midnight";

const STORAGE_KEY = "flowpilot-theme";

const OPTIONS: { value: ThemeName; label: string; hint: string; icon: "sun" | "moon" | "sparkles" }[] = [
  { value: "light", label: "Light", hint: "Light theme", icon: "sun" },
  { value: "dark", label: "Dark", hint: "Dark theme", icon: "moon" },
  { value: "midnight", label: "Midnight", hint: "Midnight theme", icon: "sparkles" },
];

function applyTheme(theme: ThemeName) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme === "light" ? "light" : "dark";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeName>("light");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const initial: ThemeName = saved === "dark" || saved === "midnight" ? saved : "light";
    setTheme(initial);
    applyTheme(initial);
  }, []);

  function choose(next: ThemeName) {
    setTheme(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be blocked. The theme still applies for this session.
    }
  }

  return (
    <div className="theme-toggle" role="group" aria-label="Color theme">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={theme === option.value}
          aria-label={option.hint}
          title={option.hint}
          onClick={() => choose(option.value)}
        >
          <Icon name={option.icon} size={14} />
        </button>
      ))}
    </div>
  );
}
