"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

/**
 * The three photos and captions come from "What we do" on thestoplightapproach.org.
 * To use sharper originals, replace the files in /public/images with the same names.
 */
const SLIDES = [
  { src: "/images/hero-awareness.jpg", alt: "A mother lifting her young son on a beach at sunset", title: "Raise Awareness", text: "Bringing attention to the importance of emotional intelligence" },
  { src: "/images/hero-resources.jpg", alt: "Stoplight Approach books and cards, including Developing a Thriving School", title: "Develop and Distribute Resources", text: "Books, courses, podcasts, videos and more" },
  { src: "/images/hero-training.jpg", alt: "A facilitator leading a Stoplight Approach training for a seated group", title: "Collaboration and Training", text: "Creating and supporting cross-cultural connections" },
];
const INTERVAL = 5500;

export function HeroSlideshow({ className = "" }: { className?: string }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  const go = useCallback((n: number) => setI((n + SLIDES.length) % SLIDES.length), []);

  // Auto-advance, but never for people who asked for less motion, and not while hovering or paused.
  useEffect(() => {
    if (!playing || hover || reduced) return;
    timer.current = setTimeout(() => go(i + 1), INTERVAL);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [i, playing, hover, reduced, go]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(i - 1); }
  };
  const running = playing && !reduced;

  return (
    <div
      className={`group relative overflow-hidden rounded-[1.75rem] bg-forest-900 shadow-soft ring-1 ring-sand-200 ${className}`}
      role="group" aria-roledescription="carousel" aria-label="What The Stoplight Approach does"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)} onKeyDown={onKey}
    >
      <div className="relative aspect-[3/2] w-full" aria-live={running ? "off" : "polite"}>
        {SLIDES.map((s, n) => (
          <figure key={s.src} role="group" aria-roledescription="slide" aria-label={`${n + 1} of ${SLIDES.length}`} aria-hidden={n !== i}
            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${n === i ? "opacity-100" : "pointer-events-none opacity-0"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.src} alt={s.alt} className="h-full w-full object-cover" loading={n === 0 ? "eager" : "lazy"} decoding="async" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            <figcaption className="absolute inset-x-0 bottom-0 p-5 pb-14 text-white sm:p-6 sm:pb-14">
              <p className="text-xl font-semibold leading-tight sm:text-2xl">{s.title}</p>
              <p className="mt-1 max-w-md text-sm text-white/90">{s.text}</p>
            </figcaption>
          </figure>
        ))}
      </div>

      {/* controls */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-4 pb-3.5 sm:px-5">
        <div className="flex items-center gap-2" role="tablist" aria-label="Choose a slide">
          {SLIDES.map((s, n) => (
            <button key={s.src} type="button" role="tab" aria-selected={n === i} aria-label={`Show slide ${n + 1}: ${s.title}`} onClick={() => go(n)}
              className={`h-2.5 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${n === i ? "w-7 bg-white" : "w-2.5 bg-white/55 hover:bg-white/80"}`} />
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          {!reduced && (
            <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause slideshow" : "Play slideshow"}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-white backdrop-blur transition hover:bg-white/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
            </button>
          )}
          <button type="button" onClick={() => go(i - 1)} aria-label="Previous slide" className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-white backdrop-blur transition hover:bg-white/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><ChevronLeft className="h-5 w-5" aria-hidden /></button>
          <button type="button" onClick={() => go(i + 1)} aria-label="Next slide" className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-white backdrop-blur transition hover:bg-white/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><ChevronRight className="h-5 w-5" aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
