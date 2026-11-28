import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, notFound } from "../lib/validate.js";
import { requireAuth } from "../lib/token.js";

export function companyRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.get("/", wrap(async (_req, res) => {
    res.json({ companies: await repo.listCompanies() });
  }));

  router.get("/:id", wrap(async (req, res) => {
    const company = await repo.findCompanyById(requireId(req.params.id));
    if (!company) throw notFound("company not found");
    res.json({ company, values: await repo.companyValues(company.company_id) });
  }));

  router.get("/me/profile", requireAuth("company"), wrap(async (req, res) => {
    const company = await repo.findCompanyById(req.auth.id);
    if (!company) throw notFound("company not found");
    res.json({ company, values: await repo.companyValues(company.company_id) });
  }));

  router.patch("/me/profile", requireAuth("company"), wrap(async (req, res) => {
    const company = await repo.updateCompany(req.auth.id, req.body ?? {});
    if (!company) throw notFound("company not found");
    if (Array.isArray(req.body.values)) {
      await repo.setCompanyValues(req.auth.id, req.body.values);
    }
    res.json({ company, values: await repo.companyValues(req.auth.id) });
  }));

  router.get("/me/jobs", requireAuth("company"), wrap(async (req, res) => {
    res.json({ jobs: await repo.companyJobs(req.auth.id) });
  }));

  return router;
}
