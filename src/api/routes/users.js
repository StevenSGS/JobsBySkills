import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, requireString, notFound, bad, optionalInt } from "../lib/validate.js";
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
    // An empty string is a deliberate clear here, not "leave it alone": the form
    // posts every field it shows, so falling back to the stored value would make
    // clearing a headline impossible.
    const text = (value, field, max, { required = false } = {}) => {
      if (value === undefined) return undefined;
      if (value === null || value === "") {
        if (required) throw bad("invalid_field", `${field} cannot be empty`);
        return "";
      }
      return requireString(value, field, { max });
    };
    const updates = {
      firstName: text(req.body.firstName, "firstName", 50, { required: true }),
      lastName: text(req.body.lastName, "lastName", 50, { required: true }),
      headline: text(req.body.headline, "headline", 160),
      bio: text(req.body.bio, "bio", 5000),
    };
    if (Object.values(updates).every((value) => value === undefined)) {
      throw bad("invalid_field", "nothing to update");
    }
    const updated = await repo.updateUser(req.auth.id, updates);
    if (!updated) throw notFound("user not found");
    res.json({ user: updated });
  }));

  router.put("/me/skills", requireAuth("user"), wrap(async (req, res) => {
    const entries = Array.isArray(req.body.skills) ? req.body.skills : [];
    await repo.setUserSkills(req.auth.id, entries.map((entry) => ({
      skillId: requireId(entry.skillId, "skillId"),
      level: optionalInt(entry.level ?? 1, "level", { min: 1, max: 5 }) ?? 1,
    })).slice(0, 30));
    res.json({ skills: await repo.userSkills(req.auth.id) });
  }));

  return router;
}
