"use client";

import { useEffect, useState } from "react";

type Slide = { src: string; position?: string };

const defaultSlides: Slide[] = [
  { src: "/images/slide-01.jpg", position: "center 30%" },
  { src: "/images/slide-02.jpg", position: "center 25%" },
  { src: "/images/slide-03.jpg", position: "center 30%" },
  { src: "/images/slide-04.jpg", position: "center 25%" },
  { src: "/images/slide-05.jpg", position: "center 25%" },
  { src: "/images/slide-06.jpg", position: "center 25%" },
  { src: "/images/slide-07.jpg", position: "center 30%" },
  { src: "/images/slide-08.jpg", position: "center 25%" },
  { src: "/images/slide-09.jpg", position: "center 30%" },
  { src: "/images/slide-10.jpg", position: "center 25%" },
  { src: "/images/slide-11.webp", position: "center 30%" },
  { src: "/images/slide-12.webp", position: "center 20%" },
  { src: "/images/slide-13.webp", position: "center 25%" },
  { src: "/images/slide-14.webp", position: "center 20%" },
  { src: "/images/slide-15.webp", position: "center 25%" },
  { src: "/images/slide-16.webp", position: "center 25%" },
  { src: "/images/slide-17.webp", position: "center 25%" },
  { src: "/images/slide-18.webp", position: "center 25%" },
  { src: "/images/slide-20.jpeg", position: "center 25%" },
];

export default function LoginCarousel({ slides }: Readonly<{ slides?: Array<string | Slide> }>) {
  const normalized = (slides && slides.length > 0 ? slides : defaultSlides).map((s) =>
    typeof s === "string" ? { src: s, position: "center 25%" } : s
  );
  const list = normalized.length > 0 ? normalized : defaultSlides;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (list.length <= 1) return;
    const t = setInterval(() => setI((p) => (p + 1) % list.length), 3500);
    return () => clearInterval(t);
  }, [list.length]);
  return (
    <div className="relative min-h-[320px] lg:min-h-full overflow-hidden bg-[#2a1a16]">
      {list.map((slide, idx) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={slide.src}
          src={slide.src}
          alt="Iglesia Vino Nuevo Jireh"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${idx === i ? "opacity-100" : "opacity-0"}`}
          style={{ objectPosition: slide.position || "center 25%" }}
          loading={idx === 0 ? "eager" : "lazy"}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-black/10" />
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 flex-wrap justify-center gap-2 px-4">
        {list.map((slide, idx) => (
          <button
            key={slide.src}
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
