/**
 * Zoho CRM field mapping + journey routing for I3DC website enquiries.
 *
 * BOUNDARY: this is a GENERIC-INQUIRY funnel, not a case/service-order funnel.
 * The website never collects or handles case files, DICOM/STL/CBCT, quotations,
 * treatment/surgery plans, guide design, implant-system details, production, or
 * case status — those live only in the I3DC Case Portal. The CRM's job is to
 * educate, classify, nurture, and route (to the Portal or to partner review).
 *
 * Records target the existing `I3DC Website` Leads layout (id 6607227000004071789);
 * the layout is attached at the submission layer from ZOHO_LAYOUT_ID (no hardcoded id).
 * Mapping is data-only so it can be reviewed before live submission is enabled.
 */
import {
  BUSINESS_TAG,
  DEFAULT_JOURNEY_STAGE,
  INQUIRY_LABELS,
  INQUIRY_ZOHO_VALUES,
  LEAD_SOURCE,
  SERVICE_LABELS,
  PORTAL_GUIDANCE_STAGE,
  PORTAL_ROUTED_CATEGORY,
  type InquiryType,
  type NormalisedEnquiry,
} from "../enquiry/types";
import { mentionsPortalTopic } from "../enquiry/validate";
import { toZohoDateTime } from "../enquiry/normalise";

/**
 * How each inquiry type is routed.
 *  - portal: true       → guide the user into the Case Portal (portal-owned topics)
 *  - partnerReview: true → collaboration / lab / vendor / partner pipeline
 */
export const PIPELINE_ROUTING: Record<
  InquiryType,
  { portal: boolean; partnerReview: boolean; label: string }
> = {
  general: { portal: false, partnerReview: false, label: "General enquiry" },
  "service-information": { portal: false, partnerReview: false, label: "Service information (category-level)" },
  collaboration: { portal: false, partnerReview: true, label: "Collaboration review" },
  "lab-vendor": { portal: false, partnerReview: true, label: "Lab / Vendor review" },
  "portal-help": { portal: true, partnerReview: false, label: "Portal guidance" },
  "existing-customer-support": { portal: true, partnerReview: false, label: "Existing customer → Portal" },
};

/**
 * True when the enquiry should be routed toward Case Portal guidance:
 * an existing customer, an explicit portal/existing-customer inquiry type, or a
 * message mentioning a Portal-owned case/commercial topic.
 */
export function needsPortalGuidance(e: NormalisedEnquiry): boolean {
  return (
    e.existingCustomer === true ||
    PIPELINE_ROUTING[e.inquiryType].portal ||
    mentionsPortalTopic(e.message)
  );
}

/**
 * A Zoho Leads record for the `I3DC Website` layout. Standard fields
 * (First/Last_Name, Email, Mobile, Clinic_Practice_Name, Lead_Source, Description)
 * are live today. `Business_Unit`, `Inquiry_Type`, `Existing_Customer`,
 * `Page_Submitted_From`, `Consent` were created on the layout. `Journey_Stage` and
 * `Inquiry_Category` are journey fields PENDING admin creation/approval in Zoho —
 * included here so the mapping is ready; harmless while dry-run.
 * `Clinic_Practice_Name` is used for organisation (NOT `Company`, inactive here).
 */
export interface ZohoLeadRecord {
  Last_Name: string;
  First_Name?: string;
  Email: string;
  Mobile?: string;
  Clinic_Practice_Name?: string;
  Lead_Source: string;
  Description: string;
  Designation?: string;
  Industry?: string;
  Country?: string;
  Portal_Qualification_Status?: "Pending";
  /** Native Leads kanban/stage field. Set so website leads don't land in the
   *  "Unknown" column; uses the existing shared value "Not Contacted". */
  Lead_Status?: string;
  Business_Unit?: string;
  Inquiry_Type?: string;
  Journey_Stage?: string;
  Inquiry_Category?: string;
  Existing_Customer?: boolean;
  Page_Submitted_From?: string;
  Consent?: boolean;
  UTM_Source?: string;
  UTM_Medium?: string;
  UTM_Campaign?: string;
  UTM_Content?: string;
  UTM_Term?: string;
  /** Google Ads click id. */
  Ad_GCLID?: string;
  /**
   * Meta click id. The structured field is authoritative; the Description copy
   * is a human-readable convenience only. Capturing the id is NOT tracking —
   * no Pixel, no CAPI, no _fbp/_fbc, no campaign/adset/ad id logic here.
   */
  Meta_FBCLID?: string;

