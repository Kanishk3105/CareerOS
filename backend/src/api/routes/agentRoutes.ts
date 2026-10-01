import { Router } from "express";
import { AgentController } from "../controllers/agentController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createAgentRoutes(controller: AgentController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.get("/agents", requireAuth, controller.list);
  router.get("/agents/runs", requireAuth, controller.runs);
  router.post("/agents/refresh", requireAuth, controller.refresh);
  router.post("/agents/:agent/run", requireAuth, controller.run);
  router.get("/approvals", requireAuth, controller.approvals);
  router.post("/approvals/:approvalId/approve", requireAuth, controller.approve);
  router.post("/approvals/:approvalId/reject", requireAuth, controller.reject);

  return router;
}
