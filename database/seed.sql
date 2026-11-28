-- JobsBySkills seed data (PostgreSQL)
--
-- Every row here is invented. There is no real person, company, address or
-- contact detail in this file, and no text copied from another site. The
-- company names are deliberately generic and the domains use the reserved
-- example.com range, so nothing resolves and nothing can be mistaken for a
-- real organisation.
--
-- Passwords are bcrypt hashes of the single demo password documented in the
-- README. They are not secrets: every account created by this file is public
-- and disposable.

BEGIN;

TRUNCATE applications, job_skills, job_requirements, blog_posts, user_skills,
         jobs, company_values, companies, users, skills
  RESTART IDENTITY CASCADE;

-- ---------------------------------------------------------------- skills ----

INSERT INTO skills (name) VALUES
  ('JavaScript'), ('TypeScript'), ('Vue'), ('React'), ('Node.js'),
  ('Express'), ('PostgreSQL'), ('SQL'), ('Docker'), ('Kubernetes'),
  ('Git'), ('CI/CD'), ('Testing'), ('Python'), ('Go'),
  ('Linux'), ('AWS'), ('Terraform'), ('REST APIs'), ('GraphQL'),
  ('Accessibility'), ('UI Design'), ('Data Modelling'), ('Agile'), ('Observability');

-- ----------------------------------------------------------------- users ----

-- Hash is bcrypt("demo1234") at cost 12. Identical for all seed accounts on
-- purpose: the demo is about the product, not about password handling.
INSERT INTO users (first_name, last_name, email, password, headline, bio) VALUES
  ('Valeria', 'Méndez', 'valeria.mendez@example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'Frontend engineer, design systems',
   'Builds accessible interfaces and enjoys turning design tokens into components.'),
  ('Tomás', 'Arrieta', 'tomas.arrieta@example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'Backend engineer, data',
   'Works on data models, query performance and migration tooling.'),
  ('Inés', 'Robles', 'ines.robles@example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'Platform engineer',
   'Keeps the build pipeline fast and the deployment boring.'),
  ('Bruno', 'Salas', 'bruno.salas@example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'Full stack developer',
   'Comfortable from the schema to the last pixel.'),
  ('Camila', 'Duarte', 'camila.duarte@example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'QA and automation',
   'Writes the test that would have caught it.');

INSERT INTO user_skills (user_id, skill_id, level)
SELECT u.user_id, s.skill_id, v.level
FROM (VALUES
  ('valeria.mendez@example.com', 'Vue', 5), ('valeria.mendez@example.com', 'TypeScript', 4),
  ('valeria.mendez@example.com', 'Accessibility', 4), ('valeria.mendez@example.com', 'UI Design', 3),
  ('tomas.arrieta@example.com', 'PostgreSQL', 5), ('tomas.arrieta@example.com', 'SQL', 5),
  ('tomas.arrieta@example.com', 'Node.js', 4), ('tomas.arrieta@example.com', 'Python', 3),
  ('ines.robles@example.com', 'Docker', 5), ('ines.robles@example.com', 'CI/CD', 5),
  ('ines.robles@example.com', 'Kubernetes', 4), ('ines.robles@example.com', 'Terraform', 4),
  ('ines.robles@example.com', 'Observability', 3), ('bruno.salas@example.com', 'JavaScript', 4),
  ('bruno.salas@example.com', 'Vue', 3), ('bruno.salas@example.com', 'Express', 4),
  ('bruno.salas@example.com', 'PostgreSQL', 3), ('camila.duarte@example.com', 'Testing', 5),
  ('camila.duarte@example.com', 'Agile', 4), ('camila.duarte@example.com', 'Git', 4)
) AS v(email, skill, level)
JOIN users u ON u.email = v.email
JOIN skills s ON s.name = v.skill;

-- ------------------------------------------------------------- companies ----

INSERT INTO companies
  (name, email, password, location, industry, company_size, founded, website, description)
VALUES
  ('Northwind Analytics', 'talent@northwind.example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'Remote, LATAM', 'Business intelligence', '51-200', 2016, 'https://northwind.example.com',
   'Turns operations data into weekly decisions for mid-sized logistics companies.'),
  ('Lantern Health', 'people@lanternhealth.example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'Hybrid, San José', 'Digital health', '201-500', 2012, 'https://lanternhealth.example.com',
   'Patient scheduling and clinical notes for independent clinics.'),
  ('Circadian Labs', 'join@circadian.example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'Remote, worldwide', 'Developer tools', '11-50', 2021, 'https://circadian.example.com',
   'Observability tooling for teams that ship every day and sleep at night.'),
  ('Terra Firma Studio', 'hello@terrafirma.example.com', '$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.',
   'On-site, Heredia', 'Design and build', '11-50', 2018, 'https://terrafirma.example.com',
   'Design studio with an engineering arm, mostly public sector websites.');

