# GREV-06B | I3DC website form security + communication permission provenance

**Status:** implemented and validated locally. **Not deployed.** Production deployment
requires CRM compatibility certification (MKT-05) and Controller release approval.

## 1. Baseline

| | |
|---|---|
| Production commit | `f4e1eaabcc41a57b5e9329a59e2d4dbb65d07f05` (verified: tip of the production branch) |
| Serving deployment | `dpl_4W6jKafgyL82NFF9creFTnB4zBJY` (verified from live asset URLs) |
| Meta tracking | `META_TRACKING_ENABLED=false` — verified live: no Pixel id, no `fbq`, no consent banner on `/`, `/discuss-a-case/`, `/case-portal/` |
| Work branch | `grev06b/i3dc-forms-consent`, worktree `E:/image3dconversion_wesbite/i3dc-wt-grev06b` |
| CRM contract | `E:/CRM_AGENT_SGE_I3DC/08_REPORTS/GREV05_20261213/` — all 17 files SHA256-verified OK |

## 2. What changed, and why

### Form security (brief §3)
Both acquisition forms carried no `method` attribute, so a submit landing **before React
hydrated** was a native **GET**: name, organisation, phone and email went into the URL as a
query string. Minimum-diff correction: `method="post"` on both forms. The JS path is
unchanged and still handles every real submit.

Counterfactual proof is in the browser suite: with the attribute removed, the same submit
produces
`/discuss-a-case/?companyWebsite=&name=ZZ+Grev+Sixbee&org=&phone=&email=zz.grev06b%40example.invalid`
— and that URL also reaches the server access log. With the fix, the pre-hydration submit
adds no query string, exposes nothing and creates no CRM record.

**Second defect found and fixed during validation:** `disabled={status === "submitting"}`
is React state and does not update within the same task, so three clicks in one tick
created **three CRM records**. A synchronous `useRef` guard now claims the submit before
the first `await` and releases it in a `finally`.

### Permission provenance (brief §4)
The invitation form's **required** checkbox worded *"Email me about my I3DC Case Portal
invitation request"* was wired to `consentEmailMarketing` → CRM `Consent_Email_Marketing`.
A reply permission was being stored as **promotional** permission, so every invitation
request established marketing consent. Live evidence: lead `6607227000016180037`
(6 Dec, `/case-portal/`) carries `Consent_Email_Marketing: true` and
`Consent_WA_Marketing: true`.

Now separated, per the contract's stable bindings:

| Purpose | Surface | `Consent_Source` | `Consent_Wording_Version` | CRM channel field |
|---|---|---|---|---|
| Invitation reply, email | `/case-portal/` | `portal-invite` | `i3dc-invite-v1` | none — evidence in Description |
| Invitation reply, WhatsApp | `/case-portal/` | `portal-invite` | `i3dc-invite-v1` | `Consent_WA_Operational` |
| Necessary operational WhatsApp | `/discuss-a-case/` | `service` | `i3dc-service-v1` | `Consent_WA_Operational` |
| Optional promotional email | `/discuss-a-case/` | `service` | `i3dc-service-v1` | `Consent_Email_Marketing` |
| Optional promotional WhatsApp | `/discuss-a-case/` | `service` | `i3dc-service-v1` | `Consent_WA_Marketing` |

- The invitation route captures **no** promotional choice, and a promotional flag injected
  by a client is **refused server-side** rather than trusted.
- Promotional email and WhatsApp are independent, voluntary and unticked by default.
  Declining either never blocks an enquiry or an invitation request.
- Provenance is fixed server-side from the resolved form identity, never from a
  client-supplied URL or source claim.

### Interests (brief §5)
Seven voluntary topics — the contract's I3DC set — offered as optional, unticked
checkboxes inside the existing optional block on `/discuss-a-case/` only. Keys cross the
wire; the server resolves controlled labels. No new question is added to the required path.

## 3. Changed files

