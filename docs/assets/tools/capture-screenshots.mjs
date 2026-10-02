// Captures the README screenshots from a running local CareerOS.
//
// It creates a fictional demo user through the real UI and API (resume upload
// and review, Easy Apply, interview practice, agents), then photographs each
// screen and saves it as WebP under docs/assets/screenshots/.
//
// Requirements: the backend and the web client running locally (see README),
// a job catalog seeded with `npm run seed:jobs`, Google Chrome installed, and
// `playwright-core` resolvable from the current directory:
//
//   cd frontend && npm i --no-save playwright-core
//   node ../docs/assets/tools/capture-screenshots.mjs
//
// Environment (all optional):
//   BASE         web client URL            (default http://localhost:5173)
//   API          backend URL               (default http://localhost:4000)
//   CHROME_PATH  Chrome executable         (default: the usual Windows/macOS/Linux paths)
//   BACKEND_LOG  backend console log file  (if given, the demo user's email is verified
//                                           with the token the dev email stub prints)
//
// Use a throwaway database: the script registers a new user every run.

import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(path.join(process.cwd(), "noop.js"));
const { chromium } = require("playwright-core");

const BASE = process.env.BASE ?? "http://localhost:5173";
const API = process.env.API ?? "http://localhost:4000";
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");
const CHROME =
  process.env.CHROME_PATH ??
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => fs.existsSync(p));

const EMAIL = `ada.demo+${Date.now()}@example.com`;
const PASSWORD = "Demo-Passw0rd!";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Puts an element near the top of the viewport, below the sticky header. */
async function scrollTo(page, selector, offset = 96) {
  await page.evaluate(
    ([sel, off]) => {
      const el = document.querySelector(sel);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off, behavior: "instant" });
    },
    [selector, offset]
  );
}

const RESUME_HTML = `<!doctype html><html><body style="font-family:Arial;font-size:12px;margin:40px">
<h1 style="font-size:22px;margin:0">ADA RIVERA</h1>
<p style="margin:2px 0">Senior Platform Engineer</p>
<p style="margin:2px 0">ada.rivera@example.com | +351 912 345 678 | Lisbon, Portugal</p>
<p style="margin:2px 0">linkedin.com/in/ada-rivera | github.com/adarivera</p>
<h2 style="font-size:14px">SUMMARY</h2>
<p>Platform engineer focused on developer experience and reliable infrastructure.</p>
<h2 style="font-size:14px">EXPERIENCE</h2>
<p>Senior Platform Engineer | Northwind Systems</p><p>Mar 2019 - Present</p>
<p>- Built a self-service deployment platform on Kubernetes and Terraform used by 30 teams.</p>
<p>- Cut p95 deploy time from 25 to 6 minutes.</p>
<p>Software Engineer, Brightline Labs</p><p>Jun 2016 - Feb 2019</p>
<p>- Designed PostgreSQL schemas and Go services for billing.</p>
<h2 style="font-size:14px">EDUCATION</h2>
<p>University of Porto</p><p>BSc in Computer Science, 2012 - 2016</p>
<h2 style="font-size:14px">SKILLS</h2>
<p>Go, Python, SQL, Kubernetes, Terraform, AWS, Docker, Linux, Prometheus, Kafka</p>
<h2 style="font-size:14px">PROJECTS</h2>
<p>Tracewell - open-source tracing sidecar written in Rust</p>
</body></html>`;

const STAR =
  "At Northwind our deploys took 25 minutes and teams were losing hours every week. I designed a parallel pipeline, I migrated builds to cached layers and I set up canary releases with automatic rollback over about six weeks. As a result deploys dropped to 6 minutes and we shipped three times as often, which reduced incidents from rushed releases by 40% across the quarter.";

