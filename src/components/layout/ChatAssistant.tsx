"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { captureAcquisition } from "@/lib/attribution/acquisition";
import {
  describeVisitor,
  loadSalesIq,
  openChatWindow,
  recordAction,
  showSalesIqButton,
  startTracking,
  stopTracking,
  WIDGET_DRAWN_EVENT,
} from "@/lib/salesiq/client";
import {
  readVisitConsent,
  setVisitConsent,
  subscribeVisitConsent,
  VISIT_PREFERENCES_EVENT,
} from "@/lib/salesiq/consent";
import { greetingFor, interestAction, visitorInfo } from "@/lib/salesiq/context";
import { contact } from "@/content/site";

type Status = "idle" | "loading" | "ready" | "failed";
type Card = "greeting" | "preferences" | "unavailable" | null;

const PROMPT_DELAY_MS = 8_000;
const PROMPT_RETRY_MS = 2_000;
const PROMPT_KEY = "i3dc.chat.prompted";

/** One prompt per browser session. Blocked storage means no prompt, never a repeated one. */
function claimPrompt(): boolean {
  try {
    if (window.sessionStorage.getItem(PROMPT_KEY)) return false;
    window.sessionStorage.setItem(PROMPT_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/** The advertising-measurement banner is open. One question at a time. */
const bannerOpen = () => document.querySelector('section[aria-label="Advertising measurement choice"]') !== null;

/** True when a link, button or field lies under the box. Sampled finely enough to catch a small link. */
const SAMPLE_PX = 12;
function coversControl(b: DOMRect, own: Element | null): boolean {
  for (let x = b.left + 1; x < b.right; x += SAMPLE_PX) {
    for (let y = b.top + 1; y < b.bottom; y += SAMPLE_PX) {
      for (const el of document.elementsFromPoint(x, y)) {
        if (!own?.contains(el) && el.closest("a, button, input, select, textarea, label")) return true;
      }
    }
  }
  return false;
}

/** SalesIQ's own button, and the chat window it opens. Full-screen with its own close button on a phone. */
const NATIVE_BUTTON = "zsiq_float";
const NATIVE_WINDOW = "siq_chatwindow";
const PHONE = "(max-width: 640px)";

/**
 * The I3DC chat. Rendered by the root layout only while the SalesIQ gate
 * (lib/salesiq/config) is open.
 *
 *   Visitor allows visit tracking   SalesIQ loads on every page after the page itself,
 *                                   with tracking on. Its own triggers, returning-visitor
 *                                   recognition and button take over from ours.
 *   No answer, or declined          Our button and greeting. Opening the chat loads the
 *                                   same assistant with tracking off.
 *
 * Every visitor therefore has the full assistant; the answer decides only whether it
 * may follow the visit. It reports nothing to Meta. If SalesIQ cannot load, a visitor
 * who asks for the chat is offered the enquiry form and WhatsApp instead.
 *
 * It sits below the header, menu and measurement banner (z-30) and steps out of the
 * way of any button or field it would otherwise cover.
 */
export function ChatAssistant({ src }: { src: string }) {
  const pathname = usePathname() ?? "/";
  const consent = useSyncExternalStore(subscribeVisitConsent, readVisitConsent, () => "UNDECIDED" as const);
  const [status, setStatus] = useState<Status>("idle");
  const [card, setCard] = useState<Card>(null);
  const [yielding, setYielding] = useState(false);
  const started = useRef(false);
  const wantsWindow = useRef(false);
  const tracked = useRef(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const isAdmin = pathname.startsWith("/keystatic");

  const load = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setStatus("loading");
    loadSalesIq(
      src,
      () => readVisitConsent() === "ALLOW",
      () => {
        tracked.current = readVisitConsent() === "ALLOW";
        setStatus("ready");
      },
      () => {
        setStatus("failed");
        // Say so only to someone who asked for the chat.
        if (wantsWindow.current) setCard("unavailable");
      },
    );
  }, [src]);

  function openChat() {
    wantsWindow.current = true;
    setCard(status === "failed" ? "unavailable" : null);
    load();
  }

  // Allowed: load site-wide, after the page itself has finished loading.
  useEffect(() => {
    if (consent !== "ALLOW" || isAdmin) return;
    if (document.readyState === "complete") {
      load();
      return;
    }
    window.addEventListener("load", load, { once: true });
    return () => window.removeEventListener("load", load);
  }, [consent, isAdmin, load]);

  // A changed answer takes effect at once in a widget that is already running.
  useEffect(() => {
    if (status !== "ready") return;
    const allowed = consent === "ALLOW";
    if (allowed && !tracked.current) startTracking();
    if (!allowed && tracked.current) stopTracking();
    tracked.current = allowed;
  }, [consent, status]);

  // SalesIQ stays loaded across client-side navigation; tell it about each page.
  useEffect(() => {
    if (status !== "ready") return;
    describeVisitor(visitorInfo(pathname, captureAcquisition()));
    const action = interestAction(pathname);
    if (action && consent === "ALLOW") recordAction(action);
  }, [pathname, status, consent]);

  useEffect(() => {
    if (status === "ready" && wantsWindow.current) {
      wantsWindow.current = false;
      openChatWindow();
    }
  }, [status]);

  // Our own greeting is for visitors SalesIQ is not following; its triggers serve the rest.
  useEffect(() => {
    setCard((c) => (c === "greeting" ? null : c));
    if (status !== "idle" || consent === "ALLOW" || isAdmin) return;
    let timer = 0;
    const greet = () => {
      if (bannerOpen()) timer = window.setTimeout(greet, PROMPT_RETRY_MS);
      else if (claimPrompt()) setCard((c) => c ?? "greeting");
    };
    timer = window.setTimeout(greet, PROMPT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, status, consent, isAdmin]);

  useEffect(() => {
    const reopen = () => setCard("preferences");
    window.addEventListener(VISIT_PREFERENCES_EVENT, reopen);
    return () => window.removeEventListener(VISIT_PREFERENCES_EVENT, reopen);
  }, []);

  // Step aside while a button, link or field is underneath.
  useEffect(() => {
    let frame = 0;
    // Where SalesIQ's button sits; it has no position while hidden.
    let nativeBox: DOMRect | null = null;
    const yieldNativeButton = () => {
      const button = document.getElementById(NATIVE_BUTTON);
      if (!button || !window.matchMedia(PHONE).matches) return;
      const box = button.getBoundingClientRect();
      const shown = box.width > 0;
      if (shown) nativeBox = box;
      if (!nativeBox || document.getElementById(NATIVE_WINDOW)?.offsetWidth) return;
      const covers = coversControl(nativeBox, button.parentElement);
      if (covers === shown) showSalesIqButton(!covers);
    };
    const schedule = () => {
      frame ||= window.requestAnimationFrame(() => {
        frame = 0;
        const own = launcher.current;
        if (own) setYielding(coversControl(own.getBoundingClientRect(), own.parentElement));
        else yieldNativeButton();
      });
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener(WIDGET_DRAWN_EVENT, schedule);
    // A click can close the banner or expand a form without any scrolling.
    document.addEventListener("click", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener(WIDGET_DRAWN_EVENT, schedule);
      document.removeEventListener("click", schedule);
    };
  }, [pathname, status]);

  function answer(state: "ALLOW" | "DENY") {
    setVisitConsent(state);
    setCard(null);
  }

  if (isAdmin || (status === "ready" && !card)) return null;

  const linkCls = "font-semibold text-brand underline underline-offset-2";
  const choiceCls =
    "inline-flex min-h-11 flex-1 items-center justify-center rounded-[var(--radius-card)] border border-brand bg-white px-3 text-sm font-bold text-brand hover:bg-blue-50";
  // Still reachable by keyboard while hidden from the pointer.
  const yieldCls = "opacity-0 !pointer-events-none focus-visible:opacity-100 focus-visible:!pointer-events-auto";

  return (
    <aside
      id="i3dc-chat"
      aria-label="Chat with Image3DConversion"
      className="pointer-events-none fixed bottom-4 right-4 z-30 flex flex-col items-end gap-3 print:hidden [&>*]:pointer-events-auto"
    >
      <div aria-live="polite" className="empty:hidden">
        {card && (
          <div className="w-[min(20rem,calc(100vw-2rem))] rounded-[var(--radius)] border border-line-strong bg-white p-4 text-sm text-ink shadow-[var(--shadow-float)]">
            {card === "greeting" && (
              <>
                <p>{greetingFor(pathname)}</p>
                <button type="button" onClick={openChat} className={`min-h-11 ${linkCls}`}>
                  Start a chat
                </button>
              </>
            )}
            {(card === "preferences" || (card === "greeting" && consent === "UNDECIDED")) && (
              <>
                <p>
                  May our assistant see which pages you visit, so it can offer relevant help and
                  recognise you next time?{" "}
                  <a href="/privacy/#chat" className={linkCls}>Learn more</a>
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => answer("ALLOW")} className={choiceCls}>Yes, allow</button>
                  <button type="button" onClick={() => answer("DENY")} className={choiceCls}>No thanks</button>
                </div>
              </>
            )}
            {card === "unavailable" && (
              <p>
                Chat is unavailable right now. Please{" "}
                <a href="/discuss-a-case/" className={linkCls}>send us an enquiry</a>
                {contact.whatsapp && (
                  <>
                    {" "}or message us on{" "}
                    <a
                      href={`https://wa.me/${contact.whatsapp.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkCls}
                    >
                      WhatsApp
                    </a>
                  </>
                )}
                .
              </p>
            )}
            <button type="button" onClick={() => setCard(null)} className="mt-1 min-h-11 text-muted hover:text-ink">
              Close
            </button>
          </div>
        )}
      </div>
      {status !== "ready" && (
        <button
          ref={launcher}
          type="button"
          onClick={openChat}
          aria-label="Ask about services or Portal access"
          aria-busy={status === "loading" && wantsWindow.current}
          className={`inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-pill bg-brand px-3 text-sm font-bold text-white shadow-[var(--shadow-float)] hover:bg-brand-hover sm:px-5 ${yielding ? yieldCls : ""}`}
        >
          <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M4 5h16v11H10l-4 4v-4H4z" />
          </svg>
          <span className="hidden sm:inline">
            {status === "loading" && wantsWindow.current ? "Opening chat…" : "Ask about services or Portal access"}
          </span>
        </button>
      )}
    </aside>
  );
}

/** Lets a visitor change the visit-tracking answer. Rendered in the footer while the gate is open. */
export function ChatPreferencesLink() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(VISIT_PREFERENCES_EVENT))}
      className="text-sm text-ink underline underline-offset-2 hover:text-brand"
    >
      Chat preferences
    </button>
  );
}
