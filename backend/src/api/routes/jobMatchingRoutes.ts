import { Router } from "express";
import { JobMatchingController } from "../controllers/jobMatchingController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createJobMatchingRoutes(
  controller: JobMatchingController,
  authOptions: AuthMiddlewareOptions = {}
): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.post("/jobs/:jobId/match", requireAuth, controller.matchJob);
  router.get("/matches/:matchId", requireAuth, controller.getMatch);

  return router;
}
