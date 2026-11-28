#!/bin/sh
# JobsBySkills launcher.
#
# One entry point for every platform: start.sh on Linux and BSD, start.command
# on macOS (Finder opens it in Terminal), start.bat on Windows. All three call
# scripts/dev.sh, so the logic lives in one place instead of three.
#
# Double-click behaviour matters here. A file manager launches this with no
# terminal attached, so it cannot stop to ask a question: it starts the stack
# and, when asked, keeps the logs open.
#
#   ./start.sh                interactive menu when there is a terminal
#   ./start.sh --data         start with the fictional seed (default)
#   ./start.sh --empty        start with the schema only, no rows
#   ./start.sh --foreground   start and keep the logs on screen
#   ./start.sh --stop         stop everything

set -eu

SCRIPT_DIR=$(cd -- "$(dirname -- "$0")" && pwd)
cd "$SCRIPT_DIR"

# shellcheck source=../scripts/engine.sh
. "$SCRIPT_DIR/scripts/engine.sh"

interactive=0
[ -t 0 ] && interactive=1

mode=""
foreground=0
action=""

while [ $# -gt 0 ]; do
  case "$1" in
    --data|--seed) mode=seed ;;
    --empty|--schema) mode=schema ;;
    --foreground|-f) foreground=1 ;;
    --stop|--down) action=stop ;;
    --menu) interactive=1 ;;
    --help|-h)
      printf 'usage: %s [--data|--empty] [--foreground] [--stop] [--menu]\n' "$0"
      exit 0
      ;;
    *)
      printf 'unknown option: %s\n' "$1" >&2
      exit 2
      ;;
  esac
  shift
done

if ! engine_detect; then
  printf '\nThe container engine is not ready. Install Docker or Podman and run this again.\n' >&2
  [ "$interactive" -eq 1 ] && read -r _
  exit 1
fi

if [ "$action" = stop ]; then
  engine_compose down
  exit 0
fi

# Interactive menu, only when a human is actually there. A double click from a
# file manager has no terminal, and a prompt would hang forever.
if [ "$interactive" -eq 1 ] && [ -z "$mode" ]; then
  printf 'Engine:  %s\n' "$ENGINE"
  printf 'Compose: %s\n\n' "$(printf '%s' "$COMPOSE" | tr '\n' ' ')"

  if engine_compose ps 2>/dev/null | grep -q Up; then
    printf 'The stack is already running at http://localhost:3000\n\n'
    printf '  [1] Keep running and show the logs\n'
    printf '  [2] Restart the server\n'
    printf '  [3] Stop everything\n'
    printf '  [4] Start over with a clean database\n\n'
    printf 'Choose (1-4): '
    read -r choice
    case "$choice" in
      1) foreground=1 ;;
      2) engine_compose restart >/dev/null; foreground=1 ;;
      3) engine_compose down; exit 0 ;;
      4) mode=seed; engine_compose down -v >/dev/null 2>&1 || true ;;
      *) printf 'invalid option\n' >&2; exit 2 ;;
    esac
  else
    printf 'Choose the data the database should start with:\n\n'
    printf '  [1] With fictional demo data (recommended)\n'
    printf '  [2] Empty, schema only\n\n'
    printf 'Choose (1-2) [1]: '
    read -r choice
    case "${choice:-1}" in
      1) mode=seed ;;
      2) mode=schema ;;
      *) printf 'invalid option\n' >&2; exit 2 ;;
    esac
  fi
fi

[ -n "$mode" ] || mode=seed

export START_MODE="$mode"
export START_FOREGROUND="$foreground"

# Hand over to the dev script, which owns the actual compose work. Keeping the
# launcher thin is what stops the three platform files from drifting apart.
#
# The flag is appended with an explicit test: "$foreground" is the string "0"
# when the user did not ask for it, and "0" is not empty, so the ${var:+...}
# form used to add --foreground every single time and left the launcher blocked
# on the log tail after a plain start.
if [ "$foreground" -eq 1 ]; then
  exec "$SCRIPT_DIR/scripts/dev.sh" --mode "$mode" --foreground
fi
exec "$SCRIPT_DIR/scripts/dev.sh" --mode "$mode"
