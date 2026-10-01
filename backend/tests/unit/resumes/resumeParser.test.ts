import { describe, expect, it } from "vitest";
import { parseResume, toIsoMonth, yearsFromRanges } from "../../../src/services/resumes/resumeParser";
import { normalizeText } from "../../../src/services/resumes/textExtraction";

const NOW = new Date("2026-09-01T00:00:00.000Z");

export const SAMPLE_RESUME = normalizeText(`
ADA RIVERA
Senior Platform Engineer
ada.rivera@example.com | +1 (415) 555-0142 | Lisbon, Portugal
linkedin.com/in/ada-rivera | github.com/adarivera | adarivera.dev

SUMMARY
Platform engineer with a focus on developer experience and reliable infrastructure.
Led migrations of 40 services to Kubernetes.

EXPERIENCE
Senior Platform Engineer | Northwind Systems
Mar 2021 – Present
• Built a self-service deployment platform on Kubernetes and Terraform used by 30 teams.
• Cut p95 deploy time from 25 to 6 minutes.

Software Engineer, Brightline Labs
Jun 2018 - Feb 2021
- Designed PostgreSQL schemas and Go services for billing.

EDUCATION
University of Porto
BSc in Computer Science, 2014 – 2018

SKILLS
Languages: Go, Python, SQL, TypeScript
Infrastructure: Kubernetes, Terraform, AWS, Docker; CI/CD

PROJECTS
Tracewell – open-source tracing sidecar written in Rust
• https://github.com/adarivera/tracewell
Tech: Rust, gRPC

CERTIFICATIONS
Certified Kubernetes Administrator (CKA), 2022

AWARDS
• Northwind Engineering Award 2023
`);

describe("parseResume", () => {
  const result = parseResume(SAMPLE_RESUME, NOW);

  it("reads identity and contact details, quoting where each came from", () => {
    expect(result.name).toEqual({ value: "Ada Rivera", evidence: "ADA RIVERA" });
    expect(result.headline?.value).toBe("Senior Platform Engineer");
    expect(result.email?.value).toBe("ada.rivera@example.com");
    expect(result.phone?.value).toBe("+1 (415) 555-0142");
    expect(result.location?.value).toBe("Lisbon, Portugal");
    expect(result.links.linkedin?.value).toBe("https://linkedin.com/in/ada-rivera");
    expect(result.links.github?.value).toBe("https://github.com/adarivera");
    expect(result.links.portfolio?.value).toBe("https://adarivera.dev");
  });

  it("splits experience entries, telling roles from employers", () => {
    expect(result.experience).toHaveLength(2);
    expect(result.experience[0]).toMatchObject({
      role: "Senior Platform Engineer",
      organization: "Northwind Systems",
      startDate: "2021-03",
      endDate: null,
      current: true,
      uncertain: false,
    });
    expect(result.experience[0]!.bullets).toHaveLength(2);
    expect(result.experience[1]).toMatchObject({ role: "Software Engineer", organization: "Brightline Labs", startDate: "2018-06", endDate: "2021-02" });
  });

  it("derives years of experience only from the dates it found", () => {
    // Jun 2018 → Sep 2026 with no gap.
    expect(result.yearsOfExperience).toBe(8.5);
    expect(yearsFromRanges([], NOW)).toBeNull();
  });

  it("reads education, skills, projects, certifications and achievements", () => {
    expect(result.education[0]).toMatchObject({ institution: "University of Porto", degree: "BSc in Computer Science", fieldOfStudy: "Computer Science", completionDate: "2018" });
    const skills = result.skills.map((s) => s.value);
    expect(skills).toEqual(expect.arrayContaining(["Go", "Python", "SQL", "TypeScript", "Kubernetes", "Terraform", "AWS", "Docker", "CI/CD", "PostgreSQL", "Rust", "gRPC"]));
    expect(new Set(skills.map((s) => s.toLowerCase())).size).toBe(skills.length);
    expect(result.projects[0]).toMatchObject({ name: "Tracewell", url: "https://github.com/adarivera/tracewell" });
    expect(result.projects[0]!.technologies).toEqual(expect.arrayContaining(["Rust", "gRPC"]));
    expect(result.certifications[0]!.value).toMatch(/^Certified Kubernetes Administrator/);
    expect(result.achievements[0]!.value).toBe("Northwind Engineering Award 2023");
    expect(result.sectionsFound).toEqual(expect.arrayContaining(["SUMMARY", "EXPERIENCE", "EDUCATION", "SKILLS", "PROJECTS", "CERTIFICATIONS", "ACHIEVEMENTS"]));
    expect(result.warnings).toEqual([]);
  });

  it("never invents values that aren't in the text", () => {
    const sparse = parseResume("Just some notes about my week.", NOW);
    expect(sparse).toMatchObject({ name: null, email: null, phone: null, experience: [], education: [], yearsOfExperience: null });
    expect(sparse.warnings).toContain("No email address was found.");
    // Every extracted skill is literally present in the source.
    for (const s of result.skills) expect(SAMPLE_RESUME.toLowerCase()).toContain(s.evidence.toLowerCase());
  });

  it("flags role/employer ambiguity instead of guessing silently", () => {
    const ambiguous = parseResume("EXPERIENCE\nNorthwind | Brightline\n2019 - 2020", NOW);
    expect(ambiguous.experience[0]!.uncertain).toBe(true);
    expect(ambiguous.warnings.join(" ")).toMatch(/swapped/);
  });
});

describe("toIsoMonth", () => {
  it("normalizes the common resume date forms", () => {
    expect(toIsoMonth("Mar 2021")).toBe("2021-03");
    expect(toIsoMonth("September 2019")).toBe("2019-09");
    expect(toIsoMonth("03/2021")).toBe("2021-03");
    expect(toIsoMonth("2020")).toBe("2020");
    expect(toIsoMonth("Present")).toBeNull();
  });
});
