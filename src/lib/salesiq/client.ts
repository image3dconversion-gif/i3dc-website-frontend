/**
 * The only module that talks to the SalesIQ browser API. CLIENT-SIDE.
 *
 * Uses calls documented in Zoho's SalesIQ developer guide and nothing else:
 * ready, afterReady, tracking.on/off, visitor.info, visitor.customaction,
 * floatwindow.visible, floatbutton.visible, privacy.updateCookieConsent and reset.
 */
interface SalesIqApi {
  ready?: () => void;
  afterReady?: () => void;
  tracking?: { on: () => void; off: () => void };
  visitor?: { info: (values: Record<string, string>) => void; customaction: (action: string) => void };
  floatwindow?: { visible: (state: "show" | "hide") => void };
  floatbutton?: { visible: (state: "show" | "hide") => void };
  privacy?: { updateCookieConsent: (categories: string[]) => void };
  reset?: () => void;
}
type SalesIqWindow = Window & { $zoho?: { salesiq?: SalesIqApi } };

const LOAD_TIMEOUT_MS = 15_000;
/** Fired once SalesIQ has drawn its own button. */
export const WIDGET_DRAWN_EVENT = "i3dc:chat-drawn";
const api = () => (window as SalesIqWindow).$zoho?.salesiq;

/** Load the widget once. `onReady` or `onFail` is called, never both. */
export function loadSalesIq(src: string, isTracked: () => boolean, onReady: () => void, onFail: () => void): void {
  let settled = false;
  const settle = (done: () => void) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timer);
    done();
  };
  const timer = window.setTimeout(() => settle(onFail), LOAD_TIMEOUT_MS);

  const w = window as SalesIqWindow;
  w.$zoho = {
    ...w.$zoho,
    salesiq: {
      // Tracking is set before anything else, and even if the page gave up waiting.
      ready() {
        if (isTracked()) api()?.tracking?.on();
        else api()?.tracking?.off();
        settle(onReady);
      },
      afterReady() {
        if (isTracked()) api()?.privacy?.updateCookieConsent(["analytics", "performance"]);
        window.dispatchEvent(new Event(WIDGET_DRAWN_EVENT));
      },
    },
  };

  const script = document.createElement("script");
  script.id = "zsiqscript";
  script.async = true;
  script.src = src;
  script.onerror = () => settle(onFail);
  document.body.appendChild(script);
}

export function startTracking(): void {
  api()?.tracking?.on();
  api()?.privacy?.updateCookieConsent(["analytics", "performance"]);
}

/** Withdrawal: stop tracking, then clear what SalesIQ stored in this browser. Ends an open chat. */
export function stopTracking(): void {
  api()?.tracking?.off();
  api()?.reset?.();
}

export const describeVisitor = (values: Record<string, string>) => api()?.visitor?.info(values);
export const recordAction = (action: string) => api()?.visitor?.customaction(action);
export const showSalesIqButton = (show: boolean) => api()?.floatbutton?.visible(show ? "show" : "hide");
export const openChatWindow = () => api()?.floatwindow?.visible("show");
