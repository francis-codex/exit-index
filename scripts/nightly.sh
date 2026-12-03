#!/bin/bash
# Nightly publish: runs at 02:45 after the 02:00 batch in ~/longtail. Deploys only if today's batch finished.
set -uo pipefail
NODE="$HOME/.nvm/versions/node/v24.22.3/bin/node"
LOG="$HOME/longtail/data/publish.log"
cd "$(dirname "$0")/.."
echo "=== $(date -u +%FT%TZ) publish start" >> "$LOG"
if "$NODE" scripts/publish.ts --require-today --deploy >> "$LOG" 2>&1; then
  echo "=== $(date -u +%FT%TZ) publish ok" >> "$LOG"
else
  echo "=== $(date -u +%FT%TZ) publish FAILED" >> "$LOG"
  osascript -e 'display notification "nightly publish failed, see ~/longtail/data/publish.log" with title "Exit-Value Index"' 2>/dev/null
  exit 1
fi
