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
# alive, runs the command in its own process group, makes sure nothing the command started is still
# running, releases the lock and exits with the command's status. Every run is appended to heavy-log.tsv
# beside the lock (label, start, end, exit status, note), which is the record that runs did not overlap.
#
# What it guarantees, and since when:
# - Arrival order (2026-12-15): without the queue a short run lost the race for the lock for 30 minutes
#   behind a series of long ones and never started.
# - A time limit (2026-12-15): a run may hold the lock for at most VG_HEAVY_MAX_SEC seconds (default 7200,
#   two hours, wall clock). After that everything the command started is stopped, the lock is released
#   and the wrapper exits 124. A capture sweep hung on its last captures and blocked every lane for 90
#   minutes. Split long sweeps into parts; do not raise the limit to hide a hang.
# - No new run on a nearly empty battery (2026-12-16): while the machine is on battery below
#   VG_HEAVY_MIN_BATT percent (default 15) a waiter keeps its place in the queue and does not start. A run
#   cut off by the machine going down is lost work, and one frozen by sleep is stopped by the time limit
#   when the machine wakes. Runs already started are not touched.
# - Nothing the command started survives its run (2026-12-16, review finding m0-2c/27). Processes that left
#   the command's process group or session (Node `detached: true`, a browser) are found too, by four marks,
#   any one of which suffices:
#     1. the environment variable VG_HEAVY_TICKET=<ticket>, which every process the command starts inherits
#        and which `ps -E` shows for every program that is not an Apple platform binary (node, browsers,
#        esbuild; measured on Darwin 27: /bin/sh and /bin/sleep show no environment to `ps`);
#     2. an open descriptor (fd 9) on the lease file of the run, which shells and Apple tools inherit and
#        keep (Node closes it for its children, mark 1 covers those), found with `lsof`;
#     3. the command's process group;
#     4. descent: a process whose parent carries a mark, and every process that was a descendant of the
#        command when the wrapper last looked (it looks every VG_HEAVY_TRACK_SEC seconds while the run is
#        on, and records pid and start time in the lock, so the record survives the wrapper).
#   When the command returns, what it left gets ten seconds to finish and is then stopped (TERM, then KILL
#   after twenty seconds), the same at the time limit and on INT, TERM or HUP. The lock is released only
#   after a process query has shown that none of them is alive. A tool must not leave a server running
#   past its heavy run; a server needed across runs is started outside this wrapper.
# - A dead wrapper does not free the lock while its work runs (same finding). A wrapper killed with KILL
#   leaves its lock behind. A waiter that finds the owner dead looks for the processes of that run by the
#   marks above, which all belong to that run's ticket and records, stops them (TERM, then KILL) and
#   removes the lock only when none is left.
# - A process query that fails, or comes back without the querying process itself in it, never counts as
#   "the owner is dead": the lock stays held and the waiter says why. Start times are compared in the C
#   locale, so a different rendering of `lstart` cannot turn a live owner into a dead one; an owner record
#   of an older version written in another locale counts as alive while its pid exists.
# - One machine, one lock (same finding): the lock, the queue and the log live in the user's
#   ~/Projects/vanguard-packs, found from the account database, not from $HOME or VG_PACKS. VG_PACKS no
#   longer moves the lock; a different VG_PACKS is reported and ignored. This is the location the older
#   versions used, so a run started by an older version is still seen.
# - An owner is a pid together with the time that process started, so a reused pid is not mistaken for a
#   live owner; a stale lock is removed by one waiter at a time, after looking again (2026-12-15).
#
# Test hook: VG_HEAVY_LOCK_ROOT moves the lock, queue and log, and VG_HEAVY_POLL_SEC, VG_HEAVY_TRACK_SEC,
# VG_HEAVY_LEFTOVER_SEC and VG_HEAVY_TERM_GRACE_SEC shorten the waits, only together with
# VG_HEAVY_SELFTEST=1 (tools/_selftest/heavy-lock.selftest.sh). Either one set without the other is refused.
set -u

if [ "$#" -lt 2 ]; then
  echo "usage: with-heavy-lock.sh <label> <command> [args...]" >&2
  exit 64
fi

