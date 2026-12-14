# I3DC Privacy Notice — Instant Form acquisition wording (release package)

**Status:** HELD, READY TO PUBLISH ON APPROVAL. Prepared and validated at revision 3 of
the agreed wording (22 Dec 2026). The only remaining hard gate is the Founder's approval
of the text, which has not been given. Field disclosure was re-checked against MKT-06's
form list on 22 Dec and MKT-06 confirms the five questions and contact fields are
unchanged from the 15 Dec release sheet.
**Branch:** `release/i3dc-privacy-instant-form`
**Baseline:** `d023e88` — the GREV-06B form correction, deployed to production on
14 Dec 2026. This branch is rebased onto it, so publishing it cannot reverse that
release.
**Authority:** Founder-approved privacy notice release, 14 Dec 2026, against the
revision 2 acknowledgement in
`E:/MARKETING_CONTROL_2026/MKT08_OPS/REQUESTS/MKT04_I3DC_INSTANT_FORM_PRIVACY_REQUEST_2026-12-14.md`

## 1. Why this change exists

A Meta Instant Form must link to a privacy policy, and `/privacy/` is the natural
target. Before this change the notice scoped itself in section 1 to "information
collected through this public website and in the course of providing our digital dental
workflow services". A form completed on Facebook or Instagram is neither, so the notice
an Instant Form would point at disclaimed the exact processing it was pointing at. That
scope defect, not the absence of a paragraph, is the reason this release exists.

## 2. Changed files

| File | Change |
|---|---|
| `src/app/privacy/page.tsx` | sections 1, 2, 4, 5, 8 and the revision date |
| `docs/handoff/I3DC_PRIVACY_INSTANT_FORM_RELEASE.md` | this document |

`git diff --name-only d023e88` lists those two and nothing else. No form, CRM,
consent-contract, Meta, layout, sitemap, robots, canonical or JSON-LD file appears in
the diff, so the deployed form correction is untouched.

## 3. What changed, against the approved scope

| Approved item | Where | Effect |
|---|---|---|
| Information acquired through third-party professional enquiry forms | §2, new final paragraph | names the Facebook/Instagram route and what it asks |
| Purpose and scope of processing | §1 scope sentence; §2 purpose; §8 consent basis | the notice now covers the route, states the purpose, and says which form the consent was given on |
| Meta as an acquisition information source | §5, new sentence | separates Meta-as-source from the processors who act on our behalf |
| Professional business contact and qualifying information | §2 field list | name, clinic, city, contact details, professional role, practice type, approximate implant case volume, support needed, timing |
| Prohibition on patient or clinical information in advertising forms | §2 final instruction; §4 heading and opening | §4 no longer excludes a Meta form, so the instruction has a section standing behind it |
| Advertising source identifiers | REMOVED | see section 4 |

Section 3 ("How we use information") needed no edit: it speaks of "enquiry information"
generically, so widening section 1 brings the Meta route inside it with no new wording.

### Final text, section 2 (revision 3)

> If you complete an Image3DConversion enquiry form on Facebook or Instagram, you give
> your answers to Meta, and Meta makes them available to us. These are your name,
> clinic, city, work email, mobile/WhatsApp number, professional role, practice type,
> approximate monthly full-arch case volume, the type of support you need and when you
> need it. We store these in our customer-relationship system and use them to respond to
> your enquiry. Please do not include patient-identifying information or clinical details
> in those forms. Meta collects this information in the first instance and handles it
> under its own terms, not on our behalf. This is separate from the advertising
> measurement described in section 6, which applies only to this website.

Revision 3 made three changes to MKT-06's reconciled text of 15 Dec. "Implant" became
"monthly full-arch", because the form asks for monthly full-arch cases and the earlier
phrase disclosed something both wider and vaguer. "Contact details" became "work email,
mobile/WhatsApp number", matching the enumeration two paragraphs above it in the same
section. And the variant B pronoun was restored: the release sheet removed the
form/advertisement sentence but reinstated "all of this … use it", which has no referent
once that sentence is gone.

All five edits in this branch were verified character-for-character against the final
text recorded in the acknowledgement block of
`E:/MARKETING_CONTROL_2026/MKT08_OPS/REQUESTS/MKT04_I3DC_INSTANT_FORM_PRIVACY_REQUEST_2026-12-14.md`.

### Section 6 preserved
Section 6 ("Advertising measurement") is **byte-identical to the baseline**. It is
written conditionally ("Where advertising measurement is switched on…"), so it remains
truthful while tracking is off, and an Instant Form sends nothing to Meta from this
website. The `id="measurement"` anchor is present in the built HTML, so the footer
"Measurement preferences" link (`MeasurementConsent.tsx:51` → `/privacy/#measurement`)
resolves whenever measurement is switched on. No `META_TRACKING_ENABLED` or other
environment value is touched by this branch.

## 4. Attribution statement — REMOVED (resolved)

The earlier draft contained:

> We also record which form and advertisement your enquiry came from, so we can
> understand how you found us.

MKT-05 has confirmed that I3DC Instant Form attribution persistence **remains
unverified**. On the Founder's instruction the statement has been removed and the
prepared alternative wording applied, in two edits inside the section 2 paragraph:

1. the sentence deleted;
2. `We store all of this … use it` → `We store these … use them`, because the ad source
   was the only thing in that paragraph the person does not themselves give us.

