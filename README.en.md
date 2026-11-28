# JobsBySkills

[![CI](https://github.com/StevenSGS/JobsBySkills/actions/workflows/ci.yml/badge.svg)](https://github.com/StevenSGS/JobsBySkills/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Español](README.md) · **English**

A job board that matches people by verifiable skills instead of job titles.

![Home](docs/screenshots/01-home.png)

A title like "senior engineer" compresses a lot of context and loses most of it
when it moves to another company. A skills list is narrower, but it can be
checked: the system compares what the job asks for with what the profile
declares, and explains the result instead of returning a bare number.

![Fit analysis](docs/screenshots/03-ai-fit-strong.png)

## Getting started

Requires a container engine only: Docker or Podman, either one.

Without a terminal, double-click:

| File | System |
|---|---|
| `start.sh` | Linux and BSD |
| `start.command` | macOS |
| `start.bat` | Windows |

All three show a menu when there is a terminal and start without asking when
there is not, which is what happens on a double-click from a file manager.

From a terminal:

```sh
git clone https://github.com/StevenSGS/JobsBySkills.git
cd JobsBySkills
./scripts/dev.sh
```

```
engine:  podman
compose: podman compose

ready: http://localhost:3000
database: postgresql://localhost:5432
```

The script detects which engine is available, picks the compose provider that
works on that machine, and brings up the database and the API with fictional
data already loaded. It is idempotent: running it twice leaves the same state.

| Command | Effect |
|---|---|
| `./scripts/dev.sh` | Start everything and wait for the health check |
| `./scripts/dev.sh --empty` | Schema only, empty database |
| `./scripts/dev.sh --fresh` | Drop the volume and seed again |
| `./scripts/dev.sh --status` | Show engine, containers and URLs |
| `./scripts/dev.sh --logs` | Follow the API log |
| `./scripts/dev.sh --down` | Stop without deleting data |
| `./scripts/dev.sh --clean` | Stop and delete the volume |

To force an engine: `CONTAINER_ENGINE=podman ./scripts/dev.sh`.

The detection resolves three things that are not obvious and do break when
switching engines:

| Problem | Solution |
|---|---|
| `podman compose` may delegate to Docker's plugin and fail against the Podman socket | The standalone `podman-compose` is preferred, and the provider is rejected if it is Docker's |
| Podman cannot resolve short image names without a TTY | Images are fully qualified (`docker.io/library/...`) |
| SELinux blocks bind mounts under Podman | `:z` on the mounts, which Docker ignores |

Both engines are exercised before a change is called done.

### Frontend in development

```sh
npm install
npm run dev
```

Vite serves the frontend on `:5199` and proxies `/api` to the backend on `:3000`,
so the client uses the same relative path in development and in production, with
no per-environment branching.

### Seed accounts

Password `demo1234` for all of them. The data is invented; domains use
`example.com` and do not resolve.

| Account | Role |
|---|---|
| `valeria.mendez@example.com` | Candidate, frontend profile |
| `tomas.arrieta@example.com` | Candidate, data profile |
| `ines.robles@example.com` | Candidate, platform profile |
| `talent@northwind.example.com` | Company |

## Architecture

```
src/
├── server.js                 express, pg pool, health, serves the SPA
└── api/
    ├── routes/               one file per resource
    ├── lib/
    │   ├── repository.js     every query, parameterised
    │   ├── matching.js       scoring, no dependencies
    │   ├── ai-client.js      multi-provider adapters
    │   ├── token.js          HMAC signing and verification
    │   └── validate.js       input validation
    └── middleware/           session, rate limit, errors
```

| Decision | Why |
|---|---|
| A single `schema.sql` | Both the local compose stack and the deployed managed database run it, so they cannot drift |
| Parameterised queries | No string ever reaches SQL, on any path |
| Dependency-free scoring | The logic that decides about a person can be tested without a database or a network |
| One module per resource | Adding a resource is adding a file, not editing a giant router |
| Central error handling | No route builds a failure response, and a stack never leaks |

### Isolation between visitors

The demo is public and shared. Each visitor gets an opaque session id carried in
the `x-demo-session` header. Rows they create carry that id; reads filter on it.
Seed data has no session and is visible to everyone.

A visitor never sees another visitor's applications. There are dedicated tests
for this, and it is exercised on every request in the suite.

### AI with the visitor's own key

The AI features accept the visitor's key. It lives in `sessionStorage`, travels
in a header per request, and the server uses it and discards it: it is not
stored, not logged and not returned.

| Provider | Protocol |
|---|---|
| OpenAI, OpenRouter, Groq, Together, DeepSeek, llama.cpp, vLLM, Ollama, LM Studio | Chat Completions |
| Anthropic | Messages |
| Google Gemini | Generative Language |
| Anything else | Custom base URL, https only |

Without a key the analysis still works through the skills score; only the
written explanation is missing. The interface says so explicitly.

## Tests

```sh
npm run test:unit    # 12 tests, no database
npm run test:api     # 23 tests against a real Postgres
```

The unit tests cover scoring, which is what decides about a person. The API
tests start the server against the seeded database and check authentication,
session isolation, applications, AI and errors.

## Demo

**https://jobsbyskills.stevensgs.workers.dev**

Nothing to install. The first visit can take up to a minute because the backend
instance starts on incoming traffic. The test accounts are listed above.

## Deployment

The main path of this project is local: containers. Deployment exists so the
demo can be opened from a link, and it uses the free tier of three services.

| Piece | Service | Free tier |
|---|---|---|
| Frontend (static) | Cloudflare Workers | Unlimited |
| API (Node) | Render | 750 h/month, sleeps after 15 min |
| Database | Neon | 1 GB, scales to zero after 5 min |

Every push to `main` runs two workflows:

- **CI**: unit tests, API tests against a real Postgres, frontend build, image
  build and a check that the schema applies twice without error.
- **Deploy**: publishes the frontend, triggers the backend deployment and checks
  the API answers before the deploy is considered good.

A push that breaks the tests never publishes anything.

The deployed environment values live in repository variables and secrets, not in
the code: the connection string, the session signing secret and the origin
allowed by CORS. The same `schema.sql` feeds the containers and the managed
database, so the two paths cannot drift.

## Compatibility

Requires Node 22 or newer, and Docker or Podman for the container path.

| Platform | Status |
|---|---|
| Linux | Yes |
| macOS | Yes |
| Windows | Yes, with Docker Desktop or WSL |
| FreeBSD | Partial: the API runs, containers depend on jails |

## License

MIT — see [LICENSE](LICENSE). Every piece of data in this repository is fictional.
