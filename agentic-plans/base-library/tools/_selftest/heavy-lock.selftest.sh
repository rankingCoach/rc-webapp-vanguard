#!/bin/sh
# Self-test of the machine lock (tools/with-heavy-lock.sh), review finding m0-2c/27.
#
#   sh heavy-lock.selftest.sh <script-under-test> [case ...]
#
# Every case runs the script under test against its own lock root in a fresh temporary directory: the
# script gets VG_HEAVY_SELFTEST=1 with VG_HEAVY_LOCK_ROOT (the test hook of the repaired script) and
# VG_PACKS (the lock root of the committed one) both pointing there, so neither version can touch the
# real lock or queue in ~/Projects/vanguard-packs. The commands are harmless: a small Node job that
# writes a journal line when it starts and sleeps, a Perl one-liner that leaves a `sleep` in its own
# session. A job that starts checks the journal for any process of another job that is still alive and
# records an "overlap" if it finds one; that is the observation every exclusion case asserts on. Only
# processes whose command line contains the case's temporary directory are ever signalled.
#
# Cases (name: what must hold):
#   a-wrapper-killed   wrapper killed with KILL while its command runs; the next job waits for the command
#   b-detach-exit      command starts a detached Node child (own session) and exits
#   b-shell-orphan     command leaves a `sleep` in its own session (no readable environment) and exits
#   b-detach-term      command starts a detached child, the wrapper gets TERM, the command's TERM handler
#                      exits without stopping the child (test-report-diff.mjs:753-819); exit 143 passed on
#   time-limit         time limit with a detached child; exit 124
#   d-ps-empty         the waiter's `ps` prints nothing (exit 0): the lock stays held, the waiter says why
#   d-ps-fail          the waiter's `ps` exits 1: same
#   d-lstart-locale    the owner runs in de_DE, the waiter in C: a different `lstart` rendering
#   c-two-roots        two different VG_PACKS contend for one lock
#   fifo               three waiters start in arrival order
#   exit-status        the command's exit status (7) is passed through
#   signal-term        TERM to the wrapper reaches the command; exit 143
#   signal-int         INT to the wrapper reaches the command; exit 130
#   battery            on battery below the minimum no job starts; on mains power it does
#   hook-refused       the test hook is refused unless VG_HEAVY_SELFTEST=1 and the root come together
#   isolation          (always, last) no log line, queue ticket or lock labelled with this run's temporary
#                      directory exists in the real root ~/Projects/vanguard-packs
#
# Exit 0 when every selected case passes, 1 otherwise.
set -u
set -m

SUT="${1:-}"
if [ -z "$SUT" ] || [ ! -f "$SUT" ]; then
  echo "usage: heavy-lock.selftest.sh <script-under-test> [case ...]" >&2
  exit 2
