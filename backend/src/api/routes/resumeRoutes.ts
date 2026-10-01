import express, { Router } from "express";
import { ResumeController } from "../controllers/resumeController";
import { AuthMiddlewareOptions, createAuthMiddleware } from "../middleware/auth";
import { MAX_RESUME_BYTES } from "../../services/resumes/fileType";

export function createResumeRoutes(controller: ResumeController, authOptions: AuthMiddlewareOptions = {}): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authOptions);
  // The body is the file itself. Any Content-Type is accepted here because
  // the type is decided from the bytes (services/resumes/fileType).
  const rawFile = express.raw({ type: () => true, limit: MAX_RESUME_BYTES });

  router.post("/resumes", requireAuth, rawFile, controller.upload);
  router.get("/resumes", requireAuth, controller.list);
  router.get("/resumes/:resumeId", requireAuth, controller.get);
  router.get("/resumes/:resumeId/file", requireAuth, controller.file);
  router.patch("/resumes/:resumeId", requireAuth, controller.update);
  router.delete("/resumes/:resumeId", requireAuth, controller.remove);
  router.post("/resumes/:resumeId/apply-to-profile", requireAuth, controller.applyToProfile);

  return router;
}
