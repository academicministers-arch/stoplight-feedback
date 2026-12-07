"use client";
import { BRAND } from "@/lib/brand";
import { useImgFailed } from "./Logo";

/** One of the three vision circles. The picture comes from the main website; a coloured ring is drawn if it cannot load. */
function Pillar({ title, text, color, img }: { title: string; text: string; color: string; img: string }) {
  const { failed, ref, onError } = useImgFailed();
  return (
    <li className="flex flex-col items-center text-center">
      {failed ? (
        <span aria-hidden className="grid h-56 w-56 place-items-center rounded-full sm:h-64 sm:w-64" style={{ background: color }}>
          <span className="h-[62%] w-[62%] rounded-full border-[6px] border-white bg-white/90" />
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={ref} src={img} alt="" loading="lazy" onError={onError} referrerPolicy="no-referrer" className="h-56 w-56 object-contain sm:h-64 sm:w-64" />
      )}
      <h3 className="mt-5 text-2xl text-ink">{title}</h3>
      <p className="mt-1 max-w-[16rem] text-sm leading-6 text-ink-soft">{text}</p>
    </li>
  );
}

export function Pillars() {
  return <ul className="grid gap-12 sm:grid-cols-3 sm:gap-6">{BRAND.pillars.map((p) => <Pillar key={p.title} {...p} />)}</ul>;
}
