"use client";
import { useState } from "react";
import Modal from "@/components/Modal";

export default function CreateEntityButton({ label, title, children }: Readonly<{ label: string; title: string; children: React.ReactNode }>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn-primary" onClick={() => setOpen(true)}>{label}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} maxWidth="max-w-2xl">
        {children}
      </Modal>
    </>
  );
}