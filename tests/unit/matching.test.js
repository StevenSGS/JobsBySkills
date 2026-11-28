// Unit tests for the scoring logic.
//
// This is the part that decides something about a person, so it is the part
// that most needs to be provably right. No database, no network: pure functions.

import { describe, it, expect } from "vitest";
import { matchScore, suggestions, explain, rankCandidates, fallbackPlan } from "../../src/api/lib/matching.js";

const skill = (name, weight = 1) => ({ name, weight });

describe("matchScore", () => {
  it("returns no score when the job lists no skills", () => {
    const result = matchScore([{ name: "Vue", level: 3 }], []);
    expect(result.score).toBeNull();
    expect(result.reason).toBe("no_skills");
  });

  it("scores 0 when nothing matches", () => {
    const result = matchScore([{ name: "Vue", level: 5 }], [skill("Go", 3)]);
    expect(result.score).toBe(0);
    expect(result.missing).toEqual(["Go"]);
  });

  it("rewards depth: level 5 scores higher than level 1", () => {
    const job = [skill("Vue", 3)];
    const shallow = matchScore([{ name: "Vue", level: 1 }], job);
    const deep = matchScore([{ name: "Vue", level: 5 }], job);
    expect(deep.score).toBeGreaterThan(shallow.score);
    expect(deep.score).toBe(100);
    expect(shallow.score).toBe(50);
  });

  it("weights requirements: the same skill counts more when the job cares", () => {
    const user = [{ name: "SQL", level: 5 }, { name: "Vue", level: 5 }];
    const sqlHeavy = matchScore(user, [skill("SQL", 5), skill("Vue", 1)]);
    const sqlLight = matchScore(user, [skill("SQL", 1), skill("Vue", 5)]);
    expect(sqlHeavy.score).toBe(100);
    expect(sqlLight.score).toBe(100);
    // Both are 100 because everything matches; the weighting shows up when one
    // is missing, which is the next case.
    const missingVue = matchScore([{ name: "SQL", level: 5 }], [skill("SQL", 1), skill("Vue", 5)]);
    expect(missingVue.score).toBeLessThan(30);
  });

  it("is case insensitive on skill names", () => {
    const result = matchScore([{ name: "vue", level: 4 }], [skill("Vue", 2)]);
    expect(result.score).toBeGreaterThan(0);
  });

  it("separates matched, missing and extra", () => {
    const result = matchScore(
      [{ name: "Vue", level: 4 }, { name: "Docker", level: 2 }],
      [skill("Vue", 2), skill("Go", 2)],
    );
    expect(result.matched.map((m) => m.name)).toEqual(["Vue"]);
    expect(result.missing).toEqual(["Go"]);
    expect(result.extra).toEqual(["Docker"]);
  });

  it("never exceeds 100", () => {
    const result = matchScore(
      [{ name: "A", level: 5 }, { name: "B", level: 5 }],
      [skill("A", 1), skill("B", 1)],
    );
    expect(result.score).toBeLessThanOrEqual(100);
  });
});

describe("suggestions", () => {
  it("orders missing skills by weight", () => {
    const job = [skill("Go", 1), skill("Kubernetes", 3), skill("SQL", 2)];
    const match = matchScore([], job);
    const tips = suggestions(match, job);
    expect(tips.map((t) => t.skill)).toEqual(["Kubernetes", "SQL", "Go"]);
  });

  it("marks core requirements differently", () => {
    const job = [skill("Go", 3), skill("Git", 1)];
    const tips = suggestions(matchScore([], job), job);
    expect(tips[0].hint).toMatch(/core requirement/);
    expect(tips[1].hint).toMatch(/strengthen/);
  });
});

describe("explain", () => {
  it("describes a strong fit without inventing anything", () => {
    const job = [skill("Vue", 3)];
    const text = explain(matchScore([{ name: "Vue", level: 5 }], job), "Frontend engineer");
    expect(text).toMatch(/Strong fit/);
    expect(text).toMatch(/Vue/);
    expect(text).not.toMatch(/AI|model|assistant/i);
  });

  it("describes a weak fit and names the gap", () => {
    const job = [skill("Go", 3)];
    const text = explain(matchScore([{ name: "Vue", level: 5 }], job), "Backend engineer");
    expect(text).toMatch(/Weak fit/);
    expect(text).toMatch(/Go/);
  });
});

describe("rankCandidates", () => {
  it("sorts by score and keeps the reasoning", () => {
    const job = [skill("Go", 3), skill("SQL", 2)];
    const ranked = rankCandidates(job, [
      { name: "A", skills: [{ name: "Vue", level: 5 }] },
      { name: "B", skills: [{ name: "Go", level: 5 }, { name: "SQL", level: 5 }] },
      { name: "C", skills: [{ name: "Go", level: 3 }] },
    ]);
    expect(ranked.map((c) => c.name)).toEqual(["B", "C", "A"]);
    expect(ranked[0].match.score).toBe(100);
    expect(ranked[2].match.missing).toEqual(["Go", "SQL"]);
  });
});

describe("fallbackPlan", () => {
  it("builds three concrete actions from the gaps", () => {
    const plan = fallbackPlan([{ skill: "Go", weight: 3 }, { skill: "SQL", weight: 2 }]);
    expect(plan.split("\n")).toHaveLength(2);
    expect(plan).toMatch(/1\. .*Go/);
    expect(plan).toMatch(/2\. .*SQL/);
  });

  it("says something useful when there is nothing missing", () => {
    const plan = fallbackPlan([]);
    expect(plan.length).toBeGreaterThan(30);
    expect(plan).not.toMatch(/undefined|null/);
  });
});

describe("a job with no skills", () => {
  it("returns no score instead of zero", () => {
    const result = matchScore([{ name: "Vue", level: 5 }], []);
    expect(result.score).toBeNull();
    expect(result.reason).toBe("no_skills");
  });

  it("explains that there is nothing to compare, not that the fit is weak", () => {
    const text = explain(matchScore([{ name: "Vue", level: 5 }], []), "Backend engineer");
    expect(text).toMatch(/does not list any required skills/);
    expect(text).not.toMatch(/Weak fit/);
  });
});

describe("ranking with degenerate candidate lists", () => {
  it("returns an empty ranking when nobody applied", () => {
    expect(rankCandidates([skill("Go", 3)], [])).toEqual([]);
  });

  it("scores a candidate with no skills as 0 and lists every requirement as missing", () => {
    const ranked = rankCandidates([skill("Go", 3), skill("SQL", 1)], [{ name: "Empty", skills: [] }]);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].match.score).toBe(0);
    expect(ranked[0].match.missing).toEqual(["Go", "SQL"]);
  });

  it("gives a null score instead of 0 when the job lists no skills", () => {
    const ranked = rankCandidates([], [{ name: "Anyone", skills: [{ name: "Go", level: 5 }] }]);
    expect(ranked[0].match.score).toBeNull();
  });

  it("orders candidates by fit, strongest first", () => {
    const job = [skill("Go", 3)];
    const ranked = rankCandidates(job, [
      { name: "None", skills: [] },
      { name: "Master", skills: [{ name: "Go", level: 5 }] },
      { name: "Half", skills: [{ name: "Go", level: 1 }] },
    ]);
    expect(ranked.map((c) => c.name)).toEqual(["Master", "Half", "None"]);
  });
});
