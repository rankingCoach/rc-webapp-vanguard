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
# alive, runs the command in its own process group, releases the lock and exits with the command's
# status. Every run is appended to heavy-log.tsv beside the lock (label, start, end, exit status, note),
# which is the record that runs did not overlap.
#
# What it guarantees, and since when:
# - Arrival order (2026-12-15): without the queue a short run lost the race for the lock for 30 minutes
#   behind a series of long ones and never started.
# - A time limit (2026-12-15): a run may hold the lock for at most VG_HEAVY_MAX_SEC seconds (default 7200,
#   two hours, wall clock). After that the whole process group is stopped, the lock is released and the
#   wrapper exits 124. A capture sweep hung on its last captures and blocked every lane for 90 minutes.
#   Split long sweeps into parts; do not raise the limit to hide a hang.
# - Nothing is left running (2026-12-15, independent review): when the command returns, processes it left
#   in its process group get ten seconds to finish and are then stopped before the lock is released. A
#   tool that must leave a server running starts it in its own session.
# - An owner is a pid together with the time that process started, so a reused pid is not mistaken for a
#   live owner; a stale lock is removed by one waiter at a time, after looking again (same review).
# - No new run on a nearly empty battery (2026-12-16): while the machine is on battery below
#   VG_HEAVY_MIN_BATT percent (default 15) a waiter keeps its place in the queue and does not start. A run
#   cut off by the machine going down is lost work, and one frozen by sleep is stopped by the time limit
#   when the machine wakes. Runs already started are not touched.
set -u

if [ "$#" -lt 2 ]; then
  echo "usage: with-heavy-lock.sh <label> <command> [args...]" >&2
  exit 64
fi

PACKS="${VG_PACKS:-$HOME/Projects/vanguard-packs}"
LOCK="$PACKS/.heavy-lock"
RECOVER="$PACKS/.heavy-recover"
QUEUE="$PACKS/.heavy-queue"
LOG="$PACKS/heavy-log.tsv"
label="$1"
shift

mkdir -p "$PACKS" "$QUEUE"

# The start time of a process, empty when the process does not exist.
started_of() {
  ps -o lstart= -p "$1" 2>/dev/null | tr -s ' ' | sed 's/^ //; s/ $//'
}
# $1 pid, $2 recorded start time ("" for a record written by an older version of this script).
owner_alive() {
  if [ -z "$1" ]; then return 1; fi
  if [ -z "$2" ]; then
    kill -0 "$1" 2>/dev/null
    return $?
  fi
  [ "$(started_of "$1")" = "$2" ]
}

my_start="$(started_of "$$")"

# Ticket name: seconds since the epoch with microseconds, then the zero-padded pid. Names sort by arrival.
stamp="$(perl -MTime::HiRes=time -e 'printf "%017.6f", time' 2>/dev/null || printf '%010d.000000' "$(date +%s)")"
ticket_name="$stamp-$(printf '%07d' "$$")"
ticket="$QUEUE/$ticket_name"
printf '%s\n%s\n%s\n' "$$" "$my_start" "$label" > "$ticket"

have_lock=0
finished=0
cmd=""
start=""
status=""
note=""

# Stops every process of the command's group, if any is left.
stop_group() {
  if [ -n "$cmd" ] && kill -0 -"$cmd" 2>/dev/null; then
    kill -TERM -"$cmd" 2>/dev/null
    n=0
    while kill -0 -"$cmd" 2>/dev/null && [ "$n" -lt 20 ]; do
      sleep 1
      n=$((n + 1))
    done
    kill -KILL -"$cmd" 2>/dev/null
  fi
}

# The one place where a run ends: log it, give the ticket back, release the lock if it is ours.
finish() {
  if [ "$finished" -eq 1 ]; then return; fi
  finished=1
  rm -f "$ticket"
  if [ "$have_lock" -eq 1 ]; then
    if [ -n "$start" ]; then
      printf '%s\t%s\t%s\t%s\t%s\n' "$label" "$start" "$(date '+%Y-%m-%dT%H:%M:%S%z')" "${status:-unknown}" "$note" >> "$LOG"
    fi
    if [ "$(cat "$LOCK/pid" 2>/dev/null)" = "$$" ]; then rm -rf "$LOCK"; fi
  fi
}
trap 'finish' EXIT
trap 'status=130; note="interrupted"; stop_group; exit 130' INT
trap 'status=143; note="terminated"; stop_group; exit 143' TERM

