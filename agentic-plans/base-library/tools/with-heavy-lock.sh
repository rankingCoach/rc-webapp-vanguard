#!/bin/sh
# One heavy run at a time on this machine.
#
# Builds, test suites, installs into a consumer and capture sweeps of this program are started through
# this wrapper, from every repository and by every agent. Several tests are load-sensitive (README §7,
# rc-webapp plan §4.5), so two heavy runs must never overlap.
#
#   with-heavy-lock.sh <label> <command> [args...]
#
# It waits until the lock is free, runs the command, releases the lock and exits with the command's
# status. A lock whose holder is no longer alive is removed. Every run is appended to heavy-log.tsv
# beside the lock (label, start, end, exit status), which is the record that runs did not overlap.
set -u

if [ "$#" -lt 2 ]; then
  echo "usage: with-heavy-lock.sh <label> <command> [args...]" >&2
  exit 64
fi

PACKS="${VG_PACKS:-$HOME/Projects/vanguard-packs}"
LOCK="$PACKS/.heavy-lock"
LOG="$PACKS/heavy-log.tsv"
label="$1"
shift

mkdir -p "$PACKS"
waited=0
while ! mkdir "$LOCK" 2>/dev/null; do
  holder="$(cat "$LOCK/pid" 2>/dev/null || true)"
  if [ -n "$holder" ]; then
    if ! kill -0 "$holder" 2>/dev/null; then
      echo "[heavy-lock] removing the stale lock of pid $holder ($(cat "$LOCK/label" 2>/dev/null))" >&2
      rm -rf "$LOCK"
      continue
    fi
  elif [ -n "$(find "$LOCK" -maxdepth 0 -mmin +1 2>/dev/null)" ]; then
    echo "[heavy-lock] removing a lock without a holder" >&2
    rm -rf "$LOCK"
    continue
  fi
  if [ $((waited % 120)) -eq 0 ]; then
    echo "[heavy-lock] '$label' waits for '$(cat "$LOCK/label" 2>/dev/null)' (pid $holder, since $(cat "$LOCK/since" 2>/dev/null))" >&2
  fi
  sleep 5
  waited=$((waited + 5))
done

start="$(date '+%Y-%m-%dT%H:%M:%S%z')"
echo "$$" > "$LOCK/pid"
echo "$label" > "$LOCK/label"
echo "$start" > "$LOCK/since"
release() { rm -rf "$LOCK"; }
trap 'release' EXIT
trap 'release; exit 130' INT TERM

"$@"
status=$?

printf '%s\t%s\t%s\t%s\n' "$label" "$start" "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$status" >> "$LOG"
exit "$status"
