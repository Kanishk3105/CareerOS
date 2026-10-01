/**
 * Development seed for the job catalog. External job ingestion (ARCH-017)
 * isn't built yet, so a local database otherwise has no postings to
 * browse or match against. Companies are fictional. Idempotent: postings
 * are upserted by id, so re-running refreshes them rather than duplicating.
 *
 *   DB_PATH=./careeros.sqlite npm run seed:jobs
 */
import { createDatabase } from "../src/repositories/sqlite/db";
import { SqliteJobPostingRepository } from "../src/repositories/sqlite/jobPostingRepository";
import { JobPosting } from "../src/domain/matching/types";
import { JobQuestion } from "../src/domain/apply/types";
import { jobSpecificQuestion, standardQuestion } from "../src/services/apply/questionCatalog";

const dbPath = process.env.DB_PATH;
if (!dbPath || dbPath === ":memory:") {
  console.error("Set DB_PATH to the file database your backend uses, e.g. DB_PATH=./careeros.sqlite npm run seed:jobs");
  process.exit(1);
}

type Seed = [title: string, company: string, location: string, type: string, required: string[], preferred: string[], years: number | null];

const SEEDS: Seed[] = [
  ["Staff Platform Engineer", "Halcyon Grid", "Remote", "full-time", ["Go", "Kubernetes", "PostgreSQL"], ["Terraform", "Kafka"], 7],
  ["Senior Backend Engineer", "Lumen Freight", "Berlin", "full-time", ["TypeScript", "Node.js", "PostgreSQL"], ["Kafka", "AWS"], 5],
  ["Backend Engineer", "Northwind Ledger", "London", "full-time", ["Python", "Django", "PostgreSQL"], ["Celery", "Docker"], 2],
  ["Site Reliability Engineer", "Quiet Harbor Systems", "Remote", "full-time", ["Kubernetes", "Prometheus", "Go"], ["Terraform", "GCP"], 4],
  ["Data Platform Engineer", "Tidewater Analytics", "Amsterdam", "full-time", ["Python", "Spark", "SQL"], ["Airflow", "dbt"], 3],
  ["Machine Learning Engineer", "Parallax Health", "Remote", "full-time", ["Python", "PyTorch", "SQL"], ["Kubernetes", "MLflow"], 3],
  ["Frontend Engineer", "Orchard & Loom", "Lisbon", "full-time", ["TypeScript", "React", "CSS"], ["Three.js", "Accessibility"], 2],
  ["Full-Stack Engineer", "Brightline Civic", "Remote", "full-time", ["TypeScript", "React", "Node.js"], ["PostgreSQL", "GraphQL"], 3],
  ["Engineering Manager, Infrastructure", "Halcyon Grid", "Remote", "full-time", ["Leadership", "Kubernetes", "Go"], ["Hiring", "Incident Management"], 8],
  ["Senior Data Engineer", "Meridian Commons", "Toronto", "full-time", ["Python", "SQL", "Airflow"], ["Snowflake", "dbt"], 5],
  ["Platform Engineer", "Coldframe Robotics", "Munich", "full-time", ["Go", "Docker", "Linux"], ["Kubernetes", "C++"], 3],
  ["Security Engineer", "Ironbark Labs", "Remote", "full-time", ["Python", "AWS", "Threat Modeling"], ["Kubernetes", "Go"], 4],
  ["Mobile Engineer", "Kestrel Travel", "Barcelona", "full-time", ["Kotlin", "Swift"], ["GraphQL", "CI/CD"], 3],
  ["DevOps Engineer (Contract)", "Saltmarsh Energy", "Remote", "contract", ["Terraform", "AWS", "CI/CD"], ["Kubernetes", "Python"], 4],
  ["Junior Backend Engineer", "Pebble Finance", "Dublin", "full-time", ["Python", "SQL"], ["Django", "Docker"], 0],
  ["Staff Backend Engineer", "Lumen Freight", "Remote", "full-time", ["Go", "PostgreSQL", "Distributed Systems"], ["Kafka", "Kubernetes"], 8],
  ["Analytics Engineer", "Tidewater Analytics", "Remote", "full-time", ["SQL", "dbt"], ["Python", "Looker"], 2],
  ["Developer Experience Engineer", "Brightline Civic", "Remote", "full-time", ["TypeScript", "Node.js", "Documentation"], ["Kubernetes", "Go"], 4],
  ["Infrastructure Engineer", "Quiet Harbor Systems", "Stockholm", "full-time", ["Linux", "Terraform", "Go"], ["Kubernetes", "Ceph"], 5],
  ["AI Platform Engineer", "Parallax Health", "London", "full-time", ["Python", "Kubernetes", "PyTorch"], ["Ray", "Go"], 5],
  ["Backend Engineer, Payments", "Pebble Finance", "Remote", "full-time", ["Java", "PostgreSQL", "Kafka"], ["Kubernetes"], 3],
  ["Software Engineer Intern", "Coldframe Robotics", "Munich", "internship", ["Python"], ["C++", "ROS"], null],
  ["Principal Engineer", "Meridian Commons", "Remote", "full-time", ["Distributed Systems", "Go", "Leadership"], ["Kubernetes", "PostgreSQL"], 10],
  ["Cloud Engineer (Part-time)", "Saltmarsh Energy", "Oslo", "part-time", ["AWS", "Python"], ["Terraform"], 2],
];