# True when no older ticket belongs to a live process. Tickets of dead owners are removed on the way.
my_turn() {
  for name in $(ls "$QUEUE" 2>/dev/null | sort); do
    if [ "$name" = "$ticket_name" ]; then return 0; fi
    file="$QUEUE/$name"
    opid="$(sed -n 1p "$file" 2>/dev/null)"
    ostart="$(sed -n 2p "$file" 2>/dev/null)"
    case "$opid" in
      '' | *[!0-9]*)
        # A ticket of an older version of this script: the pid is the end of its name.
        opid="$(printf '%s' "${name##*-}" | sed 's/^0*//')"
        ostart=""
        ;;
    esac
    if owner_alive "$opid" "$ostart"; then return 1; fi
    rm -f "$file"
  done
  return 0
}

# True when the lock exists and its owner is gone, or it has had no owner for more than a minute.
lock_is_stale() {
  if [ ! -d "$LOCK" ]; then return 1; fi
  lpid="$(cat "$LOCK/pid" 2>/dev/null || true)"
  lstart="$(cat "$LOCK/started" 2>/dev/null || true)"
  if [ -n "$lpid" ]; then
    if owner_alive "$lpid" "$lstart"; then return 1; fi
    return 0
  fi
  [ -n "$(find "$LOCK" -maxdepth 0 -mmin +1 2>/dev/null)" ]
}

# One waiter at a time may remove a stale lock, and only after looking again while it holds the
# recovery mutex: otherwise a second waiter would remove the lock the first one has just taken.
recover_stale_lock() {
  if ! lock_is_stale; then return; fi
  if mkdir "$RECOVER" 2>/dev/null; then
    if lock_is_stale; then
      echo "[heavy-lock] removing the stale lock of pid $(cat "$LOCK/pid" 2>/dev/null) ($(cat "$LOCK/label" 2>/dev/null))" >&2
      rm -rf "$LOCK"
    fi
    rmdir "$RECOVER" 2>/dev/null
  elif [ -n "$(find "$RECOVER" -maxdepth 0 -mmin +1 2>/dev/null)" ]; then
    rmdir "$RECOVER" 2>/dev/null
  fi
}

# False while the machine runs on battery below the minimum charge. Any other state, or no reading, is fine.
min_batt="${VG_HEAVY_MIN_BATT:-15}"
power_ok() {
  batt="$(pmset -g batt 2>/dev/null)" || return 0
  case "$batt" in *"Battery Power"*) ;; *) return 0 ;; esac
  pct="$(printf '%s\n' "$batt" | sed -n 's/.*[^0-9]\([0-9][0-9]*\)%;.*/\1/p' | head -1)"
  case "$pct" in '' | *[!0-9]*) return 0 ;; esac
  [ "$pct" -ge "$min_batt" ]
}

waited=0
while :; do
  if my_turn && ! power_ok; then
    if [ $((waited % 600)) -eq 0 ]; then
      echo "[heavy-lock] '$label' does not start: on battery below $min_batt %; waiting for mains power" >&2
    fi
  elif my_turn && mkdir "$LOCK" 2>/dev/null; then
    echo "$$" > "$LOCK/pid"
    echo "$my_start" > "$LOCK/started"
    echo "$label" > "$LOCK/label"
    start="$(date '+%Y-%m-%dT%H:%M:%S%z')"
    echo "$start" > "$LOCK/since"
    have_lock=1
    break
  fi
  recover_stale_lock
  if [ $((waited % 120)) -eq 0 ]; then
    ahead="$(ls "$QUEUE" 2>/dev/null | sort | awk -v me="$ticket_name" '$0 < me' | wc -l | tr -d ' ')"
    echo "[heavy-lock] '$label' waits for '$(cat "$LOCK/label" 2>/dev/null)' (pid $(cat "$LOCK/pid" 2>/dev/null), since $(cat "$LOCK/since" 2>/dev/null)); $ahead ahead in the queue" >&2
  fi
  sleep 5
  waited=$((waited + 5))
done
rm -f "$ticket"

max_sec="${VG_HEAVY_MAX_SEC:-7200}"
began="$(date +%s)"
set -m
"$@" &
cmd=$!
set +m
while kill -0 "$cmd" 2>/dev/null; do
  if [ $(($(date +%s) - began)) -ge "$max_sec" ]; then
    echo "[heavy-lock] '$label' held the lock for more than $max_sec s: stopping it" >&2
    note="stopped at the time limit of $max_sec s"
    stop_group
    break
  fi
  sleep 1
done
wait "$cmd" 2>/dev/null
status=$?
if [ -n "$note" ]; then status=124; fi

# Processes the command left in its group: ten seconds to finish, then they are stopped.
if kill -0 -"$cmd" 2>/dev/null; then
  n=0
  while kill -0 -"$cmd" 2>/dev/null && [ "$n" -lt 10 ]; do
    sleep 1
    n=$((n + 1))
  done
  if kill -0 -"$cmd" 2>/dev/null; then
    echo "[heavy-lock] '$label' left processes running: stopping them before the lock is released" >&2
    if [ -z "$note" ]; then note="left processes running, stopped"; fi
    stop_group
  fi
fi

exit "$status"
