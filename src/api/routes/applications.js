import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, notFound, bad, oneOf, optionalString } from "../lib/validate.js";
import { requireAuth } from "../lib/token.js";

// Statuses a company may set. "submitted" is the initial state and is never
// assigned from this endpoint, so a company cannot move an application back.
const COMPANY_STATUSES = ["reviewing", "interview", "accepted", "rejected"];

export function applicationRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.get("/me", requireAuth("user"), wrap(async (req, res) => {
    const applications = await repo.listApplications({
      userId: req.auth.id, sessionId: req.sessionId,
    });
    res.json({ applications });
  }));

  router.post("/", requireAuth("user"), wrap(async (req, res) => {
    const jobId = requireId(req.body.jobId, "jobId");
    const job = await repo.getJob(jobId);
    if (!job) throw notFound("job not found");
    if (job.status !== "open") throw bad("job_closed", "this job is not accepting applications");

    const existing = await repo.listApplications({
      userId: req.auth.id, jobId, sessionId: req.sessionId,
    });
    if (existing.length > 0) throw bad("already_applied", "already applied to this job");

    const application = await repo.createApplication({
      userId: req.auth.id, jobId,
      coverNote: optionalString(req.body.coverNote, "coverNote", { max: 2000 }),
      sessionId: req.sessionId,
    });
    res.status(201).json({ application });
  }));

  router.get("/company", requireAuth("company"), wrap(async (req, res) => {
    res.json({ applications: await repo.listApplications({
      companyId: req.auth.id, sessionId: req.sessionId,
    }) });
  }));

  router.patch("/:id/status", requireAuth("company"), wrap(async (req, res) => {
    const status = oneOf(req.body.status, COMPANY_STATUSES, "status");
    const updated = await repo.updateApplicationStatus({
      applicationId: requireId(req.params.id),
      companyId: req.auth.id,
      status,
    });
    if (!updated) throw notFound("application not found for this company");
    res.json({ application: updated });
  }));

  return router;
}
