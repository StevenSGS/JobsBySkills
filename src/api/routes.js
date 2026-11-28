// Route wiring. Every router receives the repository, so no handler reaches for
// a global connection and tests can pass a stub.

import express from "express";
import { authRoutes } from "./routes/auth.js";
import { jobRoutes } from "./routes/jobs.js";
import { companyRoutes } from "./routes/companies.js";
import { userRoutes } from "./routes/users.js";
import { applicationRoutes } from "./routes/applications.js";
import { blogRoutes } from "./routes/blog.js";
import { skillRoutes } from "./routes/skills.js";
import { adminRoutes } from "./routes/admin.js";
import { aiRoutes } from "./routes/ai.js";

export function configureRoutes(pool) {
  const router = express.Router();

  return router
    .use("/auth", authRoutes(pool))
    .use("/jobs", jobRoutes(pool))
    .use("/companies", companyRoutes(pool))
    .use("/users", userRoutes(pool))
    .use("/applications", applicationRoutes(pool))
    .use("/blog", blogRoutes(pool))
    .use("/skills", skillRoutes(pool))
    .use("/admin", adminRoutes(pool))
    .use("/ai", aiRoutes(pool));
}
