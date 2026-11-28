import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, requireString, notFound, bad, optionalInt } from "../lib/validate.js";
import { requireAuth } from "../lib/token.js";

export function userRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  // Public profile. The email is deliberately left out: this endpoint takes an
  // arbitrary id with no token, so returning the address would let anyone walk
  // the id space and harvest every contact in the demo. A company that needs an
  // applicant's email already gets it from /applications/company, which is
  // scoped to its own offers.
  router.get("/:id", wrap(async (req, res) => {
    const user = await repo.findUserById(requireId(req.params.id));
    if (!user) throw notFound("user not found");
    const { email: _email, ...profile } = user;
    res.json({ user: profile, skills: await repo.userSkills(user.user_id) });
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
    // A null entry would throw on property access and surface as a 500 for what
    // is really a malformed body, so it is rejected with the same 400 as any
    // other unusable id.
    const cleaned = entries.map((entry) => {
      if (!entry || typeof entry !== "object") {
        throw bad("invalid_field", "each skill must be an object with skillId and level");
      }
      return {
        skillId: requireId(entry.skillId, "skillId"),
        level: optionalInt(entry.level ?? 1, "level", { min: 1, max: 5 }) ?? 1,
      };
    }).slice(0, 30);
    await repo.setUserSkills(req.auth.id, cleaned);
    res.json({ skills: await repo.userSkills(req.auth.id) });
  }));

  return router;
}
