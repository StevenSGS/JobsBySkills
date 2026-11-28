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
    // Scoped by the authenticated user, not by the demo session: a signed-in
    // candidate who opens a second tab still has the same account and must see
    // their own applications. The user id is a stronger filter than a session.
    const applications = await repo.listApplications({ userId: req.auth.id });
    res.json({ applications });
  }));

  router.post("/", requireAuth("user"), wrap(async (req, res) => {
    const jobId = requireId(req.body.jobId, "jobId");
    const job = await repo.getJob(jobId);
    if (!job) throw notFound("job not found");
    if (job.status !== "open") throw bad("job_closed", "this job is not accepting applications");

    // The unique constraint is (user_id, job_id), not per session, so the check
    // has to be just as wide or a second tab would reach the unique index and
    // surface as a 500.
    if (await repo.hasApplication(req.auth.id, jobId)) {
      throw bad("already_applied", "already applied to this job");
    }

    const application = await repo.createApplication({
      userId: req.auth.id, jobId,
      coverNote: optionalString(req.body.coverNote, "coverNote", { max: 2000 }),
      sessionId: req.sessionId,
    });
    res.status(201).json({ application });
  }));

  router.get("/company", requireAuth("company"), wrap(async (req, res) => {
    // Deliberately not scoped by demo session: an applicant opens the site in
    // their own browser, so their application carries their session, not the
    // company's. The company id in the query is what restricts this to offers
    // the caller owns.
    res.json({ applications: await repo.listApplications({ companyId: req.auth.id }) });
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
