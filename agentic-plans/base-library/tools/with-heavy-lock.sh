#!/bin/sh
# One heavy run at a time on this machine, first come first served.
#
# Builds, test suites, installs into a consumer and capture sweeps of this program are started through
# this wrapper, from every repository and by every agent. Several tests are load-sensitive (README §7,
# rc-webapp plan §4.5), so two heavy runs must never overlap.
#
#   with-heavy-lock.sh <label> <command> [args...]
#
# How it works. A caller takes a numbered ticket in the queue; the oldest ticket whose owner is alive holds
# the lock, so the queue is the lock and there is nothing else to take or to release. The holder runs the
# command in its own process group, makes sure nothing the command started is still running, logs the run,
# removes its ticket and exits with the command's status. Every run that ends is appended to
# heavy-log.tsv (label, start, end, exit status, note). The log alone does not prove that runs did not
# overlap: a wrapper killed with KILL writes no line.
#
# Guarantees, and since when:
# - Arrival order (2026-12-15). Tickets are numbered: a new ticket gets one more than the highest ticket in
#   the queue and is valid only if no higher ticket exists after it was taken (otherwise it is taken again),
#   so a ticket can never be placed in front of a holder. A ticket file is written completely before it is
#   linked into the queue (one `ln`), so there is no moment in which a ticket exists without its owner.
# - A time limit (2026-12-15): a run may last at most VG_HEAVY_MAX_SEC seconds (default 7200, two hours,
#   wall clock). Then its processes are stopped and the wrapper exits 124. When the process query fails at
#   that moment, the wrapper still stops its own command (its direct child) and exits 124 in bounded time,
#   and keeps the lock (see "kept" below). Split long sweeps into parts; do not raise the limit.
# - No new run on a nearly empty battery (2026-12-16): while the machine is on battery below
#   VG_HEAVY_MIN_BATT percent (default 15) the next caller keeps its place and does not start.
# - A run's processes are signalled only on positive proof that they belong to that run (review m0-2d-a/2).
#   A process belongs to a run when one of these holds at the moment it is signalled:
#     1. its environment (not its arguments) contains VG_HEAVY_TICKET=<run id>, which everything the command
#        starts inherits. `ps -E` shows the environment of programs that are not Apple platform binaries
#        (node, browsers, esbuild); the arguments are read separately and cut off, so text in the
#        arguments proves nothing.
#     2. it holds descriptor 9 open on the run's lease file. The wrapper opens the lease on descriptor 9 for
#        the command only and then sets its mode to 000, so nobody opens it by accident afterwards; shells,
#        Perl and Apple tools keep descriptor 9 (Node closes it for its children, mark 1 covers those).
#        Another descriptor on the lease proves nothing.
#     3. it is in the command's process group while the group's leader is the recorded command, checked by
#        pid and start time. The wrapper never signals a group as such, only single verified pids.
#     4. it was recorded as a descendant of the command (pid and start time, every VG_HEAVY_TRACK_SEC
#        seconds, kept in the run's folder), or its parent is a process that belongs to the run.
#   When the command returns, what it left gets ten seconds and is then stopped (TERM, then KILL after
#   twenty seconds); the same at the time limit and on INT, TERM or HUP. Signals reach the wrapper even when
#   it was started with INT ignored (a background start): it re-executes itself once with INT, TERM and
#   HUP at their defaults.
# - The lock is released only after a working process query has shown that nothing of the run is alive.
#   When the query fails, or a process of the run survives KILL, the lock is kept: the ticket stays, the
#   run's folder gets a note "kept" with what a person must check, and the wrapper exits with the command's
#   status. A kept lock is released by the next waiter whose queries work and find nothing of the run.
# - A dead owner's ticket is removed only by a waiter that has seen, with a working query, the owner gone
#   and nothing of its run alive, after stopping what positively belonged to the run. It claims the ticket by
#   renaming it to a unique name and checks that the claimed ticket is the one it judged (review
#   m0-2d-a/3); a recoverer that was suspended meanwhile finds the ticket gone and does nothing. No mutex,
#   nothing expires by age.
# - A failed or empty process query never counts as "the owner is dead" (review m0-2c/27): a query is valid
#   only if it succeeded and lists the querying process itself; `ps`, `lsof` and every filter are checked
#   one by one. Start times are read with TZ=UTC0 and LC_ALL=C, so neither the caller's time zone nor its
#   locale changes them.
# - One machine, one lock: the queue and the log live in the account's ~/Projects/vanguard-packs, found from
#   the account database, not from $HOME or VG_PACKS. A different VG_PACKS is reported and ignored.
# - Writes are checked. A ticket that cannot be written stops the call (exit 74) before any work. A log line
#   that cannot be written is reported, and a run that succeeded then exits 74. A run record that cannot be
#   written keeps the lock at the end.
# - The previous version of this script used ~/Projects/vanguard-packs/.heavy-lock and .heavy-queue. While
#   that lock exists or a live caller of that version is queued, this version waits and says so. It never
#   removes the old lock: a person checks that its pid and everything it started are gone and removes it.
#
# Known limits (stated, not handled):
# - A detached helper that leaves the process group and session, is an Apple platform binary (environment
#   not readable), does not keep descriptor 9, and whose parent exits before the next look (every five
#   seconds) is not found. Example (review m0-2d-a/1): a Node command waits 400 ms, spawns
#   `/bin/sleep 9` with `detached: true` and ignored stdio, unrefs it and exits; the sleep survives the run and
#   the next run starts beside it. Rule that follows: a command run under the lock must not start a detached
#   helper that outlives it. The wrapper detects the cases listed above, not all cases.
# - A process of the same account that deliberately makes the lease readable and opens it on descriptor 9,
#   or puts the run's VG_HEAVY_TICKET into its own environment, is treated as part of that run.
# - A pid is checked and then signalled a few milliseconds later; a reuse of that pid in between would need
#   the pid counter to wrap and is not guarded. The direct child is signalled by pid without a query when the
#   query fails.
# - A call made from inside a run that holds the lock waits for itself until the outer run's time limit.
# - Under heavy contention taking a ticket may be retried; after 100 attempts the call exits 75.
#
# Test hook: VG_HEAVY_ACCOUNT_HOME replaces the account's home directory (the root becomes
# <it>/Projects/vanguard-packs, chosen by the same code as in production), and VG_HEAVY_POLL_SEC,
# VG_HEAVY_TRACK_SEC, VG_HEAVY_LEFTOVER_SEC and VG_HEAVY_TERM_GRACE_SEC shorten the waits, only together with
# VG_HEAVY_SELFTEST=1 (tools/_selftest/heavy-lock.selftest.sh). One without the other is refused, and so is
# VG_HEAVY_LOCK_ROOT outside a test.
set -u

