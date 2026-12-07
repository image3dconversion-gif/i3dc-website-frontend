"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Img } from "@/content/images";

/**
 * Silent, poster-first motion loop for content panels (generalised from the WV01
 * hero engine). Nothing but the poster is fetched until at least a quarter of the
 * box has been on screen; one source tier is chosen by viewport width; reduced
 * motion and Save-Data keep the poster only; the loop pauses off screen and has
 * an accessible pause control. The seam is baked into the file (crossfade), so
 * plain `loop` playback is seamless.
 */
interface MotionLoopProps {
  sources: { large: string; phone: string };
  poster: Img;
  /** CSS aspect ratio of the media box; matches the video (default 16/9). */
  ratio?: string;
  /** Optional chrome label (window bar). */
  label?: string;
  /** Visible caption under the media. */
  caption?: string;
  /** Extra lines under the caption (e.g. clinical qualifiers). */
  notes?: readonly string[];
  sizes?: string;
  className?: string;
}

type Tier = "phone" | "large";
const tierFor = (w: number): Tier => (w <= 640 ? "phone" : "large");

export function MotionLoop({
  sources,
  poster,
  ratio = "16/9",
  label,
  caption,
  notes,
  sizes = "(min-width: 1024px) 680px, calc(100vw - 40px)",
  className = "",
}: MotionLoopProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [reached, setReached] = useState(false);
  const [visible, setVisible] = useState(false);
  const [tier, setTier] = useState<Tier | null>(null);
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => {
      setAllowed(!rm.matches && !conn?.saveData);
      setTier(tierFor(window.innerWidth));
    };
    update();
    rm.addEventListener("change", update);
    mq.addEventListener("change", update);
    return () => {
      rm.removeEventListener("change", update);
      mq.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setVisible(e.isIntersecting);
        if (e.intersectionRatio >= 0.25) setReached(true);
      },
      { threshold: [0, 0.25] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const active = allowed && tier !== null && reached;

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !active) return;
    v.muted = true;
    v.defaultMuted = true;
    if (visible && !userPaused) {
      v.play().catch(() => {
        /* autoplay refused: the poster stays visible */
      });
    } else {
      v.pause();
    }
  }, [active, visible, userPaused, tier]);

  useEffect(() => {
    setPlaying(false);
  }, [tier, allowed]);

  return (
    <figure className={`media-frame ${className}`}>
      {label && (
        <div className="flex items-center gap-2 border-b border-line bg-white px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-blue-200" />
            <span className="h-2.5 w-2.5 rounded-full bg-blue-200" />
            <span className="h-2.5 w-2.5 rounded-full bg-blue-200" />
          </span>
          <span className="ml-1 truncate text-xs font-semibold tracking-wide text-muted">{label}</span>
        </div>
      )}

      <div ref={boxRef} className="relative w-full bg-[#eef1f7]" style={{ aspectRatio: ratio }}>
        <Image src={poster.src} alt={poster.alt} fill sizes={sizes} className="object-cover" />

        {active && (
          <video
            key={tier}
            ref={videoRef}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${playing ? "opacity-100" : "opacity-0"}`}
            muted
            loop
            playsInline
            preload="auto"
            disablePictureInPicture
            disableRemotePlayback
            aria-hidden
            tabIndex={-1}
            onPlaying={() => setPlaying(true)}
          >
            <source src={tier === "phone" ? sources.phone : sources.large} type="video/mp4" />
          </video>
        )}

        {active && (
          <button
            type="button"
            onClick={() => setUserPaused((p) => !p)}
            aria-pressed={userPaused}
            aria-label={userPaused ? "Play animation" : "Pause animation"}
            className="absolute bottom-2 right-2 grid h-11 w-11 place-items-center rounded-full text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-white/85 shadow-sm ring-1 ring-blue-200">
              {userPaused ? (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" fill="currentColor" />
                </svg>
              )}
            </span>
          </button>
        )}
      </div>

      {(caption || (notes && notes.length > 0)) && (
        <figcaption className="bg-white px-4 py-3">
          {caption && <span className="block text-xs font-semibold text-heading">{caption}</span>}
          {notes && notes.length > 0 && (
            <ul className="mt-1.5 space-y-0.5">
              {notes.map((n) => (
                <li key={n} className="text-[11px] leading-snug text-muted">{n}</li>
              ))}
            </ul>
          )}
        </figcaption>
      )}
    </figure>
  );
}
