import Database from "better-sqlite3";
import { InterviewPrep, MockInterview, PracticeAttempt, PrepQuestion } from "../../domain/interviews/types";

export interface InterviewRepository {
  /** Inserts the prep and its generated questions in one transaction. */
  create(prep: InterviewPrep, questions: PrepQuestion[]): Promise<void>;
  findById(prepId: string): Promise<InterviewPrep | null>;
  listByUser(userId: string): Promise<InterviewPrep[]>;
  findActiveForApplication(userId: string, applicationId: string): Promise<InterviewPrep | null>;
  /** Version-guarded. */
  update(prep: InterviewPrep, expectedVersion: number): Promise<boolean>;
  /** Soft-deletes the prep and erases its answers (private content) and mocks. */
  delete(prepId: string, deletedAt: string): Promise<void>;
  listQuestions(prepId: string): Promise<PrepQuestion[]>;
  addQuestion(question: PrepQuestion): Promise<void>;
  setQuestionHidden(questionId: string, hidden: boolean): Promise<void>;
  addAttempt(attempt: PracticeAttempt): Promise<void>;
  findAttempt(attemptId: string): Promise<PracticeAttempt | null>;
  setAttemptConfidence(attemptId: string, confidence: number): Promise<void>;
  listAttempts(prepId: string): Promise<PracticeAttempt[]>;
  addMock(mock: MockInterview): Promise<void>;
  findMock(mockId: string): Promise<MockInterview | null>;
  updateMock(mock: MockInterview): Promise<void>;
  listMocks(prepId: string): Promise<MockInterview[]>;
}

interface PrepRow {
  id: string;
  user_id: string;
  application_id: string | null;
  job_posting_id: string | null;
  company: string;
  role: string;
  interview_type: string;
  interview_at: string | null;
  notes: string | null;
  status: string;
  topics: string;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

const toPrep = (r: PrepRow): InterviewPrep => ({
  id: r.id,
  userId: r.user_id,
  applicationId: r.application_id,
  jobPostingId: r.job_posting_id,
  company: r.company,
  role: r.role,
  interviewType: r.interview_type as InterviewPrep["interviewType"],
  interviewAt: r.interview_at,
  notes: r.notes,
  status: r.status as InterviewPrep["status"],
  topics: JSON.parse(r.topics),
  version: r.version,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  deletedAt: r.deleted_at,
});

const prepParams = (p: InterviewPrep) => ({ ...p, topics: JSON.stringify(p.topics) });

interface QuestionRow {
  id: string;
  prep_id: string;
  user_id: string;
  topic_key: string;
  text: string;
  source: string;
  hint: string | null;
  hidden: number;
  position: number;
  created_at: string;
}

const toQuestion = (r: QuestionRow): PrepQuestion => ({
  id: r.id,
  prepId: r.prep_id,
  userId: r.user_id,
  topicKey: r.topic_key,
  text: r.text,
  source: r.source as PrepQuestion["source"],
  hint: r.hint,
  hidden: r.hidden === 1,
  position: r.position,
  createdAt: r.created_at,
});

interface AttemptRow {
  id: string;
  prep_id: string;
  question_id: string;
  user_id: string;
  mock_id: string | null;
  answer: string;
  duration_seconds: number | null;
  confidence: number | null;
  feedback: string;
  created_at: string;
}

const toAttempt = (r: AttemptRow): PracticeAttempt => ({
  id: r.id,
  prepId: r.prep_id,
  questionId: r.question_id,
  userId: r.user_id,
  mockId: r.mock_id,
  answer: r.answer,
  durationSeconds: r.duration_seconds,
  confidence: r.confidence,
  feedback: JSON.parse(r.feedback),
  createdAt: r.created_at,
});

interface MockRow {
  id: string;
  prep_id: string;
  user_id: string;
  question_ids: string;
  seconds_per_question: number;
  status: string;
  started_at: string;
  completed_at: string | null;
}

const toMock = (r: MockRow): MockInterview => ({
  id: r.id,
  prepId: r.prep_id,
  userId: r.user_id,
  questionIds: JSON.parse(r.question_ids),
  secondsPerQuestion: r.seconds_per_question,
  status: r.status as MockInterview["status"],
  startedAt: r.started_at,
  completedAt: r.completed_at,
});

export class SqliteInterviewRepository implements InterviewRepository {
  constructor(private readonly db: Database.Database) {}

  private insertQuestion(q: PrepQuestion) {
    this.db
      .prepare(
        `INSERT INTO interview_questions (id, prep_id, user_id, topic_key, text, source, hint, hidden, position, created_at)
         VALUES (@id, @prepId, @userId, @topicKey, @text, @source, @hint, @hidden, @position, @createdAt)`
      )
      .run({ ...q, hidden: q.hidden ? 1 : 0 });
  }

