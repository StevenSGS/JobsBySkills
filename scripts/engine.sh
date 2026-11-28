#!/bin/sh
# Container engine detection and compose dispatch.
#
# The project runs on Docker or Podman without the caller having to know which.
# The tricky part is not the engine, it is compose: Docker has a plugin
# (`docker compose`), Podman has both `podman compose` (which itself delegates to
# a provider) and a standalone `podman-compose` with subtly different behaviour.
# This file resolves that once, so no other script has to care.
#
# Usage, from another script:
#   . scripts/engine.sh
#   engine_detect
#   engine_compose up -d --build
#
# Honours CONTAINER_ENGINE=docker|podman to force a choice.

CONTAINER_ENGINE="${CONTAINER_ENGINE:-}"

_engine_log() { printf '%s\n' "$*" >&2; }

_engine_have() { command -v "$1" >/dev/null 2>&1; }

_engine_daemon_ok() {
  case "$1" in
    docker) docker info >/dev/null 2>&1 ;;
    podman) podman info >/dev/null 2>&1 ;;
    *) return 1 ;;
  esac
}

# Print the engine to use. Prefers an explicit request, then whichever daemon
# actually answers, so an installed-but-stopped Docker does not win over a
# working Podman.
engine_pick() {
  if [ -n "$CONTAINER_ENGINE" ]; then
    printf '%s\n' "$CONTAINER_ENGINE"
    return 0
  fi
  if _engine_have docker && _engine_daemon_ok docker; then
    printf 'docker\n'
    return 0
  fi
  if _engine_have podman && _engine_daemon_ok podman; then
    printf 'podman\n'
    return 0
  fi
  # Fall back to anything installed, so the error comes from the engine itself
  # rather than from this script claiming nothing is available.
  if _engine_have docker; then printf 'docker\n'; return 0; fi
  if _engine_have podman; then printf 'podman\n'; return 0; fi
  return 1
}

# Print how to invoke compose on this machine, one word per line, so the caller
# can pass it to "$@". Prefers the native plugin over the standalone binary
# because it tracks the engine version.
engine_compose_command() {
  engine=$1
  case "$engine" in
    docker)
      if docker compose version >/dev/null 2>&1; then
        printf 'docker\ncompose\n'
      elif _engine_have docker-compose; then
        printf 'docker-compose\n'
      else
        return 1
      fi
      ;;
    podman)
      # Two traps here, both found by running it:
      #   1. "podman compose version" answers even when the provider it delegates
      #      to is Docker's plugin, which then fails against the Podman socket.
      #   2. The standalone podman-compose always works with Podman and is the
      #      only option that cannot silently pick the wrong daemon.
      # So prefer podman-compose, and use "podman compose" only when no
      # standalone binary exists AND the provider is not Docker's.
      if _engine_have podman-compose; then
        printf 'podman-compose\n'
      elif podman compose version >/dev/null 2>&1 &&
           ! podman compose version 2>&1 | grep -qi 'docker/cli-plugins'; then
        printf 'podman\ncompose\n'
      else
        return 1
      fi
      ;;
    *) return 1 ;;
  esac
}

engine_detect() {
  ENGINE=$(engine_pick) || {
    _engine_log "No container engine found. Install Docker or Podman."
    return 1
  }
  # shellcheck disable=SC2046
  COMPOSE=$(engine_compose_command "$ENGINE") || {
    _engine_log "$ENGINE is installed but no compose provider works for it."
    _engine_log "Docker: install the compose plugin. Podman: install podman-compose."
    return 1
  }
  export ENGINE COMPOSE
}

engine_compose() {
  # shellcheck disable=SC2086
  $COMPOSE "$@"
}

engine_cmd() {
  "$ENGINE" "$@"
}

engine_report() {
  printf 'engine:  %s\n' "$ENGINE"
  printf 'compose: %s\n' "$(printf '%s' "$COMPOSE" | tr '\n' ' ')"
}