  /**
    * Server-controlled, always false for a real website submission. A client
    * cannot set it: no request value is read anywhere in this mapping.
    */
  Automation_Test?: boolean;

  // ── Purpose-separated permissions (each independent) ────────────────────
  Consent_WA_Operational?: boolean;
  Consent_Email_Marketing?: boolean;
  Consent_WA_Marketing?: boolean;
  Consent_Captured_At?: string;
  /** Controlled source value on its own, e.g. `i3dc-website-form`. */
  Consent_Source?: string;
  /** The wording version the permission was captured under. */
  Consent_Wording_Version?: string;

  // ── Derived intent (never city/venue — those belong to the education BU) ─
  Service_Interest?: string;
  Workflow_Interest?: string;

  /** Attached from ZOHO_LAYOUT_ID at submission time; omitted when unset. */
  Layout?: { id: string };
}

/** Zoho text-field limits for the fields written above. */
const LIMITS = {
  text255: 255,
  text120: 120,
} as const;

/** Trim to a Zoho field limit; over-long values are rejected by the API, not truncated. */
function fit(value: string | undefined, max: number): string | undefined {
  if (!value) return undefined;
  return value.slice(0, max);
}

/** Marker that opens a portal pre-launch Description, per the CRM contract. */
export const PORTAL_INTEREST_MARKER =
  "Portal launch interest — pre-launch notification request";

function splitName(full: string): { first?: string; last: string } {
  const parts = full.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { last: full || "Enquiry" };
  return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] };
}

const yesNo = (v: boolean): string => (v ? "Yes" : "No");

/** Non-clinical context appended to Description. No case/service fields. */
function buildDescription(e: NormalisedEnquiry, portalRouted: boolean): string {
  const portalInterest = e.formType === "portal-interest";
  const lines = [
    portalInterest && PORTAL_INTEREST_MARKER,
    portalInterest && "",
    !portalInterest && `Enquiry type: ${INQUIRY_LABELS[e.inquiryType]}`,
    e.serviceKey && `Service selected: ${SERVICE_LABELS[e.serviceKey]} (${e.serviceKey})`,
    e.serviceIntent.service && `  → Service_Interest: ${e.serviceIntent.service}`,
    e.serviceIntent.workflow && `  → Workflow_Interest: ${e.serviceIntent.workflow}`,
    // Fallback: preserve organisation in Description in case Clinic_Practice_Name
    // is not on the target layout (Zoho silently drops off-layout fields).
    e.organization && `Clinic / organisation: ${e.organization}`,
    `Existing customer: ${e.existingCustomer ? "Yes" : "No"}`,
    e.pageSource && `Submitted from: ${e.pageSource}`,
    "",
    e.consentWordingVersion.endsWith("-v3")
      ? "Permissions (optional marketing choice by channel, four updates total in week one):"
      : "Permissions (each ticked separately; unticked = refused):",
    `  Processing this ${portalInterest ? "request" : "enquiry"}: ${yesNo(e.consentSelections.processing)}`,
    // Invitation replies are request-specific and are NEVER subscription
    // evidence. The promotional choices are listed separately below.
    portalInterest &&
      `  Reply by email (this request):    ${yesNo(e.consentSelections.invitationReplyEmail)}`,
    portalInterest &&
      `  Reply on WhatsApp (this request): ${yesNo(e.consentSelections.invitationReplyWhatsApp)}`,
    !portalInterest && `  Operational WhatsApp:    ${yesNo(e.consentSelections.operationalWhatsApp)}`,
    `  Email marketing:         ${yesNo(e.consentSelections.emailMarketing)}`,
    `  WhatsApp marketing:      ${yesNo(e.consentSelections.whatsAppMarketing)}`,
    e.marketingChoice && `  Selected updates: ${e.marketingChoice}`,
    e.unboundWhatsAppReply && "  WhatsApp reply requested without a usable submitted number",
    `  Captured at: ${e.consentCapturedAtIso} · Source: ${e.consentSource} · Wording: ${e.consentWordingVersion}`,
    // The only durable record of a many-to-many interest selection: the CRM has
    // no field that can hold it (reported as a persistence gap, not invented).
    e.professionalInterests.length > 0 &&
      `  Professional interests (voluntary): ${e.professionalInterests.join(", ")}`,
    "",
    "Attribution:",
    `  Source website: ${e.attribution.sourceWebsite}`,
    e.attribution.referrer && `  Referrer: ${e.attribution.referrer}`,
    e.attribution.firstTouchIso && `  First touch: ${e.attribution.firstTouchIso}`,
    e.attribution.lastTouchIso && `  Last touch: ${e.attribution.lastTouchIso}`,
    e.attribution.gclid && `  GCLID: ${e.attribution.gclid}`,
    // Mirrors Meta_FBCLID for human review; that field is authoritative.
    e.attribution.fbclid && `  FBCLID: ${e.attribution.fbclid}`,
    e.attribution.utmId && `  UTM id: ${e.attribution.utmId}`,
    e.attribution.campaignId && `  Campaign id: ${e.attribution.campaignId}`,
    e.attribution.adsetId && `  Ad set id: ${e.attribution.adsetId}`,
    e.attribution.adId && `  Ad id: ${e.attribution.adId}`,
    e.attribution.landingUrl && `  Landing URL: ${e.attribution.landingUrl}`,
    // Referrer and touch timestamps have no dedicated Leads fields yet, so this
    // block is the only place they survive. Keep it until fields exist.
    `  Phone interpreted as: ${e.phoneBasis}`,
    `  Measurement consent: ${e.measurementConsent}`,
    e.websiteRef && `  Website ref: ${e.websiteRef}`,
    e.synthetic && "  ⚠ Synthetic/test submission (server classified). Never a production Meta Lead.",
    e.spamIndicators.length > 0 &&
      `  ⚠ Review signals (advisory, did NOT block): ${e.spamIndicators.join(", ")}`,
    portalRouted &&
      "⚠ Mentions a Case Portal topic (case/file/price/plan/status). Route to the I3DC Case Portal — do not handle here.",
    ...(e.message ? ["", "Summary:", e.message] : []),
  ].filter(Boolean);
  return lines.join("\n");
}