# Signals at their defaults: a non-interactive shell cannot trap a signal that was ignored when it started.
if [ "${VG_HEAVY_REEXEC:-}" != "$$" ]; then
  VG_HEAVY_REEXEC="$$"
  export VG_HEAVY_REEXEC
  exec /usr/bin/perl -e '$SIG{$_} = "DEFAULT" for qw(INT TERM HUP); exec { "/bin/sh" } "sh", @ARGV; exit 126' -- "$0" "$@"
fi
unset VG_HEAVY_REEXEC

if [ "$#" -lt 2 ]; then
  echo "usage: with-heavy-lock.sh <label> <command> [args...]" >&2
  exit 64
fi
label="$1"
shift

is_num() { case "$1" in '' | *[!0-9]*) return 1 ;; *) return 0 ;; esac; }

selftest="${VG_HEAVY_SELFTEST:-}"
fake_home="${VG_HEAVY_ACCOUNT_HOME:-}"
if [ -n "$selftest" ] || [ -n "$fake_home" ]; then
  if [ "$selftest" != 1 ] || [ -z "$fake_home" ]; then
    echo "[heavy-lock] VG_HEAVY_ACCOUNT_HOME and VG_HEAVY_SELFTEST=1 are a test hook and go together: refusing to run" >&2
    exit 64
  fi
  case "$fake_home" in
    /*) ;;
    *) echo "[heavy-lock] VG_HEAVY_ACCOUNT_HOME must be absolute" >&2; exit 64 ;;
  esac
  user_home="${fake_home%/}"
  poll="${VG_HEAVY_POLL_SEC:-5}"
  track_every="${VG_HEAVY_TRACK_SEC:-5}"
  leftover_sec="${VG_HEAVY_LEFTOVER_SEC:-10}"
  term_grace="${VG_HEAVY_TERM_GRACE_SEC:-20}"
else
  if [ -n "${VG_HEAVY_LOCK_ROOT:-}" ]; then
    echo "[heavy-lock] VG_HEAVY_LOCK_ROOT is not supported: the machine has one lock; refusing to run" >&2
    exit 64
  fi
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
    *) echo "[heavy-lock] cannot determine the home directory of $user_name: refusing to run" >&2; exit 70 ;;
  esac
  poll=5
  track_every=5
  leftover_sec=10
  term_grace=20
fi
max_sec="${VG_HEAVY_MAX_SEC:-7200}"
min_batt="${VG_HEAVY_MIN_BATT:-15}"
for v in "$poll" "$track_every" "$term_grace" "$max_sec"; do
  if ! is_num "$v" || [ "$v" -eq 0 ]; then
    echo "[heavy-lock] a time setting is not a positive whole number ('$v'): refusing to run" >&2
    exit 64
  fi
done
for v in "$leftover_sec" "$min_batt"; do
  if ! is_num "$v"; then
    echo "[heavy-lock] a setting is not a whole number ('$v'): refusing to run" >&2
    exit 64
  fi
done

ROOT="$user_home/Projects/vanguard-packs"
if [ "$selftest" != 1 ] && [ -n "${VG_PACKS:-}" ] && [ "${VG_PACKS%/}" != "$ROOT" ]; then
  echo "[heavy-lock] VG_PACKS=$VG_PACKS is ignored here: the machine has one lock, in $ROOT" >&2
fi
Q="$ROOT/.heavy-q"
OLD_LOCK="$ROOT/.heavy-lock"
OLD_QUEUE="$ROOT/.heavy-queue"
LOG="$ROOT/heavy-log.tsv"

if ! mkdir -p "$Q"; then
  echo "[heavy-lock] cannot create the queue $Q: refusing to run" >&2
  exit 74
fi
WORK="$(mktemp -d "${TMPDIR:-/tmp}/heavy-lock.XXXXXX")" && : > "$WORK/ctl" || {
  echo "[heavy-lock] cannot create a private work folder: refusing to run" >&2
  exit 74
}

# ---------------------------------------------------------------------------------------------------
# Process queries. PS_OK=1 only when `ps` succeeded and listed this process itself.
PS_TABLE=""
PS_OK=0
ps_refresh() {
  PS_OK=0
  PS_TABLE="$(TZ=UTC0 LC_ALL=C ps -axo pid=,ppid=,pgid=,stat=,lstart= 2>/dev/null)" || return
  if printf '%s\n' "$PS_TABLE" | awk -v me="$$" '$1 == me { f = 1 } END { exit !f }'; then PS_OK=1; fi
}
start_in_table() {
  printf '%s\n' "$PS_TABLE" | awk -v p="$1" '$1 == p { print $5 " " $6 " " $7 " " $8 " " $9; exit }'
}
# 0 alive, 1 dead, 2 unknown. $1 pid, $2 start ("" when it could not be recorded: alive while the pid
# exists).
owner_state() {
  if ! is_num "$1"; then return 2; fi
  if [ "$PS_OK" -ne 1 ]; then return 2; fi
  row="$(printf '%s\n' "$PS_TABLE" | awk -v p="$1" '$1 == p { print $4 "\t" $5 " " $6 " " $7 " " $8 " " $9; exit }')" || return 2
  if [ -z "$row" ]; then return 1; fi
  case "$row" in Z*) return 1 ;; esac
  if [ -z "$2" ] || [ "$2" = "${row#*	}" ]; then return 0; fi
  return 1
}

# The processes that positively belong to the run in folder $1 with id $2, as "pid<TAB>start" lines in
# SURV. 0 when the answer is known (SURV may be empty), 2 when any query or filter failed.
CLOSURE_AWK='
{ p = $1; pp[p] = $2; pg[p] = $3; st[p] = $4; ls[p] = $5 " " $6 " " $7 " " $8 " " $9; ord[++n] = p }
END {
  cmd = ENVIRON["HL_CMD"]; cs = ENVIRON["HL_CMDSTART"]; self = ENVIRON["HL_SELF"]
  if (cmd != "" && cs != "" && (cmd in ls) && ls[cmd] == cs) {
    m[cmd] = 1
    for (i = 1; i <= n; i++) if (pg[ord[i]] == cmd) m[ord[i]] = 1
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
    for (i = 1; i <= n; i++) { q = ord[i]; if (!(q in m) && q > 1 && (pp[q] in m)) { m[q] = 1; ch = 1 } }
  } while (ch)
  for (i = 1; i <= n; i++) { q = ord[i]; if ((q in m) && q != self && st[q] !~ /^Z/) print q "\t" ls[q] }
}'
# Pids whose environment (not arguments) holds the token; the last line is OK when both listings were whole.
ENV_AWK='
BEGIN { tok = " " ENVIRON["HL_TOKEN"] " "; self = ENVIRON["HL_SELF"] }
$0 == "@ARGS@" { sec = 1; next }
$0 == "@ENV@" { sec = 2; next }
{
  line = $0; sub(/^ +/, "", line); pid = line; sub(/ .*$/, "", pid)
  if (pid !~ /^[0-9]+$/) next
  rest = (length(line) > length(pid)) ? substr(line, length(pid) + 2) : ""
  if (sec == 1) { a[pid] = rest; if (pid == self) okA = 1; next }
  if (pid == self) okE = 1
  if ((pid in a) && substr(rest, 1, length(a[pid])) == a[pid]) {
    env = " " substr(rest, length(a[pid]) + 1) " "
    if (index(env, tok) > 0) print pid
  }
}
END { if (okA && okE) print "OK" }'
# Pids with descriptor 9 on the lease; OK when the control (this process, descriptor 8) was seen.
LSOF_AWK='
/^p/ { p = substr($0, 2); next }
/^f/ { fd = substr($0, 2); next }
/^n/ {
  name = substr($0, 2)
  if (p == ENVIRON["HL_SELF"] && fd == "8" && substr(name, length(name) - length(ENVIRON["HL_CTL"]) + 1) == ENVIRON["HL_CTL"]) ok = 1
  else if (fd == "9" && substr(name, length(name) - length(ENVIRON["HL_LEASE"]) + 1) == ENVIRON["HL_LEASE"]) print p
}
END { if (ok) print "OK" }'
SURV=""
find_survivors() {
  fs_dir="$1"
  fs_id="$2"
  SURV=""
  seeds=""
  fs_args="$(ps -axww -o pid=,command= 2>/dev/null)" || return 2
  fs_argsenv="$(ps -axwwE -o pid=,command= 2>/dev/null)" || return 2
  fs_env="$(printf '@ARGS@\n%s\n@ENV@\n%s\n' "$fs_args" "$fs_argsenv" | HL_TOKEN="VG_HEAVY_TICKET=$fs_id" HL_SELF="$$" awk "$ENV_AWK")" || return 2
  case "$fs_env" in OK | *"
OK") ;; *) return 2 ;; esac
  seeds="$(printf '%s\n' "$fs_env" | grep -v '^OK$')"
  if [ -f "$fs_dir/lease" ]; then
    exec 8<"$WORK/ctl" || return 2
    # lsof returns only 0 or 1 (man lsof): 1 also when a named file has no matching descriptor, so 1
    # cannot tell a failure from an unheld lease and the control (this process, descriptor 8 on its own
    # file) must be in the answer. Any status above 1 is a failure, whatever was printed.
    fs_lsof="$(lsof -a -d 8,9 -F pfn -- "$fs_dir/lease" "$WORK/ctl" 2>/dev/null)"
    fs_lrc=$?
    exec 8<&-
    if [ "$fs_lrc" -gt 1 ]; then return 2; fi
    fs_lease="$(printf '%s\n' "$fs_lsof" | HL_SELF="$$" HL_CTL="/$(basename "$WORK")/ctl" HL_LEASE="/$(basename "$fs_dir")/lease" awk "$LSOF_AWK")" || return 2
    case "$fs_lease" in OK | *"
OK") ;; *) return 2 ;; esac
    seeds="$seeds $(printf '%s\n' "$fs_lease" | grep -v '^OK$')"
  fi
  # The table is read after the scans: what they found must still be there, with its start time.
  ps_refresh
  if [ "$PS_OK" -ne 1 ]; then return 2; fi
  fs_tracked=""
  if [ -f "$fs_dir/tracked" ]; then fs_tracked="$fs_dir/tracked"; fi
  SURV="$(printf '%s\n' "$PS_TABLE" | HL_CMD="$(cat "$fs_dir/cmd" 2>/dev/null)" \
    HL_CMDSTART="$(cat "$fs_dir/cmd-start" 2>/dev/null)" HL_SEEDS="$seeds" HL_TRACKED="$fs_tracked" HL_SELF="$$" \
    awk "$CLOSURE_AWK")" || { SURV=""; return 2; }
  return 0
}
surv_pids() { printf '%s\n' "$SURV" | cut -f1 | tr '\n' ' '; }

# Stops the processes that belong to the run in $1 (id $2): TERM, then KILL, each round on a fresh proof.
# 0 when none is left, 1 when some survive KILL, 2 when that cannot be known.
stop_run() {
  find_survivors "$1" "$2" || return 2
  if [ -z "$SURV" ]; then return 0; fi
  # shellcheck disable=SC2046
  kill -TERM $(surv_pids) 2>/dev/null
  sr_n=0
  while [ "$sr_n" -lt "$term_grace" ]; do
    sleep 1
    sr_n=$((sr_n + 1))
    if find_survivors "$1" "$2" && [ -z "$SURV" ]; then return 0; fi
  done
  sr_n=0
  while [ "$sr_n" -lt 5 ]; do
    if find_survivors "$1" "$2"; then
      if [ -z "$SURV" ]; then return 0; fi
      # shellcheck disable=SC2046
      kill -KILL $(surv_pids) 2>/dev/null
    fi
    sleep 1
    sr_n=$((sr_n + 1))
  done
  find_survivors "$1" "$2" || return 2
  [ -z "$SURV" ]
}

# ---------------------------------------------------------------------------------------------------
# The ticket: written whole, then linked into the queue under the next free number.
ps_refresh
my_start=""
if [ "$PS_OK" -eq 1 ]; then my_start="$(start_in_table "$$")"; fi
tid="$(od -An -N4 -tx4 /dev/urandom 2>/dev/null | tr -d ' \n')"
case "$tid" in
  [0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]) ;;
  *) echo "[heavy-lock] cannot read /dev/urandom: refusing to run" >&2; rm -rf "$WORK"; exit 74 ;;
esac
since="$(date '+%Y-%m-%dT%H:%M:%S%z')"
tmp_ticket="$Q/.new-$$-$tid"
if ! printf '%s\n%s\n%s\n%s\n%s\n' "$$" "$my_start" "$label" "$since" "$tid" > "$tmp_ticket"; then
  echo "[heavy-lock] cannot write a ticket in $Q: refusing to run" >&2
  rm -f "$tmp_ticket"; rm -rf "$WORK"
  exit 74
fi
numbers() { printf '%s\n' "$1" | awk 'length($0) == 12 && $0 !~ /[^0-9]/'; }
ticket_name=""
tries=0
while [ -z "$ticket_name" ]; do
  tries=$((tries + 1))
  if [ "$tries" -gt 100 ]; then
    echo "[heavy-lock] could not take a ticket after 100 attempts: refusing to run" >&2
    rm -f "$tmp_ticket"; rm -rf "$WORK"
    exit 75
  fi
  entries="$(ls -A "$Q")" || { sleep 1; continue; }
  max="$(numbers "$entries" | sort | tail -1)"
  n=$(( $(printf '%s' "${max:-0}" | sed 's/^0*//; s/^$/0/') + 1 ))
  name="$(printf '%012d' "$n")"
  if ln "$tmp_ticket" "$Q/$name" 2>/dev/null; then
    entries="$(ls -A "$Q")" || { rm -f "$Q/$name"; continue; }
    if [ -z "$(numbers "$entries" | awk -v me="$name" '$0 > me')" ]; then
      ticket_name="$name"
    else
      rm -f "$Q/$name"
    fi
  fi
