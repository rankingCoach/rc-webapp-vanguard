#!/bin/sh
# Self-test of the machine lock (tools/with-heavy-lock.sh), review findings m0-2c/27 and m0-2d-a/1-3, 11, 25.
#
#   sh heavy-lock.selftest.sh [--real-root <dir>] <script-under-test> [case ...]
#
# Isolation. Before anything is created, the script under test and every case name are validated, and the
# script's version is recognised from the isolation variable it honours; a script that honours none of
# them is refused. Every call of the script gets all three, pointing into a fresh temporary directory:
#   VG_HEAVY_SELFTEST=1 + VG_HEAVY_ACCOUNT_HOME=<case>/home  (the current script: the production root
#       selection runs, on a fake account home, so `VG_PACKS` handling is tested as it is in production)
#   VG_HEAVY_SELFTEST=1 + VG_HEAVY_LOCK_ROOT=<case>/root     (the first repair, 842209f4)
#   VG_PACKS=<case>/root                                     (the script that was live before the repairs)
# Before each case the lock root that version will use is computed and must lie inside the temporary
# directory; otherwise the run aborts. `hook-refused` additionally puts an `id` shim on PATH that names a
# user who does not exist, so a broken refusal stops at the home lookup instead of reaching a real lock.
# The last case, `isolation`, reads (never writes) the real root and fails if any log line, queue ticket or
# lock carries this run's tag ("selftest <tmpdir>/"); `--real-root` points it, and the `isolation-check`
# case, at another folder, so the check itself can be exercised without reading the machine's state.
#
# Signals. The self-test signals only processes it started: the wrappers ($!), observers and strangers ($!),
# and the processes its jobs report in the journal; each pid is checked again (its command line still
# names the case folder) right before it is signalled, so a reused pid is never hit.
#
# Observation. Every job checks the journal when it starts and then every 100 ms while it lives, and records
# an "overlap" when a process of another job is alive at the same time, so an overlap that begins after
# the second job started is still seen (`observer-late` checks this).
#
# Cases (name: what must hold). "fails on" names the version the case was written against.
#   a-wrapper-killed       wrapper killed with KILL while its command runs; the next job waits for it
#   b-detach-exit          command starts a detached Node child and exits
#   b-shell-orphan         command leaves a `sleep` in its own session (no readable environment)
#   b-detach-term          detached child, TERM to the wrapper, the command's handler exits alone; exit 143
#   time-limit             time limit with a detached child; exit 124
#   d-ps-empty, d-ps-fail  the waiter's `ps` prints nothing / exits 1: it waits and says why, runs when the
#                          lock is free, keeps the lock when it cannot verify its own end; a third job with
#                          a working `ps` then recovers it
#   d-lstart-locale        owner in de_DE, waiter in C
#   c-two-roots            two VG_PACKS contend for one lock (on the current script: the production path)
#   fifo, exit-status, signal-term, signal-int, battery, hook-refused   existing behaviour
#   f2-lease-reader        a stranger holding the lease on fd 8 and a stranger whose arguments contain the
#                          ticket text survive the run's cleanup (fails on 842209f4)
#   f2-group-recycled      a dead holder's recorded command pid now leads a stranger's group; recovery stops
#                          the run's survivor and not the stranger (fails on 842209f4)
#   f3-tz                  holder under TZ=UTC, waiter under Europe/Bucharest (fails on 842209f4)
#   f3-suspended-recoverer a recoverer stopped (SIGSTOP) in the middle of a recovery resumes after another
#                          waiter recovered and a new holder runs; the new holder's job is untouched
#                          (fails on 842209f4)
#   f11-time-limit-query   the process query fails at the time limit: the wrapper still stops its command
#                          and exits 124 in bounded time, keeps the lock; a later waiter recovers it
#                          (fails on 842209f4)
#   f11-log-write          the log cannot be written: the wrapper says so and exits non-zero (fails on 842209f4)
#   f11-lsof-fails         `lsof` fails while the run left a `sleep` holding the lease: the lock is kept,
#                          not released; a waiter with a working `lsof` stops the orphan, then runs
#   f11-lsof-status        the same with an `lsof` that prints only the real control rows (descriptor 8) and
#                          exits 2: a status above 1 is a failure, the lock is kept (fails on e85a6d28)
#   signal-int-ignored     INT reaches the command although the wrapper was started with INT ignored (as a
#                          background start does); exit 130 (fails on 842209f4)
#   legacy-lock            a lock left by a killed holder of the previous version (.heavy-lock, pid dead)
#                          is not removed: the caller waits, says how a person resolves it, and starts once
#                          the person has removed it (fails on 842209f4, which removes it unchecked)
#   observer-late          (self-check, no script) an overlap that starts after a job started is recorded
#   isolation-check        (self-check, no script) the isolation check detects a planted trace in a fake root
#   isolation              (always, last) nothing of this run in the real root
#
# Exit 0 when every selected case passes, 1 otherwise, 2 on a usage or isolation refusal.
set -u
set -m

