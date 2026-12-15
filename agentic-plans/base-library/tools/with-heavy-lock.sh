#!/bin/sh
# One heavy run at a time on this machine, first come first served.
#
# Builds, test suites, installs into a consumer and capture sweeps of this program are started through
# this wrapper, from every repository and by every agent. Several tests are load-sensitive (README §7,
# rc-webapp plan §4.5), so two heavy runs must never overlap.
#
#   with-heavy-lock.sh <label> <command> [args...]
#
# It takes a ticket, waits until the lock is free and its ticket is the oldest one whose owner is still
# alive, runs the command, releases the lock and exits with the command's status. A lock or a ticket
# whose owner is no longer alive is removed. Every run is appended to heavy-log.tsv beside the lock
# (label, start, end, exit status), which is the record that runs did not overlap.
#
# The queue was added on 2026-12-15: without it a short run could wait behind a series of long ones for
# as long as it lost the race for the lock (one install waited 30 minutes and was never started).
#
# A run may hold the lock for at most VG_HEAVY_MAX_SEC seconds (default 7200, two hours). After that
# the command and everything it started are stopped, the lock is released and the wrapper exits 124.
# Added on 2026-12-15 after a capture sweep hung on its last captures and blocked every other lane for
# 90 minutes. Split long sweeps into parts; do not raise the limit to hide a hang.
set -u

if [ "$#" -lt 2 ]; then
  echo "usage: with-heavy-lock.sh <label> <command> [args...]" >&2
  exit 64
fi

PACKS="${VG_PACKS:-$HOME/Projects/vanguard-packs}"
LOCK="$PACKS/.heavy-lock"
QUEUE="$PACKS/.heavy-queue"
LOG="$PACKS/heavy-log.tsv"
label="$1"
shift

mkdir -p "$PACKS" "$QUEUE"

# Ticket: zero-padded seconds since the epoch, then the pid. Names sort by arrival.
ticket_name="$(printf '%012d-%s' "$(date +%s)" "$$")"
ticket="$QUEUE/$ticket_name"
echo "$label" > "$ticket"
have_lock=0
cmd=""
stop_command() {
  # The command runs in its own process group (set -m below): stop the whole group.
  if [ -n "$cmd" ] && kill -0 "$cmd" 2>/dev/null; then
    kill -TERM -"$cmd" 2>/dev/null
    n=0
    while kill -0 "$cmd" 2>/dev/null && [ "$n" -lt 20 ]; do
      sleep 1
      n=$((n + 1))
    done
    kill -KILL -"$cmd" 2>/dev/null
  fi
}
cleanup() {
  rm -f "$ticket"
  if [ "$have_lock" -eq 1 ]; then rm -rf "$LOCK"; fi
}
trap 'cleanup' EXIT
trap 'stop_command; cleanup; exit 130' INT TERM

# True when no older ticket belongs to a live process. Tickets of dead owners are removed on the way.
my_turn() {
  for name in $(ls "$QUEUE" 2>/dev/null | sort); do
    if [ "$name" = "$ticket_name" ]; then return 0; fi
    owner="${name##*-}"
    if kill -0 "$owner" 2>/dev/null; then return 1; fi
    rm -f "$QUEUE/$name"
  done
  return 0
}

waited=0
while :; do
  if my_turn && mkdir "$LOCK" 2>/dev/null; then
    have_lock=1
    break
  fi
  holder="$(cat "$LOCK/pid" 2>/dev/null || true)"
  if [ -n "$holder" ]; then
    if ! kill -0 "$holder" 2>/dev/null; then
      echo "[heavy-lock] removing the stale lock of pid $holder ($(cat "$LOCK/label" 2>/dev/null))" >&2
      rm -rf "$LOCK"
      continue
    fi
  elif [ -d "$LOCK" ] && [ -n "$(find "$LOCK" -maxdepth 0 -mmin +1 2>/dev/null)" ]; then
    echo "[heavy-lock] removing a lock without a holder" >&2
    rm -rf "$LOCK"
    continue
  fi
  if [ $((waited % 120)) -eq 0 ]; then
    ahead="$(ls "$QUEUE" 2>/dev/null | sort | awk -v me="$ticket_name" '$0 < me' | wc -l | tr -d ' ')"
    echo "[heavy-lock] '$label' waits for '$(cat "$LOCK/label" 2>/dev/null)' (pid $holder, since $(cat "$LOCK/since" 2>/dev/null)); $ahead ahead in the queue" >&2
  fi
  sleep 5
  waited=$((waited + 5))
done

start="$(date '+%Y-%m-%dT%H:%M:%S%z')"
echo "$$" > "$LOCK/pid"
echo "$label" > "$LOCK/label"
echo "$start" > "$LOCK/since"
rm -f "$ticket"

max_sec="${VG_HEAVY_MAX_SEC:-7200}"
set -m
"$@" &
cmd=$!
set +m
elapsed=0
timed_out=0
while kill -0 "$cmd" 2>/dev/null; do
  if [ "$elapsed" -ge "$max_sec" ]; then
    echo "[heavy-lock] '$label' held the lock for $elapsed s (limit $max_sec s): stopping it" >&2
    timed_out=1
    stop_command
    break
  fi
  sleep 1
  elapsed=$((elapsed + 1))
done
wait "$cmd" 2>/dev/null
status=$?
if [ "$timed_out" -eq 1 ]; then status=124; fi

printf '%s\t%s\t%s\t%s\n' "$label" "$start" "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$status" >> "$LOG"
exit "$status"
