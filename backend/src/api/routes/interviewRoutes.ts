import { Router } from "express";
import { InterviewController } from "../controllers/interviewController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createInterviewRoutes(controller: InterviewController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.get("/interview-preps", requireAuth, controller.list);
  router.post("/interview-preps", requireAuth, controller.create);
  router.get("/interview-preps/:prepId", requireAuth, controller.get);
  router.patch("/interview-preps/:prepId", requireAuth, controller.update);
  router.delete("/interview-preps/:prepId", requireAuth, controller.remove);
  router.post("/interview-preps/:prepId/questions", requireAuth, controller.addQuestion);
  router.patch("/interview-preps/:prepId/questions/:questionId", requireAuth, controller.setQuestionHidden);
  router.post("/interview-preps/:prepId/questions/:questionId/attempts", requireAuth, controller.practise);
  router.patch("/interview-preps/:prepId/attempts/:attemptId", requireAuth, controller.rate);
  router.post("/interview-preps/:prepId/mocks", requireAuth, controller.startMock);
  router.post("/interview-preps/:prepId/mocks/:mockId/complete", requireAuth, controller.completeMock);

  return router;
}