REAL_ROOT=""
if [ "${1:-}" = "--real-root" ]; then
  REAL_ROOT="${2:-}"
  shift 2 || { echo "usage: heavy-lock.selftest.sh [--real-root <dir>] <script-under-test> [case ...]" >&2; exit 2; }
  case "$REAL_ROOT" in /*) ;; *) echo "--real-root must be absolute" >&2; exit 2 ;; esac
fi
SUT="${1:-}"
if [ -z "$SUT" ] || [ ! -f "$SUT" ] || [ ! -r "$SUT" ]; then
  echo "usage: heavy-lock.selftest.sh [--real-root <dir>] <script-under-test> [case ...]" >&2
  exit 2
fi
shift
case "$SUT" in /*) ;; *) SUT="$(cd "$(dirname "$SUT")" && pwd -P)/$(basename "$SUT")" ;; esac
if [ "$(head -c 9 "$SUT")" != '#!/bin/sh' ]; then echo "refusing: $SUT is not a /bin/sh script" >&2; exit 2; fi
if grep -q 'VG_HEAVY_ACCOUNT_HOME' "$SUT"; then PROTO=current
elif grep -q 'VG_HEAVY_LOCK_ROOT' "$SUT"; then PROTO=first-repair
elif grep -q 'PACKS="${VG_PACKS:-' "$SUT"; then PROTO=live
else echo "refusing: $SUT honours none of the isolation variables this self-test sets" >&2; exit 2
fi

ALL="a-wrapper-killed b-detach-exit b-shell-orphan b-detach-term time-limit d-ps-empty d-ps-fail d-lstart-locale c-two-roots fifo exit-status signal-term signal-int battery hook-refused f2-lease-reader f2-group-recycled f3-tz f3-suspended-recoverer f11-time-limit-query f11-log-write f11-lsof-fails f11-lsof-status signal-int-ignored legacy-lock observer-late isolation-check"
SEL="${*:-$ALL}"
for k in $SEL; do
  case " $ALL " in *" $k "*) ;; *) echo "refusing: unknown case '$k'" >&2; exit 2 ;; esac
done
NODE="$(command -v node)" || { echo "node is required" >&2; exit 2; }
[ -x /usr/bin/perl ] || { echo "/usr/bin/perl is required" >&2; exit 2; }
if [ -z "$REAL_ROOT" ]; then REAL_ROOT="$(eval "printf '%s' ~$(id -un)")/Projects/vanguard-packs"; fi

T="$(mktemp -d "${TMPDIR:-/tmp}/heavy-lock-selftest.XXXXXX")" || exit 2
T="$(cd "$T" && pwd -P)"
case "$T" in
  "$REAL_ROOT" | "$REAL_ROOT"/*) echo "refusing: temporary directory inside the real lock root" >&2; exit 2 ;;
  *' '*) echo "refusing: temporary directory with a space: $T" >&2; exit 2 ;;
esac

JOB="$T/job.mjs"
cat > "$JOB" <<'EOF'
// job.mjs <journal> <name> <hold s> [mode] [exit code] [child hold s]
// modes: plain, detach, detach-exit, detach-term, ignore-term
import { spawn } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
const [journal, name, hold, mode = "plain", code = "0", childHold = "0"] = process.argv.slice(2);
const log = (s) => appendFileSync(journal, s + "\n");
const read = () => { try { return readFileSync(journal, "utf8").split("\n"); } catch { return []; } };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const family = (n) => n.split(".")[0];
const seen = new Set();
const check = () => {
  for (const line of read()) {
    const [kind, other, pid] = line.split(" ");
    if (kind !== "start" || family(other) === family(name) || seen.has(`${other} ${pid}`)) continue;
    if (alive(Number(pid))) { seen.add(`${other} ${pid}`); log(`overlap ${name} ${other} ${pid}`); }
  }
};
check();
log(`start ${name} ${process.pid}`);
setInterval(check, 100);
process.on("SIGTERM", () => {
  log(`term ${name} ${process.pid}`);
  if (mode !== "ignore-term") process.exit(mode === "detach-term" ? 130 : 143);
});
process.on("SIGINT", () => { log(`int ${name} ${process.pid}`); process.exit(130); });
const end = () => { log(`end ${name} ${process.pid}`); process.exit(Number(code)); };
if (mode.startsWith("detach")) {
  const child = spawn(process.execPath, [process.argv[1], journal, `${name}.child`, childHold, "plain"], { detached: true, stdio: "ignore" });
  child.unref();
  const ready = setInterval(() => {
    if (!read().some((l) => l.startsWith(`start ${name}.child `))) return;
    clearInterval(ready);
    if (mode === "detach-exit") end();
  }, 50);
}
if (mode !== "detach-exit") setTimeout(end, Number(hold) * 1000);
EOF

# A Perl command that leaves /bin/sleep in its own session (argv[0] names the case) and exits.
ORPHAN='use POSIX; my ($j, $n, $tag, $s) = @ARGV; my $p = fork; if ($p) { select(undef, undef, undef, 0.4); exit 0 }
POSIX::setsid(); open(my $f, ">>", $j); print $f "start $n $$\n"; close $f; exec { "/bin/sleep" } "$tag", $s;'
# The same, but the parent waits <delay> s, forks and exits at once: the 1-second tracker does not see it.
ORPHAN_LATE='use POSIX; my ($j, $n, $tag, $s, $d) = @ARGV; select(undef, undef, undef, $d); my $p = fork; if ($p) { exit 0 }
POSIX::setsid(); open(my $f, ">>", $j); print $f "start $n $$\n"; close $f; exec { "/bin/sleep" } "$tag", $s;'
# A stranger: opens the given file (if it exists) on fd 8, restoring the file's mode, then sleeps.
READER='use POSIX; my ($file, $tag, $s) = @ARGV; if (defined $file && -e $file) { my $m = (stat $file)[2] & 07777;
chmod 0400, $file; if (open(my $h, "<", $file)) { POSIX::dup2(fileno($h), 8); } chmod $m, $file; }
exec { "/bin/sleep" } "$tag", $s;'

C=""
LROOT=""
LOGP=""
OWNED=""        # pids this case started directly
LAUNCH_INT=default
# The lock root and log the script under test will use for the current case.
roots() {
  case "$PROTO" in
    current) LROOT="$C/home/Projects/vanguard-packs" ;;
    *) LROOT="$C/root" ;;
  esac
  LOGP="$LROOT/heavy-log.tsv"
  case "$LROOT" in
    "$T"/*) ;;
    *) echo "ABORT: the lock root $LROOT is not inside $T" >&2; exit 2 ;;
  esac
  case "$LROOT" in
    "$REAL_ROOT" | "$REAL_ROOT"/*) echo "ABORT: the lock root $LROOT is inside the real root" >&2; exit 2 ;;
  esac
}
# launch <name> "<VAR=value ...>" <command...>: the script under test in the background, INT per LAUNCH_INT.
launch() {
  ln_name="$1"
  ln_env="$2"
  shift 2
  # shellcheck disable=SC2086
  /usr/bin/perl -e 'my $how = shift; $SIG{INT} = $how eq "ignored" ? "IGNORE" : "DEFAULT"; exec @ARGV or exit 127' \
    "$LAUNCH_INT" env VG_HEAVY_SELFTEST=1 VG_HEAVY_ACCOUNT_HOME="$C/home" VG_HEAVY_LOCK_ROOT="$C/root" \
    VG_PACKS="$C/root" VG_HEAVY_POLL_SEC=1 VG_HEAVY_TRACK_SEC=1 VG_HEAVY_LEFTOVER_SEC=2 VG_HEAVY_TERM_GRACE_SEC=3 \
    VG_HEAVY_MIN_BATT=15 PATH="$C/shim:$PATH" $ln_env /bin/sh "$SUT" "selftest $C $ln_name" "$@" \
    > "$C/$ln_name.out" 2>&1 &
  eval "W_$ln_name=\$!"
  OWNED="$OWNED $!"
}
own() { OWNED="$OWNED $1"; }
job() { printf '%s\n' "$NODE" "$JOB" "$C/journal" "$@"; }
wpid() { eval "printf '%s' \"\$W_$1\""; }
WX=""
# wexit <name> <timeout s>: WX = the wrapper's exit status, or 'timeout'.
wexit() {
  we_pid="$(wpid "$1")"
  we_n=0
  while kill -0 "$we_pid" 2>/dev/null; do
    if [ "$we_n" -ge $(($2 * 5)) ]; then WX=timeout; return; fi
    sleep 0.2
    we_n=$((we_n + 1))
  done
  wait "$we_pid" 2>/dev/null
  WX=$?
}
seen() {
  sn_n=0
  while ! grep -Eq "$1" "$C/journal" 2>/dev/null; do
    if [ "$sn_n" -ge $(($2 * 5)) ]; then return 1; fi
    sleep 0.2
    sn_n=$((sn_n + 1))
  done
}
overlaps() { grep -c '^overlap' "$C/journal" 2>/dev/null || true; }
yn() { if [ "$1" -eq 0 ]; then echo yes; else echo no; fi; }
alive() { kill -0 "$1" 2>/dev/null; }
# True while the lock of this case is held (a ticket of the current script, or the lock directory).
lock_held() {
  case "$PROTO" in
    current) ls "$LROOT/.heavy-q" 2>/dev/null | grep -Eq '^[0-9]{12}$' ;;
    *) [ -d "$LROOT/.heavy-lock" ] ;;
  esac
}
# Signals what this case started, each pid checked again right before.
cleanup_case() {
  pids="$OWNED $(awk '$1 == "start" { print $3 }' "$C/journal" 2>/dev/null)"
  for p in $pids; do
    case "$p" in '' | *[!0-9]*) continue ;; esac
    if ps -ww -o command= -p "$p" 2>/dev/null | grep -qF "$C"; then kill -KILL "$p" 2>/dev/null; fi
  done
  for p in $OWNED; do wait "$p" 2>/dev/null; done
  OWNED=""
}
power() {
  if [ "$1" = ac ]; then
    printf "Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t80%%; charged; 0:00 remaining present: true\n" > "$C/batt"
  else
    printf "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=1)\t%s%%; discharging; 1:00 remaining present: true\n" "$1" > "$C/batt"
  fi
}
new_case() {
  C="$T/$1"
  mkdir -p "$C/root" "$C/home" "$C/shim" "$C/psshim-empty" "$C/psshim-fail" "$C/psshim-flag" "$C/lsofshim" "$C/lsofshim2" "$C/idshim"
  : > "$C/journal"
  roots
  power ac
  LAUNCH_INT=default
  printf '#!/bin/sh\ncat "%s"\n' "$C/batt" > "$C/shim/pmset"
  printf '#!/bin/sh\nexit 0\n' > "$C/psshim-empty/ps"
  printf '#!/bin/sh\nexit 1\n' > "$C/psshim-fail/ps"
  printf '#!/bin/sh\nif [ -e "%s" ]; then exit 1; fi\nexec /bin/ps "$@"\n' "$C/psfail" > "$C/psshim-flag/ps"
  printf '#!/bin/sh\nexit 1\n' > "$C/lsofshim/lsof"
  # a partial answer: only the real descriptor-8 (control) rows, then status 2
  printf '#!/bin/sh\n/usr/sbin/lsof "$@" | awk '"'"'/^p/ { p = $0; next } /^f/ { f = $0; next } /^n/ { if (f == "f8") print p "\\n" f "\\n" $0 }'"'"'\nexit 2\n' > "$C/lsofshim2/lsof"
  printf '#!/bin/sh\necho hlst-no-such-user\n' > "$C/idshim/id"
  chmod +x "$C/shim/pmset" "$C/psshim-empty/ps" "$C/psshim-fail/ps" "$C/psshim-flag/ps" "$C/lsofshim/lsof" "$C/lsofshim2/lsof" "$C/idshim/id"
}
dead_pid() { sh -c 'exit 0' & dp=$!; wait "$dp" 2>/dev/null; echo "$dp"; }
# forge_dead_holder <cmd pid or ''>: the lock of a holder that died while its run was on, in the layout of
# the version under test. Sets FORGED_TOKEN to the value of VG_HEAVY_TICKET its run carries.
FORGED_TOKEN=""
forge_dead_holder() {
  fd_pid="$(dead_pid)"
  fd_start="Thu Jan  1 00:00:00 2026"
  case "$PROTO" in
    current)
      FORGED_TOKEN="000000000001-f0f0f0f0"
      mkdir -p "$LROOT/.heavy-q/$FORGED_TOKEN.run"
      printf '%s\n%s\n%s\n%s\n%s\n' "$fd_pid" "$fd_start" "selftest $C forged" "2026-01-01T00:00:00+0000" f0f0f0f0 \
        > "$LROOT/.heavy-q/000000000001"
      if [ -n "$1" ]; then echo "$1" > "$LROOT/.heavy-q/$FORGED_TOKEN.run/cmd"; echo "$fd_start" > "$LROOT/.heavy-q/$FORGED_TOKEN.run/cmd-start"; fi
      : > "$LROOT/.heavy-q/$FORGED_TOKEN.run/lease"
      chmod 000 "$LROOT/.heavy-q/$FORGED_TOKEN.run/lease"
      ;;
    first-repair)
      FORGED_TOKEN="forged-ticket-1"
      mkdir -p "$LROOT/.heavy-lock" "$LROOT/.heavy-queue"
      echo "$fd_pid" > "$LROOT/.heavy-lock/pid"
      echo "$fd_start" > "$LROOT/.heavy-lock/started"
      echo "$fd_start" > "$LROOT/.heavy-lock/started-c"
      echo "selftest $C forged" > "$LROOT/.heavy-lock/label"
      echo "$FORGED_TOKEN" > "$LROOT/.heavy-lock/ticket"
      echo "2026-01-01T00:00:00+0000" > "$LROOT/.heavy-lock/since"
      : > "$LROOT/.heavy-lock/lease"
      if [ -n "$1" ]; then echo "$1" > "$LROOT/.heavy-lock/cmd"; echo "$fd_start" > "$LROOT/.heavy-lock/cmd-started-c"; fi
      ;;
  esac
}
# The lease and the ticket text of the running holder, in the layout of the version under test.
holder_lease() {
  case "$PROTO" in
    current) ls -d "$LROOT"/.heavy-q/*.run 2>/dev/null | head -1 | sed 's|$|/lease|' ;;
    first-repair) echo "$LROOT/.heavy-lock/lease" ;;
  esac
}
holder_token() {
  case "$PROTO" in
    current) ls -d "$LROOT"/.heavy-q/*.run 2>/dev/null | head -1 | sed 's|.*/||; s|\.run$||' ;;
    first-repair) cat "$LROOT/.heavy-lock/ticket" 2>/dev/null ;;
  esac
}

