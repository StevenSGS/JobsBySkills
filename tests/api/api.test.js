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
});