const EU = new Set(["Berlin", "Amsterdam", "Lisbon", "Munich", "Barcelona", "Dublin", "Stockholm"]);
const listFormat = new Intl.ListFormat("en", { type: "conjunction" });
const orFormat = new Intl.ListFormat("en", { type: "disjunction" });

/** What applying asks, following the patterns real application forms use for each location and role type. */
function questionsFor([title, company, location, type]: Seed, index: number): JobQuestion[] {
  const q: JobQuestion[] = [standardQuestion("years_experience"), standardQuestion("linkedin_url", false)];
  if (/engineer|developer/i.test(title)) q.push(standardQuestion("github_url", false));
  if (EU.has(location)) q.push(standardQuestion("work_authorization:EU"), standardQuestion("requires_sponsorship:EU"));
  else if (location === "London") q.push(standardQuestion("work_authorization:UK"), standardQuestion("requires_sponsorship:UK"));
  else if (location === "Toronto") q.push(standardQuestion("work_authorization:CA"));
  else q.push(standardQuestion("timezone_overlap:CET"));
  if (location !== "Remote") q.push(standardQuestion("willing_to_relocate"));
  if (/reliability|platform|infrastructure|devops/i.test(title)) q.push(standardQuestion("on_call"));
  if (type !== "internship") q.push(standardQuestion("notice_period"));
  // Some employers ask for salary expectations up front; most don't.
  if (index % 3 === 0) q.push(standardQuestion("salary_expectation"));
  if (index % 4 === 1) q.push(jobSpecificQuestion("why_company", `What draws you to ${company}?`));
  if (index % 5 === 2) q.push(standardQuestion("gender_identity", false));
  return q;
}

function describe([title, company, location, type, required, preferred, years]: Seed): string {
  const where = location === "Remote" ? "remotely" : `in ${location}`;
  const experience = years ? ` It asks for at least ${years} years of experience.` : "";
  const plus = preferred.length ? ` Experience with ${orFormat.format(preferred)} is a plus.` : "";
  return `${company} is hiring a ${title} (${type}) to work ${where}. The role centres on ${listFormat.format(required)}.${plus}${experience}`;
}

const db = createDatabase(dbPath);
const repo = new SqliteJobPostingRepository(db);
const now = Date.now();

SEEDS.forEach((seed, i) => {
  const [title, company, location, type, required, preferred, years] = seed;
  const posting: JobPosting = {
    id: `seed-job-${String(i + 1).padStart(2, "0")}`,
    title,
    company,
    location,
    employmentType: type,
    requiredSkills: required,
    preferredSkills: preferred,
    minExperienceYears: years,
    status: "ACTIVE",
    source: "dev-seed",
    description: describe(seed),
    workArrangement: location === "Remote" ? "REMOTE" : "ONSITE",
    questions: questionsFor(seed, i),
    version: 2,
    // Staggered so "newest first" ordering is meaningful.
    updatedAt: new Date(now - i * 3_600_000).toISOString(),
  };
  repo.upsert(posting);
});

db.close();
console.log(`Seeded ${SEEDS.length} job postings into ${dbPath}`);
