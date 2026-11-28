import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, notFound, requireString, bad } from "../lib/validate.js";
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
    const text = (value, field, max) => {
      if (value === undefined) return undefined;
      if (value === null || value === "") return null;
      return requireString(value, field, { max });
    };
    const website = text(req.body.website, "website", 500);
    if (website && !/^https?:\/\/\S+$/i.test(website)) {
      throw bad("invalid_field", "website must start with http:// or https://");
    }
    const company = await repo.updateCompany(req.auth.id, {
      name: text(req.body.name, "name", 100),
      location: text(req.body.location, "location", 200),
      industry: text(req.body.industry, "industry", 200),
      companySize: text(req.body.companySize, "companySize", 100),
      website,
      description: text(req.body.description, "description", 5000),
    });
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
