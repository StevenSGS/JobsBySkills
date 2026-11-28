#!/bin/sh
# macOS launcher. Finder opens a .command file in Terminal, so this is the file
# a macOS user double-clicks. It is a thin wrapper on purpose: all behaviour
# lives in start.sh so the three platform launchers cannot drift apart.
#
#   ./start.command              interactive menu
#   ./start.command --data       start with the fictional seed
#   ./start.command --empty      start with the schema only
#   ./start.command --stop       stop everything

set -eu

DIR=$(cd -- "$(dirname -- "$0")" && pwd)

# Finder starts the script from the home directory, so the working directory has
# to be set explicitly before anything relative is resolved.
cd "$DIR"

exec "$DIR/start.sh" "$@"
