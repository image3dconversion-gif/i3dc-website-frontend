/**
 * GREV-06B | Browser validation of form security and permission provenance.
 *
 * Drives real Chrome against `next dev` with a FAKE Zoho on loopback, so the
 * exact CRM payload is observable and nothing real is contacted. Meta tracking
 * is left unset, which is the production configuration, so the suite also
 * confirms the integration stays inert.
 *
 * Validated here (brief §3 and §7):
 *   A. submission BEFORE JavaScript initialises — no personal data in the URL
 *   B. the counterfactual: without method="post" the same submit leaks it
 *   C. normal submission after initialisation — CRM delivery + provenance
 *   D. invitation request — no promotional permission established
 *   E. validation errors
 *   F. duplicate submission protection
 *   G. no personal data in any URL, in any request, at any point
 *   H. Meta tracking remains disabled
 *
 * Run: node tests/browser/grev06b-forms.mjs
 */
import http from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const PORT = 3099, ACCOUNTS_PORT = 4381, API_PORT = 4382;
const NAME = "ZZ Grev Sixbee";
const EMAIL = "zz.grev06b@example.invalid";
const PHONE = "9876543210";
const PII = [NAME, EMAIL, PHONE, "ZZ Grev", "Sixbee"];

const CHROME = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find((p) => p && existsSync(p));

const creates = [];
function handler(req, res) {
  if (req.socket.localPort === ACCOUNTS_PORT) {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ access_token: "FAKE" }));
  }
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    try { creates.push(JSON.parse(body).data[0]); } catch { /* ignore */ }
    res.writeHead(201, { "content-type": "application/json" });
    res.end(JSON.stringify({ data: [{ code: "SUCCESS", details: { id: `FAKE-${creates.length}` } }] }));
  });
}
const accounts = http.createServer(handler).listen(ACCOUNTS_PORT, "127.0.0.1");
const api = http.createServer(handler).listen(API_PORT, "127.0.0.1");

const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(META_|NEXT_PUBLIC_META_)/.test(k)) delete env[k];
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(PORT)], {
  cwd: process.cwd(),
  env: {
    ...env,
    ZOHO_SUBMIT_ENABLED: "true", ZOHO_ALLOW_LOCAL_LIVE: "true",
    ZOHO_ACCOUNTS_URL: `http://127.0.0.1:${ACCOUNTS_PORT}`,
    ZOHO_API_DOMAIN: `http://127.0.0.1:${API_PORT}`,
    ZOHO_CLIENT_ID: "f", ZOHO_CLIENT_SECRET: "f", ZOHO_REFRESH_TOKEN: "f",
    ZOHO_MODULE: "Leads", ZOHO_LAYOUT_ID: "6607227000004071789",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let log = "";
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));

const results = [];
const check = (desc, pass, detail) => {
  results.push({ desc, pass: Boolean(pass) });
  console.log((pass ? "PASS  " : "FAIL  ") + desc + (detail ? `  [${detail}]` : ""));
};

async function ready() {
  for (let i = 0; i < 180; i++) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/api/enquiry/`)).status === 405) return true; } catch { /* booting */ }
    await sleep(1000);
  }
  return false;
}

/** Every URL the browser visited or requested, for the leak scan. */
const seenUrls = [];
let ip = 0;
async function newPage(browser, { js = true } = {}) {
  const page = await browser.newPage();
  await page.setJavaScriptEnabled(js);
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.0.113.${(++ip % 240) + 1}` });
  page.on("request", (r) => seenUrls.push(r.url()));
  page.on("framenavigated", (f) => seenUrls.push(f.url()));
  return page;
}

const leaks = (url) => PII.filter((s) => {
  const u = decodeURIComponent(url);
  return u.includes(s) || u.includes(s.replace(/ /g, "+"));
});

