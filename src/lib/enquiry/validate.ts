/**
 * Server-side validation + normalisation for public enquiries.
 * Hand-rolled (no runtime dep). Enforces required fields, email shape, consent,
 * honeypot, length caps, and the no-clinical-data / no-file boundary.
 */
import { normaliseConsent } from "../meta/consent";
import {
  BUSINESS_TAG,
  CONSENT_SOURCES,
  CONSENT_WORDING_VERSIONS,
  FORM_TYPES,
  PROFESSIONAL_INTERESTS,
  INQUIRY_TYPES,
  LEAD_SOURCE,
  SERVICE_INTENT,
  SERVICE_KEYS,
  SOURCE_WEBSITE,
  type Attribution,
  type EnquiryPayload,
  type FormType,
  type InquiryType,
  type ConsentSelections,
  type NormalisedEnquiry,
  type ProfessionalInterestKey,
  type ServiceIntent,
  type ServiceKey,
  type Utm,
} from "./types";
import { normaliseEmail, normalisePhone } from "./normalise";
import { assessSpam } from "./spam";
import { normalizeCountry, optionLabel, ORGANISATION_TYPES, PROFESSIONAL_ROLES } from "./qualification-intake";

export interface ValidationResult {
  ok: boolean;
  errors: Record<string, string>;
  value?: NormalisedEnquiry;
}

