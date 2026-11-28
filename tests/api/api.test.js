// API integration tests against a real Postgres.
//
// These run twice in CI: once on the Docker compose service and once against a
// plain container, because the schema has to be identical in both tracks.
//
// Every test uses its own session id, so the isolation feature is exercised on
// every single request instead of in one dedicated test.

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3100";
const session = () => randomUUID();

async function call(path, { method = "GET", body, token, sid, headers = {} } = {}) {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      "x-demo-session": sid ?? randomUUID(),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: response.status, data, headers: response.headers };
}

let token;

beforeAll(async () => {
  const login = await call("/auth/login", {
    method: "POST",
    body: { email: "valeria.mendez@example.com", password: "demo1234" },
  });
  if (login.status !== 200) {
    throw new Error(`seed login failed: ${JSON.stringify(login.data)}`);
  }
  token = login.data.token;
});

describe("health", () => {
  it("reports ok with a database round trip", async () => {
    const response = await fetch(`${BASE}/health`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(typeof body.db_ms).toBe("number");
  });
});

describe("auth", () => {
  it("rejects a wrong password with 401", async () => {
    const { status } = await call("/auth/login", {
      method: "POST",
      body: { email: "valeria.mendez@example.com", password: "wrong-password" },
    });
    expect(status).toBe(401);
  });

  it("rejects an invalid email with 400", async () => {
    const { status, data } = await call("/auth/login", {
      method: "POST", body: { email: "not-an-email", password: "whatever123" },
    });
    expect(status).toBe(400);
    expect(data.error).toBe("invalid_email");
  });

  it("returns the profile for a valid token", async () => {
    const { status, data } = await call("/auth/me", { token });
    expect(status).toBe(200);
    expect(data.role).toBe("user");
    expect(data.user.email).toBe("valeria.mendez@example.com");
  });

  it("refuses a tampered token", async () => {
    const { status } = await call("/auth/me", { token: `${token}x` });
    expect(status).toBe(401);
  });

  it("refuses a token signed with the old hard-coded secret", async () => {
    // The secret used to be a constant in src/api/lib/token.js, so anyone could
    // forge an admin-shaped token. It must not verify any more.
    const { createHmac } = await import("node:crypto");
    const body = Buffer.from(JSON.stringify({
      role: "company", id: 1, email: "forged@example.com", name: "Forged",
      exp: Math.floor(Date.now() / 1000) + 9999,
    })).toString("base64url");
    const mac = createHmac("sha256", "demo-only-secret-change-me").update(body).digest("base64url");
    const { status } = await call("/companies/me/jobs", { token: `${body}.${mac}` });
    expect(status).toBe(401);
  });

  it("refuses a signed token that carries no expiry", async () => {
    // Without exp a token would be valid forever, so one leaked header becomes
    // a permanent key. The deterministic check lives in tests/unit/token.test.js,
    // which can sign with the same secret the verify() call will use.
    const { sign } = await import("../../src/api/lib/token.js");
    const { status } = await call("/auth/me", {
      token: sign({ role: "user", id: 1, email: "valeria.mendez@example.com", name: "Valeria" }),
    });
    expect(status).toBe(401);
  });

  it("registers a new user and scopes it to the session", async () => {
    const sid = session();
    const email = `user-${Date.now()}@example.com`;
    const created = await call("/auth/register", {
      method: "POST", sid, body: { firstName: "Test", lastName: "User", email, password: "secret123" },
    });
    expect(created.status).toBe(201);
    expect(created.data.user.email).toBe(email);

    const duplicate = await call("/auth/register", {
      method: "POST", sid, body: { firstName: "Test", lastName: "User", email, password: "secret123" },
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.data.error).toBe("email_taken");
  });
});

describe("session isolation", () => {
  it("does not show one session the applications of another", async () => {
    const sidA = session();
    const sidB = session();

    const userA = await call("/auth/register", {
      method: "POST", sid: sidA,
      body: { firstName: "A", lastName: "One", email: `a-${Date.now()}@example.com`, password: "secret123" },
    });
    const userB = await call("/auth/register", {
      method: "POST", sid: sidB,
      body: { firstName: "B", lastName: "Two", email: `b-${Date.now()}@example.com`, password: "secret123" },
    });

    const jobs = await call("/jobs");
    const jobId = jobs.data.jobs[0].job_id;

    const applied = await call("/applications", {
      method: "POST", sid: sidA, token: userA.data.token, body: { jobId, coverNote: "private note" },
    });
    expect(applied.status).toBe(201);

    const seenByB = await call("/applications/me", { sid: sidB, token: userB.data.token });
    expect(seenByB.status).toBe(200);
    expect(seenByB.data.applications).toHaveLength(0);

    const seenByA = await call("/applications/me", { sid: sidA, token: userA.data.token });
    expect(seenByA.data.applications).toHaveLength(1);
  });

  it("echoes the session id so the client can keep it", async () => {
    const sid = session();
    const response = await fetch(`${BASE}/api/jobs`, { headers: { "x-demo-session": sid } });
    expect(response.headers.get("x-demo-session")).toBe(sid);
  });

  it("generates a session when the client sends none", async () => {
    const response = await fetch(`${BASE}/api/jobs`);
    const issued = response.headers.get("x-demo-session");
    expect(issued).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("jobs", () => {
  it("lists only open jobs by default", async () => {
    const { data } = await call("/jobs");
    expect(data.jobs.length).toBeGreaterThan(0);
    expect(data.jobs.every((job) => job.status === "open")).toBe(true);
  });

  it("filters by skill", async () => {
    const { data } = await call("/jobs?skill=Docker");
    expect(data.jobs.length).toBeGreaterThan(0);
    expect(data.jobs.some((job) => job.skills.includes("Docker"))).toBe(true);
  });

  it("ignores an empty search instead of returning nothing", async () => {
    const all = await call("/jobs");
    const blank = await call("/jobs?q=%20%20");
    expect(blank.data.jobs.length).toBe(all.data.jobs.length);
  });

  it("shows only open jobs when the status is unknown", async () => {
    const { data } = await call("/jobs?status=banana");
    expect(data.jobs.every((job) => job.status === "open")).toBe(true);
  });

  it("honours an explicit closed or all status", async () => {
    const all = await call("/jobs?status=all");
    expect(all.data.jobs.length).toBeGreaterThan(0);
    const closed = await call("/jobs?status=closed");
    expect(closed.data.jobs.every((job) => job.status === "closed")).toBe(true);
  });

  it("searches without requiring accents", async () => {
    const accented = await call(`/jobs?q=${encodeURIComponent("San José")}`);
    const plain = await call("/jobs?q=san%20jose");
    expect(plain.data.jobs.length).toBe(accented.data.jobs.length);
    expect(plain.data.jobs.length).toBeGreaterThan(0);
  });

  it("returns one job with skills and requirements", async () => {
    const list = await call("/jobs");
    const { status, data } = await call(`/jobs/${list.data.jobs[0].job_id}`);
    expect(status).toBe(200);
    expect(Array.isArray(data.job.skills)).toBe(true);
    expect(Array.isArray(data.job.requirements)).toBe(true);
  });

  it("404s on a job that does not exist", async () => {
    const { status, data } = await call("/jobs/999999");
    expect(status).toBe(404);
    expect(data.error).toBe("not_found");
  });

  it("rejects a non-numeric id with 400", async () => {
    const { status } = await call("/jobs/abc");
    expect(status).toBe(400);
  });
});

describe("applications", () => {
  it("refuses a second application to the same job", async () => {
    const sid = session();
    const user = await call("/auth/register", {
      method: "POST", sid,
      body: { firstName: "Dup", lastName: "Test", email: `dup-${Date.now()}@example.com`, password: "secret123" },
    });
    const jobs = await call("/jobs");
    const jobId = jobs.data.jobs[0].job_id;

    const first = await call("/applications", {
      method: "POST", sid, token: user.data.token, body: { jobId },
    });
    expect(first.status).toBe(201);

    const second = await call("/applications", {
      method: "POST", sid, token: user.data.token, body: { jobId },
    });
    expect(second.status).toBe(400);
    expect(second.data.error).toBe("already_applied");
  });

  it("requires a token", async () => {
    const { status } = await call("/applications/me");
    expect(status).toBe(401);
  });
});

describe("ai", () => {
  it("lists providers and says a key is optional", async () => {
    const { status, data } = await call("/ai/providers");
    expect(status).toBe(200);
    expect(data.providers.length).toBeGreaterThan(2);
    expect(data.key_required).toBe(false);
  });

  it("computes a fit without any key", async () => {
    const jobs = await call("/jobs");
    const { status, data } = await call(`/ai/fit/${jobs.data.jobs[0].job_id}`, { token });
    expect(status).toBe(200);
    expect(typeof data.score).toBe("number");
    expect(data.source).toBe("local");
    expect(data.narrative.length).toBeGreaterThan(10);
  });

  it("refuses the AI-only feature with a clear message when there is no key", async () => {
    const jobs = await call("/jobs");
    const { status, data } = await call(`/ai/improve/${jobs.data.jobs[0].job_id}`, { token });
    expect(status).toBe(400);
    expect(data.error).toBe("missing_key");
  });

  it("never echoes the key back", async () => {
    const jobs = await call("/jobs");
    const { data } = await call(`/ai/fit/${jobs.data.jobs[0].job_id}`, {
      token, headers: { "x-ai-key": "sk-test-not-a-real-key-000000" },
    });
    expect(JSON.stringify(data)).not.toMatch(/sk-test-not-a-real-key/);
  });
});

describe("blog", () => {
  it("hides posts created in another session", async () => {
    const sidA = session();
    const sidB = session();
    const title = `Post ${Date.now()}`;

    const created = await call("/blog", { method: "POST", sid: sidA, body: { title, content: "body" } });
    expect(created.status).toBe(201);

    const listB = await call("/blog", { sid: sidB });
    expect(listB.data.posts.some((post) => post.title === title)).toBe(false);

    const listA = await call("/blog", { sid: sidA });
    expect(listA.data.posts.some((post) => post.title === title)).toBe(true);
  });
});

describe("errors", () => {
  it("404s an unknown endpoint as JSON", async () => {
    const { status, data } = await call("/does-not-exist");
    expect(status).toBe(404);
    expect(data.error).toBe("not_found");
  });

  it("never leaks a stack trace", async () => {
    const { data } = await call("/does-not-exist");
    expect(JSON.stringify(data)).not.toMatch(/at .*\.js:/);
  });

  it("answers malformed JSON with a 400 and a readable code", async () => {
    const response = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{oops",
    });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("invalid_json");
  });

  it("rejects a body over the size limit with 413", async () => {
    const response = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "a@example.com", password: "x".repeat(300_000) }),
    });
    expect(response.status).toBe(413);
  });

  it("rejects a null byte in a blog slug instead of failing", async () => {
    const { status, data } = await call("/blog/a%00b");
    expect(status).toBe(404);
    expect(data.error).toBe("not_found");
  });

  it("sends the basic security headers", async () => {
    const response = await fetch(`${BASE}/api/jobs`);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("does not grant CORS to an unrelated origin", async () => {
    const response = await fetch(`${BASE}/api/jobs`, { headers: { origin: "https://evil.example" } });
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("validation that used to reach the database", () => {
  it("rejects a salary range where the maximum is below the minimum", async () => {
    const login = await call("/auth/company/login", {
      method: "POST", body: { email: "talent@northwind.example.com", password: "demo1234" },
    });
    const { status, data } = await call("/jobs", {
      method: "POST", token: login.data.token,
      body: { title: "Range check", salaryMin: 5000, salaryMax: 1000 },
    });
    expect(status).toBe(400);
    expect(data.error).toBe("invalid_field");
  });

  it("rejects a profile field longer than its column", async () => {
    const { status } = await call("/users/me/profile", {
      method: "PATCH", token, body: { headline: "x".repeat(5000) },
    });
    expect(status).toBe(400);
  });

  it("rejects a skill level outside 1..5", async () => {
    const { status } = await call("/users/me/skills", {
      method: "PUT", token, body: { skills: [{ skillId: 1, level: 9 }] },
    });
    expect(status).toBe(400);
  });

  it("answers a null skill entry with 400, not 500", async () => {
    const { status, data } = await call("/users/me/skills", {
      method: "PUT", token, body: { skills: [null] },
    });
    expect(status).toBe(400);
    expect(data.error).toBe("invalid_field");
  });

  it("rejects a non-string job description instead of storing its JSON", async () => {
    const login = await call("/auth/company/login", {
      method: "POST", body: { email: "talent@northwind.example.com", password: "demo1234" },
    });
    const { status, data } = await call("/jobs", {
      method: "POST", token: login.data.token,
      body: { title: "Object description", description: { a: 1 } },
    });
    expect(status).toBe(400);
    expect(data.error).toBe("invalid_field");
  });

  it("rejects a duplicate company name", async () => {
    const { status, data } = await call("/auth/company/register", {
      method: "POST",
      body: { companyName: "Northwind Analytics", email: `dupco-${Date.now()}@example.com`, password: "secret123" },
    });
    expect(status).toBe(409);
    expect(data.error).toBe("name_taken");
  });

  it("rejects a non-http website", async () => {
    const login = await call("/auth/company/login", {
      method: "POST", body: { email: "talent@northwind.example.com", password: "demo1234" },
    });
    const { status } = await call("/companies/me/profile", {
      method: "PATCH", token: login.data.token, body: { website: "javascript:alert(1)" },
    });
    expect(status).toBe(400);
  });

  it("does not 500 on a second application from another tab", async () => {
    const jobId = (await call("/jobs")).data.jobs[0].job_id;
    const first = await call("/auth/register", {
      method: "POST", sid: session(),
      body: { firstName: "Tab", lastName: "One", email: `tab-${Date.now()}@example.com`, password: "secret123" },
    });
    const created = await call("/applications", {
      method: "POST", sid: session(), token: first.data.token, body: { jobId },
    });
    expect(created.status).toBe(201);

    const otherTab = await call("/applications", {
      method: "POST", sid: session(), token: first.data.token, body: { jobId },
    });
    expect(otherTab.status).toBe(400);
    expect(otherTab.data.error).toBe("already_applied");
  });
});

describe("company applicant visibility", () => {
  it("shows an applicant who applied from a different browser session", async () => {
    const company = await call("/auth/company/login", {
      method: "POST", body: { email: "talent@northwind.example.com", password: "demo1234" },
    });
    const own = await call("/companies/me/jobs", { token: company.data.token });
    const jobId = own.data.jobs.find((job) => job.status === "open").job_id;
    const candidate = await call("/auth/register", {
      method: "POST", sid: session(),
      body: { firstName: "Cross", lastName: "Session", email: `cross-${Date.now()}@example.com`, password: "secret123" },
    });
    const applied = await call("/applications", {
      method: "POST", sid: session(), token: candidate.data.token, body: { jobId },
    });
    expect(applied.status).toBe(201);

    const seen = await call("/applications/company", { token: company.data.token, sid: session() });
    expect(seen.status).toBe(200);
    expect(seen.data.applications.some((app) => app.application_id === applied.data.application.application_id)).toBe(true);
  });

  it("still scopes a candidate's own list to their account", async () => {
    const me = await call("/auth/me", { token });
    const seen = await call("/applications/me", { token, sid: session() });
    expect(seen.status).toBe(200);
    expect(seen.data.applications.every((app) => app.user_id === me.data.user.user_id)).toBe(true);
  });
});

describe("concurrency", () => {
  it("answers every simultaneous application with the same already_applied error", async () => {
    const sid = session();
    const user = await call("/auth/register", {
      method: "POST", sid,
      body: { firstName: "Race", lastName: "Two", email: `race-${Date.now()}@example.com`, password: "secret123" },
    });
    const jobId = (await call("/jobs")).data.jobs[0].job_id;

    const attempts = await Promise.all(Array.from({ length: 5 }, () =>
      call("/applications", {
        method: "POST", sid, token: user.data.token, body: { jobId },
      })));

    const created = attempts.filter((a) => a.status === 201);
    expect(created).toHaveLength(1);
    // Every loser must read the same thing. Before this, some got a generic
    // 409 from the unique index and others the explicit 400.
    for (const loser of attempts.filter((a) => a.status !== 201)) {
      expect(loser.status).toBe(400);
      expect(loser.data.error).toBe("already_applied");
    }
  });
});

describe("public data does not leak other visitors", () => {
  it("does not list another session's users in the admin surface", async () => {
    const sidA = session();
    const sidB = session();
    const email = `scoped-${Date.now()}@example.com`;
    await call("/auth/register", {
      method: "POST", sid: sidA,
      body: { firstName: "Scoped", lastName: "One", email, password: "secret123" },
    });

    const mine = await call("/admin/users", { sid: sidA });
    expect(mine.data.users.some((u) => u.email === email)).toBe(true);

    const theirs = await call("/admin/users", { sid: sidB });
    expect(theirs.data.users.some((u) => u.email === email)).toBe(false);
  });

  it("does not list another session's reviews", async () => {
    const sidA = session();
    const sidB = session();
    const comment = `note-${Date.now()} only for A`;
    await call("/admin/reviews", { method: "POST", sid: sidA, body: { comment } });

    expect((await call("/admin/reviews", { sid: sidA })).data.reviews.some((r) => r.comment === comment)).toBe(true);
    expect((await call("/admin/reviews", { sid: sidB })).data.reviews.some((r) => r.comment === comment)).toBe(false);
  });

  it("never returns an email from the public profile endpoint", async () => {
    const me = await call("/auth/me", { token });
    const publicView = await call(`/users/${me.data.user.user_id}`);
    expect(publicView.status).toBe(200);
    expect(publicView.data.user.email).toBeUndefined();
  });
});

describe("cross-origin access", () => {
  it("answers a preflight from an allowed origin", async () => {
    const response = await fetch(`${BASE}/api/jobs`, {
      method: "OPTIONS",
      headers: {
        origin: "http://localhost:5199",
        "access-control-request-method": "GET",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:5199");
    expect(response.headers.get("access-control-allow-headers")).toMatch(/x-demo-session/);
  });

  it("exposes the session header so the client can keep it", async () => {
    const response = await fetch(`${BASE}/api/jobs`, {
      headers: { origin: "http://localhost:5199" },
    });
    expect(response.headers.get("access-control-expose-headers")).toMatch(/x-demo-session/);
  });

  it("does not grant access to an unknown origin", async () => {
    const response = await fetch(`${BASE}/api/jobs`, {
      headers: { origin: "https://evil.example.com" },
    });
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });
});