done
rm -f "$tmp_ticket"
ticket="$Q/$ticket_name"
run_id="$ticket_name-$tid"
RUN="$Q/$run_id.run"

have_run=0
finished=0
keep=0
keep_reason=""
meta_fail=0
cmd=""
start=""
status=0
note=""
why=""

# The one place where a call ends: make sure nothing of the run is left, log it, give the ticket back if
# nothing of the run is alive, otherwise keep it with a note.
finish() {
  if [ "$finished" -eq 1 ]; then return; fi
  finished=1
  trap '' INT TERM HUP
  if [ "$have_run" -eq 1 ]; then
    if [ "$keep" -eq 0 ] && [ "$meta_fail" -eq 1 ]; then
      keep=1
      keep_reason="the run record could not be written completely"
    fi
    if [ "$keep" -eq 0 ]; then
      stop_run "$RUN" "$run_id"
      case $? in
        0) ;;
        2) keep=1; keep_reason="the process query failed, so it is unknown whether processes of the run are alive" ;;
        *) keep=1; keep_reason="processes of the run survive KILL: $(surv_pids)" ;;
      esac
    fi
    if [ "$keep" -eq 1 ]; then
      advice="The lock stays held by ticket $ticket ('$label'): $keep_reason. A waiter whose process queries work releases it once nothing of the run is alive. If it stays held, a person checks and stops the run's processes: ps -axwwE -o pid,ppid,pgid,lstart,command | grep 'VG_HEAVY_TICKET=$run_id' (environment), lsof -a -d 9 -- $RUN/lease (descriptor 9), and the pids in $RUN/cmd and $RUN/tracked (compare their start times); then removes $ticket and $RUN."
      echo "[heavy-lock] $advice" >&2
      printf '%s\n' "$advice" > "$RUN/kept" 2>/dev/null || echo "[heavy-lock] (the note could not be written to $RUN/kept)" >&2
      note="${note:+$note; }lock kept: $keep_reason"
    fi
    if ! printf '%s\t%s\t%s\t%s\t%s\n' "$label" "$start" "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$status" "$note" >> "$LOG"; then
      echo "[heavy-lock] the log line could not be written to $LOG" >&2
      if [ "$status" -eq 0 ]; then status=74; fi
    fi
    if [ "$keep" -eq 0 ]; then
      if ! rm -rf "$RUN" || ! rm -f "$ticket"; then
        echo "[heavy-lock] the ticket $ticket or its run folder could not be removed; a waiter will recover it" >&2
      fi
    fi
  else
    rm -f "$ticket"
  fi
  rm -rf "$WORK"
}
# Stops the direct child without a query: it is this shell's own child.
stop_child() {
  if [ -z "$cmd" ] || ! kill -0 "$cmd" 2>/dev/null; then return; fi
  kill -TERM "$cmd" 2>/dev/null
  sc_n=0
  while kill -0 "$cmd" 2>/dev/null && [ "$sc_n" -lt "$term_grace" ]; do sleep 1; sc_n=$((sc_n + 1)); done
  kill -KILL "$cmd" 2>/dev/null
  sc_n=0
  while kill -0 "$cmd" 2>/dev/null && [ "$sc_n" -lt 5 ]; do sleep 1; sc_n=$((sc_n + 1)); done
}
# Ends the run now: everything that belongs to it is stopped; when that cannot be done on proof, the direct
# child is stopped and the lock will be kept.
end_run() {
  stop_run "$RUN" "$run_id"
  case $? in
    0) return ;;
    2) keep=1; keep_reason="the process query failed while the run was being stopped" ;;
    *) keep=1; keep_reason="processes of the run survive KILL: $(surv_pids)" ;;
  esac
  stop_child
}
on_signal() {
  status="$1"
  note="$2"
  if [ "$have_run" -eq 1 ]; then end_run; fi
  finish
  trap - EXIT
  exit "$status"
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

# 0 when nothing of the previous version is active, 1 when it is (or its lock exists), 2 when unknown.
LEGACY_WHY=""
legacy_state() {
  if [ -e "$OLD_LOCK" ]; then
    LEGACY_WHY="a lock of the previous version of this script exists ($OLD_LOCK: pid $(cat "$OLD_LOCK/pid" 2>/dev/null), '$(cat "$OLD_LOCK/label" 2>/dev/null)', since $(cat "$OLD_LOCK/since" 2>/dev/null)). This version never removes it: check that this pid is not running and that nothing its command started is running (ps -axo pid,ppid,pgid,lstart,command), then remove $OLD_LOCK by hand"
    return 1
  fi
  for f in "$OLD_QUEUE"/*; do
    [ -f "$f" ] || continue
    opid="$(sed -n 1p "$f" 2>/dev/null)"
    is_num "$opid" || opid="$(printf '%s' "${f##*-}" | sed 's/^0*//')"
    owner_state "$opid" ""
    case $? in
      0) LEGACY_WHY="a caller of the previous version is queued (pid $opid, '$(sed -n 3p "$f" 2>/dev/null)')"; return 1 ;;
      2) LEGACY_WHY="the process query failed, so it is unknown whether a caller of the previous version (pid $opid) is alive"; return 2 ;;
    esac
  done
  return 0
}

