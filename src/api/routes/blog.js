import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireString, optionalString, notFound } from "../lib/validate.js";

const slugify = (text) =>
  text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 200);

export function blogRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.get("/", wrap(async (req, res) => {
    res.json({ posts: await repo.listPosts(req.sessionId) });
  }));

  router.get("/:slug", wrap(async (req, res) => {
    const slug = String(req.params.slug).slice(0, 300);
    // Postgres rejects a null byte in a text parameter, and a slug can never
    // contain one, so answer the honest 404 instead of letting the driver 500.
    if (slug.includes("\0")) throw notFound("post not found");
    const post = await repo.getPost(slug, req.sessionId);
    if (!post) throw notFound("post not found");
    res.json({ post });
  }));

  router.post("/", wrap(async (req, res) => {
    const title = requireString(req.body.title, "title", { max: 300 });
    const slug = `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;
    const post = await repo.createPost({
      title,
      slug,
      excerpt: optionalString(req.body.excerpt, "excerpt", { max: 500 }),
      content: optionalString(req.body.content, "content", { max: 20000 }),
      authorId: req.auth?.id ?? null,
      sessionId: req.sessionId,
    });
    res.status(201).json({ post });
  }));

  return router;
}
