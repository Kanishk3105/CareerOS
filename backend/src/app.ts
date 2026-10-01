import express, { Express } from "express";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { createDatabase } from "./repositories/sqlite/db";
import { SqliteCareerProfileRepository } from "./repositories/sqlite/careerProfileRepository";
import { SqliteCareerMemoryRepository } from "./repositories/sqlite/careerMemoryRepository";
import { SqliteJobPostingRepository } from "./repositories/sqlite/jobPostingRepository";
import { SqliteMatchResultRepository } from "./repositories/sqlite/matchResultRepository";
import { MatchJobUseCase } from "./application/matching/matchJobUseCase";
import { JobMatchingController } from "./api/controllers/jobMatchingController";
import { createJobMatchingRoutes } from "./api/routes/jobMatchingRoutes";
import { errorHandler } from "./api/errorHandler";

import { SqliteUserRepository } from "./repositories/sqlite/userRepository";
import { SqliteRefreshTokenRepository } from "./repositories/sqlite/refreshTokenRepository";
import { SqliteVerificationTokenRepository } from "./repositories/sqlite/verificationTokenRepository";
import { SqliteRevokedAccessTokenRepository } from "./repositories/sqlite/revokedAccessTokenRepository";
import { SqliteAuditEventRepository } from "./repositories/sqlite/auditEventRepository";
import { PasswordService } from "./services/auth/passwordService";
import { TokenService } from "./services/auth/tokenService";
import { ConsoleEmailDispatcher, EmailDispatcher } from "./services/auth/emailDispatcher";
import { AuthDeps } from "./application/auth/deps";
import { RegisterUserUseCase } from "./application/auth/registerUserUseCase";
import { LoginUseCase } from "./application/auth/loginUseCase";
import { RefreshTokenUseCase } from "./application/auth/refreshTokenUseCase";
import { LogoutUseCase } from "./application/auth/logoutUseCase";
import { ChangePasswordUseCase } from "./application/auth/changePasswordUseCase";
import { RequestPasswordResetUseCase, ConfirmPasswordResetUseCase } from "./application/auth/passwordResetUseCase";
import {
  ConfirmEmailVerificationUseCase,
  ResendEmailVerificationUseCase,
} from "./application/auth/emailVerificationUseCase";
import { GetSessionUseCase } from "./application/auth/sessionUseCase";
import { AuthController } from "./api/controllers/authController";
import { createAuthRoutes } from "./api/routes/authRoutes";
import { config } from "./config";

import { SqliteUserProfileRepository } from "./repositories/sqlite/userProfileRepository";
import { CreateProfileUseCase } from "./application/profile/createProfileUseCase";
import { GetOwnProfileUseCase } from "./application/profile/getOwnProfileUseCase";
import { UpdateProfileUseCase } from "./application/profile/updateProfileUseCase";
import { ProfileController } from "./api/controllers/profileController";
import { createProfileRoutes } from "./api/routes/profileRoutes";

import { SqliteMemoryItemRepository } from "./repositories/sqlite/memoryItemRepository";
import { CreateMemoryItemUseCase } from "./application/memory/createMemoryItemUseCase";
import { ListMemoryItemsUseCase } from "./application/memory/listMemoryItemsUseCase";
import { UpdateMemoryItemUseCase } from "./application/memory/updateMemoryItemUseCase";
import { DeleteMemoryItemUseCase } from "./application/memory/deleteMemoryItemUseCase";
import { MemoryController } from "./api/controllers/memoryController";
import { createMemoryRoutes } from "./api/routes/memoryRoutes";

