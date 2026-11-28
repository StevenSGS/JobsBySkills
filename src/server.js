import express from "express";
import pg from "pg";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureRoutes } from "./api/routes.js";
import { rateLimit } from "./api/middleware/rate-limit.js";
import { requestContext } from "./api/middleware/request-context.js";
import { log } from "./api/lib/log.js";
import { errorHandler, notFoundHandler } from "./api/middleware/errors.js";

const { Pool } = pg;

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

// One pool for the whole process. pg manages its own connections, so there is
// no reason to keep a single connection alive and reconnect it by hand.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.DB_POOL_MAX || 10),
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  // Managed Postgres providers terminate TLS at the proxy; local compose does
  // not speak TLS at all. One flag decides, instead of guessing per host.
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "256kb" }));
app.use(requestContext);
app.use(rateLimit());

app.use("/api", configureRoutes(pool));

// An unknown /api path must answer as an API error, not fall through to the SPA
// catch-all and return index.html or an ENOENT from a missing build.
app.use("/api", notFoundHandler);

// Health is separate from the API surface on purpose: the platform probes it to
// decide whether the instance is up, and it must not depend on route setup.
app.get("/health", async (_req, res) => {
  try {
    const started = Date.now();
    await pool.query("SELECT 1");
    res.json({ status: "ok", db_ms: Date.now() - started });
  } catch (error) {
    res.status(503).json({ status: "degraded", error: error.message });
  }
});

if (isProduction) {
  const dist = path.resolve(here, "../dist");
  app.use(express.static(dist, { index: false, maxAge: "1h" }));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.use(notFoundHandler);
app.use(errorHandler);

async function waitForDatabase(attempts = 30) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await pool.query("SELECT 1");
      return;
    } catch (error) {
      log.warn("database not ready", { attempt, message: error.message });
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  throw new Error("database unreachable after retries");
}

async function start() {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required");
    }
    await waitForDatabase();
    log.info("database ready");

    app.listen(port, () => log.info(`listening on http://localhost:${port}`));
  } catch (error) {
    log.error("cannot start", { message: error.message });
    process.exit(1);
  }
}

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, async () => {
    log.info("shutting down", { signal });
    await pool.end().catch(() => {});
    process.exit(0);
  });
}

start();