/** Classify a lead for reporting (Inquiry_Category picklist — pending in Zoho). */
function inquiryCategory(e: NormalisedEnquiry, portalRouted: boolean): string {
  if (portalRouted) return PORTAL_ROUTED_CATEGORY;
  if (PIPELINE_ROUTING[e.inquiryType].partnerReview) return "Collaboration";
  if (e.inquiryType === "service-information") return "Service-Info";
  return "Generic";
}

export function toZohoLead(e: NormalisedEnquiry): ZohoLeadRecord {
  const { first, last } = splitName(e.name);
  const portalInterest = e.formType === "portal-interest";
  const portalRouted = portalInterest || needsPortalGuidance(e);
  // The Partnership card is a commercial approach, not a service request, so it
  // is classified through Inquiry_Category rather than a Service_Interest value.
  // It does NOT touch Inquiry_Type: the visitor's own selection already resolves
  // to "General Enquiry" unless they picked something more specific (Lab /
  // Vendor, Service Inquiry, White-Label), and overwriting that would discard
  // the better value they gave us.
  const partnership = e.serviceKey === "partnership";
  return {
    Last_Name: last,
    First_Name: first,
    Email: e.email,
    Mobile: e.phone,
    // Organisation → Clinic_Practice_Name (Company is inactive on this layout).
    Clinic_Practice_Name: e.organization,
    Lead_Source: e.leadSource,
    Description: buildDescription(e, portalRouted),
    ...(e.qualificationIntake && {
      Designation: e.qualificationIntake.role,
      Industry: e.qualificationIntake.organisation,
      Country: e.qualificationIntake.country,
      // CRM can evaluate this intake only after its duplicate classifier runs.
      Portal_Qualification_Status: "Pending" as const,
    }),
    // Native kanban stage — keep website leads out of the "Unknown" column.
    Lead_Status: "Not Contacted",
    Business_Unit: e.businessTag,
    // Picklist-safe value; the exact website intent is preserved in Description.
    Inquiry_Type: INQUIRY_ZOHO_VALUES[e.inquiryType],
    // Portal pre-launch interest deliberately writes NO Journey_Stage: it is a
    // lifecycle state and the CRM derives it. The key is omitted outright, not
    // set to undefined, so the absence is explicit in the object itself rather
    // than depending on JSON serialisation to drop it. An ordinary enquiry keeps
    // the existing production behaviour.
    ...(portalInterest
      ? {}
      : { Journey_Stage: portalRouted ? PORTAL_GUIDANCE_STAGE : DEFAULT_JOURNEY_STAGE }),
    Inquiry_Category: portalInterest
      ? PORTAL_ROUTED_CATEGORY
      : partnership
        ? "Collaboration"
        : inquiryCategory(e, portalRouted),
    Existing_Customer: e.existingCustomer,
    Page_Submitted_From: fit(e.pageSource, LIMITS.text255),

    // COMPATIBILITY ONLY: legacy bundled consent = permission to process this
    // enquiry. It is NOT a marketing permission and nothing downstream should
    // read it as one — the fields below are the permission signals.
    Consent: e.consent,

    // Channel permissions are written ONLY as explicit grants. A choice that
    // was not made is OMITTED, never sent as `false`: these are shared CRM
    // booleans, and a returning person's new row can be merged onto their
    // canonical record, so writing `false` would silently revoke a grant they
    // gave through another surface. Per the CRM contract: "Do not overwrite a
    // previous grant with false merely because a field was absent."
    //
    // The invitation route's WhatsApp reply permission maps to the OPERATIONAL flag — a reply about
    // this request — and never to a marketing flag.
    ...(e.consentSelections.operationalWhatsApp || e.consentSelections.invitationReplyWhatsApp
      ? { Consent_WA_Operational: true as const }
      : {}),
    ...(e.consentSelections.emailMarketing ? { Consent_Email_Marketing: true as const } : {}),
    ...(e.consentSelections.whatsAppMarketing ? { Consent_WA_Marketing: true as const } : {}),
    Consent_Captured_At: toZohoDateTime(e.consentCapturedAtIso) || undefined,
    Consent_Source: fit(e.consentSource, LIMITS.text255),
    Consent_Wording_Version: fit(e.consentWordingVersion, LIMITS.text120),

    // Server-controlled constant. No request value is consulted, so a client
    // cannot mark its own submission as a test and skip production automation.
    Automation_Test: false,

    Service_Interest: e.serviceIntent.service,
    Workflow_Interest: e.serviceIntent.workflow,

    UTM_Source: fit(e.utm?.source, LIMITS.text255),
    UTM_Medium: fit(e.utm?.medium, LIMITS.text255),
    UTM_Campaign: fit(e.utm?.campaign, LIMITS.text255),
    UTM_Content: fit(e.utm?.content, LIMITS.text255),
    UTM_Term: fit(e.utm?.term, LIMITS.text255),
    Ad_GCLID: fit(e.attribution.gclid, LIMITS.text255),
    Meta_FBCLID: fit(e.attribution.fbclid, LIMITS.text255),
  };
}