INSERT INTO company_values (company_id, value_text)
SELECT c.company_id, v.value
FROM (VALUES
  ('Northwind Analytics', 'Write it down or it did not happen'),
  ('Northwind Analytics', 'Boring infrastructure is a feature'),
  ('Lantern Health', 'Clinicians first, software second'),
  ('Lantern Health', 'Accessibility is not optional'),
  ('Circadian Labs', 'Small releases, small surprises'),
  ('Circadian Labs', 'Own the whole path to production'),
  ('Terra Firma Studio', 'Design and code in the same room'),
  ('Terra Firma Studio', 'Public money, public standards')
) AS v(company, value)
JOIN companies c ON c.name = v.company;

-- ------------------------------------------------------------------ jobs ----

INSERT INTO jobs
  (company_id, title, description, location, modality, seniority, salary_min, salary_max, currency, status, posted_at)
SELECT c.company_id, j.title, j.description, j.location, j.modality, j.seniority,
       j.salary_min, j.salary_max, 'USD', 'open', now() - (j.days_ago || ' days')::interval
FROM (VALUES
  ('Northwind Analytics', 'Frontend engineer, design systems',
   'Own the component library used by four product teams. The work is part design review, part implementation, and a fair amount of talking to people who use the components.',
   'Remote, LATAM', 'remote', 'mid', 2200, 3400, 12),
  ('Northwind Analytics', 'Data engineer',
   'Maintain the ingestion pipelines behind the weekly reports. Expect SQL, Python and a healthy respect for idempotency.',
   'Remote, LATAM', 'remote', 'senior', 3000, 4500, 20),
  ('Lantern Health', 'Full stack developer',
   'Scheduling, notes and billing for small clinics. The hard part is not the framework, it is the domain.',
   'Hybrid, San José', 'hybrid', 'mid', 2000, 3200, 6),
  ('Lantern Health', 'QA automation engineer',
   'Build the end-to-end suite that runs before every release. Playwright or something better if there is an argument for it.',
   'Hybrid, San José', 'hybrid', 'mid', 1800, 2800, 9),
  ('Circadian Labs', 'Platform engineer',
   'Keep the deployment path short. Docker, one cloud, and a strong opinion about not adding a second one.',
   'Remote, worldwide', 'remote', 'senior', 3500, 5200, 3),
  ('Circadian Labs', 'Backend engineer, Go',
   'Write the collectors and the query layer behind the dashboards. Go, PostgreSQL, and a lot of measurement.',
   'Remote, worldwide', 'remote', 'mid', 2800, 4200, 15),
  ('Terra Firma Studio', 'Accessibility specialist',
   'Audit and fix public sector interfaces. WCAG is the floor, not the ceiling.',
   'On-site, Heredia', 'onsite', 'mid', 1900, 2900, 18),
  ('Terra Firma Studio', 'Junior developer',
   'A first job with real review. Expect to be asked why, not just what.',
   'On-site, Heredia', 'onsite', 'junior', 1100, 1600, 25)
) AS j(company, title, description, location, modality, seniority, salary_min, salary_max, days_ago)
JOIN companies c ON c.name = j.company;

INSERT INTO job_requirements (job_id, requirement)
SELECT j.job_id, r.text
FROM (VALUES
  ('Frontend engineer, design systems', 'Three years building component libraries that other people use'),
  ('Frontend engineer, design systems', 'Vue or React, and an opinion about which is better for what'),
  ('Frontend engineer, design systems', 'Comfortable with accessibility as a requirement, not a task'),
  ('Data engineer', 'Strong SQL and a working knowledge of Python'),
  ('Data engineer', 'Experience with at least one warehouse and its quirks'),
  ('Full stack developer', 'Node.js and a relational database in production'),
  ('Full stack developer', 'Reads a domain rule and asks what happens at the edge'),
  ('QA automation engineer', 'End-to-end testing framework in production use'),
  ('Platform engineer', 'Docker and CI/CD in daily use'),
  ('Platform engineer', 'Comfortable being on call for what you build'),
  ('Backend engineer, Go', 'Go, or another compiled language and the will to learn'),
  ('Backend engineer, Go', 'Query performance is something you have measured, not guessed'),
  ('Accessibility specialist', 'Hands-on WCAG 2.2 work on real projects'),
  ('Junior developer', 'Something built outside a tutorial, whatever it is')
) AS r(job, text)
JOIN jobs j ON j.title = r.job;

