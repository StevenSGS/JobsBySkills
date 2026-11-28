import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, notFound, forbidden } from "../lib/validate.js";
import { requireAuth } from "../lib/token.js";

export function userRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.get("/:id", wrap(async (req, res) => {
    const user = await repo.findUserById(requireId(req.params.id));
    if (!user) throw notFound("user not found");
    res.json({ user, skills: await repo.userSkills(user.user_id) });
  }));

  router.get("/me/profile", requireAuth("user"), wrap(async (req, res) => {
    const user = await repo.findUserById(req.auth.id);
    if (!user) throw notFound("user not found");
    res.json({ user, skills: await repo.userSkills(user.user_id) });
  }));

  router.patch("/me/profile", requireAuth("user"), wrap(async (req, res) => {
    const updated = await repo.updateUser(req.auth.id, {
      firstName: req.body.firstName,
      lastName: req.body.lastName,
      headline: req.body.headline,
      bio: req.body.bio,
    });
    if (!updated) throw notFound("user not found");
    res.json({ user: updated });
  }));

  router.put("/me/skills", requireAuth("user"), wrap(async (req, res) => {
    const entries = Array.isArray(req.body.skills) ? req.body.skills : [];
    await repo.setUserSkills(req.auth.id, entries.map((entry) => ({
      skillId: requireId(entry.skillId, "skillId"),
      level: Number(entry.level) || 1,
    })).slice(0, 30));
    res.json({ skills: await repo.userSkills(req.auth.id) });
  }));

  return router;
}