| File | Change |
|---|---|
| `src/lib/enquiry/types.ts` | per-surface `CONSENT_SOURCES` / `CONSENT_WORDING_VERSIONS`; legacy values renamed `LEGACY_*` and retained; reply permissions; `PROFESSIONAL_INTERESTS` |
| `src/lib/enquiry/validate.ts` | server-fixed provenance from formType; purpose-separated permissions; promotional capture refused on the invitation route; controlled interests |
| `src/lib/zoho/mapping.ts` | channel booleans written **only as grants**; invitation route writes no promotional field; Description records reply permissions, non-capture and interests |
| `src/components/sections/ContactForm.tsx` | `method="post"`; synchronous submit guard; interests UI + payload |
| `src/components/sections/PortalInterestForm.tsx` | `method="post"`; synchronous submit guard; reply permissions replace promotional fields; states that no mailing list is joined |
| `tests/grev06b-consent-provenance.test.ts` | **new** — 28 regression tests |
| `tests/browser/grev06b-forms.mjs` | **new** — 29 browser checks incl. the counterfactual |
| `tests/{consent,zoho-mapping,meta-intake,meta-lead-scope,portal-qualification,portal-routing}.test.ts` | updated to the new contract; one test that asserted the defect is inverted into proof of the fix |
| `package.json` | `test:browser` runs the new suite |

Not touched: any Meta module, `next.config.ts`, SEO/metadata, structured data, routing,
CRM layout, business-unit classification, UTM/attribution capture, duplicate handling,
acknowledgement, or Case Portal operations.

## 4. CRM interface compatibility — MKT-05 coordination

Verified against live Leads metadata before writing: `Consent_Source` is **text(255)** and
`Consent_Wording_Version` is **text(120)**, neither a picklist, so the new values cannot be
rejected on create. `Source_Website` is a **picklist set by V2 ingress and "not
operator-editable"** — the website does not write it and still must not.

Two items need MKT-05 before any promotional use of new consents:

1. **Legacy gate does not match new submissions.** `source_gate.patch` requires
   `Consent_Source == "i3dc-website-form"` **and** `Consent_Wording_Version ==
   "2026-09-22.v3"`. New service consents carry `service` / `i3dc-service-v1`, so they will
   **not** pass that gate. This fails safe — promotion is held, never over-sent — and
   matches the contract's "apply the new versions only to future submissions after separate
   review". The gate's two added checks (`Source_Website`, `Page_Submitted_From`) are
   already satisfied CRM-side. No backfill: historical records keep `LEGACY_*` values.
2. **Omission replaces `false`.** Ungranted channel booleans are now absent from the create
   payload instead of `false`, so a grant made through another surface cannot be revoked
   when a returning person's row is merged onto their canonical record.

**Consumer verification (read-only, `E:/CRM_AGENT_SGE_I3DC`).** Two consumers read these
booleans, both for promotion and both with `is True`:
`scripts/i3dc_email_audience.py:129,152` and `scripts/i3dc_nurture_planner.py:136,142`.
A grep for `== False` / `is False` / `!=` against all three fields returns **nothing**, so
no consumer treats absence as a negative: an omitted field reads as `None`, `is True`
rejects it, and promotion is held rather than mis-sent. `i3dc_nurture_planner.py` also
requires `Consent_Source`, `Consent_Wording_Version` and `Consent_Captured_At` to all be
present — this build still writes all three.

**The contract's rollout-stop condition is cleared.** It requires stopping if any Portal
consumer needs either old marketing field to send a *requested reply*. No consumer does:
both read them only for promotional selection, so no reply path depends on them and no
reply decision needs rebinding before the rename.

## 5. Persistence gap returned for separate review (contract §4)

A person may hold several topics across several channels. The CRM has **no field that can
store that many-to-many history** — `Service_Interest` and `Workflow_Interest` are
single-value picklists, and writing an interest into them would both overwrite derived
service intent and risk an off-picklist create failure. Interests are therefore recorded as
Description evidence only, and no new field or workflow is proposed. Durable storage,
readback, scope removal and propagation remain unproven, so classification only.

## 6. Rollback

Either route preserves `META_TRACKING_ENABLED=false`, because this change contains no
environment, Meta or tracking modification whatsoever:

1. **Vercel Instant Rollback** to `dpl_4W6jKafgyL82NFF9creFTnB4zBJY` (commit `f4e1eaa`), or
2. `git revert` the release commit on the production branch and redeploy.

Reverting restores the previous provenance and the unconditional `false` writes. It also
restores both defects (URL exposure before hydration, duplicate records on rapid clicks),
so prefer a forward fix. Per the contract, ambiguous Portal marketing stays excluded even
on rollback: records created while this build was live carry `portal-invite` provenance and
no promotional grant, and must not be reinterpreted as consent.

## 7. Release preconditions

- [ ] MKT-05 CRM compatibility certification (§4 items 1 and 2)
- [ ] Controller release approval
- [ ] No synthetic live production enquiry without separate authorization
- [ ] Confirm `META_TRACKING_ENABLED=false` is still set at deploy time