INSERT INTO job_skills (job_id, skill_id, weight)
SELECT j.job_id, s.skill_id, v.weight
FROM (VALUES
  ('Frontend engineer, design systems', 'Vue', 3), ('Frontend engineer, design systems', 'TypeScript', 2),
  ('Frontend engineer, design systems', 'Accessibility', 2), ('Frontend engineer, design systems', 'Testing', 1),
  ('Data engineer', 'SQL', 3), ('Data engineer', 'PostgreSQL', 2), ('Data engineer', 'Python', 2),
  ('Full stack developer', 'Node.js', 2), ('Full stack developer', 'PostgreSQL', 2),
  ('Full stack developer', 'Vue', 1), ('Full stack developer', 'REST APIs', 1),
  ('QA automation engineer', 'Testing', 3), ('QA automation engineer', 'JavaScript', 2),
  ('QA automation engineer', 'CI/CD', 1),
  ('Platform engineer', 'Docker', 3), ('Platform engineer', 'CI/CD', 3),
  ('Platform engineer', 'Kubernetes', 2), ('Platform engineer', 'Terraform', 1),
  ('Platform engineer', 'Observability', 1),
  ('Backend engineer, Go', 'Go', 3), ('Backend engineer, Go', 'PostgreSQL', 2),
  ('Backend engineer, Go', 'Observability', 1),
  ('Accessibility specialist', 'Accessibility', 3), ('Accessibility specialist', 'UI Design', 1),
  ('Accessibility specialist', 'JavaScript', 1),
  ('Junior developer', 'JavaScript', 2), ('Junior developer', 'Git', 1), ('Junior developer', 'Testing', 1)
) AS v(job, skill, weight)
JOIN jobs j ON j.title = v.job
JOIN skills s ON s.name = v.skill;

-- ---------------------------------------------------------- applications ----

INSERT INTO applications (user_id, job_id, status, cover_note, applied_at, updated_at)
SELECT u.user_id, j.job_id, a.status, a.note,
       now() - (a.days_ago || ' days')::interval,
       now() - (a.days_ago || ' days')::interval
FROM (VALUES
  ('valeria.mendez@example.com', 'Frontend engineer, design systems', 'interview', 'The design system is what I have been doing for three years.', 8),
  ('valeria.mendez@example.com', 'Accessibility specialist', 'reviewing', 'Happy to walk through the audit I did last year.', 5),
  ('tomas.arrieta@example.com', 'Data engineer', 'accepted', 'Your ingestion problems look familiar.', 14),
  ('tomas.arrieta@example.com', 'Backend engineer, Go', 'rejected', 'Willing to learn Go properly.', 20),
  ('ines.robles@example.com', 'Platform engineer', 'interview', 'I would start by measuring the deploy time.', 4),
  ('bruno.salas@example.com', 'Full stack developer', 'submitted', 'Comfortable across the whole stack.', 2),
  ('camila.duarte@example.com', 'QA automation engineer', 'accepted', 'I already wrote a proposal for the suite.', 11)
) AS a(email, job, status, note, days_ago)
JOIN users u ON u.email = a.email
JOIN jobs j ON j.title = a.job;

-- ------------------------------------------------------------- blog posts ----

INSERT INTO blog_posts (title, author_id, slug, excerpt, content, published_at)
SELECT b.title, u.user_id, b.slug, b.excerpt, b.content,
       now() - (b.days_ago || ' days')::interval
FROM (VALUES
  ('Hiring by skills instead of titles',
   'ines.robles@example.com',
   'hiring-by-skills-instead-of-titles',
   'Why a list of past job titles says less than a list of things someone can actually do.',
   'Job titles compress a lot of context into a word, and most of that context is lost when the title travels to another company. A skills list is narrower, but it is checkable. This is a demo post; the argument is real but the data behind it is invented.',
   30),
  ('What a good match score should explain',
   'tomas.arrieta@example.com',
   'what-a-good-match-score-should-explain',
   'A number without a reason is a guess with extra steps.',
   'Any scoring system that decides something about a person has to show its work. A candidate reading "72%" learns nothing; a candidate reading "missing two of the four required skills, strong on the other two" learns what to do next. This post is fictional and exists to fill the blog module with plausible content.',
   21)
) AS b(title, email, slug, excerpt, content, days_ago)
JOIN users u ON u.email = b.email;

COMMIT;