# Ticket $1 is older than ours. 0 when it is gone or was recovered now, 1 when it holds the lock or its
# state cannot be proven.
HEAD_DESC=""
examine_ticket() {
  ef="$Q/$1"
  if ! econtent="$(cat "$ef" 2>/dev/null)"; then
    if [ -e "$ef" ]; then say_why "ticket $ef cannot be read; a person checks it"; return 1; fi
    return 0
  fi
  epid="$(printf '%s\n' "$econtent" | sed -n 1p)"
  estart="$(printf '%s\n' "$econtent" | sed -n 2p)"
  elabel="$(printf '%s\n' "$econtent" | sed -n 3p)"
  esince="$(printf '%s\n' "$econtent" | sed -n 4p)"
  eid="$(printf '%s\n' "$econtent" | sed -n 5p)"
  case "$eid" in
    [0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]) ;;
    *) eid="" ;;
  esac
  if ! is_num "$epid" || [ -z "$eid" ]; then
    say_why "ticket $ef is malformed; a person checks that its owner and run are gone and removes it"
    return 1
  fi
  owner_state "$epid" "$estart"
  case $? in
    0) HEAD_DESC="'$elabel' (pid $epid, since $esince)"; return 1 ;;
    2) say_why "the process query failed, so it is unknown whether pid $epid ('$elabel') is alive; the lock stays held"; return 1 ;;
  esac
  erun="$Q/$1-$eid.run"
  if [ -d "$erun" ]; then
    find_survivors "$erun" "$1-$eid"
    case $? in
      2) say_why "the owner of ticket $1 ('$elabel', pid $epid) is gone, but the process query failed, so it is unknown whether its run is alive; the lock stays held"; return 1 ;;
    esac
    if [ -n "$SURV" ]; then
      echo "[heavy-lock] the owner of ticket $1 ('$elabel', pid $epid) is gone and processes of its run are alive ($(surv_pids)): stopping them" >&2
      stop_run "$erun" "$1-$eid"
      case $? in
        0) ;;
        2) say_why "the process query failed while stopping the run of '$elabel'; the lock stays held"; return 1 ;;
        *) say_why "processes of the run of '$elabel' survive KILL ($(surv_pids)); the lock stays held; a person checks them"; return 1 ;;
      esac
    fi
  fi
  # Claim the ticket under a unique name, then make sure it is the one judged above.
  eclaim="$Q/.gone-$1-$$-$tid"
  if ! mv "$ef" "$eclaim" 2>/dev/null; then
    if [ -e "$ef" ]; then return 1; fi
    return 0
  fi
  if [ "$(sed -n 1p "$eclaim" 2>/dev/null)" = "$epid" ] && [ "$(sed -n 5p "$eclaim" 2>/dev/null)" = "$eid" ]; then
    rm -rf "$erun"
    rm -f "$eclaim"
    echo "[heavy-lock] removed ticket $1 of '$elabel' (pid $epid): its owner is gone and nothing of its run is alive" >&2
    return 0
  fi
  # Another ticket under this number can only be one being taken by a caller that has not yet seen ours
  # (higher) and will take another: it is dropped, nothing of its run exists.
  rm -f "$eclaim"
  return 0
}

