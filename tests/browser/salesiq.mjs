/**
 * Browser proof of the SalesIQ launcher. NOTHING REACHES ZOHO: requests to the
 * widget host are answered with a local stub, or aborted, and every other
 * non-local request is refused.
 *
 * Run: npm run test:browser:chat   (builds first; needs the `.next` directory to itself)
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import puppeteer from "puppeteer-core";

const PORT = 3094;
const BASE = `http://127.0.0.1:${PORT}`;
const SRC = "https://salesiq.zohopublic.com/widget?wc=siqfaketestcode0123456789";
const SHOTS = process.env.SHOTS_DIR;
const CHROME = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find((p) => existsSync(p));

/** Records the calls the page makes, then reports ready like the real library. */
const STUB = `(function(){var s=window.$zoho.salesiq;var c=window.__siq=[];
var log=function(n){return function(v){c.push([n,v])}};
s.tracking={on:log("tracking.on"),off:log("tracking.off")};
s.visitor={info:log("visitor.info"),customaction:log("customaction")};
s.floatwindow={visible:log("floatwindow")};
var w=document.createElement("div");w.innerHTML='<div id="zsiq_float" style="position:fixed;right:15px;bottom:15px;width:44px;height:44px;z-index:99999"></div>';document.body.appendChild(w);
s.floatbutton={visible:function(v){c.push(["floatbutton",v]);w.firstChild.style.display=v==="hide"?"none":"block"}};s.privacy={updateCookieConsent:log("cookies")};s.reset=log("reset");
s.ready();s.afterReady&&s.afterReady();})();`;

