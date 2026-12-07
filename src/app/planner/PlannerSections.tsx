"use client";

import { useState } from "react";
import Modal from "@/components/Modal";

export function ServicesModal({
  buttonLabel,
  title,
  children,
}: {
  buttonLabel: string;
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost">{buttonLabel}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} maxWidth="max-w-6xl">
        {children}
      </Modal>
    </>
  );
}