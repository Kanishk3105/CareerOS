import { Router } from "express";
import { ApplicationController } from "../controllers/applicationController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createApplicationRoutes(controller: ApplicationController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.post("/applications", requireAuth, controller.create);
  router.get("/applications", requireAuth, controller.list);
  // Registered before /:applicationId so "analytics" is never read as an id.
  router.get("/applications/analytics", requireAuth, controller.analytics);
  router.get("/applications/:applicationId", requireAuth, controller.get);
  router.patch("/applications/:applicationId", requireAuth, controller.update);
  router.delete("/applications/:applicationId", requireAuth, controller.remove);
  router.post("/applications/:applicationId/status", requireAuth, controller.changeStatus);
  router.get("/applications/:applicationId/activities", requireAuth, controller.listActivities);
  router.post("/applications/:applicationId/activities", requireAuth, controller.addActivity);
  router.post("/applications/:applicationId/deadlines", requireAuth, controller.addDeadline);
  router.patch("/applications/:applicationId/deadlines/:deadlineId", requireAuth, controller.updateDeadline);

  return router;
}
