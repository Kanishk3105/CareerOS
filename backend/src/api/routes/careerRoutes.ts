import { Router } from "express";
import { CareerController } from "../controllers/careerController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createCareerRoutes(controller: CareerController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.get("/readiness", requireAuth, controller.readiness);
  router.get("/recommendations", requireAuth, controller.recommendations);
  router.get("/next-actions", requireAuth, controller.nextActions);

  router.get("/answers", requireAuth, controller.listAnswers);
  router.put("/answers/:questionKey", requireAuth, controller.saveAnswer);
  router.delete("/answers/:questionKey", requireAuth, controller.deleteAnswer);

  router.get("/jobs/:jobId/apply", requireAuth, controller.prepareApply);
  router.post("/jobs/:jobId/apply", requireAuth, controller.submitApply);
  router.get("/applications/:applicationId/submissions", requireAuth, controller.listSubmissions);

  return router;
}
