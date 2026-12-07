"use client";

import { useRef } from "react";

export default function AutoFilterForm({
  action,
  className,
  children,
}: {
  action: string;
  className?: string;
  children: React.ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function submitNow() {
    formRef.current?.requestSubmit();
  }
  function submitDebounced() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => formRef.current?.requestSubmit(), 400);
  }

  return (
    <form
      ref={formRef}
      action={action}
      method="get"
      className={className}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t.tagName === "SELECT") submitNow();
      }}
      onInput={(e) => {
        const t = e.target as HTMLInputElement;
        if (t.type === "text" || t.type === "search") submitDebounced();
      }}
    >
      {children}
    </form>
  );
}