Corroborating evidence from the website side: the unit suite asserts "no Meta
campaign/adset/ad id logic is introduced in this step", and the site writes only `UTM_*`
and `Meta_FBCLID`, both derived from an arriving URL that an Instant Form does not have.
Nothing in the notice now asserts retention of information whose retention is
unverified.

## 5. REMAINING BLOCKERS — final form fields, and the CRM destination

The Founder requires the disclosed qualifying fields to be verified against MKT-06's
final approved Instant Form. **That form does not exist.**

Evidence, from MKT-06's own
`E:\WEBSITE_MARKETING_INFRASTRUCTURE_2026\13_I3DC_META\I3DC_INSTANT_FORM_PILOT_BLOCKERS_2026-12-14.md`
of 14 Dec 2026:

- activation blocker 2, open: "No approved form text and ad copy for this offer",
  clearing only when MKT-02 approves;
- activation blocker 1, open: the form library, Lead Ads terms and Instant Form option
  have not been seen for the I3DC Page at all;
- activation blocker 7, open: the pilot and its cap are not approved;
- the question list is published under the heading "Proposed pilot configuration (not
  approved, not built)".

The proposed questions are "Role; practice type; implant cases a month; support needed;
timing; name, clinic, city, mobile, work email", which match the disclosed list field
for field. That is encouraging but it is a proposal, not an approved form, and a
proposal is not a basis for publishing a disclosure. Per the Founder's instruction —
"If final form fields remain unavailable, hold only the privacy release" — this release
is held and the form correction was not delayed.

MKT-06 confirmed on 14 Dec at 21:47 IST that no form has been built and no approval
exists in its session or the controller records, and that it has not seen the Page's form
library, so it cannot vouch for older forms there. It will send the exact field list once
the form is approved. For reference only, its proposed order is professional role;
practice type; implant cases per month; support needed; when support is needed; then
name, clinic, city, mobile/WhatsApp, work email, which matches the disclosed list in both
directions, with mobile/WhatsApp and work email covered by "contact details". It may
change at approval.

### Second precondition: the customer-relationship system destination

Raised by MKT-06, 14 Dec. The paragraph says "We store these in our customer-relationship
system and use them to respond to your enquiry." No I3DC LeadChain mapping and no
approved manual route exist yet (activation blocker 4, open; MKT-05 request item 1
unanswered), so the destination depends on the intake decision, not only on the field
list.

This is recorded as a release precondition rather than a wording change, for three
reasons. It belongs to the same class as the field list and resolves at the same moment.
Re-wording now would mean guessing a second variant before the intake decision is known.
And in every scenario where the form is actually live the sentence is true as a
precondition of the pilot existing: activation blocker 4 gates the pilot on a mapping or
a named manual route, and the pilot's own stop condition is "any lead missing from CRM
after 1 working day", so a live Instant Form with no CRM destination is not a state the
pilot can run in.

The residual case worth checking at approval is manual entry from Meta's Leads Centre.
There the data sits with Meta until someone retrieves it, and the sentence should be read
against whatever the approved route actually is. The notice already tells the reader that
Meta collects the information first and makes it available to us, so the sequence is not
misleading, but confirm the sentence names the real destination before publishing.

**To release:** obtain the approved form's field list from MKT-06 and check it both ways
(no disclosed field the form does not ask, no asked field left undisclosed); confirm the
approved intake route and that the customer-relationship sentence names it correctly;
amend the wording if either differs; re-run the checks in section 6; rebase onto the
then-current production tip; and obtain Controller release approval.

## 6. Validation evidence

All run in this worktree, on this branch, with real exit codes, after the rebase onto
`d023e88` and after variant B was applied.

| Check | Result |
|---|---|
| `npx tsc --noEmit` | see release record |
| `npm test` | see release record |
| `npm run build` | see release record |
| `npm run test:bundle` (Meta bundle audit) | see release record |

Built-output assertions on `.next/server/app/privacy.html` are listed in the release
record filed with MKT-08.

## 7. Purpose limitation (for the Controller's attention)

Practice type and approximate implant case volume are commercial qualifying
information. The paragraph commits to using it to respond to the enquiry. Using it to
segment people for promotional contact would go beyond what this wording discloses and,
per GREV-06B, would need its own permission. No promotional language appears anywhere
in this change. If the Instant Form carries a marketing opt-in, that is a further
paragraph and a separate consent record, outside this release.

## 8. Rollback

Nothing to roll back: this release is not deployed. If it is later published:

| Situation | Action |
|---|---|
| Revert the content after deployment | Vercel Instant Rollback to the deployment serving `d023e88` |
| Revert the source | `git revert` this branch's commit |

Both preserve `META_TRACKING_ENABLED=false`: the change contains no environment, Meta or
tracking modification, so a rollback has nothing to re-enable. Because this branch is
rebased onto `d023e88`, reverting it leaves the deployed form correction in place — a
rollback of the privacy wording does not reverse the form security, permission
separation or consent versioning. Do not roll back past `d023e88` to undo privacy
wording.

Rolling back also restores the narrow section 1, which is the defect this release
exists to fix, so once an Instant Form points at `/privacy/` prefer a forward fix.

## 9. Explicitly unchanged

Section 6 and the measurement anchor; `META_TRACKING_ENABLED=false`; all Meta source
modules; SEO metadata, canonicals, sitemap, robots and structured data; every form, the
enquiry pipeline, CRM mapping and consent contract as deployed in `d023e88`; the Case
Portal. No paid advertising, Meta, CRM or subscription change. ADDITIONAL_COST = ₹0.
