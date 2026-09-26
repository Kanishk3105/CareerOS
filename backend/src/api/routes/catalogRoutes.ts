import { Router } from "express";
import { CatalogController } from "../controllers/catalogController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createCatalogRoutes(controller: CatalogController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.get("/jobs", requireAuth, controller.listJobs);
  router.get("/jobs/:jobId", requireAuth, controller.getJob);
  router.get("/matches", requireAuth, controller.listMatches);
  router.get("/activity", requireAuth, controller.listActivity);

  return router;
}
