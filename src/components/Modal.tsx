"use client";

import { useEffect } from "react";

export default function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-5xl",
}: Readonly<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" role="button" tabIndex={0} aria-label="Cerrar modal" onClick={onClose} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") onClose(); }} />
      <div className={`relative z-10 w-full ${maxWidth} max-h-[90vh] overflow-auto rounded-2xl border border-[var(--line)] bg-white shadow-2xl`}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[var(--line)] bg-white px-6 py-4">
          <h3 className="text-lg font-bold text-[var(--ink)]">{title}</h3>
          <button type="button" onClick={onClose} className="btn-ghost !px-3 !py-2">Cerrar</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}