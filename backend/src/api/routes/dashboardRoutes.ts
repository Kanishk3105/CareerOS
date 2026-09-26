import { Router } from "express";
import { DashboardController } from "../controllers/dashboardController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createDashboardRoutes(controller: DashboardController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.get("/dashboard", requireAuth, controller.get);

  return router;
}
