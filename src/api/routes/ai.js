import express from "express";
import { createRepository } from "../lib/repository.js";
import { wrap, requireId, notFound } from "../lib/validate.js";
import { requireAuth } from "../lib/token.js";
import { matchScore, suggestions, explain, rankCandidates, fallbackPlan } from "../lib/matching.js";
import { complete, readKey, PROVIDERS } from "../lib/ai-client.js";
import { log } from "../lib/log.js";

// The AI endpoints are asymmetric on purpose:
//   - The deterministic score always runs, with or without a key.
//   - The AI layer only rewrites the explanation. A provider outage degrades the
//     prose, never the feature, and never the number the visitor trusts.

export function aiRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.get("/providers", (_req, res) => {
    res.json({
      providers: Object.entries(PROVIDERS).map(([id, meta]) => ({ id, label: meta.label })),
      key_required: false,
    });
  });

  // Candidate side: how well does this profile fit this job?
  router.get("/fit/:jobId", requireAuth("user"), wrap(async (req, res) => {
    const jobId = requireId(req.params.jobId);
    const job = await repo.getJob(jobId);
    if (!job) throw notFound("job not found");

    const userSkills = await repo.userSkills(req.auth.id);
    const match = matchScore(userSkills, job.skills);
    const tips = suggestions(match, job.skills);

    let narrative = explain(match, job.title);
    let source = "local";

    if (readKey(req)) {
      try {
        const generated = await complete(req, {
          system:
            "You explain a job match to a candidate in at most three sentences. " +
            "Use only the data given. Do not invent skills, do not promise outcomes, " +
            "do not mention being an AI. Write in the same language as the job title.",
          prompt:
            `Job: ${job.title}\n` +
            `Score: ${match.score}/100\n` +
            `Matched skills: ${match.matched.map((m) => `${m.name} at level ${m.level}/5`).join(", ") || "none"}\n` +
            `Missing skills: ${match.missing.join(", ") || "none"}\n` +
            `Other skills the candidate has: ${match.extra.slice(0, 8).join(", ") || "none"}`,
          // Three sentences need headroom; 220 was clipping answers mid-sentence
          // for models that pad before getting to the point.
          maxTokens: 320,
        });
        // An empty answer, or one cut off mid-sentence by the token limit,
        // would leave the panel showing broken prose while still claiming the
        // model wrote it. The deterministic text says the same thing from the
        // same data, so it is the honest fallback.
        const cleaned = (generated ?? "").trim();
        const looksComplete = cleaned.length >= 40 && /[.!?…]$/.test(cleaned);
        if (looksComplete) {
          narrative = cleaned;
          source = "model";
        }
      } catch (error) {
        // A rejected configuration (bad base URL, unusable provider) is the
        // visitor's to fix, so say so. Only an outage degrades to the local text.
        if (error.status === 400) throw error;
        log.warn("fit narrative fell back", { message: error.message });
      }
    }

    res.json({
      job_id: jobId,
      score: match.score,
      matched: match.matched,
      missing: match.missing,
      extra: match.extra.slice(0, 12),
      suggestions: tips,
      narrative,
      source,
    });
  }));

  // Candidate side: what should this profile add to fit better?
  router.get("/improve/:jobId", requireAuth("user"), wrap(async (req, res) => {
    const jobId = requireId(req.params.jobId);
    const job = await repo.getJob(jobId);
    if (!job) throw notFound("job not found");
    if (!readKey(req)) {
      return res.status(400).json({ error: "missing_key", message: "add an API key to use AI features" });
    }

    const userSkills = await repo.userSkills(req.auth.id);
    const match = matchScore(userSkills, job.skills);
    const tips = suggestions(match, job.skills);

    let trimmed = "";
    try {
      trimmed = (await complete(req, {
        system:
          "You are a career coach. Produce a short, concrete plan: three numbered actions " +
          "the candidate can take this month to become a better fit. No filler, no praise, " +
          "no mention of being an AI. Base every action on the missing skills listed. " +
          "Write in the same language as the job title.",
        prompt:
          `Job: ${job.title}\nDescription: ${(job.description ?? "").slice(0, 600)}\n` +
          `Missing skills: ${tips.map((t) => t.skill).join(", ") || "none"}\n` +
          `Current skills: ${userSkills.map((s) => `${s.name} (${s.level}/5)`).join(", ")}`,
        maxTokens: 500,
      })).trim();
    } catch (error) {
      return res.status(error.status ?? 502).json({ error: error.code ?? "provider_error", message: error.message });
    }

    // Some models answer with an opening sentence and stop, or return nothing at
    // all. A blank plan reads as a broken feature, so fall back to the concrete
    // gaps this request already computed instead of showing an empty box.
    const plan = trimmed.length >= 40 ? trimmed : fallbackPlan(tips);

    res.json({ job_id: jobId, score: match.score, missing: tips.map((t) => t.skill), plan, source: "model" });
  }));

  // Company side: rank the applicants for one job.
  router.get("/candidates/:jobId", requireAuth("company"), wrap(async (req, res) => {
    const jobId = requireId(req.params.jobId);
    const job = await repo.getJob(jobId);
    if (!job) throw notFound("job not found");
    if (job.company_id !== req.auth.id) throw notFound("job not found for this company");

    const applications = await repo.listApplications({ jobId, companyId: req.auth.id });

    const candidates = await Promise.all(applications.map(async (app) => ({
      application_id: app.application_id,
      user_id: app.user_id,
      name: `${app.first_name} ${app.last_name}`,
      headline: app.headline,
      status: app.status,
      skills: await repo.userSkills(app.user_id),
    })));

    const ranked = rankCandidates(job.skills, candidates);
    res.json({
      job: { id: job.job_id, title: job.title },
      candidates: ranked.map((c) => ({
        application_id: c.application_id,
        user_id: c.user_id,
        name: c.name,
        headline: c.headline,
        status: c.status,
        score: c.match.score,
        matched: c.match.matched.map((m) => m.name),
        missing: c.match.missing,
      })),
      source: "local",
    });
  }));

  return router;
}
