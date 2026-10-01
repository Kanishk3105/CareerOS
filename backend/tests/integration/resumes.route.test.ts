import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { makeDocx, makePdf, RESUME_LINES } from "../resumeFiles";

const JWT_SECRET = "dev-secret-change-me-in-production";
const auth = (userId: string) => ({ Authorization: `Bearer ${jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" })}` });

describe("Resume HTTP API", () => {
  let built: BuiltApp;

  beforeEach(() => {
    built = buildApp(":memory:");
  });
  afterEach(() => built.db.close());

  const upload = (userId: string, bytes: Buffer, name = "resume.pdf", query = "") =>
    request(built.app)
      .post(`/api/v1/resumes${query}`)
      .set(auth(userId))
      .set("Content-Type", "application/octet-stream")
      .set("X-File-Name", encodeURIComponent(name))
      .send(bytes);

  it("requires authentication", async () => {
    expect((await request(built.app).get("/api/v1/resumes")).status).toBe(401);
    expect((await request(built.app).post("/api/v1/resumes").send(makePdf(["x"]))).status).toBe(401);
  });

  it("reads a PDF: metadata, extracted fields with evidence, and makes the first upload primary", async () => {
    const res = await upload("u1", makePdf(RESUME_LINES), "Ada Rivera – CV.pdf");
    expect(res.status).toBe(201);
    const resume = res.body.data;
    expect(resume).toMatchObject({ fileName: "Ada Rivera – CV.pdf", label: "Ada Rivera – CV", fileType: "PDF", mimeType: "application/pdf", isPrimary: true, extractionStatus: "EXTRACTED", reviewStatus: "PENDING", usedByCount: 0 });
    expect(resume.text).toBeUndefined();
    expect(resume.userId).toBeUndefined();
    expect(resume.extraction.name.value).toBe("Ada Rivera");
    expect(resume.extraction.email.value).toBe("ada.rivera@example.com");
    expect(resume.extraction.experience.map((e: { organization: string }) => e.organization)).toEqual(["Northwind Systems", "Brightline Labs"]);
    expect(resume.extraction.skills.map((s: { value: string }) => s.value)).toEqual(expect.arrayContaining(["Go", "Kubernetes", "PostgreSQL"]));
  });

  it("reads a .docx and plain text the same way", async () => {
    const docx = await upload("u1", makeDocx(RESUME_LINES), "cv.docx");
    expect(docx.status).toBe(201);
    expect(docx.body.data).toMatchObject({ fileType: "DOCX", extractionStatus: "EXTRACTED" });
    expect(docx.body.data.extraction.links.github.value).toBe("https://github.com/adarivera");
    const txt = await upload("u1", Buffer.from(RESUME_LINES.join("\n")), "cv.txt");
    expect(txt.body.data).toMatchObject({ fileType: "TXT", isPrimary: false });
  });

  it("decides the type from the bytes and refuses anything else", async () => {
    const html = await upload("u1", Buffer.from("<!doctype html><script>alert(1)</script>"), "cv.pdf");
    expect(html.status).toBe(422);
    const exe = await upload("u1", Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]), "cv.pdf");
    expect(exe.status).toBe(422);
    const doc = await upload("u1", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]), "cv.doc");
    expect(doc.body.error.message).toMatch(/Legacy \.doc/);
    const tooBig = await upload("u1", Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(5 * 1024 * 1024)]));
    expect(tooBig.status).toBe(413);
  });

  it("refuses the same file twice, pointing at the existing resume", async () => {
    const first = await upload("u1", makePdf(RESUME_LINES));
    const again = await upload("u1", makePdf(RESUME_LINES));
    expect(again.status).toBe(409);
    expect(again.body.error.details).toEqual({ existingResumeId: first.body.data.id });
    // Another user uploading the same file is unrelated.
    expect((await upload("u2", makePdf(RESUME_LINES))).status).toBe(201);
  });

  it("keeps exactly one primary resume and lets the user rename", async () => {
    const a = (await upload("u1", makePdf(["A resume with enough text to read"]))).body.data;
    const b = (await upload("u1", makePdf(["B resume with enough text to read"]), "b.pdf", "?primary=true")).body.data;
    let list = (await request(built.app).get("/api/v1/resumes").set(auth("u1"))).body.data;
    expect(list.map((r: { id: string; isPrimary: boolean }) => [r.id, r.isPrimary])).toEqual([
      [b.id, true],
      [a.id, false],
    ]);
    const renamed = await request(built.app).patch(`/api/v1/resumes/${a.id}`).set(auth("u1")).send({ label: "Platform CV", isPrimary: true, version: a.version });
    expect(renamed.status).toBe(200);
    list = (await request(built.app).get("/api/v1/resumes").set(auth("u1"))).body.data;
    expect(list.filter((r: { isPrimary: boolean }) => r.isPrimary).map((r: { label: string }) => r.label)).toEqual(["Platform CV"]);
    const stale = await request(built.app).patch(`/api/v1/resumes/${a.id}`).set(auth("u1")).send({ label: "x", version: a.version });
    expect(stale.status).toBe(409);
  });

  it("serves the original file only to its owner, as a download", async () => {
    const bytes = makePdf(RESUME_LINES);
    const id = (await upload("u1", bytes)).body.data.id;
    const file = await request(built.app).get(`/api/v1/resumes/${id}/file`).set(auth("u1")).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    expect(file.status).toBe(200);
    expect(file.headers["content-type"]).toBe("application/pdf");
    expect(file.headers["content-disposition"]).toMatch(/^attachment;/);
    expect(file.headers["x-content-type-options"]).toBe("nosniff");
    expect(Buffer.compare(file.body as Buffer, bytes)).toBe(0);
    for (const path of [`/api/v1/resumes/${id}`, `/api/v1/resumes/${id}/file`]) {
      expect((await request(built.app).get(path).set(auth("u2"))).status).toBe(404);
    }
    expect((await request(built.app).delete(`/api/v1/resumes/${id}`).set(auth("u2"))).status).toBe(404);
  });

  it("applies only reviewed values to the profile, creating it if needed and never removing data", async () => {
    const resume = (await upload("u1", makePdf(RESUME_LINES))).body.data;
    const applied = await request(built.app)
      .post(`/api/v1/resumes/${resume.id}/apply-to-profile`)
      .set(auth("u1"))
      .send({
        version: resume.version,
        profile: {
          displayName: "Ada Rivera",
          currentRole: "Senior Platform Engineer",
          contact: { email: "ada.rivera@example.com", phone: "+1 (415) 555-0142" },
          links: { linkedin: "https://linkedin.com/in/ada-rivera" },
          skills: ["Go", "Kubernetes", "go"],
          experience: [{ organization: "Northwind Systems", role: "Senior Platform Engineer", startDate: "2021-03", current: true }],
        },
      });
    expect(applied.status).toBe(200);
    expect(applied.body.data.added).toEqual({ skills: 2, experience: 1 });
    expect(applied.body.data.resume).toMatchObject({ reviewStatus: "APPLIED" });
    const profile = (await request(built.app).get("/api/v1/profile").set(auth("u1"))).body.data;
    expect(profile).toMatchObject({ displayName: "Ada Rivera", currentRole: "Senior Platform Engineer", contact: { phone: "+1 (415) 555-0142" } });
    expect(profile.links.linkedin).toBe("https://linkedin.com/in/ada-rivera");
    expect(profile.skills.map((s: { name: string }) => s.name)).toEqual(["Go", "Kubernetes"]);

    // A second resume adds what's new without dropping or duplicating anything.
    const second = (await upload("u1", makeDocx(RESUME_LINES))).body.data;
    const again = await request(built.app)
      .post(`/api/v1/resumes/${second.id}/apply-to-profile`)
      .set(auth("u1"))
      .send({ version: second.version, profile: { skills: ["Kubernetes", "Terraform"], experience: [{ organization: "northwind systems", role: "senior platform engineer" }] } });
    expect(again.body.data.added).toEqual({ skills: 1 });
    const after = (await request(built.app).get("/api/v1/profile").set(auth("u1"))).body.data;
    expect(after.skills.map((s: { name: string }) => s.name)).toEqual(["Go", "Kubernetes", "Terraform"]);
    expect(after.experience).toHaveLength(1);
    expect(after.displayName).toBe("Ada Rivera");
  });

  it("validates reviewed values like any profile edit", async () => {
    const resume = (await upload("u1", makePdf(RESUME_LINES))).body.data;
    const bad = await request(built.app)
      .post(`/api/v1/resumes/${resume.id}/apply-to-profile`)
      .set(auth("u1"))
      .send({ version: resume.version, profile: { displayName: "Ada", contact: { email: "not-an-email" }, links: { github: "javascript:alert(1)" } } });
    expect(bad.status).toBe(422);
    expect(bad.body.error.message).toMatch(/contact\.email/);
    expect(bad.body.error.message).toMatch(/links\.github/);
    const unknown = await request(built.app).post(`/api/v1/resumes/${resume.id}/apply-to-profile`).set(auth("u1")).send({ version: resume.version, profile: { role: "x" } });
    expect(unknown.status).toBe(422);
  });

  it("deletes the file itself and promotes another resume to primary", async () => {
    const a = (await upload("u1", makePdf(["First resume with enough text"]))).body.data;
    const b = (await upload("u1", makePdf(["Second resume with enough text"]))).body.data;
    expect((await request(built.app).delete(`/api/v1/resumes/${a.id}`).set(auth("u1"))).status).toBe(204);
    expect(built.db.prepare("SELECT COUNT(*) AS n FROM resume_files WHERE resume_id = ?").get(a.id)).toEqual({ n: 0 });
    const list = (await request(built.app).get("/api/v1/resumes").set(auth("u1"))).body.data;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: b.id, isPrimary: true });
  });

  it("answers malformed JSON with 400, not a server error", async () => {
    const res = await request(built.app).post("/api/v1/profile").set(auth("u1")).set("Content-Type", "application/json").send("{bad");
    expect(res.status).toBe(400);
  });
});
