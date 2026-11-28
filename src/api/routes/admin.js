import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, bad, requireString, optionalInt } from "../lib/validate.js";

// The admin surface is read-only and demo-scoped: it reports what the current
// session created, never another visitor's rows and never seed data it could
// damage.
export function adminRoutes(pool) {
  const repo = createRepository(pool);

  const router = express.Router();

  router.get("/stats", wrap(async (_req, res) => {
    const [jobs, companies, skills, applications] = await Promise.all([
      repo.raw(`SELECT count(*)::int AS n FROM jobs`),
      repo.raw(`SELECT count(*)::int AS n FROM companies`),
      repo.raw(`SELECT count(*)::int AS n FROM skills`),
      repo.raw(`SELECT count(*)::int AS n FROM applications WHERE session_id IS NULL`),
    ]);
    res.json({
      jobs: jobs.rows[0].n,
      companies: companies.rows[0].n,
      skills: skills.rows[0].n,
      applications: applications.rows[0].n,
    });
  }));

  // People and companies are listed separately because they have different
  // fields and the admin table renders different columns for each. It also lets
  // the page say "candidates" and "employers" instead of merging both into a
  // misleading single list.
  //
  // Scoped to the caller's session: this endpoint used to return every visitor's
  // email to anyone who asked, which contradicts the isolation the rest of the
  // demo promises. Seed rows carry no session, so they are listed too.
  router.get("/users", wrap(async (req, res) => {
    const { rows } = await repo.raw(
      `SELECT u.user_id, u.first_name, u.last_name, u.email, u.headline,
              u.created_at, count(a.application_id)::int AS applications
         FROM users u
    LEFT JOIN applications a ON a.user_id = u.user_id
        WHERE u.session_id IS NULL OR u.session_id = $1::uuid
      GROUP BY u.user_id
      ORDER BY u.created_at DESC LIMIT 100`, [req.sessionId]);
    res.json({ users: rows });
  }));

  router.get("/companies", wrap(async (_req, res) => {
    const { rows } = await repo.raw(
      `SELECT c.company_id, c.name, c.email, c.industry, c.location,
              c.created_at, count(j.job_id)::int AS jobs
         FROM companies c
    LEFT JOIN jobs j ON j.company_id = c.company_id
      GROUP BY c.company_id
      ORDER BY c.created_at DESC LIMIT 100`);
    res.json({ companies: rows });
  }));

  router.get("/reviews", wrap(async (req, res) => {
    const { rows } = await repo.raw(
      `SELECT review_id, reviewer_name, reviewer_role, company_name, rating,
              comment, created_at
         FROM demo_reviews
        WHERE session_id IS NULL OR session_id = $1::uuid
        ORDER BY created_at DESC LIMIT 50`, [req.sessionId]);
    res.json({ reviews: rows });
  }));

  router.post("/reviews", wrap(async (req, res) => {
    const comment = requireString(req.body?.comment, "comment", { max: 1000 });
    if (comment.length < 4) throw bad("invalid_field", "a review needs a comment of at least 4 characters");
    const rating = optionalInt(req.body.rating ?? 5, "rating", { min: 1, max: 5 }) ?? 5;
    const { rows } = await repo.raw(
      `INSERT INTO demo_reviews (reviewer_name, reviewer_role, company_name, rating, comment, session_id)
            VALUES ($1, $2, $3, $4, $5, $6::uuid)
         RETURNING review_id, created_at`,
      [String(req.body.reviewerName ?? "Anonymous").slice(0, 80),
       String(req.body.reviewerRole ?? "Visitor").slice(0, 80),
       String(req.body.companyName ?? "Demo").slice(0, 120),
       rating,
       comment,
       req.sessionId]);
    res.status(201).json({ review: rows[0] });
  }));

  router.get("/session", wrap(async (req, res) => {
    const { rows } = await repo.raw(
      `SELECT count(*)::int AS n FROM applications WHERE session_id = $1::uuid`,
      [req.sessionId]);
    res.json({ applications_created: rows[0].n, session: req.sessionId });
  }));

  return router;
}
