/**
 * GREV-06B | Communication permission provenance and form security.
 *
 * The rules these tests hold in place, from the GREV-05 CRM contract:
 *
 *  - an invitation request and a service enquiry carry DIFFERENT provenance,
 *    fixed server-side from the resolved form identity;
 *  - a Portal invitation request establishes promotional permission only by its own tick,
 *    even if a client injects one;
 *  - promotional email and promotional WhatsApp are independent, voluntary and
 *    unticked by default;
 *  - declining promotion never blocks a legitimate enquiry or invitation;
 *  - an ungranted channel is OMITTED from the CRM payload, never written as
 *    `false`, so a grant given through another surface cannot be revoked;
 *  - historical records keep their legacy provenance (no backfill);
 *  - neither acquisition form can put personal data in the URL.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateEnquiry } from "../src/lib/enquiry/validate.ts";
import { toZohoLead } from "../src/lib/zoho/mapping.ts";
import {
  CONSENT_SOURCES,
  CONSENT_WORDING_VERSIONS,
  LEGACY_CONSENT_SOURCE,
  LEGACY_CONSENT_WORDING_VERSION,
  PROFESSIONAL_INTERESTS,
  type NormalisedEnquiry,
} from "../src/lib/enquiry/types.ts";

const AT = "2026-12-14T10:00:00.000Z";
const ROOT = join(import.meta.dirname, "..");

const service = (over: Record<string, unknown> = {}) => ({
  formType: "enquiry",
  inquiryType: "service-information",
  name: "Dr Test Person",
  organization: "Test Clinic",
  phone: "9876543210",
  email: "test@example.com",
  message: "A question about your guided implant planning workflow.",
  consent: true,
  companyWebsite: "",
  pageSource: "/discuss-a-case/",
  professional_role: "dentist",
  organisation_type: "clinic",
  country: "IN",
  ...over,
});

const invitation = (over: Record<string, unknown> = {}) => ({
  formType: "portal-interest",
  inquiryType: "general",
  name: "Dr Test Person",
  email: "test@example.com",
  message: "",
  consent: true,
  companyWebsite: "",
  pageSource: "/case-portal/",
  invitationReplyEmail: true,
  ...over,
});

function value(payload: Record<string, unknown>): NormalisedEnquiry {
  const r = validateEnquiry(payload, AT);
  assert.ok(r.ok && r.value, `invalid: ${JSON.stringify(r.errors)}`);
  return r.value;
}
const record = (payload: Record<string, unknown>) =>
  toZohoLead(value(payload)) as unknown as Record<string, unknown>;

describe("source-specific permission provenance", () => {
  test("the two surfaces carry different, contract-named provenance", () => {
    assert.equal(record(service()).Consent_Source, "service");
    assert.equal(record(service()).Consent_Wording_Version, "i3dc-service-v2");
    assert.equal(record(invitation()).Consent_Source, "portal-invite");
    assert.equal(record(invitation()).Consent_Wording_Version, "i3dc-invite-v2");
    assert.notEqual(CONSENT_SOURCES.enquiry, CONSENT_SOURCES["portal-interest"]);
    assert.notEqual(
      CONSENT_WORDING_VERSIONS.enquiry,
      CONSENT_WORDING_VERSIONS["portal-interest"],
    );
  });

  test("provenance is server-fixed: a client cannot claim another surface", () => {
    const injected = record(
      service({ consentSource: "portal-invite", consentWordingVersion: "i3dc-invite-v2" }),
    );
    assert.equal(injected.Consent_Source, "service");
    assert.equal(injected.Consent_Wording_Version, "i3dc-service-v2");
  });

  test("an unknown formType falls back to the service contract, never the invitation one", () => {
    assert.equal(record(service({ formType: "not-a-form" })).Consent_Source, "service");
  });

  test("both values fit their CRM text fields", () => {
    for (const payload of [service(), invitation()]) {
      const r = record(payload);
      assert.ok(String(r.Consent_Source).length <= 255);
      assert.ok(String(r.Consent_Wording_Version).length <= 120);
    }
  });

  test("historical provenance is untouched — no backfill", () => {
    assert.equal(LEGACY_CONSENT_SOURCE, "i3dc-website-form");
    assert.equal(LEGACY_CONSENT_WORDING_VERSION, "2026-09-22.v3");
  });
});

describe("a Portal invitation request keeps promotion optional", () => {
  test("unticked: no promotional field, and the request is still accepted", () => {
    const r = record(invitation());
    assert.ok(!("Consent_Email_Marketing" in r));
    assert.ok(!("Consent_WA_Marketing" in r));
    assert.equal(r.Consent, true);
  });

  test("each ticked choice is recorded on its own", () => {
    const email = record(invitation({ consentEmailMarketing: true }));
    assert.equal(email.Consent_Email_Marketing, true);
    assert.ok(!("Consent_WA_Marketing" in email));
    const wa = record(invitation({ consentWhatsAppMarketing: true }));
    assert.equal(wa.Consent_WA_Marketing, true);
    assert.ok(!("Consent_Email_Marketing" in wa));
  });

  test("only an explicit true counts, and a reply permission never does", () => {
    const r = record(invitation({ consentEmailMarketing: "on", invitationReplyWhatsApp: true }));
    assert.ok(!("Consent_Email_Marketing" in r));
    assert.ok(!("Consent_WA_Marketing" in r));
  });

  test("the reply permissions are recorded, and marked as non-promotional", () => {
    const v = value(invitation({ invitationReplyWhatsApp: true }));
    assert.equal(v.consentSelections.invitationReplyEmail, true);
    assert.equal(v.consentSelections.invitationReplyWhatsApp, true);
    const r = record(invitation({ invitationReplyWhatsApp: true }));
    assert.equal(r.Consent_WA_Operational, true, "a reply about this request");
    assert.match(String(r.Description), /Email marketing:\s+No/);
  });

  test("a WhatsApp reply is not requested unless ticked", () => {
    assert.ok(!("Consent_WA_Operational" in record(invitation())));
  });

  test("the request is still processed and routed exactly as before", () => {
    const r = record(invitation());
    assert.equal(r.Consent, true);
    assert.equal(r.Inquiry_Category, "Portal-Routed");
    assert.equal(r.Page_Submitted_From, "/case-portal/");
    assert.equal(r.Business_Unit, "Image3DConversion");
    assert.equal(r.Lead_Source, "Website - Image 3D Conversion");
  });

  test("the invitation route captures no interests either", () => {
    assert.deepEqual(value(invitation({ professionalInterests: ["planning"] })).professionalInterests, []);
  });
});

describe("email and WhatsApp promotional choices are independent", () => {
  test("each can be granted alone", () => {
    const emailOnly = record(service({ consentEmailMarketing: true }));
    assert.equal(emailOnly.Consent_Email_Marketing, true);
    assert.ok(!("Consent_WA_Marketing" in emailOnly));

    const waOnly = record(service({ consentWhatsAppMarketing: true }));
    assert.equal(waOnly.Consent_WA_Marketing, true);
    assert.ok(!("Consent_Email_Marketing" in waOnly));
  });

  test("operational WhatsApp is distinct from promotional WhatsApp", () => {
    const r = record(service({ consentWhatsAppOperational: true }));
    assert.equal(r.Consent_WA_Operational, true);
    assert.ok(!("Consent_WA_Marketing" in r), "operational is not promotional");
  });

  test("unticked by default: nothing is granted without an explicit true", () => {
    const v = value(service());
    assert.equal(v.consentSelections.emailMarketing, false);
    assert.equal(v.consentSelections.whatsAppMarketing, false);
    assert.equal(v.consentSelections.operationalWhatsApp, false);
  });

  test("only a literal true grants a choice", () => {
    for (const sneaky of ["on", "true", 1, "yes", {}, []]) {
      assert.equal(value(service({ consentEmailMarketing: sneaky })).consentSelections.emailMarketing, false);
    }
  });

  test("declining promotion never blocks the enquiry or the invitation", () => {
    assert.equal(validateEnquiry(service(), AT).ok, true);
    assert.equal(validateEnquiry(invitation(), AT).ok, true);
  });
});

describe("an ungranted channel is omitted, never revoked", () => {
  test("no channel field is ever written as false", () => {
    for (const payload of [service(), invitation(), service({ consentEmailMarketing: true })]) {
      const r = record(payload);
      for (const field of ["Consent_Email_Marketing", "Consent_WA_Marketing", "Consent_WA_Operational"]) {
        if (field in r) assert.equal(r[field], true, `${field} is only ever written as a grant`);
      }
    }
  });
});

describe("voluntary professional interests", () => {
  test("controlled labels only; unknown keys are dropped", () => {
    const v = value(service({ professionalInterests: ["planning", "labs", "not-a-topic", 42] }));
    assert.deepEqual(v.professionalInterests, [
      PROFESSIONAL_INTERESTS.planning,
      PROFESSIONAL_INTERESTS.labs,
    ]);
  });

  test("duplicates collapse and a non-array is ignored", () => {
    assert.deepEqual(value(service({ professionalInterests: ["fp", "fp"] })).professionalInterests, [
      PROFESSIONAL_INTERESTS.fp,
    ]);
    assert.deepEqual(value(service({ professionalInterests: "planning" })).professionalInterests, []);
  });

  test("interests are evidence in the Description, never a picklist guess", () => {
    const r = record(service({ professionalInterests: ["guides", "portal"] }));
    assert.match(String(r.Description), /Professional interests \(voluntary\): Surgical guide services, I3DC Case Portal/);
    // Service_Interest / Workflow_Interest stay derived from the service route.
    assert.equal(r.Service_Interest, undefined);
    assert.equal(r.Workflow_Interest, undefined);
  });

  test("choosing no interest is normal and changes nothing", () => {
    assert.ok(!/Professional interests/.test(String(record(service()).Description)));
  });

  test("the contract's seven I3DC topics are offered", () => {
    assert.deepEqual(Object.keys(PROFESSIONAL_INTERESTS), [
      "planning", "guides", "full-arch", "fp", "workflows", "labs", "portal",
    ]);
  });
});

describe("form security: personal data cannot reach the URL", () => {
  const forms = [
    "src/components/sections/ContactForm.tsx",
    "src/components/sections/PortalInterestForm.tsx",
  ];

  for (const file of forms) {
    test(`${file} submits by POST natively`, () => {
      const src = readFileSync(join(ROOT, file), "utf8");
      const tag = src.slice(src.indexOf("<form"), src.indexOf("<form") + 600);
      assert.match(tag, /method="post"/, "a method-less form defaults to GET, putting fields in the URL");
      assert.ok(!/method="get"/i.test(src));
    });

    test(`${file} still handles the real submit in JS`, () => {
      const src = readFileSync(join(ROOT, file), "utf8");
      assert.match(src, /onSubmit=\{onSubmit\}/);
      assert.match(src, /e\.preventDefault\(\)/);
      assert.match(src, /fetch\("\/api\/enquiry"/);
    });

    test(`${file} guards against a double submit synchronously`, () => {
      const src = readFileSync(join(ROOT, file), "utf8");
      // The disabled attribute alone is React state and lags by a tick, so two
      // clicks in one task would each create a CRM record. A ref is the guard.
      assert.match(src, /disabled=\{status === "submitting"\}/);
      assert.match(src, /const submitting = useRef\(false\)/);
      assert.match(src, /if \(submitting\.current\) return;/);
      assert.match(src, /submitting\.current = false;/);
    });
  }
});

describe("Optional V3 combined choice", () => {
  for (const make of [service, invitation]) {
    test(make.name + " respects scope and records server provenance", () => {
      for (const marketingChoice of ["none", "both", "email", "whatsapp", true, ["both"], null]) {
        const r = record(make({ marketingChoice, phone: "9876543210", consentWordingVersion: "fake" }));
        assert.equal(r.Consent_Wording_Version, make === service ? "i3dc-service-v3" : "i3dc-invite-v3");
        assert.equal(r.Consent_Email_Marketing === true, marketingChoice === "both" || marketingChoice === "email");
        assert.equal(r.Consent_WA_Marketing === true, marketingChoice === "both" || marketingChoice === "whatsapp");
        assert.ok(!r.Consent_WA_Operational);
        assert.ok(r.Consent_Captured_At);
      }
      const mixed = record(make({ marketingChoice: "both", consentEmailMarketing: true }));
      assert.ok(!mixed.Consent_Email_Marketing && !mixed.Consent_WA_Marketing);
    });
  }
});

test("V3 never transfers a missing or unusable WhatsApp destination to an existing identity", () => {
  for (const make of [service, invitation]) for (const marketingChoice of ["both", "whatsapp"]) {
    for (const phone of ["", "+1", "unknown", "+4412345678901234567", "invalid9876543210"]) {
      const r = record(make({ marketingChoice, phone, consentWhatsAppOperational: true, invitationReplyWhatsApp: true }));
      assert.equal(r.Consent_Email_Marketing === true, marketingChoice === "both");
      assert.ok(!("Consent_WA_Marketing" in r) && !("Consent_WA_Operational" in r));
      assert.ok(String(r.Description).includes("Selected updates: " + marketingChoice));
    }
  }
});