let failed = 0;
const check = (desc, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${desc}${detail ? `  [${detail}]` : ""}`);
};

const inherited = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !/^(META_|NEXT_PUBLIC_META_|ZOHO_|SALESIQ_)/.test(k)),
);
// Meta on as well, so the launcher is tested against the consent banner.
const env = {
  ...inherited,
  SALESIQ_ENABLED: "true",
  SALESIQ_WIDGET_SRC: SRC,
  META_TRACKING_ENABLED: "true",
  META_ALLOW_LOCAL_TRACKING: "true",
  NEXT_PUBLIC_META_PIXEL_ID: "1788653802312623",
};
// A production build, so pages behave as they will when deployed. SKIP_BUILD=1 reuses it.
const next = "node_modules/next/dist/bin/next";
if (!process.env.SKIP_BUILD && spawnSync(process.execPath, [next, "build"], { env, stdio: "inherit" }).status !== 0) {
  console.log("FAIL  build");
  process.exit(1);
}
const server = spawn(process.execPath, [next, "start", "-p", String(PORT)], { env, stdio: "ignore" });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });

const launcher = 'aside button[aria-label="Ask about services or Portal access"]';
const consentButton = 'section[aria-label="Advertising measurement choice"] button:last-of-type';

async function open(path, { mobile = false, mode = "stub" } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const seen = { zoho: 0, meta: 0, enquiry: 0 };
  await page.setViewport(mobile ? { width: 375, height: 812, isMobile: true, hasTouch: true } : { width: 1366, height: 850 });
  await page.setRequestInterception(true);
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/enquiry")) seen.enquiry++;
    if (u.hostname === "127.0.0.1" || !u.protocol.startsWith("http")) return r.continue();
    if (/facebook/.test(u.hostname)) seen.meta++;
    if (u.hostname === "salesiq.zohopublic.com") {
      seen.zoho++;
      if (mode === "stub") return r.respond({ contentType: "text/javascript", body: STUB });
    }
    return r.abort();
  });
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForSelector(launcher);
  return { page, seen };
}

async function shot(page, name) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** True when the element, not something drawn over it, receives a click at its centre. */
const topmost = (page, sel) =>
  page.$eval(sel, (el) => {
    const b = el.getBoundingClientRect();
    const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return el === hit || el.contains(hit);
  });

const calls = (page) => page.evaluate(() => window.__siq ?? []);
const clickText = (page, text) =>
  page.evaluate((t) => [...document.querySelectorAll("#i3dc-chat button")].find((x) => x.textContent === t).click(), text);
const jump = (page, top) => page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);

/** No answer yet: our greeting, then a chat with tracking off. */
async function undecidedVisitor() {
  const { page, seen } = await open("/full-arch-stackable-workflow/");
  await page.waitForSelector(consentButton);
  check("the consent controls stay on top of the launcher", await topmost(page, consentButton));
  await page.click(consentButton);
  const subnav = 'nav[aria-label="On this page"]';
  await jump(page, 2500);
  check("the section menu still sits above page content when stuck", await topmost(page, `${subnav} a`));
  await jump(page, 0);
  await page.waitForFunction(() => /full-arch case/.test(document.querySelector("#i3dc-chat")?.textContent ?? ""), { timeout: 30000 });
  check("a page-aware greeting and the visit question appear", /which pages you visit/.test(await page.$eval("#i3dc-chat", (e) => e.textContent)));
  check("no request to Zoho without permission or a click", seen.zoho === 0, String(seen.zoho));
  await shot(page, "desktop-greeting");

  await clickText(page, "Start a chat");
  await page.waitForFunction(() => window.__siq?.some((c) => c[0] === "floatwindow"));
  const log = await calls(page);
  check(
    "a chat without permission runs with tracking off throughout",
    log[0][0] === "tracking.off" && !log.some((c) => ["tracking.on", "cookies", "customaction"].includes(c[0])),
    log.map((c) => c[0]).join(","),
  );
  check("service interest is passed", log.find((c) => c[0] === "visitor.info")?.[1].Service_Interest === "Full-Arch/Stackable Guide");
  await page.waitForFunction((s) => !document.querySelector(s), {}, launcher);
  check("our launcher steps aside once SalesIQ is ready", true);
  check("undecided visitor: no Meta request, no enquiry submission", seen.meta === 0 && seen.enquiry === 0);
}

/** Permission given: site-wide loading with tracking, across pages and visits, until withdrawn. */
async function allowedVisitor() {
  const { page, seen } = await open("/full-arch-stackable-workflow/");
  await page.waitForSelector(consentButton);
  await page.click(consentButton);
  await page.waitForFunction(() => /which pages/.test(document.querySelector("#i3dc-chat")?.textContent ?? ""), { timeout: 30000 });
  await clickText(page, "Yes, allow");
  await page.waitForFunction(() => window.__siq?.some((c) => c[0] === "customaction"));
  let log = await calls(page);
  check(
    "allowing loads SalesIQ with tracking on, without forcing the window open",
    log[0][0] === "tracking.on" && !log.some((c) => c[0] === "floatwindow" || c[0] === "tracking.off"),
    log.map((c) => c[0]).join(","),
  );
  check("service interest is recorded as behaviour", log.some((c) => c[1] === "Interest: Full-Arch / Stackable"));

  await page.evaluate(() => document.querySelector('footer a[href="/about/"]').click());
  await page.waitForFunction(() => window.__siq?.some((c) => c[1]?.Page_Submitted_From === "/about/"), { timeout: 20000 });
  check("client-side navigation updates the page and loads no second script", seen.zoho === 1 && (await page.$$("#zsiqscript")).length === 1);

  await page.goto(`${BASE}/case-portal/`, { waitUntil: "load" });
  await page.waitForFunction(() => window.__siq?.some((c) => c[1] === "Interest: Case Portal"));
  check("a later page view loads it again without asking, tracking on", (await calls(page))[0][0] === "tracking.on");

  await page.evaluate(() => [...document.querySelectorAll("footer button")].find((x) => x.textContent === "Chat preferences").click());
  await page.waitForSelector("#i3dc-chat");
  await clickText(page, "No thanks");
  await page.waitForFunction(() => window.__siq?.some((c) => c[0] === "reset"));
  log = await calls(page);
  check("withdrawing stops tracking, then clears it", log.findIndex((c) => c[0] === "tracking.off") < log.findIndex((c) => c[0] === "reset"));
  const before = seen.zoho;
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector(launcher);
  await sleep(1500);
  check("after withdrawal nothing loads until the visitor asks", seen.zoho === before);
  check("the visit answer never switches on Meta", seen.meta === 0 && seen.enquiry === 0);
}

async function blockedOnMobile() {
  const { page } = await open("/case-portal/", { mobile: true, mode: "abort" });
  await page.waitForSelector(consentButton);
  await page.click(consentButton);
  const box = await page.$eval(launcher, (el) => {
    const r = el.getBoundingClientRect();
    return { w: r.width, h: r.height, right: innerWidth - r.right, fits: document.documentElement.scrollWidth <= innerWidth };
  });
  check("mobile: 44px+ target, inside the viewport, no sideways scroll", box.fits && box.w >= 44 && box.h >= 44 && box.right >= 0, JSON.stringify(box));
  await page.click('button[aria-label="Open menu"]');
  const portalLink = '#mobile-nav-panel a[href^="https://portal.image3dconversion.com"]';
  await page.waitForSelector(portalLink);
  await page.$eval(portalLink, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  check("mobile: the Portal sign-in in the menu is not covered", await topmost(page, portalLink));
  await page.click('button[aria-label="Close menu"]');

  // Permission given but the widget is blocked: silence until the visitor asks.
  await page.evaluate(() => [...document.querySelectorAll("footer button")].find((x) => x.textContent === "Chat preferences").click());
  await page.waitForSelector("#i3dc-chat .flex button");
  await clickText(page, "Yes, allow");
  await sleep(1500);
  check("a blocked widget shows no uninvited error", !/unavailable/.test(await page.$eval("#i3dc-chat", (e) => e.textContent)));
  await page.$eval(launcher, (el) => el.click());
  await page.waitForFunction(() => /Chat is unavailable/.test(document.body.textContent));
  check(
    "if SalesIQ cannot load, the enquiry form and WhatsApp are offered",
    (await page.$('#i3dc-chat a[href="/discuss-a-case/"]')) !== null && (await page.$('#i3dc-chat a[href^="https://wa.me/"]')) !== null,
  );
  await shot(page, "mobile-fallback");
}

/** Scroll whole pages on a phone: the visible launcher must never lie over a control. */
async function mobileOverlap() {
  const { page } = await open("/discuss-a-case/", { mobile: true });
  await page.waitForSelector(consentButton);
  await page.click(consentButton);
  for (const path of ["/discuss-a-case/", "/case-portal/", "/full-arch-stackable-workflow/"]) {
    if (path !== "/discuss-a-case/") await page.goto(BASE + path, { waitUntil: "load" });
    await sleep(500); // let the page start before measuring it
    const r = await page.evaluate(async (sel) => {
      const frame = () => new Promise((f) => requestAnimationFrame(f));
      const out = { stops: 0, visible: 0, bad: [] };
      sessionStorage.setItem("i3dc.chat.prompted", "1");
      for (let y = 0; y < document.documentElement.scrollHeight - innerHeight; y += 60) {
        window.scrollTo({ top: y, behavior: "instant" });
        await frame(); await frame(); await frame();
        const el = document.querySelector(sel);
        const b = el.getBoundingClientRect();
        out.stops++;
        if (getComputedStyle(el).opacity === "0") continue;
        out.visible++;
        for (const c of document.querySelectorAll("main a, main button, main input:not([type=hidden]), main select, main textarea, footer a, footer button")) {
          for (const q of c.getClientRects()) {
            const w = Math.min(q.right, b.right) - Math.max(q.left, b.left);
            const h = Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top);
            if (w > 12 && h > 12) out.bad.push(`${y}:${c.textContent.trim().slice(0, 20)}`);
          }
        }
      }
      return out;
    }, launcher);
    check(`mobile: launcher never covers a control on ${path}`, r.bad.length === 0 && r.visible > 0, `${r.visible}/${r.stops} stops visible ${r.bad.slice(0, 4).join("; ")}`);
  }
  await shot(page, "mobile-page-end");
  await page.focus(launcher);
  check("a hidden launcher is still reachable by keyboard", await page.$eval(launcher, (el) => document.activeElement === el));

  // The same page once SalesIQ has replaced our launcher with its own button.
  await page.goto(`${BASE}/discuss-a-case/`, { waitUntil: "load" });
  await sleep(500);
  await page.evaluate(() => [...document.querySelectorAll("footer button")].find((x) => x.textContent === "Chat preferences").click());
  await page.waitForSelector("#i3dc-chat .flex button");
  await clickText(page, "Yes, allow");
  await page.waitForSelector("#zsiq_float");
  const n = await page.evaluate(nativeOverlap);
  check("mobile: SalesIQ's own button never covers a control", n.bad.length === 0 && n.visible > 0, `${n.visible}/${n.stops} stops visible ${n.bad.slice(0, 4).join("; ")}`);

  // The homepage animation's pause button once sat under the launcher, which then hid itself.
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForSelector(consentButton);
  await page.click(consentButton);
  await sleep(2500);
  await page.evaluate(() => window.dispatchEvent(new Event("scroll")));
  await sleep(300);
  check("desktop: launcher stays visible at the top of the homepage", await page.$eval(launcher, (el) => getComputedStyle(el).opacity === "1"));
}

async function nativeOverlap() {
  const frame = () => new Promise((f) => requestAnimationFrame(f));
  const out = { stops: 0, visible: 0, bad: [] };
  for (let y = 0; y < document.documentElement.scrollHeight - innerHeight; y += 60) {
    window.scrollTo({ top: y, behavior: "instant" });
    await frame(); await frame(); await frame();
    const b = document.querySelector("#zsiq_float").getBoundingClientRect();
    out.stops++;
    if (!b.width) continue;
    out.visible++;
    for (const c of document.querySelectorAll("main a, main button, main input:not([type=hidden]), main select, main textarea, footer a, footer button")) {
      for (const q of c.getClientRects()) {
        if (Math.min(q.right, b.right) - Math.max(q.left, b.left) > 12 && Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) > 12) {
          out.bad.push(`${y}:${c.textContent.trim().slice(0, 20)}`);
        }
      }
    }
  }
  return out;
}

try {
  for (let i = 0; i < 180; i++) {
    try {
      if ((await fetch(`${BASE}/full-arch-stackable-workflow/`)).ok) break;
    } catch {
      /* still starting */
    }
    await sleep(500);
  }

  await Promise.all([undecidedVisitor(), allowedVisitor(), blockedOnMobile(), mobileOverlap()]);

  // ── surrounding pages ──
  const c = await open("/discuss-a-case/");
  check("the enquiry form still renders", (await c.page.waitForSelector('form[method="post"]')) !== null);
  const privacy = await (await fetch(`${BASE}/privacy/`)).text();
  check("the privacy notice carries the chat section while the gate is open", privacy.includes("Zoho SalesIQ"));
} catch (err) {
  check("suite completed", false, String(err));
} finally {
  await browser.close();
  if (process.platform === "win32") spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else server.kill();
}
console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
process.exitCode = failed ? 1 : 0;
