// Thin data layer over the pg pool.
//
// Two rules, applied everywhere:
//   1. Every statement is parameterised. No string ever reaches SQL.
//   2. Nothing here knows about HTTP. Routes translate, this file queries.
//
// The session id is a filter, not a permission: seed rows have no session and
// are visible to all; rows created by a visitor carry theirs and are visible
// only within it.

export function createRepository(pool) {
  const query = (text, params = []) => pool.query(text, params);

  return {
    raw: query,

    // ------------------------------------------------------------- skills ----

    async listSkills() {
      const { rows } = await query(
        `SELECT skill_id, name FROM skills ORDER BY name`);
      return rows;
    },

    // -------------------------------------------------------------- users ----

    async findUserByEmail(email) {
      const { rows } = await query(
        `SELECT user_id, first_name, last_name, email, password, headline, bio,
                created_at, session_id
           FROM users WHERE lower(email) = lower($1)`, [email]);
      return rows[0] ?? null;
    },

    async findUserById(id) {
      const { rows } = await query(
        `SELECT user_id, first_name, last_name, email, headline, bio, created_at
           FROM users WHERE user_id = $1`, [id]);
      return rows[0] ?? null;
    },

    async createUser({ firstName, lastName, email, password, headline, bio, sessionId }) {
      const { rows } = await query(
        `INSERT INTO users (first_name, last_name, email, password, headline, bio, session_id)
              VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING user_id, first_name, last_name, email, headline, bio, created_at`,
        [firstName, lastName, email, password, headline ?? null, bio ?? null, sessionId ?? null]);
      return rows[0];
    },

    async updateUser(id, { firstName, lastName, headline, bio }) {
      const { rows } = await query(
        `UPDATE users
            SET first_name = COALESCE($2, first_name),
                last_name  = COALESCE($3, last_name),
                headline   = COALESCE($4, headline),
                bio        = COALESCE($5, bio)
          WHERE user_id = $1
      RETURNING user_id, first_name, last_name, email, headline, bio`,
        [id, firstName ?? null, lastName ?? null, headline ?? null, bio ?? null]);
      return rows[0] ?? null;
    },

    async userSkills(userId) {
      const { rows } = await query(
        `SELECT s.skill_id, s.name, us.level
           FROM user_skills us
           JOIN skills s ON s.skill_id = us.skill_id
          WHERE us.user_id = $1
          ORDER BY s.name`, [userId]);
      return rows;
    },

    async setUserSkills(userId, entries) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(`DELETE FROM user_skills WHERE user_id = $1`, [userId]);
        // A duplicated skill id would violate the primary key. The client should
        // not send one, but a 500 from a malformed array is a bad trade for a
        // two-line guard: last level wins, which is what a user editing a list
        // expects anyway.
        const deduped = new Map();
        for (const entry of entries) {
          deduped.set(entry.skillId, Math.min(5, Math.max(1, Number(entry.level) || 1)));
        }
        for (const [skillId, level] of deduped) {
          await client.query(
            `INSERT INTO user_skills (user_id, skill_id, level) VALUES ($1, $2, $3)`,
            [userId, skillId, level]);
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    // ---------------------------------------------------------- companies ----

    async findCompanyByEmail(email) {
      const { rows } = await query(
        `SELECT company_id, name, email, password, logo, location, industry,
                company_size, founded, website, description
           FROM companies WHERE lower(email) = lower($1)`, [email]);
      return rows[0] ?? null;
    },

    async findCompanyByName(name) {
      const { rows } = await query(
        `SELECT company_id FROM companies WHERE lower(name) = lower($1) LIMIT 1`, [name]);
      return rows[0] ?? null;
    },

    async findCompanyById(id) {
      const { rows } = await query(
        `SELECT company_id, name, email, logo, location, industry, company_size,
                founded, website, description
           FROM companies WHERE company_id = $1`, [id]);
      return rows[0] ?? null;
    },

    async listCompanies() {
      const { rows } = await query(
        `SELECT company_id, name, location, industry, company_size, logo, website
           FROM companies ORDER BY name`);
      return rows;
    },

    async createCompany({ name, email, password, location, industry, companySize }) {
      const { rows } = await query(
        `INSERT INTO companies (name, email, password, location, industry, company_size)
              VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING company_id, name, email`,
        [name, email, password, location ?? null, industry ?? null, companySize ?? null]);
      return rows[0];
    },

    async updateCompany(id, fields) {
      const { rows } = await query(
        `UPDATE companies
            SET name         = COALESCE($2, name),
                location     = COALESCE($3, location),
                industry     = COALESCE($4, industry),
                company_size = COALESCE($5, company_size),
                founded      = COALESCE($6, founded),
                website      = COALESCE($7, website),
                description  = COALESCE($8, description),
                logo         = COALESCE($9, logo)
          WHERE company_id = $1
      RETURNING company_id, name, location, industry, company_size, founded, website, description, logo`,
        [id, fields.name ?? null, fields.location ?? null, fields.industry ?? null,
         fields.companySize ?? null, fields.founded ?? null, fields.website ?? null,
         fields.description ?? null, fields.logo ?? null]);
      return rows[0] ?? null;
    },

    async companyValues(companyId) {
      const { rows } = await query(
        `SELECT value_id, value_text FROM company_values
          WHERE company_id = $1 ORDER BY value_id`, [companyId]);
      return rows;
    },

    async setCompanyValues(companyId, values) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(`DELETE FROM company_values WHERE company_id = $1`, [companyId]);
        for (const value of values.slice(0, 10)) {
          if (typeof value !== "string" || value.trim() === "") continue;
          await client.query(
            `INSERT INTO company_values (company_id, value_text) VALUES ($1, $2)`,
            [companyId, value.trim().slice(0, 200)]);
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    // --------------------------------------------------------------- jobs ----

    // Search is accent-insensitive: a Spanish demo cannot require the visitor to
    // type "diseño" with the tilde. translate() is enough for the Latin set used
    // here and avoids adding the unaccent extension to a managed database.
    async listJobs({ status = "open", search, skill, modality } = {}) {
      const { rows } = await query(
        `SELECT j.job_id, j.title, j.location, j.modality, j.seniority,
                j.salary_min, j.salary_max, j.currency, j.status, j.posted_at,
                c.company_id, c.name AS company_name, c.logo AS company_logo,
                COALESCE(json_agg(DISTINCT s.name) FILTER (WHERE s.name IS NOT NULL), '[]') AS skills
           FROM jobs j
           JOIN companies c ON c.company_id = j.company_id
      LEFT JOIN job_skills js ON js.job_id = j.job_id
      LEFT JOIN skills s ON s.skill_id = js.skill_id
          WHERE ($1::text IS NULL OR j.status = $1)
            AND ($2::text IS NULL
                 OR translate(lower(j.title), 'áéíóúüñ', 'aeiouun') LIKE '%' || translate(lower($2), 'áéíóúüñ', 'aeiouun') || '%'
                 OR translate(lower(j.description), 'áéíóúüñ', 'aeiouun') LIKE '%' || translate(lower($2), 'áéíóúüñ', 'aeiouun') || '%'
                 OR translate(lower(j.location), 'áéíóúüñ', 'aeiouun') LIKE '%' || translate(lower($2), 'áéíóúüñ', 'aeiouun') || '%')
            AND ($3::text IS NULL OR j.modality = $3)
            AND ($4::text IS NULL OR EXISTS (
                  SELECT 1 FROM job_skills js2
                    JOIN skills s2 ON s2.skill_id = js2.skill_id
                   WHERE js2.job_id = j.job_id
                     AND translate(lower(s2.name), 'áéíóúüñ', 'aeiouun') = translate(lower($4), 'áéíóúüñ', 'aeiouun')))
       GROUP BY j.job_id, c.company_id, c.name, c.logo
       ORDER BY j.posted_at DESC
          LIMIT 100`, [status, search ?? null, modality ?? null, skill ?? null]);
      return rows;
    },

    async getJob(jobId) {
      const { rows } = await query(
        `SELECT j.job_id, j.title, j.description, j.location, j.modality,
                j.seniority, j.salary_min, j.salary_max, j.currency, j.status,
                j.posted_at, c.company_id, c.name AS company_name, c.logo,
                c.location AS company_location, c.industry, c.website,
                c.description AS company_description
           FROM jobs j JOIN companies c ON c.company_id = j.company_id
          WHERE j.job_id = $1`, [jobId]);
      if (!rows[0]) return null;

      const job = rows[0];
      const [skills, requirements] = await Promise.all([
        query(`SELECT s.skill_id, s.name, js.weight
                 FROM job_skills js JOIN skills s ON s.skill_id = js.skill_id
                WHERE js.job_id = $1 ORDER BY js.weight DESC, s.name`, [jobId]),
        query(`SELECT requirement_id, requirement FROM job_requirements
                WHERE job_id = $1 ORDER BY requirement_id`, [jobId]),
      ]);
      return { ...job, skills: skills.rows, requirements: requirements.rows };
    },

    async createJob(companyId, data) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const { rows } = await client.query(
          `INSERT INTO jobs (company_id, title, description, location, modality,
                             seniority, salary_min, salary_max, currency)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING job_id`,
          [companyId, data.title, data.description ?? null, data.location ?? null,
           data.modality ?? null, data.seniority ?? null,
           data.salaryMin ?? null, data.salaryMax ?? null,
           data.currency ?? "USD"]);
        const jobId = rows[0].job_id;

        for (const skillId of data.skillIds ?? []) {
          await client.query(
            `INSERT INTO job_skills (job_id, skill_id) VALUES ($1, $2)
             ON CONFLICT DO NOTHING`, [jobId, skillId]);
        }
        for (const text of data.requirements ?? []) {
          if (!text || !String(text).trim()) continue;
          await client.query(
            `INSERT INTO job_requirements (job_id, requirement) VALUES ($1, $2)`,
            [jobId, String(text).trim()]);
        }
        await client.query("COMMIT");
        return jobId;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    async setJobStatus(jobId, companyId, status) {
      const { rowCount } = await query(
        `UPDATE jobs SET status = $3
          WHERE job_id = $1 AND company_id = $2`, [jobId, companyId, status]);
      return rowCount > 0;
    },

    async companyJobs(companyId) {
      const { rows } = await query(
        `SELECT j.job_id, j.title, j.status, j.posted_at, j.location,
                COUNT(a.application_id)::int AS applications
           FROM jobs j
      LEFT JOIN applications a ON a.job_id = j.job_id
          WHERE j.company_id = $1
       GROUP BY j.job_id
       ORDER BY j.posted_at DESC`, [companyId]);
      return rows;
    },

    // ------------------------------------------------------- applications ----

    // sessionId is optional: when present it scopes the candidate's own list to
    // the rows this browser created. Company queries pass a companyId instead,
    // because the applicant lives in a different session than the reviewer.
    async listApplications({ userId, jobId, companyId, sessionId }) {
      const { rows } = await query(
        `SELECT a.application_id, a.status, a.cover_note, a.applied_at, a.updated_at,
                a.session_id,
                u.user_id, u.first_name, u.last_name, u.email, u.headline,
                j.job_id, j.title AS job_title, j.location,
                c.name AS company_name
           FROM applications a
           JOIN users u ON u.user_id = a.user_id
           JOIN jobs j ON j.job_id = a.job_id
           JOIN companies c ON c.company_id = j.company_id
          WHERE ($1::int IS NULL OR a.user_id = $1)
            AND ($2::int IS NULL OR a.job_id = $2)
            AND ($3::int IS NULL OR j.company_id = $3)
            AND ($4::uuid IS NULL OR a.session_id IS NULL OR a.session_id = $4::uuid)
       ORDER BY a.applied_at DESC`, [userId ?? null, jobId ?? null, companyId ?? null, sessionId ?? null]);
      return rows;
    },

    async createApplication({ userId, jobId, coverNote, sessionId }) {
      const { rows } = await query(
        `INSERT INTO applications (user_id, job_id, cover_note, session_id)
              VALUES ($1, $2, $3, $4)
           RETURNING application_id, status, applied_at`,
        [userId, jobId, coverNote ?? null, sessionId]);
      return rows[0];
    },

    // The uniqueness of an application is (user_id, job_id), independent of the
    // demo session. Asking this before inserting keeps a second tab from
    // reaching the unique index, which would surface as a 500.
    async hasApplication(userId, jobId) {
      const { rows } = await query(
        `SELECT 1 FROM applications WHERE user_id = $1 AND job_id = $2 LIMIT 1`,
        [userId, jobId]);
      return rows.length > 0;
    },

    async updateApplicationStatus({ applicationId, companyId, status }) {
      const { rows } = await query(
        `UPDATE applications a
            SET status = $3, updated_at = now()
           FROM jobs j
          WHERE a.application_id = $1
            AND a.job_id = j.job_id
            AND j.company_id = $2
      RETURNING a.application_id, a.status`,
        [applicationId, companyId, status]);
      return rows[0] ?? null;
    },

    // -------------------------------------------------------------- blog ----

    async listPosts(sessionId) {
      const { rows } = await query(
        `SELECT p.post_id, p.title, p.slug, p.excerpt, p.published_at,
                u.first_name, u.last_name
           FROM blog_posts p
      LEFT JOIN users u ON u.user_id = p.author_id
          WHERE p.published_at IS NOT NULL
            AND (p.session_id IS NULL OR p.session_id = $1::uuid)
       ORDER BY p.published_at DESC`, [sessionId]);
      return rows;
    },

    async getPost(slug, sessionId) {
      const { rows } = await query(
        `SELECT p.post_id, p.title, p.slug, p.excerpt, p.content, p.published_at,
                u.first_name, u.last_name
           FROM blog_posts p
      LEFT JOIN users u ON u.user_id = p.author_id
          WHERE p.slug = $1
            AND (p.session_id IS NULL OR p.session_id = $2::uuid)`, [slug, sessionId]);
      return rows[0] ?? null;
    },

    async createPost({ title, slug, excerpt, content, authorId, sessionId }) {
      const { rows } = await query(
        `INSERT INTO blog_posts (title, slug, excerpt, content, author_id, published_at, session_id)
              VALUES ($1, $2, $3, $4, $5, now(), $6)
           RETURNING post_id, slug`,
        [title, slug, excerpt ?? null, content ?? null, authorId ?? null, sessionId]);
      return rows[0];
    },

    // ------------------------------------------------------------ cleanup ----

    // Removes everything a session created, leaving seed data untouched.
    async purgeSession(sessionId) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(`DELETE FROM applications WHERE session_id = $1`, [sessionId]);
        await client.query(`DELETE FROM blog_posts WHERE session_id = $1`, [sessionId]);
        await client.query(`DELETE FROM users WHERE session_id = $1`, [sessionId]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    async purgeExpiredSessions() {
      const { rowCount } = await query(
        `DELETE FROM applications WHERE session_id IN
           (SELECT session_id FROM demo_sessions WHERE expires_at < now())`);
      const sessions = await query(
        `DELETE FROM demo_sessions WHERE expires_at < now()`);
      return { applications: rowCount, sessions: sessions.rowCount };
    },
  };
}
