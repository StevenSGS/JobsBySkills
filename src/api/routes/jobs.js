import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, requireString, optionalInt, optionalString, notFound, oneOf, bad } from "../lib/validate.js";
import { requireAuth } from "../lib/token.js";

export function jobRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.get("/", wrap(async (req, res) => {
    // "all" lists every status; a specific status is honoured; no value means
    // "open", which is what a visitor browsing offers should see.
    const requested = typeof req.query.status === "string" ? req.query.status : "";
    const status = requested === "all"
      ? null
      : ["open", "closed", "draft"].includes(requested)
        ? requested
        : "open";
    const jobs = await repo.listJobs({
      status,
      search: typeof req.query.q === "string" && req.query.q.trim()
        ? req.query.q.trim().slice(0, 100)
        : null,
      skill: typeof req.query.skill === "string" && req.query.skill.trim()
        ? req.query.skill.trim().slice(0, 100)
        : null,
      modality: typeof req.query.modality === "string" && req.query.modality.trim()
        ? req.query.modality.trim()
        : null,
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
    if (Array.isArray(req.body.requirements) && req.body.requirements.length > 20) {
      throw bad("invalid_field", "requirements must have at most 20 items");
    }
    const requirements = Array.isArray(req.body.requirements)
      ? req.body.requirements
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
          .map((item) => item.slice(0, 500))
      : [];
    const salaryMin = optionalInt(req.body.salaryMin, "salaryMin", { min: 0, max: 1_000_000 });
    const salaryMax = optionalInt(req.body.salaryMax, "salaryMax", { min: 0, max: 1_000_000 });
    if (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) {
      throw bad("invalid_field", "salaryMax must be greater than or equal to salaryMin");
    }
    // These were passed straight to the driver, so an object arrived as the
    // literal text "[object Object]" or its JSON body and was stored as prose.
    // A description is text or nothing.
    const jobId = await repo.createJob(req.auth.id, {
      title,
      description: optionalString(req.body.description, "description", { max: 5000 }),
      location: optionalString(req.body.location, "location", { max: 200 }),
      modality: req.body.modality ? oneOf(req.body.modality, ["remote", "hybrid", "onsite"], "modality") : null,
      seniority: req.body.seniority ? oneOf(req.body.seniority, ["junior", "mid", "senior"], "seniority") : null,
      salaryMin,
      salaryMax,
      currency: optionalString(req.body.currency, "currency", { max: 8 }),
      skillIds: Array.isArray(req.body.skillIds) ? req.body.skillIds.map((s) => requireId(s, "skillIds")).slice(0, 20) : [],
      requirements,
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
