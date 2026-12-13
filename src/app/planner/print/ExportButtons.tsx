"use client";

import { toPng } from "html-to-image";

export default function ExportButtons({ targetId, fileName }: { targetId: string; fileName: string }) {
  async function downloadPng() {
    const node = document.getElementById(targetId);
    if (!node) return;
    const dataUrl = await toPng(node, { pixelRatio: 2, backgroundColor: "#ffffff", cacheBust: true });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fileName.endsWith(".png") ? fileName : `${fileName}.png`;
    a.click();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => window.print()} className="btn-ghost">Imprimir / Guardar PDF</button>
      <button type="button" onClick={downloadPng} className="btn-primary">Descargar PNG</button>
    </div>
  );
}