RESULTS=""
record() {
  RESULTS="$RESULTS$1	$2	$3
"
  printf '%-23s %s  %s\n' "$1" "$2" "$3"
}
verdict() { if eval "$2"; then record "$1" PASS "$3"; else record "$1" FAIL "$3"; fi; }
needs_marks() { # the case needs a version that records runs (not the live one)
  if [ "$PROTO" = live ]; then record "$1" SKIP "the live version has no run records to test this on"; return 1; fi
}

# ---------------------------------------------------------------------------------------------------
case_a_wrapper_killed() {
  launch A "" $(job A 8)
  seen '^start A ' 15 || { record a-wrapper-killed FAIL "A did not start"; return; }
  sleep 1
  kill -KILL "$(wpid A)"
  launch B "" $(job B 0.3)
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps)
  verdict a-wrapper-killed '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' "B started: $(yn $b); overlaps: $ov"
}
case_b_detach_exit() {
  launch A "" $(job A 0 detach-exit 0 8)
  seen '^start A\.child ' 15 || { record b-detach-exit FAIL "A's child did not start"; return; }
  launch B "" $(job B 0.3)
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps); wexit A 30; ea=$WX
  verdict b-detach-exit '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$ea" = 0 ]' "B started: $(yn $b); overlaps: $ov; A exit $ea"
}
case_b_shell_orphan() {
  launch A "" /usr/bin/perl -e "$ORPHAN" "$C/journal" A.sleep "hlst-sleep-$C" 8
  seen '^start A\.sleep ' 15 || { record b-shell-orphan FAIL "the orphan did not start"; return; }
  launch B "" $(job B 0.3)
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps)
  verdict b-shell-orphan '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' "B started: $(yn $b); overlaps: $ov"
}
case_b_detach_term() {
  launch A "" $(job A 30 detach-term 0 30)
  seen '^start A\.child ' 15 || { record b-detach-term FAIL "A's child did not start"; return; }
  launch B "" $(job B 0.3)
  sleep 2
  kill -TERM "$(wpid A)"
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps); wexit A 30; ea=$WX
  verdict b-detach-term '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$ea" = 143 ]' "B started: $(yn $b); overlaps: $ov; A exit $ea"
}
case_time_limit() {
  launch A "VG_HEAVY_MAX_SEC=3" $(job A 30 detach 0 30)
  seen '^start A\.child ' 15 || { record time-limit FAIL "A's child did not start"; return; }
  launch B "" $(job B 0.3)
  seen '^start B ' 45; b=$?
  sleep 0.5; ov=$(overlaps); wexit A 30; ea=$WX
  verdict time-limit '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$ea" = 124 ]' "B started: $(yn $b); overlaps: $ov; A exit $ea"
}
ps_case() { # <case> <shim dir>
  launch A "" $(job A 5)
  seen '^start A ' 15 || { record "$1" FAIL "A did not start"; return; }
  launch B "PATH=$C/$2:$C/shim:$PATH" $(job B 0.3)
  seen '^start B ' 40; b=$?
  wexit B 40; eb=$WX
  said=$(grep -c 'process query failed' "$C/B.out" 2>/dev/null || true)
  if lock_held; then kept=0; else kept=1; fi
  launch C "" $(job C 0.3)
  seen '^start C ' 40; c=$?
  sleep 0.5; ov=$(overlaps)
  verdict "$1" '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$said" -gt 0 ] && [ "$eb" = 0 ] && [ "$kept" -eq 0 ] && [ "$c" -eq 0 ]' \
    "B started: $(yn $b); said why: $said line(s); B exit $eb; lock kept after B: $(yn $kept); C (working ps) recovered and started: $(yn $c); overlaps: $ov"
}
case_d_lstart_locale() {
  launch A "LC_ALL=de_DE.UTF-8 LANG=de_DE.UTF-8" $(job A 6)
  seen '^start A ' 15 || { record d-lstart-locale FAIL "A did not start"; return; }
  launch B "LC_ALL=C LANG=C" $(job B 0.3)
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps); wexit A 30; ea=$WX
  verdict d-lstart-locale '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$ea" = 0 ]' "B started: $(yn $b); overlaps: $ov; A exit $ea"
}
case_c_two_roots() {
  mkdir -p "$C/p1" "$C/p2"
  launch A "VG_PACKS=$C/p1" $(job A 5)
  seen '^start A ' 15 || { record c-two-roots FAIL "A did not start"; return; }
  launch B "VG_PACKS=$C/p2" $(job B 0.3)
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps)
  verdict c-two-roots '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' "B started: $(yn $b); overlaps: $ov"
}
case_fifo() {
  launch A "" $(job A 3)
  seen '^start A ' 15 || { record fifo FAIL "A did not start"; return; }
  launch B "" $(job B 0.2); sleep 0.5
  launch C "" $(job C 0.2); sleep 0.5
  launch D "" $(job D 0.2)
  seen '^start D ' 60; d=$?
  order="$(grep '^start [A-D] ' "$C/journal" | cut -d' ' -f2 | tr -d '\n')"
  ov=$(overlaps)
  verdict fifo '[ "$d" -eq 0 ] && [ "$order" = ABCD ] && [ "$ov" -eq 0 ]' "start order: $order; overlaps: $ov"
}
case_exit_status() {
  launch A "" $(job A 0.1 plain 7)
  wexit A 20; ea=$WX
  log=$(cut -f4 "$LOGP" 2>/dev/null | tail -1)
  fmt=$(awk -F'\t' 'NF != 5 || $2 !~ /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}[+-][0-9]{4}$/ || $3 !~ /^[0-9]{4}-[0-9]{2}-[0-9]{2}T/ { bad++ } END { print bad + 0 }' "$LOGP" 2>/dev/null)
  verdict exit-status '[ "$ea" = 7 ] && [ "$log" = 7 ] && [ "$fmt" = 0 ]' "wrapper exit $ea; logged status $log; malformed log lines: $fmt"
}
signal_case() { # <case> <signal> <expected exit> <INT at launch: default|ignored>
  want="$3"
  LAUNCH_INT="$4"
  launch A "" $(job A 30)
  seen '^start A ' 15 || { record "$1" FAIL "A did not start"; return; }
  sleep 0.5
  kill -"$2" "$(wpid A)"
  wexit A 30; ea=$WX
  got=$(grep -c '^term A ' "$C/journal" || true)
  verdict "$1" '[ "$ea" = "$want" ] && [ "$got" -eq 1 ]' "wrapper exit $ea; command got TERM: $got"
}
case_battery() {
  power 10
  launch A "" $(job A 0.2)
  sleep 7
  early=$(grep -c '^start A ' "$C/journal" || true)
  said=$(grep -c 'on battery below' "$C/A.out" || true)
  power ac
  seen '^start A ' 20; s=$?
  verdict battery '[ "$early" -eq 0 ] && [ "$said" -gt 0 ] && [ "$s" -eq 0 ]' "started on battery: $early; said why: $said; started on mains: $(yn $s)"
}
case_hook_refused() {
  # The `id` shim names a user that does not exist: a missing refusal stops at the home lookup (exit 70).
  env -u VG_HEAVY_SELFTEST -u VG_HEAVY_LOCK_ROOT VG_HEAVY_ACCOUNT_HOME="$C/home" VG_PACKS="$C/root" \
    PATH="$C/idshim:$C/shim:$PATH" /bin/sh "$SUT" "selftest $C R1" $(job R1 0) > "$C/R1.out" 2>&1
  e1=$?
  env -u VG_HEAVY_ACCOUNT_HOME -u VG_HEAVY_LOCK_ROOT VG_HEAVY_SELFTEST=1 VG_PACKS="$C/root" \
    PATH="$C/idshim:$C/shim:$PATH" /bin/sh "$SUT" "selftest $C R2" $(job R2 0) > "$C/R2.out" 2>&1
  e2=$?
  env -u VG_HEAVY_SELFTEST -u VG_HEAVY_ACCOUNT_HOME VG_HEAVY_LOCK_ROOT="$C/root" VG_PACKS="$C/root" \
    PATH="$C/idshim:$C/shim:$PATH" /bin/sh "$SUT" "selftest $C R3" $(job R3 0) > "$C/R3.out" 2>&1
  e3=$?
  ran=$(grep -c '^start R' "$C/journal" || true)
  verdict hook-refused '[ "$e1" = 64 ] && [ "$e2" = 64 ] && [ "$e3" = 64 ] && [ "$ran" -eq 0 ]' \
    "home without flag: exit $e1; flag without home: exit $e2; lock root outside a test: exit $e3; commands run: $ran"
}
case_f2_lease_reader() {
  needs_marks f2-lease-reader || return
  launch A "" $(job A 4)
  seen '^start A ' 15 || { record f2-lease-reader FAIL "A did not start"; return; }
  sleep 0.5
  lease="$(holder_lease)"; tok="$(holder_token)"
  /usr/bin/perl -e "$READER" "$lease" "hlst-reader-$C" 30 & r=$!; own "$r"
  "$NODE" -e 'setTimeout(() => {}, 30000)' "selftest-observer $C" "VG_HEAVY_TICKET=$tok" & o=$!; own "$o"
  sleep 0.5
  has8=$(lsof -a -p "$r" -d 8 -t 2>/dev/null | wc -l | tr -d ' ')
  wexit A 40; ea=$WX
  alive "$r"; ra=$?
  alive "$o"; oa=$?
  verdict f2-lease-reader '[ "$ea" = 0 ] && [ "$ra" -eq 0 ] && [ "$oa" -eq 0 ]' \
    "A exit $ea; reader (lease on fd 8: $has8) alive after the run: $(yn $ra); observer with the ticket text in its arguments alive: $(yn $oa)"
}
case_f2_group_recycled() {
  needs_marks f2-group-recycled || return
  /usr/bin/perl -e 'exec { "/bin/sleep" } $ARGV[0], 60' "hlst-stranger-$C" & x=$!; own "$x"   # leads its own group
  sleep 0.3
  forge_dead_holder "$x"
  env VG_HEAVY_TICKET="$FORGED_TOKEN" "$NODE" "$JOB" "$C/journal" S 60 & s=$!; own "$s"
  seen '^start S ' 15 || { record f2-group-recycled FAIL "the survivor did not start"; return; }
  launch B "" $(job B 0.3)
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps)
  alive "$x"; xa=$?
  alive "$s"; sa=$?
  verdict f2-group-recycled '[ "$b" -eq 0 ] && [ "$xa" -eq 0 ] && [ "$sa" -ne 0 ] && [ "$ov" -eq 0 ]' \
    "B started: $(yn $b); stranger (pid and group $x) alive: $(yn $xa); the run's survivor stopped: $(yn $((1 - sa))); overlaps: $ov"
}
case_f3_tz() {
  launch A "TZ=UTC" $(job A 6)
  seen '^start A ' 15 || { record f3-tz FAIL "A did not start"; return; }
  sleep 1
  launch B "TZ=Europe/Bucharest" $(job B 0.3)
  seen '^start B ' 40; b=$?
  wexit A 30; ea=$WX
  sleep 0.5; ov=$(overlaps)
  term=$(grep -c '^term A ' "$C/journal" || true)
  verdict f3-tz '[ "$b" -eq 0 ] && [ "$ea" = 0 ] && [ "$term" -eq 0 ] && [ "$ov" -eq 0 ]' \
    "B started: $(yn $b); holder exit $ea; holder's command got TERM: $term; overlaps: $ov"
}
case_f3_suspended_recoverer() {
  needs_marks f3-suspended-recoverer || return
  forge_dead_holder ""
  env VG_HEAVY_TICKET="$FORGED_TOKEN" "$NODE" "$JOB" "$C/journal" S 120 ignore-term & s=$!; own "$s"
  seen '^start S ' 15 || { record f3-suspended-recoverer FAIL "the survivor did not start"; return; }
  # W cannot judge anything (its ps fails): it runs only once the dead holder's lock is gone.
  launch W "PATH=$C/psshim-fail:$C/shim:$PATH" $(job W 20)
  sleep 1.5
  launch R1 "VG_HEAVY_TERM_GRACE_SEC=8" $(job R1 0.3)
  seen '^term S ' 20 || { record f3-suspended-recoverer FAIL "R1 did not start a recovery"; return; }
  kill -STOP "$(wpid R1)"
  if [ -d "$LROOT/.heavy-recover" ]; then touch -t "$(date -v-10M '+%Y%m%d%H%M.%S')" "$LROOT/.heavy-recover"; fi
  launch R2 "VG_HEAVY_TERM_GRACE_SEC=2" $(job R2 0.3)
  seen '^start W ' 40; w=$?
  sleep 1
  kill -CONT "$(wpid R1)"
  wexit W 60; ew=$WX
  wend=$(grep -c '^end W ' "$C/journal" || true)
  wterm=$(grep -c '^term W ' "$C/journal" || true)
  seen '^start R1 ' 40; r1=$?
  sleep 0.5; ov=$(overlaps)
  verdict f3-suspended-recoverer '[ "$w" -eq 0 ] && [ "$ew" = 0 ] && [ "$wend" -eq 1 ] && [ "$wterm" -eq 0 ] && [ "$r1" -eq 0 ] && [ "$ov" -eq 0 ]' \
    "W started after the recovery: $(yn $w); W exit $ew; W's job finished: $wend, got TERM: $wterm; R1 ran later: $(yn $r1); overlaps: $ov"
}
case_f11_time_limit_query() {
  launch A "VG_HEAVY_MAX_SEC=4 PATH=$C/psshim-flag:$C/shim:$PATH" $(job A 60)
  seen '^start A ' 15 || { record f11-time-limit-query FAIL "A did not start"; return; }
  touch "$C/psfail"
  launch B "PATH=$C/psshim-flag:$C/shim:$PATH" $(job B 0.3)
  t0=$(date +%s)
  wexit A 25; ea=$WX
  took=$(( $(date +%s) - t0 ))
  term=$(grep -c '^term A ' "$C/journal" || true)
  if lock_held; then kept=0; else kept=1; fi
  early=$(grep -c '^start B ' "$C/journal" || true)
  rm -f "$C/psfail"
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps)
  verdict f11-time-limit-query '[ "$ea" = 124 ] && [ "$term" -eq 1 ] && [ "$kept" -eq 0 ] && [ "$early" -eq 0 ] && [ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' \
    "A exit $ea after ${took}s; A's command got TERM: $term; lock kept: $(yn $kept); B started before the query worked again: $early; then: $(yn $b); overlaps: $ov"
}
case_f11_log_write() {
  mkdir -p "$LOGP"     # a directory where the log file should be: every append fails
  launch A "" $(job A 0.1)
  wexit A 20; ea=$WX
  said=$(grep -ci 'log' "$C/A.out" || true)
  verdict f11-log-write '[ "$ea" != 0 ] && [ "$ea" != timeout ] && [ "$said" -gt 0 ]' "wrapper exit $ea; lines about the log: $said"
}
case_f11_lsof_fails() { # [case name] [shim dir]
  lc="${1:-f11-lsof-fails}"
  needs_marks "$lc" || return
  launch A "PATH=$C/${2:-lsofshim}:$C/shim:$PATH" /usr/bin/perl -e "$ORPHAN_LATE" "$C/journal" A.sleep "hlst-sleep-$C" 10 1.5
  seen '^start A\.sleep ' 15 || { record "$lc" FAIL "the orphan did not start"; return; }
  launch B "" $(job B 0.3)
  seen '^start B ' 40; b=$?
  sleep 0.5; ov=$(overlaps)
  verdict "$lc" '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' "B started: $(yn $b); overlaps: $ov"
}
case_legacy_lock() {
  needs_marks legacy-lock || return
  mkdir -p "$LROOT/.heavy-lock"
  dead_pid > "$LROOT/.heavy-lock/pid"
  echo "Thu Jan  1 00:00:00 2026" > "$LROOT/.heavy-lock/started"
  echo "selftest $C old holder" > "$LROOT/.heavy-lock/label"
  launch B "" $(job B 0.3)
  sleep 8
  early=$(grep -c '^start B ' "$C/journal" || true)
  [ -d "$LROOT/.heavy-lock" ]; still=$?
  said=$(grep -c 'remove .*heavy-lock by hand' "$C/B.out" 2>/dev/null || true)
  rm -rf "$LROOT/.heavy-lock"      # the person, after checking
  seen '^start B ' 20; b=$?
  verdict legacy-lock '[ "$early" -eq 0 ] && [ "$still" -eq 0 ] && [ "$said" -gt 0 ] && [ "$b" -eq 0 ]' \
    "started while the old lock existed: $early; old lock still there after 8 s: $(yn $still); said how to resolve: $said; started after the person removed it: $(yn $b)"
}
case_observer_late() {
  "$NODE" "$JOB" "$C/journal" B 3 & b=$!; own "$b"
  seen '^start B ' 10 || { record observer-late FAIL "B did not start"; return; }
  sleep 0.5
  /usr/bin/perl -e "$ORPHAN" "$C/journal" A.sleep "hlst-sleep-$C" 2 & own $!
  sleep 1.5; ov=$(overlaps)
  verdict observer-late '[ "$ov" -ge 1 ]' "overlap recorded for a process that started 0.5 s after B: $ov"
}
# isolation_traces <root> <tag>: how many traces with the tag the root holds (read-only).
isolation_traces() {
  n=0
  if [ -f "$1/heavy-log.tsv" ] && grep -qF "$2" "$1/heavy-log.tsv"; then n=$((n + 1)); fi
  for f in "$1"/.heavy-queue/* "$1"/.heavy-q/[0-9]*; do
    [ -f "$f" ] && sed -n 3p "$f" 2>/dev/null | grep -qF "$2" && n=$((n + 1))
  done
  if [ -f "$1/.heavy-lock/label" ] && grep -qF "$2" "$1/.heavy-lock/label"; then n=$((n + 1)); fi
  echo "$n"
}
case_isolation_check() {
  fake="$C/fake-real"; mkdir -p "$fake/.heavy-queue" "$fake/.heavy-q" "$fake/.heavy-lock"
  printf 'other\t2026-01-01T00:00:00+0000\t2026-01-01T00:00:01+0000\t0\t\n' > "$fake/heavy-log.tsv"
  clean=$(isolation_traces "$fake" "selftest $T/")
  printf 'selftest %s/x A\t2026-01-01T00:00:00+0000\t2026-01-01T00:00:01+0000\t0\t\n' "$T" >> "$fake/heavy-log.tsv"
  printf '1\n\nselftest %s/x B\n' "$T" > "$fake/.heavy-q/000000000007"
  printf 'selftest %s/x C\n' "$T" > "$fake/.heavy-lock/label"
  planted=$(isolation_traces "$fake" "selftest $T/")
  verdict isolation-check '[ "$clean" -eq 0 ] && [ "$planted" -eq 3 ]' "traces found in a clean fake root: $clean; in one with three planted: $planted"
}

began=$(date +%s)
echo "script under test: $SUT ($PROTO)"
echo "isolated root: $T"
echo "real root checked at the end (read-only): $REAL_ROOT"
for k in $SEL; do
  new_case "$k"
  case "$k" in
    a-wrapper-killed) case_a_wrapper_killed ;;
    b-detach-exit) case_b_detach_exit ;;
    b-shell-orphan) case_b_shell_orphan ;;
    b-detach-term) case_b_detach_term ;;
    time-limit) case_time_limit ;;
    d-ps-empty) ps_case d-ps-empty psshim-empty ;;
    d-ps-fail) ps_case d-ps-fail psshim-fail ;;
    d-lstart-locale) case_d_lstart_locale ;;
    c-two-roots) case_c_two_roots ;;
    fifo) case_fifo ;;
    exit-status) case_exit_status ;;
    signal-term) signal_case signal-term TERM 143 default ;;
    signal-int) signal_case signal-int INT 130 default ;;
    signal-int-ignored) signal_case signal-int-ignored INT 130 ignored ;;
    battery) case_battery ;;
    hook-refused) case_hook_refused ;;
    f2-lease-reader) case_f2_lease_reader ;;
    f2-group-recycled) case_f2_group_recycled ;;
    f3-tz) case_f3_tz ;;
    f3-suspended-recoverer) case_f3_suspended_recoverer ;;
    f11-time-limit-query) case_f11_time_limit_query ;;
    f11-log-write) case_f11_log_write ;;
    f11-lsof-fails) case_f11_lsof_fails ;;
    f11-lsof-status) case_f11_lsof_fails f11-lsof-status lsofshim2 ;;
    legacy-lock) case_legacy_lock ;;
    observer-late) case_observer_late ;;
    isolation-check) case_isolation_check ;;
  esac
  cleanup_case
done
leak=$(isolation_traces "$REAL_ROOT" "selftest $T/")
if [ "$leak" -eq 0 ]; then record isolation PASS "no log line, ticket or lock labelled 'selftest $T/' in $REAL_ROOT"
else record isolation FAIL "$leak trace(s) of this run in the real root $REAL_ROOT"; fi
pass=$(printf '%s' "$RESULTS" | grep -c '	PASS	' || true)
fail=$(printf '%s' "$RESULTS" | grep -c '	FAIL	' || true)
skip=$(printf '%s' "$RESULTS" | grep -c '	SKIP	' || true)
echo "total: $((pass + fail + skip)) cases, $pass passed, $fail failed, $skip skipped, $(( $(date +%s) - began )) s"
if [ "${HL_KEEP:-}" != 1 ]; then rm -rf "$T"; else echo "kept: $T"; fi
[ "$fail" -eq 0 ]
