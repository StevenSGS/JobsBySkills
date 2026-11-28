-- JobsBySkills schema (PostgreSQL)
--
-- One file, used by both tracks: the Docker compose service on a workstation and
-- the managed Neon database in the deployed environment. There is no second
-- copy to drift out of date.
--
-- Conventions:
--   * IDENTITY columns, so the app never has to know a sequence name.
--   * TIMESTAMPTZ everywhere, because a demo can be opened from any timezone.
--   * All personal data is fictional; see seed.sql for the provenance note.

BEGIN;

CREATE TABLE IF NOT EXISTS skills (
    skill_id    integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    name        varchar(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
    user_id     integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    first_name  varchar(50),
    last_name   varchar(50),
    email       varchar(100) NOT NULL UNIQUE,
    password    varchar(255) NOT NULL,
    headline    varchar(160),
    bio         text,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS companies (
    company_id   integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    name         varchar(100) NOT NULL,
    email        varchar(100) NOT NULL UNIQUE,
    password     varchar(255) NOT NULL,
    logo         varchar(500),
    location     varchar(200),
    industry     varchar(200),
    company_size varchar(100),
    founded      integer,
    website      varchar(500),
    description  text,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS company_values (
    value_id   integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    company_id integer NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
    value_text varchar(200) NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
    job_id       integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    company_id   integer NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
    title        varchar(200) NOT NULL,
    description  text,
    location     varchar(200),
    modality     varchar(50),
    seniority    varchar(50),
    salary_min   integer,
    salary_max   integer,
    currency     varchar(8) DEFAULT 'USD',
    status       varchar(50) NOT NULL DEFAULT 'open',
    posted_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT jobs_status_check CHECK (status IN ('open', 'closed', 'draft')),
    CONSTRAINT jobs_salary_check CHECK (salary_max IS NULL OR salary_min IS NULL OR salary_max >= salary_min)
);

CREATE TABLE IF NOT EXISTS job_requirements (
    requirement_id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    job_id         integer NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
    requirement    text NOT NULL
);

CREATE TABLE IF NOT EXISTS job_skills (
    job_id   integer NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
    skill_id integer NOT NULL REFERENCES skills(skill_id) ON DELETE CASCADE,
    weight   smallint NOT NULL DEFAULT 1,
    PRIMARY KEY (job_id, skill_id)
);

CREATE TABLE IF NOT EXISTS user_skills (
    user_id  integer NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    skill_id integer NOT NULL REFERENCES skills(skill_id) ON DELETE CASCADE,
    level    smallint NOT NULL DEFAULT 1,
    PRIMARY KEY (user_id, skill_id),
    CONSTRAINT user_skills_level_check CHECK (level BETWEEN 1 AND 5)
);

CREATE TABLE IF NOT EXISTS applications (
    application_id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    user_id        integer NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    job_id         integer NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
    status         varchar(50) NOT NULL DEFAULT 'submitted',
    cover_note     text,
    applied_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT applications_status_check
        CHECK (status IN ('submitted', 'reviewing', 'interview', 'accepted', 'rejected')),
    CONSTRAINT applications_unique_per_job UNIQUE (user_id, job_id)
);

CREATE TABLE IF NOT EXISTS blog_posts (
    post_id        integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    title          varchar(300) NOT NULL,
    author_id      integer REFERENCES users(user_id) ON DELETE SET NULL,
    slug           varchar(320) NOT NULL UNIQUE,
    excerpt        text,
    content        text,
    published_at   timestamptz,
    created_at     timestamptz NOT NULL DEFAULT now()
);

-- Every visitor session tags the rows it creates, so the demo can isolate one
-- person's work from another's and clean up afterwards without touching seed
-- data. The column is nullable on purpose: seed rows belong to no session.
CREATE TABLE IF NOT EXISTS demo_sessions (
    session_id  uuid PRIMARY KEY,
    created_at  timestamptz NOT NULL DEFAULT now(),
    expires_at  timestamptz NOT NULL
);

ALTER TABLE applications ADD COLUMN IF NOT EXISTS session_id uuid;
ALTER TABLE blog_posts  ADD COLUMN IF NOT EXISTS session_id uuid;
ALTER TABLE users       ADD COLUMN IF NOT EXISTS session_id uuid;

CREATE INDEX IF NOT EXISTS jobs_company_idx        ON jobs(company_id);
CREATE INDEX IF NOT EXISTS jobs_status_idx         ON jobs(status);
CREATE INDEX IF NOT EXISTS applications_job_idx    ON applications(job_id);
CREATE INDEX IF NOT EXISTS applications_user_idx   ON applications(user_id);
CREATE INDEX IF NOT EXISTS applications_session_idx ON applications(session_id);
CREATE INDEX IF NOT EXISTS blog_posts_session_idx  ON blog_posts(session_id);
CREATE INDEX IF NOT EXISTS users_session_idx       ON users(session_id);

-- Written by visitors from the admin demo panel, scoped by session like the
-- rest of their content. Seed reviews are inserted by seed.sql with no session.
CREATE TABLE IF NOT EXISTS demo_reviews (
    review_id     integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    reviewer_name varchar(80) NOT NULL,
    reviewer_role varchar(80),
    company_name  varchar(120),
    rating        smallint NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
    comment       text NOT NULL,
    session_id    uuid,
    created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE demo_reviews ADD COLUMN IF NOT EXISTS session_id uuid;

COMMIT;
