// Regression checks for the portfolio site.
// Usage: npm test                       (Chromium)
//        BROWSERS=chromium,firefox,webkit npm test
// Serves the repository root on a local port; no build step is needed.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as pw from "playwright";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AXE = require.resolve("axe-core/axe.min.js");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".json": "application/json" };

const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(ROOT, p);
  const relative = path.relative(ROOT, file);
  if (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_ = process.env.PORTFOLIO_URL ? new URL("/", process.env.PORTFOLIO_URL).href : `http://127.0.0.1:${server.address().port}/`;

const SECTIONS = ["experience", "projects", "education", "skills", "contact"];
const MENU_WIDTHS = (process.env.MENU_WIDTHS || "320,360,390,430,305,345,375,415").split(",").map(Number); // last four: 15px scrollbar reserved
const LAYOUT_WIDTHS = (process.env.LAYOUT_WIDTHS || "305,320,360,390,430,481,640,820,1440").split(",").map(Number);

let passed = 0;
const failures = [];
const check = (browser, w, name, cond, detail = "") => {
  if (cond) passed++;
  else failures.push(`[${browser} ${w}] ${name}${detail ? " — " + detail : ""}`);
};

async function menuChecks(browser, b, w) {
  const ctx = await b.newContext({ viewport: { width: w, height: 740 }, hasTouch: true });
  const p = await ctx.newPage();
  const ok = (n, c, d) => check(browser, w, n, c, d);
  await p.goto(URL_);
  const btn = p.locator(".site-nav__toggle");
  const state = () => p.evaluate(() => ({
    exp: document.querySelector(".site-nav__toggle").getAttribute("aria-expanded"),
    shown: getComputedStyle(document.querySelector(".site-nav__links")).display !== "none",
  }));

  ok("button named Menu, collapsed", (await p.getByRole("button", { name: "Menu", expanded: false }).count()) === 1);

  // WebKit on macOS follows Safari's keyboard-navigation preferences.
  const tabKey = browser === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
  const order = [];
  for (let i = 0; i < 6; i++) {
    await p.keyboard.press(tabKey);
    order.push(await p.evaluate(() => (document.activeElement.closest(".site-nav__links") ? "NAVLINK" : "other")));
  }
  ok("closed: links not focusable", !order.includes("NAVLINK"));

  await btn.click(); let s = await state();
  ok("mouse opens", s.exp === "true" && s.shown);
  ok("expanded state exposed", (await p.getByRole("button", { name: "Menu", expanded: true }).count()) === 1);
  await btn.click(); s = await state();
  ok("mouse closes", s.exp === "false" && !s.shown);
  await btn.tap(); s = await state(); ok("tap opens", s.exp === "true" && s.shown);
  await btn.tap(); s = await state(); ok("tap closes", s.exp === "false" && !s.shown);
  await btn.focus(); await p.keyboard.press("Enter"); s = await state(); ok("Enter opens", s.exp === "true");
  await p.keyboard.press("Enter"); s = await state(); ok("Enter closes", s.exp === "false");
  await p.keyboard.press("Space"); s = await state(); ok("Space opens (single toggle)", s.exp === "true" && s.shown);
  await p.keyboard.press("Space"); s = await state(); ok("Space closes (single toggle)", s.exp === "false");
  await p.keyboard.press("Space");

  const g = await p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const nav = document.querySelector(".site-nav__links");
    const as = [...nav.querySelectorAll("a")];
    const rs = as.map((a) => a.getBoundingClientRect());
    return {
      inView: rs.every((r) => r.width > 0 && r.left >= 0 && r.right <= vw && r.bottom <= innerHeight),
      unclipped: as.every((a) => a.scrollWidth <= a.clientWidth),
      overlap: rs.some((r, i) => i && r.top < rs[i - 1].bottom - 0.5),
      onTop: as.every((a, i) => { const r = rs[i]; const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return a === el || a.contains(el); }),
      navFits: nav.scrollWidth <= nav.clientWidth,
      pageFits: document.documentElement.scrollWidth <= vw,
      tap: Math.min(...rs.map((r) => r.height)),
    };
  });
  ok("open: 5 links fully visible", g.inView && g.unclipped && !g.overlap && g.onTop);
  ok("open: nav and page do not overflow", g.navFits && g.pageFits);
  ok("open: tap targets ≥ 44px", g.tap >= 44, `${g.tap}px`);

  const focused = [];
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press(tabKey);
    focused.push(await p.evaluate(() => {
      const a = document.activeElement, c = getComputedStyle(a);
      const label = a.closest(".site-nav__links") ? a.textContent.trim() : a.tagName;
      return label + (c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2 ? "" : "(no ring)");
    }));
  }
  ok("open: focus order and rings", focused.join(",") === "Experience,Projects,Education,Skills,Contact", focused.join(" > "));
  await p.keyboard.press(tabKey); s = await state();
  ok("tabbing out closes", !s.shown && s.exp === "false");

  await btn.focus(); await p.keyboard.press("Enter");
  const opened = (await state()).exp;
  await p.keyboard.press(tabKey);
  const before = await p.evaluate(() => document.activeElement.textContent.trim().slice(0, 20));
  await p.keyboard.press("Escape");
  s = await state();
  const after = await p.evaluate(() => document.activeElement.className || document.activeElement.tagName);
  ok("Escape closes, focus returns", s.exp === "false" && after.includes("site-nav__toggle"),
    `opened=${opened} focusBeforeEsc=${before} exp=${s.exp} focusAfter=${after}`);

  await p.emulateMedia({ reducedMotion: "reduce" });
  for (const id of SECTIONS) {
    await btn.click();
    await p.locator(`.site-nav__links a[href="#${id}"]`).click();
    await p.waitForTimeout(150);
    const r = await p.evaluate((id) => {
      const h = document.getElementById(id).querySelector("h2").getBoundingClientRect();
      const nb = document.querySelector(".site-nav").getBoundingClientRect().bottom;
      return { hash: location.hash, gap: h.top - nb, vis: h.bottom <= innerHeight,
        closed: document.querySelector(".site-nav__toggle").getAttribute("aria-expanded") === "false" };
    }, id);
    ok(`link #${id} closes menu, heading clear of header`, r.hash === "#" + id && r.closed && r.gap >= 0 && r.vis, `gap ${Math.round(r.gap)}`);
  }

  if (w === 390) {
    await p.goto(URL_); await btn.click();
    await p.setViewportSize({ width: 1024, height: 740 }); await p.waitForTimeout(100);
    const d = await p.evaluate(() => ({
      btnHidden: getComputedStyle(document.querySelector(".site-nav__toggle")).display === "none",
      inline: [...document.querySelectorAll(".site-nav__links a")].every((a) => { const r = a.getBoundingClientRect(); return r.width > 0 && r.top < 60; }),
      exp: document.querySelector(".site-nav__toggle").getAttribute("aria-expanded"),
    }));
    ok("resize to desktop: inline nav, menu reset", d.btnHidden && d.inline && d.exp === "false");
    await p.setViewportSize({ width: 390, height: 740 }); await p.waitForTimeout(100);
    s = await state(); ok("resize back: closed", !s.shown);
    await btn.click(); s = await state(); ok("resize back: still works", s.shown);
  }
  await ctx.close();
}

