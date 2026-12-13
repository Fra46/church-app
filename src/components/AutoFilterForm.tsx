"use client";

import { useRef } from "react";

export default function AutoFilterForm({
  action,
  className,
  children,
}: Readonly<{
  action: string;
  className?: string;
  children: React.ReactNode;
}>) {
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      action={action}
      method="get"
      className={className}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t.tagName === "SELECT") formRef.current?.requestSubmit();
      }}
    >
      {children}
    </form>
  );
}