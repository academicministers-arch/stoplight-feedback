"use client";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";

/**
 * Tracks whether an <img> failed to load. The error can fire before React attaches onError (the page is rendered on the
 * server first), so on mount we also check whether the browser already gave up on the image.
 */
export function useImgFailed() {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => { const i = ref.current; if (i && i.complete && i.naturalWidth === 0) setFailed(true); }, []);
  return { failed, ref, onError: () => setFailed(true) };
}

/** The stoplight mark: three lights in a dark housing. Used as a fallback logo and a decorative graphic. */
export function StoplightMark({ className = "h-10 w-auto", lit }: { className?: string; lit?: "red" | "orange" | "green" }) {
  const dim = (c: string, on: boolean) => ({ fill: c, opacity: lit && !on ? 0.28 : 1 });
  return (
    <svg viewBox="0 0 48 112" className={className} role="img" aria-label="Stoplight">
      <rect x="2" y="2" width="44" height="108" rx="16" fill="#3f3f3f" />
      <circle cx="24" cy="26" r="13" {...dim(BRAND.colors.red, lit === "red")} />
      <circle cx="24" cy="56" r="13" {...dim(BRAND.colors.orange, lit === "orange")} />
      <circle cx="24" cy="86" r="13" {...dim(BRAND.colors.green, lit === "green")} />
    </svg>
  );
}

/** The hand-drawn stoplight illustration (public/images/stoplight-icon.png). Used in page heroes and as the contact page icon. */
export function StoplightIllustration({ className = "h-44 w-auto" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/images/stoplight-icon.png" alt="" aria-hidden width={555} height={1173} className={`${className} object-contain`} decoding="async" />
  );
}

/** The official logo from thestoplightapproach.org. If it cannot be loaded, the drawn mark plus the name is shown. */
export function Logo({ className = "h-12 w-auto", showName = false }: { className?: string; showName?: boolean }) {
  const { failed, ref, onError } = useImgFailed();
  if (failed) {
    return (
      <span className="inline-flex items-center gap-2.5">
        <StoplightMark className="h-10 w-auto" />
        <span className="text-lg font-semibold leading-tight text-forest-700">The Stoplight<br />Approach</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={BRAND.logoUrl} alt="The Stoplight Approach" ref={ref} className={`${className} object-contain`} onError={onError} referrerPolicy="no-referrer" />
      {showName && <span className="hidden text-lg font-semibold text-forest-700 sm:inline">Feedback</span>}
    </span>
  );
}

/** Three small lights, used as a divider. */
export function Lights({ className = "" }: { className?: string }) {
  return <span className={`lights ${className}`} aria-hidden><i style={{ background: BRAND.colors.red }} /><i style={{ background: BRAND.colors.orange }} /><i style={{ background: BRAND.colors.green }} /></span>;
}
