"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Img } from "@/content/images";
import type { Chapter } from "@/content/media/fp3";

/**
 * Click-to-play 16:9 case film with HTML chapters.
 *
 * Nothing but the poster loads until the visitor presses play (no autoplay, no
 * preload). One source tier is chosen by viewport width at that moment. The film
 * starts muted; native controls carry the sound toggle. Chapter titles are HTML
 * buttons that seek the film and highlight the current chapter, and the film
 * carries WebVTT chapter and description tracks. The full text description is
 * linked with aria-describedby.
 */
interface CaseFilmProps {
  id: string;
  title: string;
  sources: { desktop: string; tablet: string; phone: string };
  poster: Img;
  duration: number;
  chapters: Chapter[];
  chaptersVtt: string;
  descriptionsVtt: string;
  description: string;
}

const pick = (w: number, s: CaseFilmProps["sources"]) => (w <= 640 ? s.phone : w < 1024 ? s.tablet : s.desktop);
const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

export function CaseFilm({ id, title, sources, poster, duration, chapters, chaptersVtt, descriptionsVtt, description }: CaseFilmProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingSeek = useRef<number | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);

  const start = useCallback(
    (at = 0) => {
      if (!src) {
        pendingSeek.current = at;
        setSrc(pick(window.innerWidth, sources));
        return;
      }
      const v = videoRef.current;
      if (!v) return;
      v.currentTime = at;
      v.play().catch(() => {});
    },
    [src, sources],
  );

  // First play: once the element exists, seek (if a chapter was chosen) and play muted.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !src) return;
    v.muted = true;
    const at = pendingSeek.current ?? 0;
    pendingSeek.current = null;
    if (at > 0) v.currentTime = at;
    v.play().catch(() => {});
    v.focus();
  }, [src]);

  const onTime = () => {
    const t = videoRef.current?.currentTime ?? 0;
    let i = 0;
    chapters.forEach((c, k) => {
      if (t + 0.05 >= c.start) i = k;
    });
    setCurrent(i);
  };

  const descId = `${id}-desc`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-start">
      <div>
        <div className="media-frame">
          <div className="relative w-full bg-[#eef1f7]" style={{ aspectRatio: "16/9" }}>
            {src ? (
              <video
                ref={videoRef}
                className="absolute inset-0 h-full w-full"
                controls
                playsInline
                preload="auto"
                poster={poster.src}
                aria-label={title}
                aria-describedby={descId}
                onTimeUpdate={onTime}
              >
                <source src={src} type="video/mp4" />
                <track kind="chapters" src={chaptersVtt} srcLang="en" label="Chapters" default />
                <track kind="descriptions" src={descriptionsVtt} srcLang="en" label="Descriptions" />
              </video>
            ) : (
              <>
                <Image src={poster.src} alt={poster.alt} fill sizes="(min-width: 1024px) 720px, calc(100vw - 40px)" className="object-cover" />
                <button
                  type="button"
                  onClick={() => start(0)}
                  className="group absolute inset-0 grid place-items-center focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-blue-600"
                  aria-label={`Play the case film: ${title} (${Math.round(duration)} seconds, starts muted)`}
                >
                  <span className="flex items-center gap-3 rounded-full bg-white/90 py-2.5 pl-3 pr-5 text-sm font-semibold text-heading shadow-[var(--shadow-float)] ring-1 ring-blue-200 transition-transform duration-200 group-hover:scale-[1.03]">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-white" aria-hidden>
                      <svg width="14" height="14" viewBox="0 0 12 12">
                        <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
                      </svg>
                    </span>
                    Play the case film · {fmt(duration)}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
        <p id={descId} className="sr-only">{description}</p>
      </div>

      <nav aria-label={`${title}: chapters`}>
        <p className="text-xs font-bold uppercase tracking-wider text-brand">Chapters</p>
        <ol className="mt-3 space-y-1.5">
          {chapters.map((c, i) => {
            const on = src !== null && i === current;
            return (
              <li key={c.start}>
                <button
                  type="button"
                  onClick={() => start(c.start)}
                  aria-current={on ? "step" : undefined}
                  className={`flex w-full items-baseline gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${on ? "bg-brand text-white" : "bg-white text-heading ring-1 ring-line hover:bg-blue-50"}`}
                >
                  <span className={`w-9 shrink-0 tabular-nums text-xs ${on ? "text-white/80" : "text-muted"}`}>{fmt(c.start)}</span>
                  <span className="font-semibold">{c.title}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