  async create(prep: InterviewPrep, questions: PrepQuestion[]): Promise<void> {
    this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO interview_preps (id, user_id, application_id, job_posting_id, company, role, interview_type, interview_at, notes, status, topics, version, created_at, updated_at, deleted_at)
           VALUES (@id, @userId, @applicationId, @jobPostingId, @company, @role, @interviewType, @interviewAt, @notes, @status, @topics, @version, @createdAt, @updatedAt, @deletedAt)`
        )
        .run(prepParams(prep));
      for (const q of questions) this.insertQuestion(q);
    })();
  }

  async findById(prepId: string): Promise<InterviewPrep | null> {
    const row = this.db.prepare("SELECT * FROM interview_preps WHERE id = ?").get(prepId) as PrepRow | undefined;
    return row ? toPrep(row) : null;
  }

  async listByUser(userId: string): Promise<InterviewPrep[]> {
    return (
      this.db
        .prepare("SELECT * FROM interview_preps WHERE user_id = ? AND deleted_at IS NULL ORDER BY CASE WHEN interview_at IS NULL THEN 1 ELSE 0 END, interview_at ASC, created_at DESC")
        .all(userId) as PrepRow[]
    ).map(toPrep);
  }

  async findActiveForApplication(userId: string, applicationId: string): Promise<InterviewPrep | null> {
    const row = this.db
      .prepare("SELECT * FROM interview_preps WHERE user_id = ? AND application_id = ? AND deleted_at IS NULL AND status = 'ACTIVE'")
      .get(userId, applicationId) as PrepRow | undefined;
    return row ? toPrep(row) : null;
  }

  async update(prep: InterviewPrep, expectedVersion: number): Promise<boolean> {
    return (
      this.db
        .prepare(
          `UPDATE interview_preps SET interview_type = @interviewType, interview_at = @interviewAt, notes = @notes, status = @status, topics = @topics,
             version = @version, updated_at = @updatedAt
           WHERE id = @id AND version = @expectedVersion AND deleted_at IS NULL`
        )
        .run({ ...prepParams(prep), expectedVersion }).changes === 1
    );
  }

  async delete(prepId: string, deletedAt: string): Promise<void> {
    this.db.transaction(() => {
      this.db.prepare("DELETE FROM interview_attempts WHERE prep_id = ?").run(prepId);
      this.db.prepare("DELETE FROM interview_mocks WHERE prep_id = ?").run(prepId);
      this.db.prepare("UPDATE interview_preps SET deleted_at = ?, updated_at = ?, notes = NULL, version = version + 1 WHERE id = ?").run(deletedAt, deletedAt, prepId);
    })();
  }

  async listQuestions(prepId: string): Promise<PrepQuestion[]> {
    return (this.db.prepare("SELECT * FROM interview_questions WHERE prep_id = ? ORDER BY position ASC").all(prepId) as QuestionRow[]).map(toQuestion);
  }

  async addQuestion(question: PrepQuestion): Promise<void> {
    this.insertQuestion(question);
  }

  async setQuestionHidden(questionId: string, hidden: boolean): Promise<void> {
    this.db.prepare("UPDATE interview_questions SET hidden = ? WHERE id = ?").run(hidden ? 1 : 0, questionId);
  }

  async addAttempt(a: PracticeAttempt): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO interview_attempts (id, prep_id, question_id, user_id, mock_id, answer, duration_seconds, confidence, feedback, created_at)
         VALUES (@id, @prepId, @questionId, @userId, @mockId, @answer, @durationSeconds, @confidence, @feedback, @createdAt)`
      )
      .run({ ...a, feedback: JSON.stringify(a.feedback) });
  }

  async findAttempt(attemptId: string): Promise<PracticeAttempt | null> {
    const row = this.db.prepare("SELECT * FROM interview_attempts WHERE id = ?").get(attemptId) as AttemptRow | undefined;
    return row ? toAttempt(row) : null;
  }

  async setAttemptConfidence(attemptId: string, confidence: number): Promise<void> {
    this.db.prepare("UPDATE interview_attempts SET confidence = ? WHERE id = ?").run(confidence, attemptId);
  }

  async listAttempts(prepId: string): Promise<PracticeAttempt[]> {
    return (this.db.prepare("SELECT * FROM interview_attempts WHERE prep_id = ? ORDER BY created_at ASC, id ASC").all(prepId) as AttemptRow[]).map(toAttempt);
  }

  async addMock(m: MockInterview): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO interview_mocks (id, prep_id, user_id, question_ids, seconds_per_question, status, started_at, completed_at)
         VALUES (@id, @prepId, @userId, @questionIds, @secondsPerQuestion, @status, @startedAt, @completedAt)`
      )
      .run({ ...m, questionIds: JSON.stringify(m.questionIds) });
  }

  async findMock(mockId: string): Promise<MockInterview | null> {
    const row = this.db.prepare("SELECT * FROM interview_mocks WHERE id = ?").get(mockId) as MockRow | undefined;
    return row ? toMock(row) : null;
  }

  async updateMock(m: MockInterview): Promise<void> {
    this.db.prepare("UPDATE interview_mocks SET status = ?, completed_at = ? WHERE id = ?").run(m.status, m.completedAt, m.id);
  }

  async listMocks(prepId: string): Promise<MockInterview[]> {
    return (this.db.prepare("SELECT * FROM interview_mocks WHERE prep_id = ? ORDER BY started_at DESC").all(prepId) as MockRow[]).map(toMock);
  }
}
