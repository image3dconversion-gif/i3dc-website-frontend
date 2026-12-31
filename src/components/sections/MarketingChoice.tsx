import type { EnquiryPayload } from "@/lib/enquiry/types";

export function readMarketingChoice(fd: FormData): EnquiryPayload["marketingChoice"] {
  if (fd.get("keepConnected") !== "on") return "none";
  const channel = fd.get("marketingChannel");
  return channel === "both" || channel === "email" || channel === "whatsapp" ? channel : "none";
}

export function MarketingChoice() {
  return (
    <fieldset className="space-y-2 border-t border-line pt-3 text-sm text-ink">
      <label className="flex items-start gap-2">
        <input type="checkbox" name="keepConnected" className="mt-1 h-4 w-4 shrink-0 rounded border-line-strong text-brand" />
        <span>
          <strong className="block text-heading">Yes, keep me connected</strong>
          Send me relevant digital dentistry resources, clinical workflow information, service updates and offers from Image3DConversion by email and WhatsApp. Up to four updates during the first week, then occasionally. I can unsubscribe at any time.
        </span>
      </label>
      <label className="block pl-6">
        If I opt in, contact me by
        <select name="marketingChannel" className="mt-1 block w-full rounded border border-line-strong bg-white p-2">
          <option value="both">Email and WhatsApp</option>
          <option value="email">Email only</option>
          <option value="whatsapp">WhatsApp only</option>
        </select>
      </label>
      <p className="pl-6 text-xs text-muted">
        Optional. The limit applies across both channels combined. WhatsApp updates require a valid number. Reply STOP to opt out of WhatsApp.
      </p>
    </fieldset>
  );
}