import { SqliteJobApplicationRepository } from "./repositories/sqlite/jobApplicationRepository";
import { ApplicationDeps } from "./application/applications/deps";
import { CreateApplicationUseCase } from "./application/applications/createApplicationUseCase";
import { ListApplicationsUseCase } from "./application/applications/listApplicationsUseCase";
import { GetApplicationUseCase } from "./application/applications/getApplicationUseCase";
import { UpdateApplicationUseCase } from "./application/applications/updateApplicationUseCase";
import { ChangeApplicationStatusUseCase } from "./application/applications/changeApplicationStatusUseCase";
import { DeleteApplicationUseCase } from "./application/applications/deleteApplicationUseCase";
import {
  AddApplicationActivityUseCase,
  ListApplicationActivitiesUseCase,
} from "./application/applications/activityUseCases";
import {
  AddApplicationDeadlineUseCase,
  UpdateApplicationDeadlineUseCase,
} from "./application/applications/deadlineUseCases";
import { GetApplicationAnalyticsUseCase } from "./application/applications/getApplicationAnalyticsUseCase";
import { ApplicationController } from "./api/controllers/applicationController";
import { createApplicationRoutes } from "./api/routes/applicationRoutes";

import { GetJobUseCase, ListJobsUseCase, ListMatchesUseCase } from "./application/matching/jobCatalogUseCases";
import { ListActivityUseCase } from "./application/activity/listActivityUseCase";
import { CatalogController } from "./api/controllers/catalogController";
import { createCatalogRoutes } from "./api/routes/catalogRoutes";

import { SqliteResumeRepository } from "./repositories/sqlite/resumeRepository";
import {
  DeleteResumeUseCase,
  GetResumeFileUseCase,
  GetResumeUseCase,
  ListResumesUseCase,
  ResumeDeps,
  UpdateResumeUseCase,
  UploadResumeUseCase,
} from "./application/resumes/resumeUseCases";
import { ApplyResumeToProfileUseCase } from "./application/resumes/applyResumeToProfileUseCase";
import { ResumeController } from "./api/controllers/resumeController";
import { createResumeRoutes } from "./api/routes/resumeRoutes";

import { SqliteAnswerRepository } from "./repositories/sqlite/answerRepository";
import { CareerContextDeps, GetNextActionsUseCase, GetReadinessUseCase, GetRecommendationsUseCase } from "./application/career/careerContext";
import { DeleteAnswerUseCase, ListAnswersUseCase, SaveAnswerUseCase } from "./application/apply/answerUseCases";
import { ListSubmissionsUseCase, PrepareEasyApplyUseCase, SubmitEasyApplyUseCase } from "./application/apply/easyApplyUseCases";
import { CareerController } from "./api/controllers/careerController";
import { createCareerRoutes } from "./api/routes/careerRoutes";

import { SqliteAgentRepository } from "./repositories/sqlite/agentRepository";
import { AgentService } from "./application/agents/agentUseCases";
import { AgentController } from "./api/controllers/agentController";
import { createAgentRoutes } from "./api/routes/agentRoutes";

import { SqliteInterviewRepository } from "./repositories/sqlite/interviewRepository";
import { InterviewService } from "./application/interviews/interviewUseCases";
import { InterviewController } from "./api/controllers/interviewController";
import { createInterviewRoutes } from "./api/routes/interviewRoutes";

import { GetDashboardUseCase } from "./application/dashboard/getDashboardUseCase";
import { DashboardController } from "./api/controllers/dashboardController";
import { createDashboardRoutes } from "./api/routes/dashboardRoutes";

export interface BuiltApp {
  app: Express;
  db: Database.Database;
  repositories: {
    careerProfile: SqliteCareerProfileRepository;
    careerMemory: SqliteCareerMemoryRepository;
    jobPosting: SqliteJobPostingRepository;
    matchResult: SqliteMatchResultRepository;
    user: SqliteUserRepository;
    refreshToken: SqliteRefreshTokenRepository;
    verificationToken: SqliteVerificationTokenRepository;
    revokedAccessToken: SqliteRevokedAccessTokenRepository;
    auditEvent: SqliteAuditEventRepository;
    userProfile: SqliteUserProfileRepository;
    memoryItem: SqliteMemoryItemRepository;
    jobApplication: SqliteJobApplicationRepository;
    resume: SqliteResumeRepository;
    answer: SqliteAnswerRepository;
    agent: SqliteAgentRepository;
    interview: SqliteInterviewRepository;
  };
}

