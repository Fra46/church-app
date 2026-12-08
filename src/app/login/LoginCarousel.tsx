"use client";

import { useEffect, useState } from "react";

const fallback = [
  "/images/IMG-20261207-WA0034.jpg",
  "/images/IMG-20261207-WA0036.jpg",
  "/images/IMG-20261207-WA0045.jpg",
  "/images/IMG-20261207-WA0046.jpg",
  "/images/IMG-20261207-WA0054.jpg",
  "/images/IMG-20261207-WA0056.jpg",
  "/images/IMG-20261207-WA0057.jpg",
  "/images/IMG-20261207-WA0060.jpg",
  "/images/IMG-20261207-WA0063.jpg",
  "/images/IMG-20261207-WA0066.jpg",
  "/images/SaveClip.App_465776896_18001246001692985_7487019913063731492_n.jpg.webp",
  "/images/SaveClip.App_650997132_17987261453955414_4547550857348365535_n_565.jpg.webp",
  "/images/SaveClip.App_653674826_18046465514723939_9160305005439109312_n_565.jpg.webp",
  "/images/SaveClip.App_658419791_18112387348752951_3411055355584631699_n_566.jpg.webp",
  "/images/SaveClip.App_670782761_18064127801692985_1528894234671676558_n.jpg.webp",
  "/images/SaveClip.App_671813812_18064127987692985_4299542734821100643_n.jpg.webp",
  "/images/SaveClip.App_707489916_18069359432692985_6875370852113046951_n.jpg.webp",
  "/images/SaveClip.App_708537181_18069359414692985_5964902450552692825_n.jpg.webp",
  encodeURI("/images/WhatsApp Image 2026-12-07 at 5.28.37 PM.jpeg"),
  encodeURI("/images/WhatsApp Image 2026-12-07 at 5.34.48 PM.jpeg"),
];

export default function LoginCarousel({ slides = fallback }: { slides?: string[] }) {
  const list = slides.length > 0 ? slides : fallback;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (list.length <= 1) return;
    const t = setInterval(() => setI((p) => (p + 1) % list.length), 3500);
    return () => clearInterval(t);
  }, [list.length]);
  return (
    <div className="relative min-h-[320px] lg:min-h-full overflow-hidden bg-[#2a1a16]">
      {list.map((src, idx) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt="Iglesia Vino Nuevo Jireh"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${idx === i ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-black/10" />
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
        {list.map((_, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`Imagen ${idx + 1}`}
            onClick={() => setI(idx)}
            className={`h-2.5 w-2.5 rounded-full transition ${idx === i ? "bg-white" : "bg-white/45 hover:bg-white/70"}`}
          />
        ))}
      </div>
    </div>
  );
}
