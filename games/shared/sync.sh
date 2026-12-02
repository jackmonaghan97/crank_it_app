#!/bin/sh
# Copy the canonical shared components (end screen, rules screen) into every game folder (each artifact publishes its own folder).
cd "$(dirname "$0")/.." || exit 1
for g in */game; do mkdir -p "$g/shared" && cp shared/*.js "$g/shared/" && echo "synced $g"; done
