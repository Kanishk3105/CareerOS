import Database from "better-sqlite3";

/**
 * SQLite stands in for the relational store during this vertical slice
 * (Docker/Postgres are unavailable in this environment). It is a real
 * embedded relational database with transactions, constraints, and
 * indexes (ARCH-005 §4) accessed only through the repository interfaces
 * in ./types.ts, so swapping to Postgres later touches no business logic.
 */
export function createDatabase(path: string): Database.Database {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  addColumns(db);
  return db;
}

/**
 * Additive, idempotent column migrations for databases created before a
 * column existed (CREATE TABLE IF NOT EXISTS never alters an old table).
 */
const ADDED_COLUMNS: Array<[table: string, column: string, ddl: string]> = [
  ["user_profiles", "contact", "TEXT NOT NULL DEFAULT '{\"email\":null,\"phone\":null}'"],
  ["user_profiles", "links", "TEXT NOT NULL DEFAULT '{\"linkedin\":null,\"github\":null,\"portfolio\":null,\"website\":null}'"],
  ["user_profiles", "projects", "TEXT NOT NULL DEFAULT '[]'"],
  ["user_profiles", "achievements", "TEXT NOT NULL DEFAULT '[]'"],
  ["user_profiles", "interests", "TEXT NOT NULL DEFAULT '[]'"],
  ["job_postings", "description", "TEXT"],
  ["job_postings", "work_arrangement", "TEXT"],
  ["job_postings", "questions", "TEXT NOT NULL DEFAULT '[]'"],
];

function addColumns(db: Database.Database): void {
  for (const [table, column, ddl] of ADDED_COLUMNS) {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!columns.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
    }
  }
}

