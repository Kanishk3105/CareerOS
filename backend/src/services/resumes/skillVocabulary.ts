/**
 * A fixed vocabulary of widely used technical skills, with the spellings
 * resumes commonly use. It lets the parser recognise a skill mentioned
 * anywhere (not only under "Skills") without guessing: a term is reported
 * only when it literally appears in the resume.
 */
const VOCABULARY: Array<[canonical: string, ...aliases: string[]]> = [
  ["Python"], ["Java"], ["JavaScript", "JS"], ["TypeScript", "TS"], ["Go", "Golang"], ["Rust"], ["C"], ["C++", "CPP"], ["C#", "C Sharp"],
  ["Ruby"], ["PHP"], ["Swift"], ["Kotlin"], ["Scala"], ["R"], ["MATLAB"], ["Elixir"], ["Haskell"], ["Dart"], ["Bash", "Shell"],
  ["SQL"], ["PostgreSQL", "Postgres"], ["MySQL"], ["SQLite"], ["MongoDB", "Mongo"], ["Redis"], ["Cassandra"], ["DynamoDB"], ["Elasticsearch"],
  ["Snowflake"], ["BigQuery"], ["Redshift"], ["ClickHouse"], ["Neo4j"],
  ["React", "React.js", "ReactJS"], ["Next.js", "NextJS"], ["Vue", "Vue.js"], ["Angular"], ["Svelte"], ["Node.js", "NodeJS", "Node"],
  ["Express", "Express.js"], ["Django"], ["Flask"], ["FastAPI"], ["Spring", "Spring Boot"], ["Rails", "Ruby on Rails"], [".NET", "dotnet", "ASP.NET"],
  ["GraphQL"], ["REST", "REST APIs", "RESTful"], ["gRPC"], ["HTML", "HTML5"], ["CSS", "CSS3"], ["Tailwind", "Tailwind CSS"], ["Three.js"],
  ["AWS", "Amazon Web Services"], ["GCP", "Google Cloud"], ["Azure"], ["Docker"], ["Kubernetes", "K8s"], ["Terraform"], ["Ansible"],
  ["Helm"], ["Linux"], ["CI/CD"], ["GitHub Actions"], ["Jenkins"], ["Git"], ["Prometheus"], ["Grafana"], ["Datadog"], ["Nginx"],
  ["Kafka", "Apache Kafka"], ["RabbitMQ"], ["Spark", "Apache Spark", "PySpark"], ["Airflow", "Apache Airflow"], ["dbt"], ["Hadoop"], ["Flink"],
  ["Pandas"], ["NumPy"], ["scikit-learn", "sklearn"], ["TensorFlow"], ["PyTorch"], ["Keras"], ["JAX"], ["Hugging Face", "HuggingFace"],
  ["LLMs", "LLM", "Large Language Models"], ["LangChain"], ["RAG", "Retrieval-Augmented Generation"], ["NLP", "Natural Language Processing"],
  ["Computer Vision"], ["Machine Learning", "ML"], ["Deep Learning"], ["MLOps"], ["Data Analysis"], ["Statistics"], ["Tableau"], ["Power BI"],
  ["Excel"], ["Figma"], ["Jira"], ["Agile"], ["Scrum"], ["Microservices"], ["Distributed Systems"], ["System Design"], ["Security"],
  ["OAuth"], ["Playwright"], ["Cypress"], ["Jest"], ["Vitest"], ["Selenium"], ["iOS"], ["Android"], ["React Native"], ["Flutter"],
  ["Unity"], ["Solidity"], ["Product Management"], ["Technical Writing"], ["Leadership"], ["Mentoring"], ["Communication"],
];

// Short aliases that are also ordinary words or letters are only accepted inside a Skills section.
const AMBIGUOUS = new Set(["c", "r", "go", "js", "ts", "ml", "node", "shell", "rest", "security", "communication", "leadership", "excel", "spring", "unity", "agile", "git"]);

const LOOKUP = new Map<string, string>();
for (const [canonical, ...aliases] of VOCABULARY) {
  for (const term of [canonical, ...aliases]) LOOKUP.set(term.toLowerCase(), canonical);
}

/** Canonical spelling for a known skill (case-insensitive), or null. */
export function canonicalSkill(term: string): string | null {
  return LOOKUP.get(term.trim().toLowerCase()) ?? null;
}

function escape(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const UNAMBIGUOUS_PATTERNS = [...LOOKUP.entries()]
  .filter(([term]) => !AMBIGUOUS.has(term))
  .sort((a, b) => b[0].length - a[0].length)
  .map(([term, canonical]) => ({ canonical, re: new RegExp(`(^|[^\\w+#.])${escape(term)}(?![\\w+#])`, "i") }));

/** Known skills that literally appear in `line` (unambiguous spellings only). */
export function skillsMentionedIn(line: string): string[] {
  const found = new Set<string>();
  for (const { canonical, re } of UNAMBIGUOUS_PATTERNS) {
    if (re.test(line)) found.add(canonical);
  }
  return [...found];
}