# 0 when this ticket holds the lock.
my_turn() {
  if [ ! -f "$ticket" ] || [ "$(sed -n 1p "$ticket" 2>/dev/null)" != "$$" ]; then
    echo "[heavy-lock] '$label': this call's ticket $ticket was removed by someone else; stopping without running" >&2
    status=75
    finish
    trap - EXIT
    exit 75
  fi
  HEAD_DESC=""
  legacy_state
  case $? in
    1) say_why "$LEGACY_WHY"; return 1 ;;
    2) say_why "$LEGACY_WHY"; return 1 ;;
  esac
  if ! mt_entries="$(ls -A "$Q")"; then say_why "the queue $Q cannot be read"; return 1; fi
  for mt_name in $(numbers "$mt_entries" | sort); do
    if [ "$mt_name" = "$ticket_name" ]; then say_why ""; return 0; fi
    examine_ticket "$mt_name" || return 1
  done
  say_why ""
  return 0
}

# False while the machine runs on battery below the minimum charge. Any other state, or no reading, is fine.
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
  if my_turn; then
    if power_ok; then break; fi
    if [ "$waited" -ge "$next_batt" ]; then
      echo "[heavy-lock] '$label' does not start: on battery below $min_batt %; waiting for mains power" >&2
      next_batt=$((waited + 600))
    fi
  elif [ "$waited" -ge "$next_note" ]; then
    ahead="$(numbers "$(ls -A "$Q" 2>/dev/null)" | awk -v me="$ticket_name" '$0 < me' | wc -l | tr -d ' ')"
    echo "[heavy-lock] '$label' waits${HEAD_DESC:+ for $HEAD_DESC}; $ahead ahead in the queue${why:+; $why}" >&2
    next_note=$((waited + 120))
  fi
  sleep "$poll"
  waited=$((waited + poll))