function migrate(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      professional_summary TEXT,
      current_role TEXT,
      employment_status TEXT,
      industry TEXT,
      seniority TEXT,
      years_of_experience REAL,
      location TEXT NOT NULL,
      timezone TEXT,
      skills TEXT NOT NULL,
      education TEXT NOT NULL,
      experience TEXT NOT NULL,
      certifications TEXT NOT NULL,
      career_goals TEXT NOT NULL,
      preferences TEXT NOT NULL,
      status TEXT NOT NULL,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS memory_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      category TEXT NOT NULL,
      content TEXT NOT NULL,
      source_subsystem TEXT,
      source_record_id TEXT,
      source_timestamp TEXT,
      created_by TEXT NOT NULL,
      confidence TEXT NOT NULL,
      visibility TEXT NOT NULL,
      status TEXT NOT NULL,
      superseded_by_item_id TEXT,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_memory_items_user_id ON memory_items(user_id);
    CREATE INDEX IF NOT EXISTS idx_memory_items_user_category ON memory_items(user_id, category);

    CREATE TABLE IF NOT EXISTS job_postings (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      location TEXT NOT NULL,
      employment_type TEXT NOT NULL,
      required_skills TEXT NOT NULL,
      preferred_skills TEXT NOT NULL,
      min_experience_years REAL,
      status TEXT NOT NULL,
      source TEXT NOT NULL,
      version INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS match_results (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      job_id TEXT NOT NULL,
      score INTEGER NOT NULL,
      matched_requirements TEXT NOT NULL,
      missing_requirements TEXT NOT NULL,
      risks TEXT NOT NULL,
      recommendation TEXT NOT NULL,
      confidence TEXT NOT NULL,
      provenance TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_match_results_user_id ON match_results(user_id);

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL,
      email_verified INTEGER NOT NULL,
      failed_login_count INTEGER NOT NULL,
      locked_until TEXT,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      token_hash TEXT NOT NULL UNIQUE,
      family_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      replaced_by_token_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_id ON refresh_tokens(family_id);
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);

    CREATE TABLE IF NOT EXISTS verification_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      type TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_verification_tokens_user_id ON verification_tokens(user_id);

    CREATE TABLE IF NOT EXISTS revoked_access_tokens (
      jti TEXT PRIMARY KEY,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      user_id TEXT,
      request_id TEXT,
      outcome TEXT NOT NULL,
      metadata TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_events_user_id ON audit_events(user_id);

    CREATE TABLE IF NOT EXISTS job_applications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      company_name TEXT,
      company_website TEXT,
      industry TEXT,
      job_title TEXT,
      job_description TEXT,
      job_location TEXT,
      employment_type TEXT,
      work_arrangement TEXT,
      salary_min REAL,
      salary_max REAL,
      salary_currency TEXT,
      job_url TEXT,
      job_posting_id TEXT,
      source_match_id TEXT,
      origin TEXT NOT NULL,
      source TEXT,
      status TEXT NOT NULL,
      archived_from_status TEXT,
      priority TEXT NOT NULL,
      tags TEXT NOT NULL,
      notes TEXT,
      contacts TEXT NOT NULL,
      documents TEXT NOT NULL,
      applied_at TEXT,
      last_activity_at TEXT NOT NULL,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_job_applications_user_id ON job_applications(user_id, deleted_at);

    CREATE TABLE IF NOT EXISTS application_status_history (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES job_applications(id),
      user_id TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      source TEXT NOT NULL,
      actor_user_id TEXT,
      note TEXT,
      changed_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_application_status_history_app ON application_status_history(application_id);
    CREATE INDEX IF NOT EXISTS idx_application_status_history_user ON application_status_history(user_id);

    CREATE TABLE IF NOT EXISTS application_activities (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES job_applications(id),
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      occurred_at TEXT NOT NULL,
      notes TEXT,
      contact_name TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_application_activities_app ON application_activities(application_id);

    CREATE TABLE IF NOT EXISTS application_deadlines (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES job_applications(id),
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      due_at TEXT NOT NULL,
      notes TEXT,
      contact_name TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_application_deadlines_app ON application_deadlines(application_id);
    CREATE INDEX IF NOT EXISTS idx_application_deadlines_user_open ON application_deadlines(user_id, completed_at, due_at);

    CREATE TABLE IF NOT EXISTS resumes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      label TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      extraction_status TEXT NOT NULL,
      extraction TEXT,
      text TEXT,
      review_status TEXT NOT NULL,
      applied_to_profile_at TEXT,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_resumes_user ON resumes(user_id, deleted_at);

    CREATE TABLE IF NOT EXISTS resume_files (
      resume_id TEXT PRIMARY KEY REFERENCES resumes(id),
      content BLOB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS application_answers (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      question_key TEXT NOT NULL,
      label TEXT NOT NULL,
      answer TEXT NOT NULL,
      category TEXT NOT NULL,
      sensitive INTEGER NOT NULL,
      use_count INTEGER NOT NULL DEFAULT 0,
      last_used_at TEXT,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (user_id, question_key)
    );

    CREATE TABLE IF NOT EXISTS application_submissions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      application_id TEXT NOT NULL REFERENCES job_applications(id),
      job_posting_id TEXT NOT NULL,
      resume_id TEXT NOT NULL,
      channel TEXT NOT NULL,
      snapshot TEXT NOT NULL,
      idempotency_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, idempotency_key)
    );
    CREATE INDEX IF NOT EXISTS idx_application_submissions_app ON application_submissions(application_id);

    CREATE TABLE IF NOT EXISTS agent_runs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      agent TEXT NOT NULL,
      trigger TEXT NOT NULL,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      summary TEXT,
      details TEXT NOT NULL DEFAULT '{}',
      error TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_agent_runs_user ON agent_runs(user_id, agent, started_at);

    CREATE TABLE IF NOT EXISTS agent_approvals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      run_id TEXT NOT NULL REFERENCES agent_runs(id),
      agent TEXT NOT NULL,
      kind TEXT NOT NULL,
      subject_key TEXT NOT NULL,
      title TEXT NOT NULL,
      why TEXT NOT NULL,
      what TEXT NOT NULL,
      needs TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL,
      result TEXT,
      created_at TEXT NOT NULL,
      decided_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_agent_approvals_user ON agent_approvals(user_id, status);

    CREATE TABLE IF NOT EXISTS interview_preps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      application_id TEXT,
      job_posting_id TEXT,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      interview_type TEXT NOT NULL,
      interview_at TEXT,
      notes TEXT,
      status TEXT NOT NULL,
      topics TEXT NOT NULL,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_interview_preps_user ON interview_preps(user_id, deleted_at);

    CREATE TABLE IF NOT EXISTS interview_questions (
      id TEXT PRIMARY KEY,
      prep_id TEXT NOT NULL REFERENCES interview_preps(id),
      user_id TEXT NOT NULL,
      topic_key TEXT NOT NULL,
      text TEXT NOT NULL,
      source TEXT NOT NULL,
      hint TEXT,
      hidden INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_interview_questions_prep ON interview_questions(prep_id);

    CREATE TABLE IF NOT EXISTS interview_attempts (
      id TEXT PRIMARY KEY,
      prep_id TEXT NOT NULL REFERENCES interview_preps(id),
      question_id TEXT NOT NULL REFERENCES interview_questions(id),
      user_id TEXT NOT NULL,
      mock_id TEXT,
      answer TEXT NOT NULL,
      duration_seconds INTEGER,
      confidence INTEGER,
      feedback TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_interview_attempts_prep ON interview_attempts(prep_id);

    CREATE TABLE IF NOT EXISTS interview_mocks (
      id TEXT PRIMARY KEY,
      prep_id TEXT NOT NULL REFERENCES interview_preps(id),
      user_id TEXT NOT NULL,
      question_ids TEXT NOT NULL,
      seconds_per_question INTEGER NOT NULL,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL,
      completed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_interview_mocks_prep ON interview_mocks(prep_id);
  `);
}
