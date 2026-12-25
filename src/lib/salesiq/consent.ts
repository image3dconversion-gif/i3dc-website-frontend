/**
 * The visitor's answer to "may our assistant follow your visit?". CLIENT-SAFE.
 *
 * Same rules as the advertising-measurement choice in lib/meta/consent, and kept
 * separate from it: that question names the Meta Pixel, so its answer says nothing
 * about Zoho, and this answer must never switch on Meta.
 *
 *   ALLOW      SalesIQ loads on every page with visitor tracking on
 *   DENY       SalesIQ loads only if the visitor opens the chat, tracking off
 *   UNDECIDED  as DENY, and the question may be asked
 */
export type VisitConsent = "ALLOW" | "DENY" | "UNDECIDED";

/** Bump when the question's meaning changes: earlier answers are then asked again. */
export const VISIT_CONSENT_VERSION = "2026-12-25.v1";

const STORAGE_KEY = "i3dc.chat.visit";
const CHANGE_EVENT = "i3dc:chat-visit";
export const VISIT_PREFERENCES_EVENT = "i3dc:chat-preferences";

export function parseVisitConsent(raw: string | null): VisitConsent {
  try {
    const record = JSON.parse(raw ?? "null") as { state?: unknown; version?: unknown } | null;
    if (record?.version !== VISIT_CONSENT_VERSION) return "UNDECIDED";
    return record.state === "ALLOW" || record.state === "DENY" ? record.state : "UNDECIDED";
  } catch {
    return "UNDECIDED";
  }
}

/** Blocked storage still honours an answer for the life of the page, and no longer. */
let unsaved: VisitConsent | null = null;

export function readVisitConsent(): VisitConsent {
  if (unsaved) return unsaved;
  try {
    return parseVisitConsent(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return "UNDECIDED";
  }
}

export function setVisitConsent(state: "ALLOW" | "DENY"): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state, version: VISIT_CONSENT_VERSION, at: new Date().toISOString() }),
    );
    unsaved = null;
  } catch {
    unsaved = state;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeVisitConsent(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
