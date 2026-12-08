// Checks for the /rescue/ landing page: accessibility, layout and the intake form.
// Usage: npm run test:rescue   (or PORTFOLIO_URL=https://preview... npm run test:rescue)
import http from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AXE = require.resolve("axe-core/axe.min.js");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg" };

const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(ROOT, p);
  const rel = path.relative(ROOT, file);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = process.env.PORTFOLIO_URL || `http://127.0.0.1:${server.address().port}/`;
const PAGE = new URL("/rescue/", BASE).href;

let passed = 0;
const failures = [];
const ok = (name, cond, detail = "") => (cond ? passed++ : failures.push(`${name}${detail ? " — " + detail : ""}`));

const browser = await chromium.launch();

for (const width of [320, 390, 820, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(PAGE, { waitUntil: "networkidle" });
  ok(`[${width}] no console errors or failed requests`, errors.length === 0, errors.join("; "));
  ok(`[${width}] no horizontal overflow`,
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  ok(`[${width}] fonts load`, await page.evaluate(async () => (await document.fonts.ready, document.fonts.check("16px Inter"))));
  for (const scheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addScriptTag({ path: AXE });
    const v = await page.evaluate(async () =>
      (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations
        .map((x) => `${x.id} (${x.nodes.length})`));
    ok(`[${width} ${scheme}] axe WCAG 2.1 AA + best practice`, v.length === 0, v.join(", "));
  }
  await page.close();
}

// Form behaviour
const page = await browser.newPage({ viewport: { width: 1024, height: 900 } });
await page.goto(PAGE);
const status = () => page.locator("#intakeStatus").textContent();

await page.getByRole("button", { name: "Write the email" }).click();
ok("empty submit shows error", (await status()).includes("highlighted"));
ok("empty submit marks fields invalid", (await page.locator("[aria-invalid=true]").count()) >= 6);
ok("empty submit focuses first invalid field", await page.evaluate(() => document.activeElement.id === "f-name"));

await page.getByLabel("Your name").fill("Test Founder");
await page.getByLabel("Email").fill("founder@example.com");
await page.getByLabel("Built with").selectOption("Lovable");
await page.getByLabel("Real users today").selectOption("1 to 20");
await page.getByLabel("Takes payments?").selectOption("Yes, Stripe");
await page.getByLabel("What's wrong, or what worries you?").fill("Login breaks after deploy & 50% of users see errors");

await page.getByLabel("Yes", { exact: true }).check();
await page.getByRole("button", { name: "Write the email" }).click();
ok("health or money apps are declined", (await status()).includes("not the right fit"));
ok("declined apps don't open email", (await page.locator("#intakeForm").getAttribute("data-mailto")) === null);

await page.getByLabel("No", { exact: true }).check();
await page.getByRole("button", { name: "Write the email" }).click();
const mailto = await page.locator("#intakeForm").getAttribute("data-mailto");
ok("valid form opens a mailto", typeof mailto === "string" && mailto.startsWith("mailto:kevinngo2002@gmail.com?subject="));
const body = mailto ? decodeURIComponent(mailto.split("&body=")[1]) : "";
ok("email body carries the answers", body.includes("Built with: Lovable") && body.includes("& 50% of users"), body);
ok("confirmation shown", (await status()).includes("email app should open"));

await browser.close();
server.close();
console.log(`${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log("  FAIL " + f);
process.exit(failures.length ? 1 : 0);