# The test hook is all or nothing, and is checked before anything else is looked up.
selftest="${VG_HEAVY_SELFTEST:-}"
if [ -n "${VG_HEAVY_LOCK_ROOT:-}" ] || [ -n "$selftest" ]; then
  if [ "$selftest" != 1 ] || [ -z "${VG_HEAVY_LOCK_ROOT:-}" ]; then
    echo "[heavy-lock] VG_HEAVY_LOCK_ROOT and VG_HEAVY_SELFTEST=1 are a test hook and go together: refusing to run" >&2
    exit 64
  fi
  case "$VG_HEAVY_LOCK_ROOT" in
    /*) ;;
    *) echo "[heavy-lock] VG_HEAVY_LOCK_ROOT must be absolute" >&2; exit 64 ;;
  esac
fi

# The machine-wide location: the account's home directory as the account database records it.
user_name="$(id -un 2>/dev/null)"
case "$user_name" in
  '' | *[!A-Za-z0-9._-]*)
    echo "[heavy-lock] cannot determine the user name ('$user_name'): refusing to run" >&2
    exit 70
    ;;
esac
user_home="$(eval "printf '%s' ~$user_name")"
case "$user_home" in
  /*) ;;
  *)
    echo "[heavy-lock] cannot determine the home directory of $user_name: refusing to run" >&2
    exit 70
    ;;
esac
FIXED_ROOT="$user_home/Projects/vanguard-packs"

if [ "$selftest" = 1 ]; then
  if [ "${VG_HEAVY_LOCK_ROOT%/}" = "$FIXED_ROOT" ]; then
    echo "[heavy-lock] VG_HEAVY_LOCK_ROOT is the real lock root: refusing a test run there" >&2
    exit 64
  fi
  ROOT="${VG_HEAVY_LOCK_ROOT%/}"
  poll="${VG_HEAVY_POLL_SEC:-5}"
  track_every="${VG_HEAVY_TRACK_SEC:-5}"
  leftover_sec="${VG_HEAVY_LEFTOVER_SEC:-10}"
  term_grace="${VG_HEAVY_TERM_GRACE_SEC:-20}"
else
  ROOT="$FIXED_ROOT"
  poll=5
  track_every=5
  leftover_sec=10
  term_grace=20
  if [ -n "${VG_PACKS:-}" ] && [ "${VG_PACKS%/}" != "$ROOT" ]; then
    echo "[heavy-lock] VG_PACKS=$VG_PACKS is ignored here: the machine has one lock, in $ROOT" >&2
  fi
fi

LOCK="$ROOT/.heavy-lock"
RECOVER="$ROOT/.heavy-recover"
QUEUE="$ROOT/.heavy-queue"
LOG="$ROOT/heavy-log.tsv"
label="$1"
shift

mkdir -p "$ROOT" "$QUEUE"

# ---------------------------------------------------------------------------------------------------
# Process queries. PS_OK=1 only when `ps` succeeded and listed the querying process itself; anything else
# is an unknown answer, never an empty machine.
PS_TABLE=""
PS_OK=0
ps_refresh() {
  PS_TABLE="$(LC_ALL=C ps -axo pid=,ppid=,pgid=,stat=,lstart= 2>/dev/null)"
  if [ $? -eq 0 ] && printf '%s\n' "$PS_TABLE" | awk -v me="$$" '$1 == me { f = 1 } END { exit !f }'; then
    PS_OK=1
  else
    PS_OK=0
  fi
}
# Start time of a pid in the C locale, from the last table ("" when absent).
start_c_in_table() {
  printf '%s\n' "$PS_TABLE" | awk -v p="$1" '$1 == p { print $5 " " $6 " " $7 " " $8 " " $9; exit }'
}
# 0 alive, 1 dead, 2 unknown. $1 pid, $2 start in the C locale ("" if not recorded), $3 start as an older
# version recorded it (the locale of whoever wrote it).
owner_state() {
  if [ -z "$1" ]; then return 1; fi
  if [ "$PS_OK" -ne 1 ]; then return 2; fi
  row="$(printf '%s\n' "$PS_TABLE" | awk -v p="$1" '$1 == p { print $4 "\t" $5 " " $6 " " $7 " " $8 " " $9; exit }')"
  if [ -z "$row" ]; then return 1; fi
  case "$row" in Z*) return 1 ;; esac
  now_start="${row#*	}"
  if [ -n "$2" ]; then
    [ "$2" = "$now_start" ] && return 0
    return 1
  fi
  if [ -n "${3:-}" ]; then
    [ "$3" = "$now_start" ] && return 0
    # A legacy record in the C rendering that differs is a reused pid; any other rendering cannot be
    # compared, and the pid exists: alive.
    if printf '%s\n' "$3" | grep -Eq '^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [0-9]+ [0-9:]+ [0-9]+$'; then
      return 1
    fi
  fi
  return 0
}

# The processes of the run whose lock is in $1, as "pid<TAB>start" lines in SURV. 0 when the answer is
# known (SURV may be empty), 2 when a query failed.
CLOSURE_AWK='
{ p = $1; pp[p] = $2; pg[p] = $3; st[p] = $4; ls[p] = $5 " " $6 " " $7 " " $8 " " $9; ord[++n] = p }
END {
  cmd = ENVIRON["HL_CMD"]; cs = ENVIRON["HL_CMDSTART"]; self = ENVIRON["HL_SELF"]
  if (cmd != "") {
    leader_ok = !(cmd in ls) || cs == "" || ls[cmd] == cs
    if ((cmd in ls) && (cs == "" || ls[cmd] == cs)) m[cmd] = 1
    if (leader_ok) for (i = 1; i <= n; i++) if (pg[ord[i]] == cmd) m[ord[i]] = 1
  }
  k = split(ENVIRON["HL_SEEDS"], s, /[ \t\n]+/)
  for (i = 1; i <= k; i++) if (s[i] != "" && (s[i] in ls)) m[s[i]] = 1
  tf = ENVIRON["HL_TRACKED"]
  if (tf != "") while ((getline line < tf) > 0) {
    split(line, f, "\t"); if ((f[1] in ls) && ls[f[1]] == f[2]) m[f[1]] = 1
  }
  delete m[0]; delete m[1]
  do {
    ch = 0
    for (i = 1; i <= n; i++) { q = ord[i]; if (!(q in m) && (pp[q] in m) && q != 1) { m[q] = 1; ch = 1 } }
  } while (ch)
  for (i = 1; i <= n; i++) { q = ord[i]; if ((q in m) && q != self && st[q] !~ /^Z/) print q "\t" ls[q] }
}'
SURV=""
find_survivors() {
  d="$1"
  s_ticket="$(cat "$d/ticket" 2>/dev/null)"
  s_cmd="$(cat "$d/cmd" 2>/dev/null)"
  s_cmdstart="$(cat "$d/cmd-started-c" 2>/dev/null)"
  SURV=""
  ps_refresh
  if [ "$PS_OK" -ne 1 ]; then return 2; fi
  seeds=""
  if [ -n "$s_ticket" ]; then
    env_out="$(ps -axE -ww -o pid=,command= 2>/dev/null | HL_TOKEN="VG_HEAVY_TICKET=$s_ticket" HL_SELF="$$" awk '
      BEGIN { t = " " ENVIRON["HL_TOKEN"] " " }
      $1 == ENVIRON["HL_SELF"] { ok = 1 }
      index($0 " ", t) > 0 { print $1 }
      END { if (ok) print "OK" }')"
    case "$env_out" in
      OK | *"
OK") ;;
      *) return 2 ;;
    esac
    seeds="$(printf '%s\n' "$env_out" | grep -v '^OK$')"
  fi
  if [ -f "$d/lease" ]; then
    lease_out="$(lsof -t -- "$d/lease" 2>/dev/null)"
    lrc=$?
    if [ "$lrc" -gt 1 ]; then return 2; fi
    seeds="$seeds $lease_out"
  fi
  # The table is read again: processes the scans above found may have started after the first one.
  ps_refresh
  if [ "$PS_OK" -ne 1 ]; then return 2; fi
  tracked=""
  if [ -f "$d/tracked" ]; then tracked="$d/tracked"; fi
  SURV="$(printf '%s\n' "$PS_TABLE" | HL_CMD="$s_cmd" HL_CMDSTART="$s_cmdstart" HL_SEEDS="$seeds" \
    HL_TRACKED="$tracked" HL_SELF="$$" awk "$CLOSURE_AWK")"
  return 0
}
surv_count() { if [ -z "$SURV" ]; then echo 0; else printf '%s\n' "$SURV" | wc -l | tr -d ' '; fi; }
surv_pids() { printf '%s\n' "$SURV" | cut -f1 | tr '\n' ' '; }

# Asks the processes of the run in $1 to stop, then kills them. 0 when none is left, 1 when some still
# are, 2 when that cannot be known.
stop_run() {
  d="$1"
  find_survivors "$d" || return 2
  if [ -z "$SURV" ]; then return 0; fi
  s_cmd="$(cat "$d/cmd" 2>/dev/null)"
  # shellcheck disable=SC2046
  kill -TERM $(surv_pids) 2>/dev/null
  if [ -n "$s_cmd" ]; then kill -TERM -"$s_cmd" 2>/dev/null; fi
  n=0
  while [ "$n" -lt "$term_grace" ]; do
    sleep 1
    n=$((n + 1))
    find_survivors "$d" || continue
    if [ -z "$SURV" ]; then return 0; fi
  done
  tries=0
  while [ "$tries" -lt 5 ]; do
    if find_survivors "$d"; then
      if [ -z "$SURV" ]; then return 0; fi
      # shellcheck disable=SC2046
      kill -KILL $(surv_pids) 2>/dev/null
      if [ -n "$s_cmd" ]; then kill -KILL -"$s_cmd" 2>/dev/null; fi
    fi
    sleep 1
    tries=$((tries + 1))
  done
  find_survivors "$d" || return 2
  [ -z "$SURV" ]
}

# Records the current descendants of the run (pid and start time) in the lock, so that a waiter can find
# them after the wrapper is gone.
track_run() {
  ps_refresh
  if [ "$PS_OK" -ne 1 ]; then return; fi
  tracked=""
  if [ -f "$LOCK/tracked" ]; then tracked="$LOCK/tracked"; fi
  printf '%s\n' "$PS_TABLE" | HL_CMD="$cmd" HL_CMDSTART="$cmd_start_c" HL_SEEDS="" HL_TRACKED="$tracked" \
    HL_SELF="$$" awk "$CLOSURE_AWK" > "$LOCK/tracked.new" 2>/dev/null && mv -f "$LOCK/tracked.new" "$LOCK/tracked"
}

# ---------------------------------------------------------------------------------------------------
ps_refresh
my_start="$(ps -o lstart= -p "$$" 2>/dev/null | tr -s ' ' | sed 's/^ //; s/ $//')"
my_start_c="$(start_c_in_table "$$")"

# Ticket name: seconds since the epoch with microseconds, then the zero-padded pid. Names sort by arrival.
# Lines: pid, start (as older versions write and read it), label, start in the C locale.
stamp="$(perl -MTime::HiRes=time -e 'printf "%017.6f", time' 2>/dev/null || printf '%010d.000000' "$(date +%s)")"
ticket_name="$stamp-$(printf '%07d' "$$")"
ticket="$QUEUE/$ticket_name"
printf '%s\n%s\n%s\n%s\n' "$$" "$my_start" "$label" "$my_start_c" > "$ticket"

have_lock=0
finished=0
cmd=""
cmd_start_c=""
start=""
status=""
note=""
why=""

# The one place where a run ends: make sure nothing of it is left, log it, give the ticket back, release
# the lock if it is ours and nothing of the run is alive.
finish() {
  if [ "$finished" -eq 1 ]; then return; fi
  finished=1
  trap '' INT TERM HUP
  rm -f "$ticket"
  if [ "$have_lock" -eq 1 ]; then
    release=1
    if [ -n "$cmd" ]; then
      stop_run "$LOCK"
      rc=$?
      if [ "$rc" -ne 0 ]; then
        release=0
        if [ "$rc" -eq 2 ]; then
          reason="the process query failed, so it is unknown whether processes of the run are still alive"
        else
          reason="processes of the run are still alive after KILL: $(surv_pids)"
        fi
        echo "[heavy-lock] '$label': $reason; the lock stays held until a waiter finds the run gone" >&2
        note="${note:+$note; }lock kept: $reason"
        echo "$reason" > "$LOCK/kept" 2>/dev/null
      fi
    fi
    if [ -n "$start" ]; then
      printf '%s\t%s\t%s\t%s\t%s\n' "$label" "$start" "$(date '+%Y-%m-%dT%H:%M:%S%z')" "${status:-unknown}" "$note" >> "$LOG"
    fi
    if [ "$release" -eq 1 ] && [ "$(cat "$LOCK/pid" 2>/dev/null)" = "$$" ]; then rm -rf "$LOCK"; fi
  fi
}
on_signal() {
  status="$1"
  note="$2"
  if [ -n "$cmd" ]; then stop_run "$LOCK" >/dev/null 2>&1; fi
  exit "$1"
}
trap 'finish' EXIT
trap 'on_signal 130 interrupted' INT
trap 'on_signal 143 terminated' TERM
trap 'on_signal 129 hangup' HUP

say_why() {
  if [ "$1" != "$why" ]; then
    why="$1"
    if [ -n "$why" ]; then echo "[heavy-lock] '$label' waits: $why" >&2; fi
  fi
}

# True when no older ticket belongs to a live process. Tickets of dead owners are removed on the way; an
# owner whose state cannot be known keeps its place.
my_turn() {
  for name in $(ls "$QUEUE" 2>/dev/null | sort); do
    if [ "$name" = "$ticket_name" ]; then return 0; fi
    file="$QUEUE/$name"
    opid="$(sed -n 1p "$file" 2>/dev/null)"
    ostart="$(sed -n 2p "$file" 2>/dev/null)"
    ostart_c="$(sed -n 4p "$file" 2>/dev/null)"
    case "$opid" in
      '' | *[!0-9]*)
        # A ticket of an older version of this script: the pid is the end of its name.
        opid="$(printf '%s' "${name##*-}" | sed 's/^0*//')"
        ostart=""
        ostart_c=""
        ;;
    esac
    owner_state "$opid" "$ostart_c" "$ostart"
    case $? in
      0) return 1 ;;
      2) say_why "the process query failed; the ticket of pid $opid ahead keeps its place"; return 1 ;;
    esac
    rm -f "$file"
  done
  return 0
}

