import { Router } from "express";
import { MemoryController } from "../controllers/memoryController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createMemoryRoutes(controller: MemoryController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.post("/memory", requireAuth, controller.create);
  router.get("/memory", requireAuth, controller.list);
  router.patch("/memory/:itemId", requireAuth, controller.update);
  router.delete("/memory/:itemId", requireAuth, controller.remove);

  return router;
}