const MAX = {
  short: 160,
  message: 4000,
  /** Zoho UTM/GCLID/referrer text fields are 255. */
  url: 255,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * HARD REJECT guard — patient-identifying info or a pasted clinical file. These
 * must never be stored in the CRM; the submission is bounced back to the portal.
 * (Strengthened: adds CBCT and NIfTI/zip file references.)
 */
const CLINICAL_LEAK_RE =
  /\b(dicom|cbct|\.stl\b|\.dcm\b|\.nii\b|\.zip\b|patient name|date of birth|\bdob\b|medical record|\bmrn\b|aadhaar|passport no)\b/i;

/**
 * SOFT ROUTE signal — commercial/case terms that are NOT patient PII but must be
 * handled in the Case Portal, not this form. A match does not reject; it flags
 * the lead for `Journey_Stage = Portal Guidance Needed` (see mapping.ts).
 *
 * Deliberately narrow. It previously matched the bare word "case" — on a page
 * called "Discuss a Case" that invites the visitor to describe their case, so
 * virtually every genuine service enquiry was mis-routed to Portal-Routed. It
 * also matched "guide design", "production" and "delivery", which are services
 * I3DC sells, not portal-owned topics. Those five terms are gone; the multi-word
 * `case status` and `order status` remain as their own alternatives so genuine
 * status queries still route.
 */
const PORTAL_TOPIC_RE =
  /\b(case status|order status|quotation request|treatment plan|surgery plan|implant system|implant brand|pricing|price|quotation|quote|cost)\b/i;

/** True when the message mentions a case/commercial topic that the Case Portal owns. */
export function mentionsPortalTopic(message: string): boolean {
  return PORTAL_TOPIC_RE.test(message);
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function clean(v: unknown, max: number): string {
  return str(v).slice(0, max);
}

/** Strict boolean read — only a literal `true` counts as an opt-in. */
const optIn = (v: unknown): boolean => v === true;

/** Attribution is advisory metadata; it is cleaned, never rejected. */
function cleanAttribution(a: unknown): Attribution {
  const o = (a && typeof a === "object" ? a : {}) as Record<string, unknown>;
  const iso = (v: unknown): string | undefined => {
    const raw = str(v);
    if (!raw) return undefined;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  };
  return {
    // Server-fixed: a client-supplied origin would be trivially forgeable.
    sourceWebsite: SOURCE_WEBSITE,
    referrer: clean(o.referrer, MAX.url) || undefined,
    gclid: clean(o.gclid, MAX.short) || undefined,
    // Carried for CRM continuity only. No Meta Pixel, no CAPI, no _fbp/_fbc.
    fbclid: clean(o.fbclid, MAX.short) || undefined,
    utmId: clean(o.utmId, MAX.short) || undefined,
    campaignId: clean(o.campaignId, MAX.short) || undefined,
    adsetId: clean(o.adsetId, MAX.short) || undefined,
    adId: clean(o.adId, MAX.short) || undefined,
    landingUrl: clean(o.landingUrl, MAX.url) || undefined,
    firstTouchIso: iso(o.firstTouchIso),
    lastTouchIso: iso(o.lastTouchIso),
  };
}

/**
 * Resolve which service the visitor expressed interest in.
 *
 * An explicit card selection wins; otherwise the originating page path is used.
 * Only exact picklist values are ever produced, and an ambiguous page yields
 * nothing rather than a guess.
 *
 * Contains NO city, venue or location value — those Leads fields belong to the
 * education business unit and must never be written by this site.
 */
function resolveServiceIntent(rawKey: unknown, pageSource: string | undefined): ServiceIntent {
  const key = str(rawKey) as ServiceKey;
  if (SERVICE_KEYS.includes(key)) return SERVICE_INTENT[key];

  const path = (pageSource ?? "").toLowerCase();
  if (path.includes("full-arch-stackable")) return SERVICE_INTENT["full-arch-stackable"];
  if (path.includes("zygoma-pterygoid")) {
    // Stated by the page subject itself, not inferred from a generic label.
    return { service: "Guided Implant Planning", workflow: "Zygoma / Pterygoid" };
  }
  if (path.includes("immediate-loading")) return SERVICE_INTENT["immediate-loading"];
  if (path.includes("design-only")) return SERVICE_INTENT["design-only"];
  if (path.includes("design-to-delivery")) return SERVICE_INTENT["design-to-delivery"];
  if (path.includes("guided-implant-workflow")) return SERVICE_INTENT["guided-implant-planning"];
  return {};
}

function cleanUtm(u: unknown): Utm | undefined {
  if (!u || typeof u !== "object") return undefined;
  const o = u as Record<string, unknown>;
  const out: Utm = {
    source: clean(o.source, MAX.short) || undefined,
    medium: clean(o.medium, MAX.short) || undefined,
    campaign: clean(o.campaign, MAX.short) || undefined,
    content: clean(o.content, MAX.short) || undefined,
    term: clean(o.term, MAX.short) || undefined,
  };
  return Object.values(out).some(Boolean) ? out : undefined;
}

export function validateEnquiry(
  raw: unknown,
  receivedAtIso: string,
): ValidationResult {
  const errors: Record<string, string> = {};
  const body = (raw ?? {}) as Partial<EnquiryPayload>;

  // Honeypot: a filled hidden field means a bot. Report generic to not tip off.
  if (str(body.companyWebsite)) {
    return { ok: false, errors: { form: "Submission rejected." } };
  }

  // Which website form this came from. Unknown values fall back to "enquiry"
  // so a malformed client can never unlock the portal-interest contract.
  const requested = str(body.formType) as FormType;
  const formType: FormType = FORM_TYPES.includes(requested) ? requested : "enquiry";
  const isPortalInterest = formType === "portal-interest";

  // The portal pre-launch form has no enquiry-type selector; it is always a
  // general enquiry as far as the CRM picklist is concerned.
  const inquiryType = (isPortalInterest ? "general" : str(body.inquiryType)) as InquiryType;
  if (!INQUIRY_TYPES.includes(inquiryType)) {
    errors.inquiryType = "Select an enquiry type.";
  }

  const name = clean(body.name, MAX.short);
  if (!name) errors.name = "Name is required.";

  const email = clean(body.email, MAX.short);
  if (!email) errors.email = "Email is required.";
  else if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email.";

  const message = clean(body.message, MAX.message);
  if (!message && !isPortalInterest) {
    errors.message = "A short summary of your question is required.";
  } else if (message && CLINICAL_LEAK_RE.test(message)) {
    errors.message =
      "Please remove patient identifiers or clinical file references. Case files, planning, and case-specific help go through the I3DC Case Portal, not this form.";
  }

  if (body.consent !== true) {
    errors.consent = "Please confirm you agree before sending.";
  }

  // The invitation route replies by email, so that reply permission is required
  // here — exactly as the live form already requires it. It is a REPLY
  // permission, never promotional: declining promotion never blocks a request.
  if (isPortalInterest && body.invitationReplyEmail !== true) {
    errors.invitationReplyEmail = "Please confirm we may reply to this request by email.";
  }

  const pageSource = clean(body.pageSource, MAX.short) || undefined;
  const structuredIntake = !isPortalInterest && (
    /^\/discuss-a-case\/?$/.test(pageSource ?? "") ||
    body.professional_role !== undefined || body.organisation_type !== undefined || body.country !== undefined
  );
  const role = structuredIntake ? optionLabel(PROFESSIONAL_ROLES, body.professional_role) : undefined;
  const organisation = structuredIntake ? optionLabel(ORGANISATION_TYPES, body.organisation_type) : undefined;
  const country = structuredIntake ? normalizeCountry(body.country) : undefined;
  if (structuredIntake) {
    if (!role) errors.professional_role = "Select a professional role.";
    if (!organisation) errors.organisation_type = "Select an organisation type.";
    if (!country) errors.country = "Select a valid country.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const phone = clean(body.phone, MAX.short) || undefined;
  const organization = clean(body.organization, MAX.short) || undefined;
  const phoneNormalisation = normalisePhone(phone);

  // Every permission is read INDEPENDENTLY of the required processing consent.
  // An unticked box is a refusal, a missing key is an unticked box, and only an
  // explicit `true` grants anything — never inherit permission from `consent`.
  //
  // Reply permissions belong to the invitation route and the operational choice to
  // the service route, enforced here. Both routes offer the optional promotional
  // choices; a reply permission is never read as one.
  // A malformed or mixed opt-in never blocks the request or grants promotion.
  const v3 = Object.hasOwn(body, "marketingChoice");
  const choice = v3 && !("consentEmailMarketing" in body) && !("consentWhatsAppMarketing" in body)
    ? body.marketingChoice : "none";
  // V3 can bind a WhatsApp choice only to a usable number on THIS request.
  // Preserve the selected scope separately, including an unbound request.
  const phoneBound = !v3 || (/^(?:\+|00)?[\d\s()./-]+$/.test(phone ?? "")
    && /^\+[1-9]\d{7,14}$/.test(phoneNormalisation.normalised ?? "")
    && (phone?.replace(/\D/g, "").replace(/^00/, "").length ?? 0) <= 15);
  const consentSelections: ConsentSelections = {
    processing: true,
    invitationReplyEmail: isPortalInterest && optIn(body.invitationReplyEmail),
    invitationReplyWhatsApp: isPortalInterest && phoneBound && optIn(body.invitationReplyWhatsApp),
    operationalWhatsApp: !isPortalInterest && phoneBound && optIn(body.consentWhatsAppOperational),
    emailMarketing: v3 ? choice === "email" || choice === "both" : optIn(body.consentEmailMarketing),
    whatsAppMarketing: v3 ? phoneBound && (choice === "whatsapp" || choice === "both") : optIn(body.consentWhatsAppMarketing),
  };

  // Voluntary interests: controlled labels only, never client text, de-duplicated,
  // and only on the service route — the invitation form asks no such question.
  const professionalInterests = isPortalInterest || !Array.isArray(body.professionalInterests)
    ? []
    : [...new Set(body.professionalInterests)]
        .filter((k): k is ProfessionalInterestKey =>
          typeof k === "string" && Object.hasOwn(PROFESSIONAL_INTERESTS, k))
        .map((k) => PROFESSIONAL_INTERESTS[k] as string);

  const value: NormalisedEnquiry = {
    formType,
    measurementConsent: normaliseConsent(body.measurementConsent),
    serviceKey: SERVICE_KEYS.includes(str(body.serviceKey) as ServiceKey)
      ? (str(body.serviceKey) as ServiceKey)
      : undefined,
    serviceIntent: resolveServiceIntent(body.serviceKey, clean(body.pageSource, MAX.short)),
    inquiryType,
    name,
    email,
    phone,
    organization,
    message,
    existingCustomer: body.existingCustomer === true,
    consent: true,
    consentWhatsAppOperational: consentSelections.operationalWhatsApp,
    ...(v3 ? {
      marketingChoice: choice === "both" || choice === "whatsapp" || choice === "email" ? choice : "none" as const,
      unboundWhatsAppReply: !phoneBound && optIn(isPortalInterest ? body.invitationReplyWhatsApp : body.consentWhatsAppOperational),
    } : {}),
    consentEmailMarketing: consentSelections.emailMarketing,
    consentWhatsAppMarketing: consentSelections.whatsAppMarketing,
    pageSource,
    qualificationIntake: role && organisation && country ? { role, organisation, country } : undefined,
    utm: cleanUtm(body.utm),
    // Governance fields are FIXED server-side, never trusted from the client.
    leadSource: LEAD_SOURCE,
    businessTag: BUSINESS_TAG,
    receivedAtIso,
    consentSelections,
    // Server clock, not a client timestamp: consent provenance must not be spoofable.
    consentCapturedAtIso: receivedAtIso,
    // Server-fixed from the resolved formType, so a client cannot claim another
    // surface's provenance.
    consentSource: CONSENT_SOURCES[formType],
    consentWordingVersion: v3
      ? (isPortalInterest ? "i3dc-invite-v3" : "i3dc-service-v3")
      : CONSENT_WORDING_VERSIONS[formType],
    professionalInterests,
    normalisedEmail: normaliseEmail(email),
    normalisedPhone: phoneNormalisation.normalised,
    phoneBasis: phoneNormalisation.basis,
    attribution: cleanAttribution(body.attribution),
    // Advisory only — assessSpam never rejects.
    spamIndicators: assessSpam({ name, email, message, organization }).indicators,
  };

  return { ok: true, errors: {}, value };
}
