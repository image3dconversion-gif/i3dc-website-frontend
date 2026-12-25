"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { fp1Hero } from "@/content/media/fp1";

/**
 * FP1-W02 homepage hero media (candidate under evaluation, preview only).
 *
 * One poster element serves both layouts:
 *  - >= 1280 px: full-bleed behind the hero copy, anchored right, so the
 *    subject sits right and ACCC's text zone (x 5-45 %) stays clear.
 *  - 1024-1279 px: a square box beside the copy; < 1024 px: under the copy; object-position right shows
 *    exactly ACCC's 1:1 crop (x 43.75-100 %).
 * The motion (silent, crossfaded seam) uses the same engine rules as WV01:
 * poster first, one tier per device, reduced motion / Save-Data keep the
 * poster, pause off screen, accessible pause control.
 */
type Tier = "wide" | "square";
const tierFor = (w: number): Tier => (w >= 1280 ? "wide" : "square");

export function Fp1HeroMedia() {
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
    const mq = window.matchMedia("(min-width: 1280px)");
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
    if (visible && !userPaused) v.play().catch(() => {});
    else v.pause();
  }, [active, visible, userPaused, tier]);

  useEffect(() => {
    setPlaying(false);
  }, [tier, allowed]);

  return (
    <div
      ref={boxRef}
      className="relative order-2 mx-auto aspect-square w-full max-w-[560px] lg:mx-0 lg:mr-8 lg:w-[42%] lg:max-w-[460px] lg:shrink-0 xl:absolute xl:inset-0 xl:order-none xl:mr-0 xl:aspect-auto xl:w-full xl:max-w-none"
    >
      <Image
        src={fp1Hero.poster.src}
        alt={fp1Hero.poster.alt}
        fill
        priority
        sizes="(min-width: 1280px) 100vw, (min-width: 1024px) 820px, (min-width: 640px) 996px, 178vw"
        className="object-cover object-right"
      />
      {active && (
        <video
          key={tier}
          ref={videoRef}
          className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500 ${playing ? "opacity-100" : "opacity-0"}`}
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
          <source src={tier === "wide" ? fp1Hero.sources.desktop : fp1Hero.sources.phoneSquare} type="video/mp4" />
        </video>
      )}
      {active && (
        <button
          type="button"
          onClick={() => setUserPaused((p) => !p)}
          aria-pressed={userPaused}
          aria-label={userPaused ? "Play background animation" : "Pause background animation"}
          className="absolute bottom-2 right-2 z-10 grid h-11 w-11 place-items-center rounded-full text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 xl:bottom-6 xl:left-6 xl:right-auto"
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
  );
}
