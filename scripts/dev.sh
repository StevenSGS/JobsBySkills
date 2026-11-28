#!/bin/sh
# One command to bring the whole stack up on a workstation.
#
# Works with Docker or Podman, on Linux, macOS and Windows (Git Bash or WSL).
# Idempotent: running it twice leaves the same running stack.
#
#   ./scripts/dev.sh              start everything
#   ./scripts/dev.sh --fresh      drop the database volume first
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

API_PORT=${API_PORT:-3000}
DB_PORT=${DB_PORT:-5432}

case "${1:-}" in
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
  ""|--up)
    ;;
  *)
    printf 'unknown option: %s\n' "$1" >&2
    printf 'usage: %s [--up|--fresh|--status|--logs|--down|--clean]\n' "$0" >&2
    exit 2
    ;;
esac

printf 'Starting with: '; engine_report | tr '\n' ' '; printf '\n\n'

engine_compose up -d --build

printf '\nWaiting for the api health check'

# Poll the health endpoint rather than sleeping a fixed amount: a cold first
# build on a laptop takes much longer than a warm one.
attempt=0
while [ "$attempt" -lt 90 ]; do
  if curl -fsS "http://localhost:$API_PORT/health" >/dev/null 2>&1; then
    printf '\n\nready: http://localhost:%s\n' "$API_PORT"
    printf 'database: postgresql://localhost:%s\n' "$DB_PORT"
    printf '\nNext: npm run dev   (frontend with hot reload)\n'
    exit 0
  fi
  printf '.'
  attempt=$((attempt + 1))
  sleep 2
done

printf '\n\nThe api did not become healthy in time.\n' >&2
printf 'Check the logs with: %s --logs\n' "$0" >&2
exit 1
