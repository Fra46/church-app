"use client";

import { useState } from "react";
import Modal from "@/components/Modal";

export function ServicesModal({
  buttonLabel,
  title,
  children,
  defaultOpen = false,
  buttonDataTour,
}: Readonly<{
  buttonLabel: string;
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  buttonDataTour?: string;
}>) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost" data-tour={buttonDataTour}>{buttonLabel}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} maxWidth="max-w-6xl">
        {children}
      </Modal>
    </>
  );
}