/*
 * Deliberately NOT written by the website, and why.
 *
 * THE RULE: the website owns FACTS, the CRM owns STATE.
 *
 *   Journey_Engine_Version — "V2 ING - I3DC Website Ingress" fires only while
 *                           this field is EMPTY. Writing it from the website
 *                           would stop the ingress rule running at all.
 *   V2_Journey_Stage      — set by the same ingress rule.
 *   V2_Email_Normalized,
 *   V2_Phone_Normalized   — computed and written by the shared V2 duplicate
 *                           classifier. The website still normalises internally
 *                           for the Description, but never sends the values.
 *   Journey_Stage         — omitted for portal-interest submissions only.
 *   Active_Nurture_Journey,
 *   Nurture_Suppressed    — CRM lifecycle state.
 *   Duplicate_Status      — owned by "V2 SYS - Duplicate Classification", which
 *                           runs five minutes after create to dodge the search
 *                           index race. Writing it here would fight that rule.
 *   Automation_Exception  — "V2 COM - Enquiry Acknowledgement" withholds the
 *                           operational acknowledgement when an exception is
 *                           set, so a false-positive spam signal would silently
 *                           deny a real enquirer their acknowledgement.
 *   Acquisition_Channel   — existing "AC – …" rules classify it on create from
 *                           the raw UTM/source data this mapping supplies.
 *   Program_Type,
 *   Location, Workshop_*  — education business unit. Purpose separation.
 */
