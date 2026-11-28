#!/bin/sh
# One command to bring the whole stack up on a workstation.
#
# Works with Docker or Podman, on Linux, macOS and Windows (Git Bash or WSL).
# The graphical launchers (start.sh, start.command, start.bat) call this with
# flags; a terminal user can call it directly.
#
#   ./scripts/dev.sh              start with the fictional seed
#   ./scripts/dev.sh --empty      start with the schema only, no rows
#   ./scripts/dev.sh --fresh      drop the volume first, then seed
#   ./scripts/dev.sh --foreground start and keep the logs on screen
#   ./scripts/dev.sh --status     show what is running and where
#   ./scripts/dev.sh --logs       follow the api log
#   ./scripts/dev.sh --down       stop, keep data
#   ./scripts/dev.sh --clean      stop and delete the volume

set -eu

SCRIPT_DIR=$(cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(dirname "$SCRIPT_DIR")
cd "$ROOT"

# shellcheck source=engine.sh
. "$SCRIPT_DIR/engine.sh"

if ! engine_detect; then
  exit 1
fi

# Token signing key. Compose reads .env for interpolation, and .env is ignored by
# git, so a per-install secret can live there without ever being committed. A
# fresh random value per install is what stops anyone from signing a token for
# an account that is not theirs; regenerating it on every boot would sign
# everyone out on each restart instead.
if [ -z "${AUTH_SECRET:-}" ] && ! grep -q '^AUTH_SECRET=..*' .env 2>/dev/null; then
  if command -v openssl >/dev/null 2>&1; then
    generated=$(openssl rand -hex 32)
  else
    generated=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
  fi
  printf 'AUTH_SECRET=%s\n' "$generated" >> .env
  printf 'Generated AUTH_SECRET in .env\n'
fi

API_PORT=${API_PORT:-3000}
DB_PORT=${DB_PORT:-5432}

MODE=seed
FOREGROUND=0

while [ $# -gt 0 ]; do
  case "$1" in
    --status)
      engine_report
      printf '\n'
      engine_compose ps
      printf '\napi:  http://localhost:%s\n' "$API_PORT"
      exit 0
      ;;
    --logs)
      engine_compose logs -f api
      exit 0
      ;;
    --down)
      engine_compose down
      exit 0
      ;;
    --clean)
      engine_compose down -v
      exit 0
      ;;
    --fresh)
      printf 'Removing the database volume...\n'
      engine_compose down -v
      ;;
    --empty|--schema)
      MODE=schema
      ;;
    --data|--seed)
      MODE=seed
      ;;
    --mode)
      [ $# -ge 2 ] || { printf -- '--mode needs a value\n' >&2; exit 2; }
      MODE=$2
      shift
      ;;
    --foreground|--follow|-f)
      FOREGROUND=1
      ;;
    --help|-h)
      sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      printf 'unknown option: %s\n' "$1" >&2
      printf 'usage: %s [--empty|--data|--fresh|--foreground|--status|--logs|--down|--clean]\n' "$0" >&2
      exit 2
      ;;
  esac
  shift
done

case "$MODE" in
  seed|schema) ;;
  *) printf 'unknown mode: %s (expected seed or schema)\n' "$MODE" >&2; exit 2 ;;
esac

printf 'Starting with: '; engine_report | tr '\n' ' '; printf '\n'
printf 'data mode:     %s\n\n' "$MODE"

# The mode reaches the container as an environment variable, and the api decides
# at boot whether to apply the seed. Loading it as a second init script would
# only work on a first run, which is not what a user expects from a flag.
START_MODE="$MODE" engine_compose up -d --build

printf '\nWaiting for the api health check'

attempt=0
while [ "$attempt" -lt 90 ]; do
  if curl -fsS "http://localhost:$API_PORT/health" >/dev/null 2>&1; then
    printf '\n\nready: http://localhost:%s\n' "$API_PORT"
    printf 'database: postgresql://localhost:%s\n' "$DB_PORT"
    if [ "$MODE" = "schema" ]; then
      printf '\nmode: empty database (schema only)\n'
    else
      printf '\nmode: fictional demo data loaded\n'
    fi
    printf '\nNext: npm run dev   (frontend with hot reload)\n'

    if [ "$FOREGROUND" -eq 1 ]; then
      printf '\nFollowing the api log. Press Ctrl+C to leave it running in the background.\n\n'
      engine_compose logs -f api
    fi
    exit 0
  fi
  printf '.'
  attempt=$((attempt + 1))
  sleep 2
done

printf '\n\nThe api did not become healthy in time.\n' >&2
printf 'Check the logs with: %s --logs\n' "$0" >&2
exit 1