done

# The run: its folder and lease first, then the command with the run id in its environment and the lease
# on descriptor 9.
if ! mkdir "$RUN" || ! : > "$RUN/lease"; then
  echo "[heavy-lock] cannot create the run folder $RUN: stopping without running" >&2
  status=74
  finish
  trap - EXIT
  exit 74
fi
if ! exec 9<"$RUN/lease"; then
  echo "[heavy-lock] cannot open the lease $RUN/lease: stopping without running" >&2
  status=74; finish; trap - EXIT; exit 74
fi
chmod 000 "$RUN/lease" || meta_fail=1
start="$(date '+%Y-%m-%dT%H:%M:%S%z')"
began="$(date +%s)"
have_run=1
set -m
VG_HEAVY_TICKET="$run_id" "$@" &
cmd=$!
set +m
exec 9<&-
echo "$cmd" > "$RUN/cmd" || meta_fail=1
ps_refresh
cmd_start=""
if [ "$PS_OK" -eq 1 ]; then cmd_start="$(start_in_table "$cmd")"; fi
printf '%s\n' "$cmd_start" > "$RUN/cmd-start" || meta_fail=1

# Records the run's descendants (pid and start time), so that they can be proven after the wrapper is gone.
track_run() {
  ps_refresh
  if [ "$PS_OK" -ne 1 ]; then return; fi
  tr_tracked=""
  if [ -f "$RUN/tracked" ]; then tr_tracked="$RUN/tracked"; fi
  if printf '%s\n' "$PS_TABLE" | HL_CMD="$cmd" HL_CMDSTART="$cmd_start" HL_SEEDS="" HL_TRACKED="$tr_tracked" \
    HL_SELF="$$" awk "$CLOSURE_AWK" > "$RUN/tracked.new" && mv -f "$RUN/tracked.new" "$RUN/tracked"; then
    :
  else
    meta_fail=1
  fi
}