# 0 when the lock exists and its owner is gone (or it has had no owner for more than a minute), 1 when it
# is held or absent, 2 when the owner's state cannot be known.
lock_is_stale() {
  if [ ! -d "$LOCK" ]; then return 1; fi
  lpid="$(cat "$LOCK/pid" 2>/dev/null || true)"
  lstart="$(cat "$LOCK/started" 2>/dev/null || true)"
  lstart_c="$(cat "$LOCK/started-c" 2>/dev/null || true)"
  if [ -n "$lpid" ]; then
    owner_state "$lpid" "$lstart_c" "$lstart"
    case $? in
      0) return 1 ;;
      1) return 0 ;;
      *) return 2 ;;
    esac
  fi
  [ -n "$(find "$LOCK" -maxdepth 0 -mmin +1 2>/dev/null)" ]
}

# One waiter at a time may remove a stale lock, and only after looking again while it holds the
# recovery mutex: otherwise a second waiter would remove the lock the first one has just taken. The run
# of the dead owner is stopped first; the lock goes only when none of its processes is alive.
recover_stale_lock() {
  lock_is_stale
  case $? in
    1) return ;;
    2) say_why "the process query failed, so it is unknown whether the owner of the lock (pid $(cat "$LOCK/pid" 2>/dev/null)) is alive; the lock stays held"; return ;;
  esac
  if mkdir "$RECOVER" 2>/dev/null; then
    ps_refresh
    lock_is_stale
    if [ $? -eq 0 ]; then
      olabel="$(cat "$LOCK/label" 2>/dev/null)"
      opid="$(cat "$LOCK/pid" 2>/dev/null)"
      if [ ! -f "$LOCK/ticket" ]; then
        echo "[heavy-lock] removing the stale lock of pid $opid ($olabel), written by an older version: its command cannot be checked" >&2
        rm -rf "$LOCK"
      else
        find_survivors "$LOCK"
        rc=$?
        if [ "$rc" -eq 2 ]; then
          say_why "the owner of the lock (pid $opid, '$olabel') is gone, but the process query failed, so it is unknown whether its run is still alive; the lock stays held"
        elif [ -n "$SURV" ]; then
          echo "[heavy-lock] the owner of the lock (pid $opid, '$olabel') is gone and $(surv_count) process(es) of its run are alive ($(surv_pids)): stopping them" >&2
          stop_run "$LOCK"
          rc=$?
          if [ "$rc" -eq 0 ]; then
            echo "[heavy-lock] removing the stale lock of pid $opid ($olabel); its run is gone" >&2
            rm -rf "$LOCK"
          elif [ "$rc" -eq 2 ]; then
            say_why "the process query failed while stopping the run of '$olabel'; the lock stays held"
          else
            say_why "processes of the run of '$olabel' survive KILL ($(surv_pids)); the lock stays held"
          fi
        else
          echo "[heavy-lock] removing the stale lock of pid $opid ($olabel); nothing of its run is alive" >&2
          rm -rf "$LOCK"
        fi
      fi
    fi
    rmdir "$RECOVER" 2>/dev/null
  elif [ -n "$(find "$RECOVER" -maxdepth 0 -mmin +2 2>/dev/null)" ]; then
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
next_note=0
next_batt=0
while :; do
  ps_refresh
  if my_turn && ! power_ok; then
    if [ "$waited" -ge "$next_batt" ]; then
      echo "[heavy-lock] '$label' does not start: on battery below $min_batt %; waiting for mains power" >&2
      next_batt=$((waited + 600))
    fi
  elif my_turn && mkdir "$LOCK" 2>/dev/null; then
    echo "$$" > "$LOCK/pid"
    echo "$my_start" > "$LOCK/started"
    echo "$my_start_c" > "$LOCK/started-c"
    echo "$label" > "$LOCK/label"
    echo "$ticket_name" > "$LOCK/ticket"
    : > "$LOCK/lease"
    start="$(date '+%Y-%m-%dT%H:%M:%S%z')"
    echo "$start" > "$LOCK/since"
    have_lock=1
    break
  fi
  recover_stale_lock
  if [ "$waited" -ge "$next_note" ]; then
    ahead="$(ls "$QUEUE" 2>/dev/null | sort | awk -v me="$ticket_name" '$0 < me' | wc -l | tr -d ' ')"
    echo "[heavy-lock] '$label' waits for '$(cat "$LOCK/label" 2>/dev/null)' (pid $(cat "$LOCK/pid" 2>/dev/null), since $(cat "$LOCK/since" 2>/dev/null)); $ahead ahead in the queue${why:+; $why}" >&2
    next_note=$((waited + 120))
  fi
  sleep "$poll"
  waited=$((waited + poll))