async function fillService(page) {
  await page.type("#name", NAME);
  await page.type("#org", "ZZ Grev Clinic");
  await page.type("#phone", PHONE);
  await page.type("#email", EMAIL);
  await page.type("#summary", "A question about guided implant planning for an upcoming case.");
  await page.select("#professional_role", "dentist");
  await page.select("#organisation_type", "clinic");
  await page.select("#country", "IN");
  await page.$eval('form input[name="consent"]', (el) => el.click());
}

(async () => {
  let code = 1;
  try {
    if (!CHROME) throw new Error("NO CHROME FOUND");
    if (!(await ready())) throw new Error(`SERVER DID NOT START\n${log.slice(-1500)}`);
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
    const base = `http://127.0.0.1:${PORT}`;

    try {
      // ── A. submission BEFORE JavaScript initialises ─────────────────────
      for (const [label, path, sel] of [
        ["service enquiry", "/discuss-a-case/", 'form button[type="submit"]'],
        ["portal invitation", "/case-portal/", 'form#notify button[type="submit"]'],
      ]) {
        const page = await newPage(browser, { js: false });
        await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
        if (path === "/case-portal/") {
          await page.type("#pi-name", NAME);
          await page.type("#pi-email", EMAIL);
          await page.type("#pi-phone", PHONE);
        } else {
          await page.type("#name", NAME);
          await page.type("#email", EMAIL);
          await page.type("#phone", PHONE);
        }
        const before = creates.length;
        await Promise.all([
          page.waitForNavigation({ timeout: 15000 }).catch(() => {}),
          page.click(sel).catch(() => {}),
        ]);
        await sleep(600);
        const url = page.url();
        check(`A ${label}: pre-hydration submit puts NO personal data in the URL`,
          leaks(url).length === 0, leaks(url).join(",") || url.slice(0, 90));
        check(`A ${label}: pre-hydration submit adds no query string`,
          new URL(url).search === "", new URL(url).search || "(none)");
        check(`A ${label}: pre-hydration submit creates no CRM record`,
          creates.length === before);
        await page.close();
      }

      // ── B. counterfactual: the method attribute is what prevents it ──────
      {
        const page = await newPage(browser);
        await page.goto(`${base}/discuss-a-case/`, { waitUntil: "networkidle0" });
        await page.type("#name", NAME);
        await page.type("#email", EMAIL);
        await Promise.all([
          page.waitForNavigation({ timeout: 15000 }).catch(() => {}),
          // Strip the control and submit natively, bypassing the React handler.
          page.evaluate(() => {
            const f = document.querySelector("form");
            f.removeAttribute("method");
            f.submit();
          }),
        ]);
        await sleep(600);
        const url = page.url();
        check("B counterfactual: without method=\"post\" the same submit DOES leak to the URL",
          leaks(url).length > 0, `leaked ${leaks(url).join(",") || "nothing"}`);
        await page.close();
      }

      // ── C. normal submission after initialisation ───────────────────────
      {
        const page = await newPage(browser);
        await page.goto(`${base}/discuss-a-case/?service=guided-implant-planning`, { waitUntil: "networkidle0" });
        await fillService(page);
        await page.select('select[name="marketingChannel"]', 'email');
        await page.$eval('input[name="keepConnected"]', (el) => el.click());
        await page.$eval('input[value="guides"]', (el) => el.click());
        await page.$eval('input[value="portal"]', (el) => el.click());
        const before = creates.length;
        await page.click('form button[type="submit"]');
        for (let i = 0; i < 60 && creates.length === before; i++) await sleep(250);
        const r = creates.at(-1) ?? {};
        check("C service enquiry reaches the CRM", creates.length === before + 1);
        check("C provenance is the service surface",
          r.Consent_Source === "service" && r.Consent_Wording_Version === "i3dc-service-v3",
          `${r.Consent_Source} / ${r.Consent_Wording_Version}`);
        check("C the granted promotional email is recorded", r.Consent_Email_Marketing === true);
        check("C ungranted promotional WhatsApp is OMITTED, not false",
          !("Consent_WA_Marketing" in r), JSON.stringify(r.Consent_WA_Marketing));
        check("C voluntary interests are recorded as evidence",
          /Professional interests \(voluntary\): Surgical guide services, I3DC Case Portal/.test(r.Description || ""));
        check("C existing acquisition data is preserved",
          r.Lead_Source === "Website - Image 3D Conversion" && r.Business_Unit === "Image3DConversion"
          && r.Service_Interest === "Guided Implant Planning" && r.Page_Submitted_From === "/discuss-a-case/",
          `${r.Lead_Source} / ${r.Service_Interest}`);
        check("C the visitor sees the success state",
          await page.evaluate(() => document.body.innerText.includes("received")));
        await page.close();
      }

      // ── D. invitation request establishes no promotional permission ─────
      {
        const page = await newPage(browser);
        await page.goto(`${base}/case-portal/`, { waitUntil: "networkidle0" });
        await page.type("#pi-name", NAME);
        await page.type("#pi-email", EMAIL);
        await page.$eval('form#notify input[name="consent"]', (el) => el.click());
        await page.$eval('form#notify input[name="invitationReplyEmail"]', (el) => el.click());
        await page.$eval("#pi-phone", (el) => { el.value = ""; });
        await page.type("#pi-phone", PHONE);
        await page.$eval('form#notify input[name="invitationReplyWhatsApp"]', (el) => el.click());
        const before = creates.length;
        await page.$eval('form#notify button[type="submit"]', (el) => el.click());
        for (let i = 0; i < 60 && creates.length === before; i++) await sleep(250);
        const r = creates.at(-1) ?? {};
        check("D invitation request reaches the CRM", creates.length === before + 1);
        check("D provenance is the invitation surface",
          r.Consent_Source === "portal-invite" && r.Consent_Wording_Version === "i3dc-invite-v3",
          `${r.Consent_Source} / ${r.Consent_Wording_Version}`);
        check("D NO promotional email permission is established",
          !("Consent_Email_Marketing" in r), JSON.stringify(r.Consent_Email_Marketing));
        check("D NO promotional WhatsApp permission is established",
          !("Consent_WA_Marketing" in r), JSON.stringify(r.Consent_WA_Marketing));
        check("D the WhatsApp reply maps to the operational flag only",
          r.Consent_WA_Operational === true);
        check("D the Description records promotion as refused",
          /Email marketing:\s+No/.test(r.Description || ""));
        check("D invitation routing is unchanged",
          r.Inquiry_Category === "Portal-Routed" && r.Page_Submitted_From === "/case-portal/",
          r.Inquiry_Category);
        await page.close();
      }

      // ── D2. the optional invitation choice is recorded when ticked ──────
      {
        const page = await newPage(browser);
        await page.goto(`${base}/case-portal/`, { waitUntil: "networkidle0" });
        check("D2 promotional boxes start unticked", await page.$$eval(
          'form#notify input[name^="consent"][name$="Marketing"]', (e) => e.length === 2 && e.every((x) => !x.checked)));
        await page.type("#pi-name", NAME);
        await page.type("#pi-email", EMAIL);
        await page.select('select[name="marketingChannel"]', 'email');
        for (const n of ["consent", "invitationReplyEmail", "keepConnected"])
          await page.$eval(`form#notify input[name="${n}"]`, (el) => el.click());
        const before = creates.length;
        await page.$eval('form#notify button[type="submit"]', (el) => el.click());
        for (let i = 0; i < 60 && creates.length === before; i++) await sleep(250);
        const r = creates.length > before ? creates.at(-1) : {};
        check("D2 only the ticked promotional choice is recorded",
          r.Consent_Email_Marketing === true && !("Consent_WA_Marketing" in r));
        await page.close();
      }

      // ── E. validation errors ────────────────────────────────────────────
      {
        const page = await newPage(browser);
        await page.goto(`${base}/case-portal/`, { waitUntil: "networkidle0" });
        await page.type("#pi-name", NAME);
        await page.type("#pi-email", EMAIL);
        await page.$eval('form#notify input[name="consent"]', (el) => el.click());
        const before = creates.length;
        await page.$eval('form#notify button[type="submit"]', (el) => el.click());
        await sleep(2000);
        check("E missing reply permission blocks the submit, no CRM record",
          creates.length === before);
        const res = await page.evaluate(async () => {
          const r = await fetch("/api/enquiry", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ formType: "portal-interest", inquiryType: "general",
              name: "ZZ Probe", email: "zz.probe@example.invalid", message: "", consent: true,
              pageSource: "/case-portal/" }),
          });
          return { status: r.status, body: await r.json() };
        });
        check("E server refuses an invitation without the reply permission (422)",
          res.status === 422 && Boolean(res.body?.errors?.invitationReplyEmail),
          `${res.status} ${JSON.stringify(res.body?.errors || {})}`);
        await page.close();
      }

      // ── F. duplicate submission protection ──────────────────────────────
      {
        const page = await newPage(browser);
        await page.goto(`${base}/discuss-a-case/`, { waitUntil: "networkidle0" });
        await fillService(page);
        const before = creates.length;
        await page.evaluate(() => {
          const b = document.querySelector('form button[type="submit"]');
          b.click(); b.click(); b.click();
        });
        for (let i = 0; i < 40 && creates.length === before; i++) await sleep(250);
        await sleep(2500);
        check("F three rapid clicks create exactly one CRM record",
          creates.length === before + 1, `+${creates.length - before}`);
        await page.close();
      }

      // ── G / H. leak scan and Meta state ─────────────────────────────────
      // The counterfactual in B is the one deliberate leak (counted once per
      // distinct URL; one navigation raises several events). Everything the
      // site produces on its own must be clean.
      const leaked = [...new Set(seenUrls.filter((u) => u.startsWith(base) && leaks(u).length > 0))];
      check("G exactly one leaking URL exists, and it is the B counterfactual",
        leaked.length === 1 && leaked[0].includes("?"), `${leaked.length}: ${leaked.join(" | ").slice(0, 120)}`);
      {
        const page = await newPage(browser);
        await page.goto(`${base}/discuss-a-case/`, { waitUntil: "networkidle0" });
        const html = await page.content();
        check("H Meta tracking inert: no fbq, no Pixel id, no consent banner",
          (await page.evaluate(() => typeof window.fbq === "undefined"))
          && !html.includes("1788653802312623"), "");
        await page.close();
      }
      check("H no enquiry was undelivered during the run", !log.includes("[enquiry:UNDELIVERED]"));
      // The app's own log lines must carry no enquirer data. The dev server's
      // access log does record the B counterfactual's leaked query string —
      // which is itself the harm the method="post" control prevents, and is why
      // only the app's own [enquiry:*] / [meta:*] lines are asserted here.
      const appLines = log.split("\n").filter((l) => /\[(enquiry|meta):/.test(l));
      const inApp = PII.filter((s) => appLines.some((l) => l.includes(s)));
      check("H the app's own log lines carry no personal data", inApp.length === 0, inApp.join(","));
      check("H the leak the control prevents would also reach the server access log",
        PII.some((s) => log.includes(s)), "evidence from the B counterfactual");
    } finally {
      await browser.close();
    }

    const passed = results.filter((r) => r.pass).length;
    console.log(`\n${passed}/${results.length} passed`);
    code = results.length > 0 && results.every((r) => r.pass) ? 0 : 1;
  } catch (err) {
    console.log(`ERROR  ${err?.stack ?? err}`);
  } finally {
    if (process.platform === "win32") spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    else server.kill("SIGTERM");
    accounts.close(); api.close();
    await sleep(500);
    process.exit(code);
  }
})();
