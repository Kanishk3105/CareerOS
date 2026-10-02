/**
 * Real HTTP smoke test: spawns the actual server as a child process
 * listening on a real TCP port and drives it with real `fetch()` calls
 * over the loopback interface. This is deliberately separate from the
 * supertest integration tests, which never open a socket.
 */
import { ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import Database from "better-sqlite3";
import { createDatabase } from "../src/repositories/sqlite/db";
import { SqliteUserProfileRepository } from "../src/repositories/sqlite/userProfileRepository";
import { SqliteMemoryItemRepository } from "../src/repositories/sqlite/memoryItemRepository";
import { SqliteJobPostingRepository } from "../src/repositories/sqlite/jobPostingRepository";
import { emptyPreferences, emptyContact, emptyLinks } from "../src/domain/profile/types";
import { MemoryCategory, MemoryItem } from "../src/domain/memory/types";

const PORT = 4567;
const JWT_SECRET = "dev-secret-change-me-in-production";
const BASE_URL = `http://127.0.0.1:${PORT}`;

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`SMOKE TEST FAILED: ${message}`);
  }
}

async function waitForHealth(timeoutMs: number): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) return;
    } catch {
      // server not up yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Server did not become healthy in time");
}

async function main(): Promise<void> {
  const dbPath = path.join(os.tmpdir(), `careeros-smoke-${randomUUID()}.sqlite`);

  // Seed data directly through the real repositories before the server
  // (a separate process) opens the same file-backed SQLite database.
  // The Job Matching "career profile" is a read-only projection of the
  // real user_profiles table (owned by the User Profile module), so it
  // is seeded here through SqliteUserProfileRepository, not a
  // Job-Matching-owned write path.
  const seedDb: Database.Database = createDatabase(dbPath);
  const now = new Date().toISOString();
  new SqliteUserProfileRepository(seedDb).insert({
    id: "profile-smoke",
    userId: "user-smoke-a",
    displayName: "Smoke Test Candidate",
    professionalSummary: null,
    currentRole: null,
    employmentStatus: null,
    industry: null,
    seniority: null,
    yearsOfExperience: 4,
    location: { country: null, state: null, city: null },
    timezone: null,
    skills: ["Python", "Django", "PostgreSQL", "Docker"].map((name) => ({
      name,
      category: null,
      proficiency: null,
      verified: false,
    })),
    education: [],
    experience: [],
    certifications: [],
    careerGoals: [],
    preferences: { ...emptyPreferences(), preferredLocations: ["Remote"] },
    contact: emptyContact(), links: emptyLinks(), projects: [], achievements: [], interests: [],
    status: "INCOMPLETE",
    version: 1,
    createdAt: now,
    updatedAt: now,
  });
  // Job Matching's "career memory" is likewise a read-only projection
  // of the real memory_items table (owned by the Career Memory
  // module), seeded here as discrete, provenanced memory items rather
  // than through a Job-Matching-owned write path.
  const memoryItemRepository = new SqliteMemoryItemRepository(seedDb);
  const memorySeed: Array<[string, MemoryCategory]> = [
    ["Backend Engineer", "JOB_PREFERENCES"],
    ["Software", "CAREER_INTERESTS"],
    ["Senior backend role", "CAREER_GOALS"],
  ];
  for (const [content, category] of memorySeed) {
    const item: MemoryItem = {
      id: randomUUID(),
      userId: "user-smoke-a",
      category,
      content,
      provenance: { sourceSubsystem: null, sourceRecordId: null, sourceTimestamp: null, createdBy: "USER" },
      confidence: "HIGH",
      visibility: "AI_CONTEXT",
      status: "ACTIVE",
      supersededByItemId: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await memoryItemRepository.insert(item);
  }
  new SqliteJobPostingRepository(seedDb).upsert({
    id: "job-smoke",
    title: "Backend Engineer",
    company: "Acme Corp",
    location: "Remote",
    employmentType: "full-time",
    requiredSkills: ["Python", "Django", "PostgreSQL"],
    preferredSkills: ["Docker"],
    minExperienceYears: 2,
    status: "ACTIVE",
    source: "internal",
    version: 1,
    updatedAt: new Date().toISOString(),
  });
  seedDb.close();

  let server: ChildProcess | undefined;
  let serverOutput = "";
  try {
    server = spawn(process.execPath, [require.resolve("tsx/cli"), path.join(__dirname, "..", "src", "server.ts")], {
      env: { ...process.env, PORT: String(PORT), DB_PATH: dbPath, JWT_SECRET },
      stdio: ["ignore", "pipe", "pipe"],
    });
    server.stdout?.on("data", (d) => {
      serverOutput += d.toString();
      process.stdout.write(`[server] ${d}`);
    });
    server.stderr?.on("data", (d) => process.stderr.write(`[server:err] ${d}`));

    await waitForHealth(10_000);
    console.log("Server is healthy.");

    // 1. No token -> 401
    const unauthed = await fetch(`${BASE_URL}/api/v1/jobs/job-smoke/match`, { method: "POST" });
    assert(unauthed.status === 401, `expected 401 without token, got ${unauthed.status}`);

    // 2. Real match over real HTTP
    const tokenA = jwt.sign({ sub: "user-smoke-a" }, JWT_SECRET, { expiresIn: "1h" });
    const matchRes = await fetch(`${BASE_URL}/api/v1/jobs/job-smoke/match`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(matchRes.status === 200, `expected 200, got ${matchRes.status}`);
    const matchBody = (await matchRes.json()) as { data: Record<string, unknown> };
    const data = matchBody.data;
    assert(typeof data.score === "number", "score missing or not a number");
    assert(Array.isArray(data.matchedRequirements), "matchedRequirements missing");
    assert(Array.isArray(data.missingRequirements), "missingRequirements missing");
    assert(Array.isArray(data.risks), "risks missing");
    assert(typeof data.recommendation === "string", "recommendation missing");
    assert(typeof data.confidence === "string", "confidence missing");
    assert(typeof data.provenance === "object" && data.provenance !== null, "provenance missing");
    console.log("Match response:", JSON.stringify(data, null, 2));

    // 3. Determinism over real HTTP: same user + job -> same score twice.
    const matchRes2 = await fetch(`${BASE_URL}/api/v1/jobs/job-smoke/match`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const matchBody2 = (await matchRes2.json()) as { data: Record<string, unknown> };
    assert(matchBody2.data.score === data.score, "score is not deterministic across identical requests");

    // 4. Cross-user isolation over real HTTP: a different user with no
    //    profile must get 404, never user-smoke-a's data.
    const tokenB = jwt.sign({ sub: "user-smoke-b" }, JWT_SECRET, { expiresIn: "1h" });
    const otherUserRes = await fetch(`${BASE_URL}/api/v1/jobs/job-smoke/match`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert(otherUserRes.status === 404, `expected 404 for user with no profile, got ${otherUserRes.status}`);

    // 5. IDOR check over real HTTP: user B cannot read user A's stored match.
    const matchId = data.id as string;
    const idorRes = await fetch(`${BASE_URL}/api/v1/matches/${matchId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert(idorRes.status === 404, `expected 404 on cross-user match read, got ${idorRes.status}`);

    const ownReadRes = await fetch(`${BASE_URL}/api/v1/matches/${matchId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(ownReadRes.status === 200, `expected 200 on own match read, got ${ownReadRes.status}`);

    // 6. Full Authentication lifecycle over real HTTP: register -> verify
    //    -> login -> session -> refresh rotation -> logout -> revocation.
    const authEmail = "smoke-auth@example.com";
    const authPassword = "Str0ng!Passw0rd";

    const registerRes = await fetch(`${BASE_URL}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: "Smoke Test User", email: authEmail, password: authPassword }),
    });
    assert(registerRes.status === 201, `expected 201 on register, got ${registerRes.status}`);
    assert(!JSON.stringify(await registerRes.clone().json()).match(/passwordHash/i), "response leaked passwordHash");

    // The email provider isn't wired up yet (ARCH-011 not built); the
    // dev stand-in logs the raw token to stdout, so pull it from there.
    await new Promise((r) => setTimeout(r, 100));
    const verifyMatch = serverOutput.match(
        new RegExp(`verification email for ${authEmail}: token=([0-9a-f]{64})`)
    );
    assert(verifyMatch !== null, "could not find verification token in server logs");
    const verificationToken = verifyMatch![1];

    const verifyRes = await fetch(`${BASE_URL}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: verificationToken }),
    });
    assert(verifyRes.status === 204, `expected 204 on verify-email, got ${verifyRes.status}`);

    const loginRes = await fetch(`${BASE_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: authEmail, password: authPassword }),
    });
    assert(loginRes.status === 200, `expected 200 on login, got ${loginRes.status}`);
    const loginBody = (await loginRes.json()) as { data: Record<string, string> };
    const authAccessToken = loginBody.data.accessToken;
    const authRefreshToken = loginBody.data.refreshToken;

    const sessionRes = await fetch(`${BASE_URL}/api/v1/auth/session`, {
      headers: { Authorization: `Bearer ${authAccessToken}` },
    });
    assert(sessionRes.status === 200, `expected 200 on session, got ${sessionRes.status}`);
    const sessionBody = (await sessionRes.json()) as { data: Record<string, unknown> };
    assert(sessionBody.data.status === "ACTIVE", "account was not activated by email verification");
    assert(sessionBody.data.emailVerified === true, "emailVerified not reflected in session");

    // 7. User Profile lifecycle over real HTTP: create -> get -> partial update.
    const createProfileRes = await fetch(`${BASE_URL}/api/v1/profile`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "Smoke Test User",
        skills: [{ name: "TypeScript", category: "PROGRAMMING", proficiency: "expert", verified: false }],
        education: [{ institution: "Smoke University", degree: "BSc", startDate: "2018-09-01", completionDate: "2022-06-01" }],
      }),
    });
    assert(createProfileRes.status === 201, `expected 201 creating profile, got ${createProfileRes.status}`);
    const createdProfileBody = (await createProfileRes.json()) as { data: Record<string, unknown>; meta: Record<string, unknown> };
    assert(createdProfileBody.data.status === "INCOMPLETE" || createdProfileBody.data.status === "COMPLETE", "profile status missing");

    const duplicateCreateRes = await fetch(`${BASE_URL}/api/v1/profile`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Second Attempt" }),
    });
    assert(duplicateCreateRes.status === 409, `expected 409 creating a second profile, got ${duplicateCreateRes.status}`);

    const getProfileRes = await fetch(`${BASE_URL}/api/v1/profile`, {
      headers: { Authorization: `Bearer ${authAccessToken}` },
    });
    assert(getProfileRes.status === 200, `expected 200 getting profile, got ${getProfileRes.status}`);
    const getProfileBody = (await getProfileRes.json()) as { data: Record<string, unknown>; meta: Record<string, unknown> };
    assert(Array.isArray(getProfileBody.data.skills) && (getProfileBody.data.skills as unknown[]).length === 1, "skills not persisted");
    assert(typeof getProfileBody.meta.completeness === "object", "completeness metadata missing");

    const updateProfileRes = await fetch(`${BASE_URL}/api/v1/profile`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ currentRole: "Senior Backend Engineer" }),
    });
    assert(updateProfileRes.status === 200, `expected 200 updating profile, got ${updateProfileRes.status}`);
    const updatedProfileBody = (await updateProfileRes.json()) as { data: Record<string, unknown> };
    assert(updatedProfileBody.data.currentRole === "Senior Backend Engineer", "partial update did not apply");
    assert(
      Array.isArray(updatedProfileBody.data.skills) && (updatedProfileBody.data.skills as unknown[]).length === 1,
      "unrelated field (skills) was lost during partial update"
    );

    const otherUserProfileRes = await fetch(`${BASE_URL}/api/v1/profile`, {
      headers: { Authorization: `Bearer ${jwt.sign({ sub: "user-smoke-b" }, JWT_SECRET, { expiresIn: "1h" })}` },
    });
    assert(otherUserProfileRes.status === 404, `expected 404 for a user with no profile, got ${otherUserProfileRes.status}`);

    // 8. Career Memory lifecycle over real HTTP: create -> dedup -> list
    //    -> update (supersede) -> delete -> IDOR check.
    const createMemoryRes = await fetch(`${BASE_URL}/api/v1/memory`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ category: "CAREER_GOALS", content: "Become a staff engineer" }),
    });
    assert(createMemoryRes.status === 201, `expected 201 creating memory item, got ${createMemoryRes.status}`);
    const createdMemoryBody = (await createMemoryRes.json()) as { data: Record<string, unknown> };
    assert(createdMemoryBody.data.provenance !== undefined, "memory item missing provenance");

    const dedupRes = await fetch(`${BASE_URL}/api/v1/memory`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ category: "CAREER_GOALS", content: "  Become a staff engineer  " }),
    });
    const dedupBody = (await dedupRes.json()) as { data: Record<string, unknown> };
    assert(dedupBody.data.id === createdMemoryBody.data.id, "duplicate memory content was not deduplicated");

    const updateMemoryRes = await fetch(`${BASE_URL}/api/v1/memory/${createdMemoryBody.data.id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ content: "Become a principal engineer" }),
    });
    assert(updateMemoryRes.status === 200, `expected 200 updating memory item, got ${updateMemoryRes.status}`);
    const updatedMemoryBody = (await updateMemoryRes.json()) as { data: Record<string, unknown> };
    assert(updatedMemoryBody.data.id !== createdMemoryBody.data.id, "update did not supersede with a new item");

    const otherUserMemoryUpdateRes = await fetch(`${BASE_URL}/api/v1/memory/${updatedMemoryBody.data.id}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${jwt.sign({ sub: "user-smoke-b" }, JWT_SECRET, { expiresIn: "1h" })}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content: "Hijacked" }),
    });
    assert(otherUserMemoryUpdateRes.status === 404, `expected 404 on cross-user memory update, got ${otherUserMemoryUpdateRes.status}`);

    const listMemoryRes = await fetch(`${BASE_URL}/api/v1/memory`, {
      headers: { Authorization: `Bearer ${authAccessToken}` },
    });
    const listMemoryBody = (await listMemoryRes.json()) as { data: Array<Record<string, unknown>> };
    assert(listMemoryBody.data.length === 1, `expected exactly 1 active memory item, got ${listMemoryBody.data.length}`);

    const deleteMemoryRes = await fetch(`${BASE_URL}/api/v1/memory/${updatedMemoryBody.data.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${authAccessToken}` },
    });
    assert(deleteMemoryRes.status === 204, `expected 204 deleting memory item, got ${deleteMemoryRes.status}`);

    const listAfterDeleteRes = await fetch(`${BASE_URL}/api/v1/memory`, {
      headers: { Authorization: `Bearer ${authAccessToken}` },
    });
    const listAfterDeleteBody = (await listAfterDeleteRes.json()) as { data: unknown[] };
    assert(listAfterDeleteBody.data.length === 0, "deleted memory item still appears in listing");

    // 9. Job Application Manager over real HTTP: create from the seeded
    //    job posting -> duplicate refused -> status change recorded in
    //    history -> overdue deadline -> cross-user isolation.
    const appHeaders = { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" };
    const createAppRes = await fetch(`${BASE_URL}/api/v1/applications`, {
      method: "POST",
      headers: appHeaders,
      body: JSON.stringify({ jobPostingId: "job-smoke", priority: "HIGH", tags: ["Backend"] }),
    });
    assert(createAppRes.status === 201, `expected 201 creating application, got ${createAppRes.status}`);
    const createdApp = ((await createAppRes.json()) as { data: Record<string, unknown> }).data;
    assert(createdApp.companyName === "Acme Corp", "application did not snapshot the job posting's company");
    assert(createdApp.origin === "JOB_POSTING", "application origin not recorded");

    const duplicateAppRes = await fetch(`${BASE_URL}/api/v1/applications`, {
      method: "POST",
      headers: appHeaders,
      body: JSON.stringify({ jobPostingId: "job-smoke" }),
    });
    assert(duplicateAppRes.status === 409, `expected 409 on duplicate application, got ${duplicateAppRes.status}`);

    const applyRes = await fetch(`${BASE_URL}/api/v1/applications/${createdApp.id}/status`, {
      method: "POST",
      headers: appHeaders,
      body: JSON.stringify({ status: "APPLIED" }),
    });
    assert(applyRes.status === 200, `expected 200 changing status, got ${applyRes.status}`);
    const invalidTransitionRes = await fetch(`${BASE_URL}/api/v1/applications/${createdApp.id}/status`, {
      method: "POST",
      headers: appHeaders,
      body: JSON.stringify({ status: "DRAFT" }),
    });
    assert(invalidTransitionRes.status === 422, `expected 422 on invalid transition, got ${invalidTransitionRes.status}`);

    const deadlineRes = await fetch(`${BASE_URL}/api/v1/applications/${createdApp.id}/deadlines`, {
      method: "POST",
      headers: appHeaders,
      body: JSON.stringify({ type: "RESPONSE", dueAt: "2020-01-01" }),
    });
    assert(deadlineRes.status === 201, `expected 201 adding deadline, got ${deadlineRes.status}`);
    const deadlineBody = (await deadlineRes.json()) as { data: Record<string, unknown> };
    assert(deadlineBody.data.state === "OVERDUE", "past deadline not reported as OVERDUE");

    const appDetailRes = await fetch(`${BASE_URL}/api/v1/applications/${createdApp.id}`, { headers: appHeaders });
    const appDetail = ((await appDetailRes.json()) as { data: Record<string, unknown> }).data;
    const history = appDetail.statusHistory as Array<Record<string, unknown>>;
    assert(history.map((h) => h.toStatus).join(",") === "PLANNED,APPLIED", "status history not recorded");
    assert((appDetail.application as Record<string, unknown>).status === "APPLIED", "invalid transition changed the status");

    const otherUserAppRes = await fetch(`${BASE_URL}/api/v1/applications/${createdApp.id}`, {
      headers: { Authorization: `Bearer ${jwt.sign({ sub: "user-smoke-b" }, JWT_SECRET, { expiresIn: "1h" })}` },
    });
    assert(otherUserAppRes.status === 404, `expected 404 on cross-user application read, got ${otherUserAppRes.status}`);

    // 10. Career Dashboard over real HTTP: aggregates Profile, Career
    //    Memory, and Applications live, and correctly reports
    //    not-yet-built modules as NOT_AVAILABLE rather than fabricating
    //    empty data for them.
    await fetch(`${BASE_URL}/api/v1/memory`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ category: "CAREER_GOALS", content: "Ship the CareerOS backend" }),
    });
    const dashboardRes = await fetch(`${BASE_URL}/api/v1/dashboard`, {
      headers: { Authorization: `Bearer ${authAccessToken}` },
    });
    assert(dashboardRes.status === 200, `expected 200 on dashboard, got ${dashboardRes.status}`);
    const dashboardBody = (await dashboardRes.json()) as { data: Record<string, unknown> };
    const dashboardData = dashboardBody.data;
    assert((dashboardData.profile as Record<string, unknown>).status === "OK", "dashboard did not surface the created profile");
    assert(
      ((dashboardData.careerGoals as Record<string, unknown>).data as unknown[]).length === 1,
      "dashboard did not surface the career goal from Career Memory"
    );
    const applicationsSection = dashboardData.applications as { status: string; data: Record<string, unknown> };
    assert(applicationsSection.status === "OK", "dashboard did not surface the tracked application");
    assert(applicationsSection.data.overdueDeadlines === 1, "dashboard did not count the overdue application deadline");
    // Interview Preparation exists now; with no preparation started the section is EMPTY, not missing.
    assert((dashboardData.interviews as Record<string, unknown>).status === "EMPTY", "interviews should be EMPTY for a user with no preparation");
    assert((dashboardData.aiCoaching as Record<string, unknown>).status === "NOT_AVAILABLE", "aiCoaching should be NOT_AVAILABLE");
    assert((dashboardData.notifications as Record<string, unknown>).status === "NOT_AVAILABLE", "notifications should be NOT_AVAILABLE");
    assert(Array.isArray(dashboardData.actions), "dashboard actions missing");

    const dashboardOtherUserRes = await fetch(`${BASE_URL}/api/v1/dashboard`, {
      headers: { Authorization: `Bearer ${jwt.sign({ sub: "user-smoke-b" }, JWT_SECRET, { expiresIn: "1h" })}` },
    });
    const dashboardOtherUserBody = (await dashboardOtherUserRes.json()) as { data: Record<string, unknown> };
    assert(
      (dashboardOtherUserBody.data.profile as Record<string, unknown>).status === "EMPTY",
      "dashboard leaked user-a's profile to user-smoke-b"
    );

    const refreshRes = await fetch(`${BASE_URL}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: authRefreshToken }),
    });
    assert(refreshRes.status === 200, `expected 200 on refresh, got ${refreshRes.status}`);
    const refreshReuseRes = await fetch(`${BASE_URL}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: authRefreshToken }),
    });
    assert(refreshReuseRes.status === 401, `expected 401 reusing a rotated refresh token, got ${refreshReuseRes.status}`);

    const logoutRes = await fetch(`${BASE_URL}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert(logoutRes.status === 204, `expected 204 on logout, got ${logoutRes.status}`);

    const postLogoutSession = await fetch(`${BASE_URL}/api/v1/auth/session`, {
      headers: { Authorization: `Bearer ${authAccessToken}` },
    });
    assert(postLogoutSession.status === 401, `expected 401 using a logged-out access token, got ${postLogoutSession.status}`);

    console.log("SMOKE TEST PASSED: all real-HTTP checks succeeded.");
  } finally {
    if (server) {
      await new Promise<void>((resolve) => {
        server?.once("exit", () => resolve());
        server?.kill();
        setTimeout(resolve, 3000);
      });
    }
    for (const suffix of ["", "-wal", "-shm"]) {
      try {
        fs.rmSync(`${dbPath}${suffix}`, { force: true });
      } catch {
        // Windows may briefly hold the file handle after process exit;
        // this is a temp-file cleanup best-effort, not a test failure.
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
