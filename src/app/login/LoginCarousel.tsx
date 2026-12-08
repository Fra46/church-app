"use client";

import { useEffect, useState } from "react";

const defaultSlides = [
  "/images/slide-01.jpg",
  "/images/slide-02.jpg",
  "/images/slide-03.jpg",
  "/images/slide-04.jpg",
  "/images/slide-05.jpg",
  "/images/slide-06.jpg",
  "/images/slide-07.jpg",
  "/images/slide-08.jpg",
  "/images/slide-09.jpg",
  "/images/slide-10.jpg",
  "/images/slide-11.webp",
  "/images/slide-12.webp",
  "/images/slide-13.webp",
  "/images/slide-14.webp",
  "/images/slide-15.webp",
  "/images/slide-16.webp",
  "/images/slide-17.webp",
  "/images/slide-18.webp",
  "/images/slide-19.jpeg",
  "/images/slide-20.jpeg",
];

export default function LoginCarousel({ slides = defaultSlides }: { slides?: string[] }) {
  const list = slides.length > 0 ? slides : defaultSlides;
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
          loading={idx === 0 ? "eager" : "lazy"}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-black/10" />
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 flex-wrap justify-center gap-2 px-4">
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