async function pageChecks(browser, b, w) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  const ok = (n, c, d) => check(browser, w, n, c, d);
  const errors = [], bad = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("response", (r) => r.url().startsWith(URL_) && r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  p.on("requestfailed", (r) => r.url().startsWith(URL_) && bad.push(`failed ${r.url()}`));
  await p.goto(URL_, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  const r = await p.evaluate(() => {
    const de = document.documentElement;
    const e = document.querySelector(".contact__email");
    const fs = parseFloat(getComputedStyle(e).fontSize);
    const nav = document.querySelector(".site-nav__links");
    const anchors = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href").slice(1)).filter((id) => id && !document.getElementById(id));
    const img = document.querySelector(".portrait img");
    return {
      overflow: de.scrollWidth > de.clientWidth,
      emailOneLine: e.getBoundingClientRect().height < fs * 1.9,
      navOk: getComputedStyle(nav).display === "none" || nav.scrollWidth <= nav.clientWidth,
      anchors,
      img: img.complete && img.naturalWidth > 0,
      fonts: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")),
    };
  });
  ok("no horizontal overflow", !r.overflow);
  ok("email on one line", r.emailOneLine);
  ok("nav fits", r.navOk);
  ok("in-page anchors resolve", r.anchors.length === 0, r.anchors.join(","));
  ok("portrait loads", r.img);
  ok("Inter font loads", r.fonts.includes("Inter"), r.fonts.join(","));
  if (w < 481) await p.click(".site-nav__toggle");
  await p.addScriptTag({ path: AXE });
  const axe = await p.evaluate(() => axe.run({ runOnly: ["wcag2a", "wcag2aa", "best-practice"] }));
  ok("axe: no WCAG A/AA violations", axe.violations.length === 0, axe.violations.map((v) => v.id).join(","));
  ok("no console or page errors", errors.length === 0, errors.join(" | "));
  ok("no missing local assets", bad.length === 0, bad.join(", "));
  await p.close();
}

async function documentChecks(browser, b) {
  const p = await b.newPage();
  const ok = (n, c, d) => check(browser, "doc", n, c, d);
  await p.goto(URL_);
  const m = await p.evaluate(() => {
    const q = (s) => document.querySelector(s)?.getAttribute("content") ?? document.querySelector(s)?.getAttribute("href");
    let ld = null; try { ld = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent); } catch {}
    return { title: document.title, desc: q('meta[name="description"]'), canonical: q('link[rel="canonical"]'),
      ogTitle: q('meta[property="og:title"]'), ogImage: q('meta[property="og:image"]'), ogUrl: q('meta[property="og:url"]'), ld,
      external: [...document.querySelectorAll('a[href^="http"], a[href^="mailto:"]')].map((a) => a.href) };
  });
  ok("title names the role", /Programmer\/Analyst/.test(m.title), m.title);
  ok("meta description present (50–160 chars)", m.desc && m.desc.length >= 50 && m.desc.length <= 160, String(m.desc?.length));
  ok("canonical + og:url absolute https", /^https:\/\//.test(m.canonical) && m.ogUrl === m.canonical);
  ok("og:title and absolute og:image", !!m.ogTitle && /^https:\/\//.test(m.ogImage));
  ok("JSON-LD Person parses", m.ld && m.ld["@type"] === "Person" && m.ld.jobTitle && m.ld.worksFor);
  const expected = ["mailto:kevinngo2002@gmail.com", "https://github.com/kevinnngoo", "https://www.linkedin.com/in/kevinqngo/",
    "https://github.com/kevinnngoo/ml-fake-news-detector", "https://github.com/kevinnngoo/microblog", "https://github.com/kevinnngoo/conways_game_of_life",
    "https://github.com/kevinnngoo/currency-converter", "https://github.com/kevinnngoo/Python-Snake-Game", "https://github.com/kevinnngoo/python-us-states-game"];
  for (const href of expected) ok(`link present: ${href}`, m.external.includes(href));
  ok("no unexpected external links", m.external.every((h) => expected.includes(h)), m.external.filter((h) => !expected.includes(h)).join(","));
  await p.close();
}

const browsers = (process.env.BROWSERS || "chromium").split(",").map((s) => s.trim());
for (const name of browsers) {
  const b = await pw[name].launch();
  for (const w of MENU_WIDTHS) await menuChecks(name, b, w);
  for (const w of LAYOUT_WIDTHS) await pageChecks(name, b, w);
  await documentChecks(name, b);
  await b.close();
  console.log(`${name}: done`);
}
server.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log("FAIL " + f);
process.exit(failures.length ? 1 : 0);
