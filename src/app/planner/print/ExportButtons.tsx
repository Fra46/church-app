"use client";

import { toPng } from "html-to-image";

export default function ExportButtons({ targetId, fileName }: { targetId: string; fileName: string }) {
  async function downloadPng() {
    const node = document.getElementById(targetId);
    if (!node) return;

    const scroll = node.querySelector<HTMLElement>("[data-export-scroll]");
    const prev = {
      nodeWidth: node.style.width,
      nodeMaxWidth: node.style.maxWidth,
      scrollOverflow: scroll?.style.overflow ?? "",
      scrollWidth: scroll?.style.width ?? "",
      scrollMaxWidth: scroll?.style.maxWidth ?? "",
    };

    try {
      if (scroll) {
        scroll.style.overflow = "visible";
        scroll.style.width = "max-content";
        scroll.style.maxWidth = "none";
      }
      node.style.width = "max-content";
      node.style.maxWidth = "none";

      // Wait a frame for layout to settle.
      await new Promise((r) => requestAnimationFrame(() => r(null)));

      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        cacheBust: true,
        width: node.scrollWidth,
        height: node.scrollHeight,
        style: { margin: "0" },
      });

      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = fileName.endsWith(".png") ? fileName : `${fileName}.png`;
      a.click();
    } finally {
      node.style.width = prev.nodeWidth;
      node.style.maxWidth = prev.nodeMaxWidth;
      if (scroll) {
        scroll.style.overflow = prev.scrollOverflow;
        scroll.style.width = prev.scrollWidth;
        scroll.style.maxWidth = prev.scrollMaxWidth;
      }
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => window.print()} className="btn-ghost">Imprimir / Guardar PDF</button>
      <button type="button" onClick={downloadPng} className="btn-primary">Descargar PNG</button>
    </div>
  );
}
