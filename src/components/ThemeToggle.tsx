"use client";

import { useEffect, useState } from "react";

export default function ThemeToggle({ className = "", compact = false }: Readonly<{ className?: string; compact?: boolean }>) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("icc_theme");
    const isDark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(isDark);
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("icc_theme", next ? "dark" : "light");
  }

  const label = dark ? "Modo claro" : "Modo oscuro";
  const icon = dark ? "☀️" : "🌙";
  return (
    <button type="button" onClick={toggle} className={`btn-ghost ${className}`} aria-label="Cambiar tema" title={label}>
      {compact ? icon : `${icon} ${label}`}
    </button>
  );
}
