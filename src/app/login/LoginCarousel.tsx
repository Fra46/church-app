"use client";

import { useEffect, useState } from "react";

const fallback = ["/images/slide-1.jpg", "/images/slide-2.jpg", "/images/slide-3.jpg", "/images/slide-4.jpg"];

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
