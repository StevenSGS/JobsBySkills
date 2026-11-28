import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, requireString, optionalInt, notFound, oneOf } from "../lib/validate.js";
import { requireAuth } from "../lib/token.js";

export function jobRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.get("/", wrap(async (req, res) => {
    const jobs = await repo.listJobs({
      status: req.query.status === "all" ? null : "open",
      search: req.query.q ? String(req.query.q).slice(0, 100) : null,
      skill: req.query.skill ? String(req.query.skill).slice(0, 100) : null,
      modality: req.query.modality ? String(req.query.modality) : null,
    });
    res.json({ jobs });
  }));

  router.get("/:id", wrap(async (req, res) => {
    const job = await repo.getJob(requireId(req.params.id));
    if (!job) throw notFound("job not found");
    res.json({ job });
  }));

  router.post("/", requireAuth("company"), wrap(async (req, res) => {
    const title = requireString(req.body.title, "title", { max: 200 });
    const jobId = await repo.createJob(req.auth.id, {
      title,
      description: req.body.description ?? null,
      location: req.body.location ?? null,
      modality: req.body.modality ? oneOf(req.body.modality, ["remote", "hybrid", "onsite"], "modality") : null,
      seniority: req.body.seniority ? oneOf(req.body.seniority, ["junior", "mid", "senior"], "seniority") : null,
      salaryMin: optionalInt(req.body.salaryMin, "salaryMin", { min: 0, max: 1_000_000 }),
      salaryMax: optionalInt(req.body.salaryMax, "salaryMax", { min: 0, max: 1_000_000 }),
      skillIds: Array.isArray(req.body.skillIds) ? req.body.skillIds.map((s) => requireId(s, "skillIds")).slice(0, 20) : [],
      requirements: Array.isArray(req.body.requirements) ? req.body.requirements.slice(0, 20) : [],
    });
    res.status(201).json({ jobId });
  }));

  router.patch("/:id/status", requireAuth("company"), wrap(async (req, res) => {
    const status = oneOf(req.body.status, ["open", "closed", "draft"], "status");
    const ok = await repo.setJobStatus(requireId(req.params.id), req.auth.id, status);
    if (!ok) throw notFound("job not found for this company");
    res.json({ status });
  }));

  return router;
}
