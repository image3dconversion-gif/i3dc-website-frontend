/**
 * What the chat knows about the page: the greeting, the facts handed to SalesIQ,
 * and the behaviour label its triggers can use. PURE and client-safe.
 *
 * Keys are the CRM field API names the enquiry form already writes, so the chat
 * and the form describe a visitor the same way. No name, email, phone or free
 * text is ever included: the visitor gives those in the conversation, or not at all.
 */
import { SERVICE_PAGE_KEYS } from "../../content/cta-routes";
import { SERVICE_INTENT, SERVICE_LABELS, type Attribution, type Utm } from "../enquiry/types";

export const DEFAULT_GREETING =
  "Hello Doctor! Welcome to Image3DConversion. Tell us what you are working on, and let's find the right solution together.";

const GREETINGS: Readonly<Record<string, string>> = {
  "/full-arch-stackable-workflow/":
    "Hello Doctor! Working on a full-arch case? We can help you explore the right planning and guided-surgery workflow.",
  "/design-only-workflow/":
    "Looking for digital planning or guide design support? Let us help you choose the right workflow for your practice.",
  "/case-portal/":
    "Would you like to explore the I3DC Portal? We can help you understand how to get started and request access.",
};

export function greetingFor(pathname: string): string {
  return GREETINGS[pathname] ?? DEFAULT_GREETING;
}

/** A label for pages that show commercial interest; other pages have none. */
export function interestAction(pathname: string): string | null {
  if (pathname === "/case-portal/") return "Interest: Case Portal";
  const key = SERVICE_PAGE_KEYS[pathname];
  return key ? `Interest: ${SERVICE_LABELS[key]}` : null;
}

export function visitorInfo(
  pathname: string,
  acquisition: Partial<Attribution> & { utm?: Utm },
): Record<string, string> {
  const key = SERVICE_PAGE_KEYS[pathname];
  const intent = key ? SERVICE_INTENT[key] : {};
  const all: Record<string, string | undefined> = {
    Page_Submitted_From: pathname,
    Service_Interest: intent.service,
    Workflow_Interest: intent.workflow,
    UTM_Source: acquisition.utm?.source,
    UTM_Medium: acquisition.utm?.medium,
    UTM_Campaign: acquisition.utm?.campaign,
    UTM_Content: acquisition.utm?.content,
    UTM_Term: acquisition.utm?.term,
    Ad_GCLID: acquisition.gclid,
    Meta_FBCLID: acquisition.fbclid,
  };
  return Object.fromEntries(Object.entries(all).filter((e): e is [string, string] => Boolean(e[1])));
}
