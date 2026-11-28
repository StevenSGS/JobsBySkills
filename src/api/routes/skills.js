import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap } from "../lib/validate.js";

export function skillRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.get("/", wrap(async (_req, res) => {
    res.json({ skills: await repo.listSkills() });
  }));

  return router;
}