export interface BuildAppOptions {
  emailDispatcher?: EmailDispatcher;
}

export function buildApp(dbPath: string, options: BuildAppOptions = {}): BuiltApp {
  const db = createDatabase(dbPath);

  // --- Job Matching module ---
  const careerProfileRepository = new SqliteCareerProfileRepository(db);
  const careerMemoryRepository = new SqliteCareerMemoryRepository(db);
  const jobPostingRepository = new SqliteJobPostingRepository(db);
  const matchResultRepository = new SqliteMatchResultRepository(db);

  const matchJobUseCase = new MatchJobUseCase({
    careerProfileRepository,
    careerMemoryRepository,
    jobPostingRepository,
    matchResultRepository,
  });
  const jobMatchingController = new JobMatchingController(matchJobUseCase);

  // --- Authentication module ---
  const userRepository = new SqliteUserRepository(db);
  const refreshTokenRepository = new SqliteRefreshTokenRepository(db);
  const verificationTokenRepository = new SqliteVerificationTokenRepository(db);
  const revokedAccessTokenRepository = new SqliteRevokedAccessTokenRepository(db);
  const auditEventRepository = new SqliteAuditEventRepository(db);

  const authDeps: AuthDeps = {
    userRepository,
    refreshTokenRepository,
    verificationTokenRepository,
    revokedAccessTokenRepository,
    auditEventRepository,
    passwordService: new PasswordService(config.bcryptCostFactor),
    tokenService: new TokenService(config.jwtSecret, config.accessTokenTtlSeconds),
    emailDispatcher: options.emailDispatcher ?? new ConsoleEmailDispatcher(),
    config: {
      refreshTokenTtlSeconds: config.refreshTokenTtlSeconds,
      emailVerificationTtlSeconds: config.emailVerificationTtlSeconds,
      passwordResetTtlSeconds: config.passwordResetTtlSeconds,
      loginLockoutThreshold: config.loginLockoutThreshold,
      loginLockoutDurationSeconds: config.loginLockoutDurationSeconds,
    },
    clock: () => new Date(),
    idGenerator: () => randomUUID(),
  };

  const authController = new AuthController({
    registerUserUseCase: new RegisterUserUseCase(authDeps),
    loginUseCase: new LoginUseCase(authDeps),
    refreshTokenUseCase: new RefreshTokenUseCase(authDeps),
    logoutUseCase: new LogoutUseCase(authDeps),
    changePasswordUseCase: new ChangePasswordUseCase(authDeps),
    requestPasswordResetUseCase: new RequestPasswordResetUseCase(authDeps),
    confirmPasswordResetUseCase: new ConfirmPasswordResetUseCase(authDeps),
    confirmEmailVerificationUseCase: new ConfirmEmailVerificationUseCase(authDeps),
    resendEmailVerificationUseCase: new ResendEmailVerificationUseCase(authDeps),
    getSessionUseCase: new GetSessionUseCase(authDeps),
  });

  // --- User Profile module ---
  const userProfileRepository = new SqliteUserProfileRepository(db);
  const profileDeps = {
    userProfileRepository,
    clock: () => new Date(),
    idGenerator: () => randomUUID(),
  };
  const createProfileUseCase = new CreateProfileUseCase(profileDeps);
  const updateProfileUseCase = new UpdateProfileUseCase(profileDeps);
  const profileController = new ProfileController({
    createProfileUseCase,
    getOwnProfileUseCase: new GetOwnProfileUseCase(profileDeps),
    updateProfileUseCase,
  });

  // --- Resumes (feed the profile after review; referenced by applications) ---
  const resumeRepository = new SqliteResumeRepository(db);
  const resumeDeps: ResumeDeps = {
    resumeRepository,
    auditEventRepository,
    clock: () => new Date(),
    idGenerator: () => randomUUID(),
  };
  const resumeController = new ResumeController({
    uploadResumeUseCase: new UploadResumeUseCase(resumeDeps),
    listResumesUseCase: new ListResumesUseCase(resumeDeps),
    getResumeUseCase: new GetResumeUseCase(resumeDeps),
    getResumeFileUseCase: new GetResumeFileUseCase(resumeDeps),
    updateResumeUseCase: new UpdateResumeUseCase(resumeDeps),
    deleteResumeUseCase: new DeleteResumeUseCase(resumeDeps),
    applyResumeToProfileUseCase: new ApplyResumeToProfileUseCase(
      { ...resumeDeps, userProfileRepository },
      createProfileUseCase,
      updateProfileUseCase
    ),
  });

  // --- Career Memory module ---
  const memoryItemRepository = new SqliteMemoryItemRepository(db);
  const memoryDeps = {
    memoryItemRepository,
    clock: () => new Date(),
    idGenerator: () => randomUUID(),
  };
  const memoryController = new MemoryController({
    createMemoryItemUseCase: new CreateMemoryItemUseCase(memoryDeps),
    listMemoryItemsUseCase: new ListMemoryItemsUseCase(memoryDeps),
    updateMemoryItemUseCase: new UpdateMemoryItemUseCase(memoryDeps),
    deleteMemoryItemUseCase: new DeleteMemoryItemUseCase(memoryDeps),
  });

  // --- Job Application Manager module ---
  const jobApplicationRepository = new SqliteJobApplicationRepository(db);
  const applicationDeps: ApplicationDeps = {
    jobApplicationRepository,
    jobPostingRepository,
    matchResultRepository,
    auditEventRepository,
    clock: () => new Date(),
    idGenerator: () => randomUUID(),
  };
  const applicationController = new ApplicationController({
    createApplicationUseCase: new CreateApplicationUseCase(applicationDeps),
    listApplicationsUseCase: new ListApplicationsUseCase(applicationDeps),
    getApplicationUseCase: new GetApplicationUseCase(applicationDeps),
    updateApplicationUseCase: new UpdateApplicationUseCase(applicationDeps),
    changeApplicationStatusUseCase: new ChangeApplicationStatusUseCase(applicationDeps),
    deleteApplicationUseCase: new DeleteApplicationUseCase(applicationDeps),
    addApplicationActivityUseCase: new AddApplicationActivityUseCase(applicationDeps),
    listApplicationActivitiesUseCase: new ListApplicationActivitiesUseCase(applicationDeps),
    addApplicationDeadlineUseCase: new AddApplicationDeadlineUseCase(applicationDeps),
    updateApplicationDeadlineUseCase: new UpdateApplicationDeadlineUseCase(applicationDeps),
    getApplicationAnalyticsUseCase: new GetApplicationAnalyticsUseCase(applicationDeps),
  });

  // --- Read-only catalog: job postings, the caller's matches and activity trail ---
  const catalogController = new CatalogController({
    listJobsUseCase: new ListJobsUseCase(jobPostingRepository),
    getJobUseCase: new GetJobUseCase(jobPostingRepository),
    listMatchesUseCase: new ListMatchesUseCase(matchResultRepository, jobPostingRepository),
    listActivityUseCase: new ListActivityUseCase(auditEventRepository),
  });

  // --- Interview preparation (SRS-006) ---
  const interviewRepository = new SqliteInterviewRepository(db);
  const interviewController = new InterviewController(
    new InterviewService({
      interviewRepository,
      jobApplicationRepository,
      jobPostingRepository,
      userProfileRepository,
      auditEventRepository,
      clock: () => new Date(),
      idGenerator: () => randomUUID(),
    })
  );

  // --- Career intelligence: readiness, recommendations, next actions, Easy Apply ---
  const answerRepository = new SqliteAnswerRepository(db);
  const careerDeps: CareerContextDeps = {
    userRepository,
    userProfileRepository,
    careerProfileRepository,
    careerMemoryRepository,
    resumeRepository,
    answerRepository,
    jobPostingRepository,
    jobApplicationRepository,
    matchResultRepository,
    auditEventRepository,
    interviewRepository,
    clock: () => new Date(),
    idGenerator: () => randomUUID(),
  };
  const prepareEasyApplyUseCase = new PrepareEasyApplyUseCase(careerDeps);
  const agentRepository = new SqliteAgentRepository(db);
  const agentController = new AgentController(
    new AgentService({ ...careerDeps, agentRepository }, prepareEasyApplyUseCase, new CreateApplicationUseCase(applicationDeps))
  );
  const careerController = new CareerController({
    getReadinessUseCase: new GetReadinessUseCase(careerDeps),
    getRecommendationsUseCase: new GetRecommendationsUseCase(careerDeps),
    getNextActionsUseCase: new GetNextActionsUseCase(careerDeps),
    listAnswersUseCase: new ListAnswersUseCase(careerDeps),
    saveAnswerUseCase: new SaveAnswerUseCase(careerDeps),
    deleteAnswerUseCase: new DeleteAnswerUseCase(careerDeps),
    prepareEasyApplyUseCase,
    submitEasyApplyUseCase: new SubmitEasyApplyUseCase(careerDeps),
    listSubmissionsUseCase: new ListSubmissionsUseCase(careerDeps),
  });

  // --- Career Dashboard module (pure aggregator; owns no data) ---
  const dashboardController = new DashboardController(
    new GetDashboardUseCase({
      userProfileRepository,
      memoryItemRepository,
      matchResultRepository,
      jobApplicationRepository,
      interviewRepository,
      clock: () => new Date(),
    })
  );

  // All modules share one revocation-aware auth middleware config, so a
  // logout (or forced password-change revocation) takes effect platform-wide.
  const authMiddlewareOptions = { revokedAccessTokenRepository };

  const app = express();
  app.use(express.json());
  app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
  app.use("/api/v1/auth", createAuthRoutes(authController, authMiddlewareOptions));
  app.use("/api/v1", createProfileRoutes(profileController, authMiddlewareOptions));
  app.use("/api/v1", createResumeRoutes(resumeController, authMiddlewareOptions));
  app.use("/api/v1", createMemoryRoutes(memoryController, authMiddlewareOptions));
  app.use("/api/v1", createJobMatchingRoutes(jobMatchingController, authMiddlewareOptions));
  app.use("/api/v1", createApplicationRoutes(applicationController, authMiddlewareOptions));
  app.use("/api/v1", createCatalogRoutes(catalogController, authMiddlewareOptions));
  app.use("/api/v1", createCareerRoutes(careerController, authMiddlewareOptions));
  app.use("/api/v1", createAgentRoutes(agentController, authMiddlewareOptions));
  app.use("/api/v1", createInterviewRoutes(interviewController, authMiddlewareOptions));
  app.use("/api/v1", createDashboardRoutes(dashboardController, authMiddlewareOptions));
  app.use(errorHandler);

  return {
    app,
    db,
    repositories: {
      careerProfile: careerProfileRepository,
      careerMemory: careerMemoryRepository,
      jobPosting: jobPostingRepository,
      matchResult: matchResultRepository,
      user: userRepository,
      refreshToken: refreshTokenRepository,
      verificationToken: verificationTokenRepository,
      revokedAccessToken: revokedAccessTokenRepository,
      auditEvent: auditEventRepository,
      userProfile: userProfileRepository,
      memoryItem: memoryItemRepository,
      jobApplication: jobApplicationRepository,
      resume: resumeRepository,
      answer: answerRepository,
      agent: agentRepository,
      interview: interviewRepository,
    },
  };
}