async function api(method, p, token, body) {
  const res = await fetch(API + p, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${p} → ${res.status} ${JSON.stringify(json)}`);
  return json?.data;
}

/** PNG → WebP through Chrome's own encoder: no extra dependencies. */
async function toWebp(browser, png, file, quality = 0.82) {
  const page = await browser.newPage();
  await page.setContent(`<img id="i" src="data:image/png;base64,${png.toString("base64")}">`);
  await page.waitForFunction(() => document.getElementById("i").complete);
  const data = await page.evaluate((q) => {
    const img = document.getElementById("i");
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext("2d").drawImage(img, 0, 0);
    return c.toDataURL("image/webp", q).split(",")[1];
  }, quality);
  await page.close();
  fs.writeFileSync(file, Buffer.from(data, "base64"));
  return fs.statSync(file).size;
}

async function main() {
  if (!CHROME) throw new Error("Chrome not found — set CHROME_PATH");
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const shots = [];
  const capture = async (page, name, opts = {}) => {
    // The custom cursor follows the (headless) pointer; keep it out of the frame.
    await page.mouse.move(-10, -10).catch(() => {});
    await sleep(opts.settle ?? 1400);
    const png = await page.screenshot({ fullPage: false });
    const size = await toWebp(browser, png, path.join(OUT, `${name}.webp`));
    shots.push(`${name}.webp ${Math.round(size / 1024)} KB`);
    console.log(`  ${name}.webp (${Math.round(size / 1024)} KB)`);
  };

  // Landing, signed out.
  const visitor = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await visitor.goto(BASE + "/");
  await capture(visitor, "landing", { settle: 5000 });
  await visitor.close();

  // Register through the UI → onboarding.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/register");
  await page.getByRole("textbox", { name: "Full name" }).fill("Ada Rivera");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(EMAIL);
  await page.locator("input[type=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/app/welcome");
  await capture(page, "onboarding");

  const token = (await api("POST", "/api/v1/auth/login", null, { email: EMAIL, password: PASSWORD })).accessToken;
  if (process.env.BACKEND_LOG && fs.existsSync(process.env.BACKEND_LOG)) {
    const log = fs.readFileSync(process.env.BACKEND_LOG, "utf8");
    const match = [...log.matchAll(/verification email for (\S+): token=([0-9a-f]+)/g)].find((m) => m[1] === EMAIL.toLowerCase());
    if (match) await api("POST", "/api/v1/auth/verify-email", null, { token: match[2] });
  }

  // Upload a real PDF resume through the UI and review it.
  const pdfPage = await browser.newPage();
  await pdfPage.setContent(RESUME_HTML);
  const pdfPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "careeros-")), "ada-rivera-cv.pdf");
  await pdfPage.pdf({ path: pdfPath, format: "A4" });
  await pdfPage.close();
  await page.locator("input[type=file]").setInputFiles(pdfPath);
  await page.waitForURL("**/app/profile/resume/**", { timeout: 20000 }).catch(async (err) => {
    const notice = await page.locator(".notice").allTextContents();
    throw new Error(`Resume upload did not open the review page (${notice.join(" ") || err.message})`);
  });
  fs.rmSync(pdfPath);
  await page.getByRole("heading", { level: 1, name: /what CareerOS read/ }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture(page, "resume-review");
  await page.getByRole("button", { name: "Save to profile" }).click();
  await page.getByText("Your profile now reflects this resume.").waitFor();

  // Direction, contact and memory.
  await api("PATCH", "/api/v1/profile", token, {
    preferences: { targetRoles: ["Platform Engineer", "Site Reliability Engineer"], workArrangement: "REMOTE" },
    interests: ["Distributed systems", "Developer experience"],
  });
  await api("POST", "/api/v1/memory", token, { category: "CAREER_GOALS", content: "Lead a platform team within two years.", visibility: "AI_CONTEXT" });
  await api("PUT", "/api/v1/answers/notice_period", token, { answer: "1 month" });
  await api("PUT", `/api/v1/answers/${encodeURIComponent("timezone_overlap:CET")}`, token, { answer: "Yes" });

  // Easy Apply to the top recommendation, through the API (the UI flow is photographed on another role).
  const recs = await api("GET", "/api/v1/recommendations", token);
  const top = recs.top[0];
  const prep = await api("GET", `/api/v1/jobs/${top.job.id}/apply`, token);
  const answers = {};
  for (const q of prep.questions) {
    if (q.answer) answers[q.key] = q.answer;
    else if (q.options) answers[q.key] = q.options.includes("Yes") ? "Yes" : q.options[1] ?? q.options[0];
    else if (q.type === "NUMBER") answers[q.key] = "10";
    else if (q.type === "URL") answers[q.key] = "https://github.com/adarivera";
    else if (q.required) answers[q.key] = q.key === "salary_expectation" ? "€85,000 per year" : "The platform work and the team's engineering culture.";
  }
  await api("POST", `/api/v1/jobs/${top.job.id}/apply`, token, {
    resumeId: prep.defaultResumeId,
    answers,
    confirmedSensitive: prep.questions.filter((q) => q.sensitive && answers[q.key]).map((q) => q.key),
    idempotencyKey: `readme-${Date.now()}`,
  });

  // An application at the interview stage, with a preparation plan and some practice.
  const second = recs.top[1] ?? recs.sections.flatMap((s) => s.items).find((i) => i.job.id !== top.job.id);
  const interviewApp = await api("POST", "/api/v1/applications", token, { jobPostingId: second.job.id, status: "INTERVIEWING" });
  await api("POST", `/api/v1/applications/${interviewApp.id}/deadlines`, token, { type: "INTERVIEW", dueAt: new Date(Date.now() + 3 * 86400000).toISOString() });
  const plan = await api("POST", "/api/v1/interview-preps", token, { applicationId: interviewApp.id, interviewType: "MIXED" });
  const story = plan.questions.find((q) => q.topicKey === "experience") ?? plan.questions[0];
  const attempt = await api("POST", `/api/v1/interview-preps/${plan.prep.id}/questions/${story.id}/attempts`, token, { answer: STAR, durationSeconds: 92 });
  await api("PATCH", `/api/v1/interview-preps/${plan.prep.id}/attempts/${attempt.id}`, token, { confidence: 4 });
  await api("POST", "/api/v1/agents/refresh", token);

  // Control.
  await page.goto(BASE + "/app");
  await page.locator(".next-hero").waitFor();
  await page.waitForFunction(() => document.querySelectorAll(".agent-strip__item .agent-state--completed").length > 0, null, { timeout: 20000 });
  await capture(page, "control");

  await page.goto(BASE + "/app/recommendations");
  await page.locator(".rec-card").first().waitFor();
  await capture(page, "recommendations", { settle: 2500 });

  // Job detail with a live match.
  const third = recs.sections.flatMap((s) => s.items).find((i) => ![top.job.id, second.job.id].includes(i.job.id) && i.section === "GOOD_FIT") ?? recs.top[2];
  await page.goto(`${BASE}/app/jobs/${third.job.id}`);
  await page.getByRole("button", { name: /Match me to this role|Re-run match/ }).click();
  await page.locator(".dial").waitFor();
  await scrollTo(page, "#match-heading", 76);
  await capture(page, "job-match", { settle: 2200 });

  // Easy Apply on that role, at the final review.
  await page.goto(`${BASE}/app/jobs/${third.job.id}/apply`);
  await page.locator(".apply__actions .btn--signal").click();
  if (await page.getByRole("heading", { name: "Only what CareerOS doesn't know yet" }).count()) {
    for (const q of await page.locator(".apply__question").all()) {
      const yes = q.locator("label", { hasText: /^Yes$/ });
      if (await yes.count()) {
        await yes.first().click();
        continue;
      }
      const select = q.locator("select");
      if (await select.count()) {
        const opts = await select.locator("option").allTextContents();
        await select.selectOption({ label: opts.find((o) => o !== "Choose…") });
        continue;
      }
      const input = q.locator("input.input, textarea.input").first();
      if ((await input.count()) && !(await input.inputValue())) await input.fill("€85,000 per year");
    }
    await page.getByRole("button", { name: "Review application" }).click();
  }
  await page.getByRole("heading", { name: "Final review" }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture(page, "easy-apply");

  await page.goto(BASE + "/app/applications");
  await page.locator(".pipeline").waitFor();
  await capture(page, "applications");

  // Interview preparation: practice with the structure check.
  await page.goto(`${BASE}/app/interviews/${plan.prep.id}`);
  await page.locator(".topic").first().waitFor();
  await capture(page, "interview-plan", { settle: 2200 });
  // Practise a different question so the structure check and the confidence rating are on screen.
  const next = plan.questions.find((q) => q.topicKey === "experience" && q.id !== story.id) ?? plan.questions.find((q) => q.id !== story.id);
  await page.locator(".qlist__btn").filter({ hasText: next.text }).click();
  await page.getByLabel("Your answer").fill(STAR);
  await page.getByRole("button", { name: "Check my answer" }).click();
  await page.locator(".feedback__check").first().waitFor();
  await page.getByRole("radio", { name: /4 Good/ }).check({ force: true });
  await scrollTo(page, ".practice-pane", 104);
  await capture(page, "interview-practice");

  await page.goto(BASE + "/app/agent");
  await page.locator(".agent-card").first().waitFor();
  await page.locator(".approval").first().waitFor({ timeout: 10000 }).catch(() => {});
  await scrollTo(page, "#approvals-heading", 100);
  await capture(page, "agents");

  await page.goto(BASE + "/app/memory");
  await page.locator(".remembers").waitFor();
  await capture(page, "memory");

  await page.goto(BASE + "/app/profile");
  await page.locator(".marquee").waitFor();
  await capture(page, "profile", { settle: 2500 });

  await page.goto(BASE + "/app/jobs");
  await page.locator(".universe").waitFor();
  await scrollTo(page, ".universe", 120);
  await capture(page, "job-universe", { settle: 4000 });

  await page.goto(BASE + "/app/analytics");
  await page.getByText("Funnel").waitFor();
  await capture(page, "analytics", { settle: 2200 });

  // Two phone-sized views.
  const state = await ctx.storageState();
  await ctx.close();
  const phone = await (await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await phone.goto(BASE + "/app");
  await phone.locator(".next-hero").waitFor();
  await capture(phone, "mobile-control");
  await phone.goto(`${BASE}/app/interviews/${plan.prep.id}`);
  await phone.locator(".topic").first().waitFor();
  await capture(phone, "mobile-interview");

  await browser.close();
  console.log(`\nSaved ${shots.length} screenshots to ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
