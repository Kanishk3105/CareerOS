import { JobQuestion, SavedAnswer } from "../../domain/apply/types";
import { NotFoundError, ValidationError } from "../../common/errors";
import { findStandardQuestion, isProfileAnswered, listStandardQuestions, validateAnswer } from "../../services/apply/questionCatalog";
import { writeAudit } from "../auth/audit";
import { CareerContextDeps } from "../career/careerContext";

export type AnswerView = Omit<SavedAnswer, "userId">;

const toView = ({ userId: _userId, ...rest }: SavedAnswer): AnswerView => rest;

/**
 * Application-question memory. Only shared, standard questions can be
 * remembered — an answer about one employer is never reused for another,
 * and questions the profile already answers (links, years) stay on the
 * profile so there is one place to change them.
 */
export class ListAnswersUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string): Promise<{ answers: AnswerView[]; questions: JobQuestion[] }> {
    const answers = await this.deps.answerRepository.listByUser(userId);
    return { answers: answers.map(toView), questions: listStandardQuestions().filter((q) => !isProfileAnswered(q.key)) };
  }
}

export class SaveAnswerUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string, questionKey: string, input: unknown): Promise<AnswerView> {
    const question = findStandardQuestion(questionKey);
    if (!question || isProfileAnswered(questionKey)) throw new ValidationError("Only shared application questions can be remembered");
    const body = (input ?? {}) as { answer?: unknown };
    if (typeof body.answer !== "string") throw new ValidationError("answer must be a string");
    const answer = body.answer.trim();
    const problem = validateAnswer(question, answer);
    if (problem) throw new ValidationError(problem);
    const now = this.deps.clock().toISOString();
    const saved = await this.deps.answerRepository.upsert({
      id: this.deps.idGenerator(),
      userId,
      questionKey,
      label: question.label,
      answer,
      category: question.category,
      sensitive: question.sensitive,
      useCount: 0,
      lastUsedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "APPLICATION_ANSWER_SAVED",
      userId,
      outcome: "success",
      metadata: { questionKey, sensitive: question.sensitive },
    });
    return toView(saved);
  }
}

export class DeleteAnswerUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string, questionKey: string): Promise<void> {
    if (!(await this.deps.answerRepository.delete(userId, questionKey))) throw new NotFoundError("Saved answer not found");
    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "APPLICATION_ANSWER_DELETED",
      userId,
      outcome: "success",
      metadata: { questionKey },
    });
  }
}