done
rm -f "$ticket"

max_sec="${VG_HEAVY_MAX_SEC:-7200}"
began="$(date +%s)"
# The command runs in its own process group, with the run's ticket in its environment and the lease
# open on fd 9; everything it starts inherits both unless it takes pains to drop them.
set -m
VG_HEAVY_TICKET="$ticket_name" "$@" 9<"$LOCK/lease" &
cmd=$!
set +m
echo "$cmd" > "$LOCK/cmd"
ps_refresh
cmd_start_c="$(start_c_in_table "$cmd")"
echo "$cmd_start_c" > "$LOCK/cmd-started-c"
last_track=0
while kill -0 "$cmd" 2>/dev/null; do
  now="$(date +%s)"
  if [ $((now - began)) -ge "$max_sec" ]; then
    echo "[heavy-lock] '$label' held the lock for more than $max_sec s: stopping it" >&2
    note="stopped at the time limit of $max_sec s"
    stop_run "$LOCK"
    break
  fi
  if [ $((now - last_track)) -ge "$track_every" ]; then
    track_run
    last_track="$now"
  fi
  sleep 1
done
track_run
wait "$cmd" 2>/dev/null
status=$?
if [ -n "$note" ]; then status=124; fi

# What the command left running, in its group or elsewhere: ten seconds to finish, then it is stopped.
find_survivors "$LOCK"
if [ -n "$SURV" ]; then
  n=0
  while [ "$n" -lt "$leftover_sec" ]; do
    sleep 1
    n=$((n + 1))
    if find_survivors "$LOCK" && [ -z "$SURV" ]; then break; fi
  done
  if [ -n "$SURV" ]; then
    echo "[heavy-lock] '$label' left processes running ($(surv_pids)): stopping them before the lock is released" >&2
    if [ -z "$note" ]; then note="left processes running, stopped"; fi
  fi
fi

exit "$status"
