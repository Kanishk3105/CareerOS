import { Router } from "express";
import { ProfileController } from "../controllers/profileController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";

export function createProfileRoutes(controller: ProfileController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);

  router.post("/profile", requireAuth, controller.create);
  router.get("/profile", requireAuth, controller.getOwn);
  router.patch("/profile", requireAuth, controller.update);

  return router;
}