fi
shift
case "$SUT" in /*) ;; *) SUT="$(pwd)/$SUT" ;; esac
NODE="$(command -v node)" || { echo "node is required" >&2; exit 2; }
REAL_ROOT="$(eval "printf '%s' ~$(id -un)")/Projects/vanguard-packs"
T="$(mktemp -d "${TMPDIR:-/tmp}/heavy-lock-selftest.XXXXXX")" || exit 2
T="$(cd "$T" && pwd -P)"
case "$T" in
  "$REAL_ROOT"*) echo "refusing: temporary directory inside the real lock root" >&2; exit 2 ;;
  *' '*) echo "refusing: temporary directory with a space: $T" >&2; exit 2 ;;
esac

JOB="$T/job.mjs"
cat > "$JOB" <<'EOF'
// job.mjs <journal> <name> <hold seconds> [mode] [exit code] [child hold seconds]
import { spawn } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
const [journal, name, hold, mode = "plain", code = "0", childHold = "0"] = process.argv.slice(2);
const log = (s) => appendFileSync(journal, s + "\n");
const read = () => { try { return readFileSync(journal, "utf8").split("\n"); } catch { return []; } };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const family = (n) => n.split(".")[0];
for (const line of read()) {
  const [kind, other, pid] = line.split(" ");
  if (kind === "start" && family(other) !== family(name) && alive(Number(pid))) log(`overlap ${name} ${other} ${pid}`);
}
log(`start ${name} ${process.pid}`);
process.on("SIGTERM", () => { log(`term ${name} ${process.pid}`); process.exit(mode === "detach-term" ? 130 : 143); });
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

C=""
WPIDS=""
# launch <name> "<VAR=value ...>" <command...>: start the script under test in the background.
launch() {
  ln_name="$1"
  ln_env="$2"
  shift 2
  # shellcheck disable=SC2086
  env VG_HEAVY_SELFTEST=1 VG_HEAVY_LOCK_ROOT="$C/root" VG_PACKS="$C/root" VG_HEAVY_POLL_SEC=1 \
    VG_HEAVY_TRACK_SEC=1 VG_HEAVY_LEFTOVER_SEC=2 VG_HEAVY_TERM_GRACE_SEC=3 VG_HEAVY_MIN_BATT=15 \
    PATH="$C/shim:$PATH" $ln_env /bin/sh "$SUT" "selftest $C $ln_name" "$@" > "$C/$ln_name.out" 2>&1 &
  eval "W_$ln_name=\$!"
  WPIDS="$WPIDS $!"
}
job() { printf '%s\n' "$NODE" "$JOB" "$C/journal" "$@"; }
wpid() { eval "printf '%s' \"\$W_$1\""; }
# wexit <name> <timeout s>: sets WX to the exit status of the wrapper, or 'timeout'.
WX=""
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
# seen <regex> <timeout s>: true once the journal has a matching line.
seen() {
  sn_n=0
  while ! grep -Eq "$1" "$C/journal" 2>/dev/null; do
    if [ "$sn_n" -ge $(($2 * 5)) ]; then return 1; fi
    sleep 0.2
    sn_n=$((sn_n + 1))
  done
}
overlaps() { grep -c '^overlap' "$C/journal" 2>/dev/null || true; }
# Kills what this case started: only processes whose command line contains the case directory.
cleanup_case() {
  for p in $(ps -axww -o pid=,command= | HL_C="$C" awk 'index($0, ENVIRON["HL_C"]) > 0 { print $1 }'); do
    [ "$p" = "$$" ] && continue
    kill -KILL "$p" 2>/dev/null
  done
  for p in $WPIDS; do wait "$p" 2>/dev/null; done
  WPIDS=""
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
  mkdir -p "$C/root" "$C/shim" "$C/psshim-empty" "$C/psshim-fail" "$C/idshim"
  : > "$C/journal"
  power ac
  printf '#!/bin/sh\ncat "%s"\n' "$C/batt" > "$C/shim/pmset"
  printf '#!/bin/sh\nexit 0\n' > "$C/psshim-empty/ps"
  printf '#!/bin/sh\nexit 1\n' > "$C/psshim-fail/ps"
  printf '#!/bin/sh\necho hlst-no-such-user\n' > "$C/idshim/id"
  chmod +x "$C/shim/pmset" "$C/psshim-empty/ps" "$C/psshim-fail/ps" "$C/idshim/id"
}

RESULTS=""
record() { # <case> <PASS|FAIL> <detail>
  RESULTS="$RESULTS$1	$2	$3
"
  printf '%-18s %s  %s\n' "$1" "$2" "$3"
}
# verdict <case> <condition text> : PASS when the condition holds.
verdict() {
  if eval "$2"; then record "$1" PASS "$3"; else record "$1" FAIL "$3"; fi
}

# ---------------------------------------------------------------------------------------------------
case_a_wrapper_killed() {
  launch A "" $(job A 8)
  seen '^start A ' 15 || { record a-wrapper-killed FAIL "A did not start"; return; }
  sleep 1
  kill -KILL "$(wpid A)"
  launch B "" $(job B 0.3)
  seen '^start B ' 40; b=$?
  ov=$(overlaps)
  verdict a-wrapper-killed '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' "B started: $([ $b -eq 0 ] && echo yes || echo no); overlaps: $ov"
}
case_b_detach_exit() {
  launch A "" $(job A 0 detach-exit 0 8)
  seen '^start A\.child ' 15 || { record b-detach-exit FAIL "A's child did not start"; return; }
  launch B "" $(job B 0.3)
  seen '^start B ' 40; b=$?
  ov=$(overlaps); wexit A 30; ea=$WX
  verdict b-detach-exit '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$ea" = 0 ]' "B started: $([ $b -eq 0 ] && echo yes || echo no); overlaps: $ov; A exit $ea"
}
case_b_shell_orphan() {
  launch A "" /usr/bin/perl -e "$ORPHAN" "$C/journal" A.sleep "hlst-sleep-$C" 8
  seen '^start A\.sleep ' 15 || { record b-shell-orphan FAIL "the orphan did not start"; return; }
  launch B "" $(job B 0.3)
  seen '^start B ' 40; b=$?
  ov=$(overlaps)
  verdict b-shell-orphan '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' "B started: $([ $b -eq 0 ] && echo yes || echo no); overlaps: $ov"
}
case_b_detach_term() {
  launch A "" $(job A 30 detach-term 0 30)
  seen '^start A\.child ' 15 || { record b-detach-term FAIL "A's child did not start"; return; }
  launch B "" $(job B 0.3)
  sleep 2
  kill -TERM "$(wpid A)"
  seen '^start B ' 40; b=$?
  ov=$(overlaps); wexit A 30; ea=$WX
  verdict b-detach-term '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$ea" = 143 ]' "B started: $([ $b -eq 0 ] && echo yes || echo no); overlaps: $ov; A exit $ea"
}
case_time_limit() {
  launch A "VG_HEAVY_MAX_SEC=3" $(job A 30 detach 0 30)
  seen '^start A\.child ' 15 || { record time-limit FAIL "A's child did not start"; return; }
  launch B "" $(job B 0.3)
  seen '^start B ' 45; b=$?
  ov=$(overlaps); wexit A 30; ea=$WX
  verdict time-limit '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$ea" = 124 ]' "B started: $([ $b -eq 0 ] && echo yes || echo no); overlaps: $ov; A exit $ea"
}
ps_case() { # <case> <shim dir>
  launch A "" $(job A 6)
  seen '^start A ' 15 || { record "$1" FAIL "A did not start"; return; }
  launch B "PATH=$C/$2:$C/shim:$PATH" $(job B 0.3)
  seen '^start B ' 40; b=$?
  ov=$(overlaps); wexit B 30; eb=$WX
  said=$(grep -c 'process query failed' "$C/B.out" 2>/dev/null || true)
  verdict "$1" '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ] && [ "$said" -gt 0 ]' "B started: $([ $b -eq 0 ] && echo yes || echo no); overlaps: $ov; B said why: $said line(s); B exit $eb; lock kept after B: $([ -d "$C/root/.heavy-lock" ] && echo yes || echo no)"
}
case_d_lstart_locale() {
  launch A "LC_ALL=de_DE.UTF-8 LANG=de_DE.UTF-8" $(job A 6)
  seen '^start A ' 15 || { record d-lstart-locale FAIL "A did not start"; return; }
  launch B "LC_ALL=C LANG=C" $(job B 0.3)
  seen '^start B ' 40; b=$?
  ov=$(overlaps)
  verdict d-lstart-locale '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' "B started: $([ $b -eq 0 ] && echo yes || echo no); overlaps: $ov"
}
case_c_two_roots() {
  mkdir -p "$C/p1" "$C/p2"
  launch A "VG_PACKS=$C/p1" $(job A 5)
  seen '^start A ' 15 || { record c-two-roots FAIL "A did not start"; return; }
  launch B "VG_PACKS=$C/p2" $(job B 0.3)
  seen '^start B ' 40; b=$?
  ov=$(overlaps)
  verdict c-two-roots '[ "$b" -eq 0 ] && [ "$ov" -eq 0 ]' "B started: $([ $b -eq 0 ] && echo yes || echo no); overlaps: $ov"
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
  log=$(cut -f4 "$C/root/heavy-log.tsv" 2>/dev/null | tail -1)
  # The log line keeps its format: label, start, end, status, note (five tab-separated fields).
  fmt=$(awk -F'\t' 'NF != 5 || $2 !~ /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}[+-][0-9]{4}$/ || $3 !~ /^[0-9]{4}-[0-9]{2}-[0-9]{2}T/ { bad++ } END { print bad + 0 }' "$C/root/heavy-log.tsv" 2>/dev/null)
  verdict exit-status '[ "$ea" = 7 ] && [ "$log" = 7 ] && [ "$fmt" = 0 ]' "wrapper exit $ea; logged status $log; malformed log lines: $fmt"
}
signal_case() { # <case> <signal> <expected exit>
  want="$3"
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
  verdict battery '[ "$early" -eq 0 ] && [ "$said" -gt 0 ] && [ "$s" -eq 0 ]' "started on battery: $early; said why: $said; started on mains: $([ $s -eq 0 ] && echo yes || echo no)"
}
case_hook_refused() {
  # The `id` shim names a user that does not exist: if the refusal were missing, the script would stop
  # at the home lookup (exit 70) and could never reach the real lock.
  env -u VG_HEAVY_SELFTEST VG_HEAVY_LOCK_ROOT="$C/root" VG_PACKS="$C/root" PATH="$C/idshim:$C/shim:$PATH" \
    /bin/sh "$SUT" "selftest $C R1" $(job R1 0) > "$C/R1.out" 2>&1
  e1=$?
  env -u VG_HEAVY_LOCK_ROOT VG_HEAVY_SELFTEST=1 VG_PACKS="$C/root" PATH="$C/idshim:$C/shim:$PATH" \
    /bin/sh "$SUT" "selftest $C R2" $(job R2 0) > "$C/R2.out" 2>&1
  e2=$?
  ran=$(grep -c '^start R' "$C/journal" || true)
  verdict hook-refused '[ "$e1" = 64 ] && [ "$e2" = 64 ] && [ "$ran" -eq 0 ]' "root without flag: exit $e1; flag without root: exit $e2; commands run: $ran"
}

ALL="a-wrapper-killed b-detach-exit b-shell-orphan b-detach-term time-limit d-ps-empty d-ps-fail d-lstart-locale c-two-roots fifo exit-status signal-term signal-int battery hook-refused"
SEL="${*:-$ALL}"
began=$(date +%s)
echo "script under test: $SUT"
echo "isolated root: $T"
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
    signal-term) signal_case signal-term TERM 143 ;;
    signal-int) signal_case signal-int INT 130 ;;
    battery) case_battery ;;
    hook-refused) case_hook_refused ;;
    *) record "$k" FAIL "unknown case" ;;
  esac
  cleanup_case
done
# Isolation check: nothing labelled with this run's temporary directory may exist in the real root.
leak=0
if [ -f "$REAL_ROOT/heavy-log.tsv" ] && grep -qF "selftest $T/" "$REAL_ROOT/heavy-log.tsv"; then leak=$((leak + 1)); fi
for f in "$REAL_ROOT"/.heavy-queue/*; do
  [ -f "$f" ] && sed -n 3p "$f" 2>/dev/null | grep -qF "selftest $T/" && leak=$((leak + 1))
done
if [ -f "$REAL_ROOT/.heavy-lock/label" ] && grep -qF "selftest $T/" "$REAL_ROOT/.heavy-lock/label"; then leak=$((leak + 1)); fi
if [ "$leak" -eq 0 ]; then record isolation PASS "no log line, ticket or lock labelled 'selftest $T/' in $REAL_ROOT"
else record isolation FAIL "$leak trace(s) of this run in the real root $REAL_ROOT"; fi
pass=$(printf '%s' "$RESULTS" | grep -c '	PASS	' || true)
fail=$(printf '%s' "$RESULTS" | grep -c '	FAIL	' || true)
echo "total: $((pass + fail)) cases, $pass passed, $fail failed, $(( $(date +%s) - began )) s"
if [ "${HL_KEEP:-}" != 1 ]; then rm -rf "$T"; else echo "kept: $T"; fi
[ "$fail" -eq 0 ]
