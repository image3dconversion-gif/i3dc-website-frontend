/** The SalesIQ gate, the page context it sends, and what the integration must never do. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { resolveSalesIqSrc } from "../src/lib/salesiq/config.ts";
import { parseVisitConsent, VISIT_CONSENT_VERSION } from "../src/lib/salesiq/consent.ts";
import { DEFAULT_GREETING, greetingFor, interestAction, visitorInfo } from "../src/lib/salesiq/context.ts";

const FAKE = "https://salesiq.zohopublic.com/widget?wc=siqfaketestcode0123456789";
const on = (src?: string, enabled = "true") => ({ SALESIQ_ENABLED: enabled, SALESIQ_WIDGET_SRC: src });
const read = (p: string) => readFileSync(join(resolve(import.meta.dirname, ".."), p), "utf8");

describe("the gate defaults off and accepts only a Zoho SalesIQ widget URL", () => {
  test("off by default, and only the literal `true` opens it", () => {
    assert.equal(resolveSalesIqSrc({}), null);
    for (const v of ["false", "TRUE", "1", ""]) assert.equal(resolveSalesIqSrc(on(FAKE, v)), null, v);
    assert.equal(resolveSalesIqSrc(on(FAKE)), FAKE);
  });

  test("only the I3DC brand's data centre is accepted", () => {
    for (const dc of ["in", "eu", "com.au"]) assert.equal(resolveSalesIqSrc(on(FAKE.replace("public.com", `public.${dc}`))), null, dc);
  });

  test("a missing, malformed or foreign URL keeps the widget off", () => {
    for (const bad of [
      undefined, "", "siqfaketestcode0123456789",
      FAKE.replace("https", "http"), FAKE.replace("salesiq.", ""),
      FAKE.replace("zohopublic.com", "zohopublic.com.evil.example"),
      FAKE.replace("/widget", "/other"), "https://salesiq.zohopublic.com/widget", "https://salesiq.zohopublic.com/widget?wc=REPLACE",
    ]) assert.equal(resolveSalesIqSrc(on(bad)), null, String(bad));
  });
});

describe("page context", () => {
  test("a service page carries the same intent the enquiry form would write", () => {
    const info = visitorInfo("/full-arch-stackable-workflow/", { utm: { source: "meta" }, fbclid: "abc" });
    assert.deepEqual(info, {
      Page_Submitted_From: "/full-arch-stackable-workflow/",
      Service_Interest: "Full-Arch/Stackable Guide", Workflow_Interest: "Full-Arch",
      UTM_Source: "meta", Meta_FBCLID: "abc",
    });
  });

  test("an ordinary page asserts no service, and absent values are omitted", () => {
    assert.deepEqual(visitorInfo("/about/", {}), { Page_Submitted_From: "/about/" });
  });

  test("greetings are page-aware and never promise open Portal registration", () => {
    assert.match(greetingFor("/full-arch-stackable-workflow/"), /full-arch/);
    assert.equal(greetingFor("/about/"), DEFAULT_GREETING);
    assert.match(greetingFor("/case-portal/"), /request access/);
    assert.doesNotMatch(greetingFor("/case-portal/"), /create an account|register|sign up/i);
  });

  test("interest labels exist only for service and Portal pages, within SalesIQ's 250 characters", () => {
    assert.equal(interestAction("/full-arch-stackable-workflow/"), "Interest: Full-Arch / Stackable");
    assert.equal(interestAction("/case-portal/"), "Interest: Case Portal");
    assert.equal(interestAction("/about/"), null);
  });
});

describe("the visit-tracking answer", () => {
  const stored = (state: unknown, version = VISIT_CONSENT_VERSION) => JSON.stringify({ state, version });
  test("only a current, explicit answer counts", () => {
    assert.equal(parseVisitConsent(stored("ALLOW")), "ALLOW");
    assert.equal(parseVisitConsent(stored("DENY")), "DENY");
    for (const raw of [null, "", "{", "ALLOW", stored(true), stored("ALLOW", "old")]) {
      assert.equal(parseVisitConsent(raw), "UNDECIDED", String(raw));
    }
  });
});

describe("what the integration must not do", () => {
  const files = [
    "src/lib/salesiq/config.ts", "src/lib/salesiq/client.ts", "src/lib/salesiq/consent.ts",
    "src/lib/salesiq/context.ts", "src/components/layout/ChatAssistant.tsx",
  ];
  test("no widget code is hard-coded", () => {
    for (const p of [...files, "src/app/layout.tsx", ".env.example"]) assert.doesNotMatch(read(p), /siq[a-f0-9]{16,}/, p);
  });
  test("no Meta event, no Meta consent reuse and no direct CRM submission", () => {
    for (const p of files) assert.doesNotMatch(read(p), /fbq|api\/enquiry|from "[^"]*\/meta\//, p);
  });
});
