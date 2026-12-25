/**
 * Zoho SalesIQ widget gate. PURE — read by the server at build time.
 *
 * The widget is INERT unless both hold:
 *
 *   SALESIQ_ENABLED=true
 *   SALESIQ_WIDGET_SRC=<the script URL from the I3DC brand's own install snippet>
 *
 * The URL is not a secret (it is public in any page that uses SalesIQ), but it is
 * deliberately not in source: it must come from the I3DC brand in SalesIQ, and a
 * wrong brand would file I3DC enquiries under another business.
 *
 * The I3DC brand (544464000000002050) is on Zoho's US data centre, confirmed by
 * MKT-05 and by the live widget script on 2026-12-25. No other host is accepted.
 */
export type SalesIqEnv = Readonly<Record<string, string | undefined>>;

export const SALESIQ_HOST = "salesiq.zohopublic.com";

export function resolveSalesIqSrc(env: SalesIqEnv): string | null {
  if (env.SALESIQ_ENABLED !== "true") return null;
  let url: URL;
  try {
    url = new URL((env.SALESIQ_WIDGET_SRC ?? "").trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.host !== SALESIQ_HOST || url.pathname !== "/widget") return null;
  if (!/^[a-z0-9]{16,}$/i.test(url.searchParams.get("wc") ?? "")) return null;
  return url.href;
}