last_track=0
while kill -0 "$cmd" 2>/dev/null; do
  now="$(date +%s)"
  if [ $((now - began)) -ge "$max_sec" ]; then
    echo "[heavy-lock] '$label' held the lock for more than $max_sec s: stopping it" >&2
    note="stopped at the time limit of $max_sec s"
    end_run
    break
  fi
  if [ $((now - last_track)) -ge "$track_every" ]; then
    track_run
    last_track="$now"
  fi
  sleep 1
done
if kill -0 "$cmd" 2>/dev/null; then
  status=124
else
  if [ -z "$note" ]; then track_run; fi
  wait "$cmd" 2>/dev/null
  status=$?
  if [ -n "$note" ]; then status=124; fi
fi

# What the command left running: ten seconds to finish, then it is stopped (finish).
if [ -z "$note" ] && [ "$keep" -eq 0 ]; then
  if find_survivors "$RUN" "$run_id" && [ -n "$SURV" ]; then
    lo_n=0
    while [ "$lo_n" -lt "$leftover_sec" ]; do
      sleep 1
      lo_n=$((lo_n + 1))
      if find_survivors "$RUN" "$run_id" && [ -z "$SURV" ]; then break; fi
    done
    if [ -n "$SURV" ]; then
      echo "[heavy-lock] '$label' left processes running ($(surv_pids)): stopping them before the lock is released" >&2
      note="left processes running, stopped"
    fi
  fi
fi

finish
trap - EXIT
exit "$status"
