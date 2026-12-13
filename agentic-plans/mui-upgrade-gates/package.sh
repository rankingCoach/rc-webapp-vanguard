#!/usr/bin/env bash
# Canonical release gate: source specs, standalone knob replay, isolated fixtures, and packed-output scripts.
# A gated declaration or runtime failure makes the fixture exit nonzero. Measurements run separately. The checks
# below run regardless of the fixture status and preserve that status when they pass.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
export PACKAGE_FIXTURE_OUT="${PACKAGE_FIXTURE_OUT:-$(mktemp -d /tmp/vanguard-package-gate.XXXXXX)}"
export VG_NO_FALLBACK_PRELOAD=1
workers="${VG_PACKAGE_GATE_WORKERS:-3}"
case "$workers" in
  1|2|3|4) ;;
  *) echo "VG_PACKAGE_GATE_WORKERS must be 1, 2, 3, or 4" >&2; exit 2 ;;
esac
mkdir -p "$PACKAGE_FIXTURE_OUT"
PACKAGE_FIXTURE_OUT="$(cd "$PACKAGE_FIXTURE_OUT" && pwd)"
cd "$ROOT"
node node_modules/vitest/vitest.mjs run --project spec --maxWorkers="$workers" 2>&1 | tee "$PACKAGE_FIXTURE_OUT/source-spec.log"
node node_modules/vitest/vitest.mjs run --project knob-sweep --maxWorkers=2 --no-file-parallelism 2>&1 | tee "$PACKAGE_FIXTURE_OUT/knob-sweep.log"
fixture=0
bash "$HERE/package-fixture/run.sh" "$@" || fixture=$?
VG_PACKAGE_EXPORTS_ROOT="$PACKAGE_FIXTURE_OUT/default-declared/node_modules/@rankingcoach/vanguard" \
  node node_modules/vitest/vitest.mjs run --project scripts --maxWorkers=1 --no-file-parallelism 2>&1 | tee "$PACKAGE_FIXTURE_OUT/source-scripts.log"
python3 "$HERE/package-counts.py" "$PACKAGE_FIXTURE_OUT"
# Track 2: llms.txt, the skill and one docs page per value export ship in the tarball.
if [ -n "${PACKAGE_FIXTURE_TGZ:-}" ]; then
  node "$ROOT/scripts/check-package-contents.mjs" "$PACKAGE_FIXTURE_TGZ"
else
  node "$ROOT/scripts/check-package-contents.mjs" "$PACKAGE_FIXTURE_OUT"/pack/*.tgz
fi
# Plan §36.5: exactly the allow-listed spec files preload MUI fallback routes (with a green full spec run = audit).
node "$HERE/../../scripts/check-fallback-audit.mjs"
# WordPress output integrity: every import() / static chunk import of dist-wordpress/index.js exists after cleanup.
node "$HERE/../../scripts/check-wordpress-dynamic-imports.mjs" "$HERE/../../dist-wordpress"
# MUI removal (owner decision 2026-11-29): zero exports with @mui/* in their eager graph, and zero MUI/emotion code in
# the runtime files of the built dist/ + dist-wordpress/ AND of the packed tarball. Any hit fails the gate.
node "$HERE/../../scripts/check-eager-mui.mjs" > "$PACKAGE_FIXTURE_OUT/eager-mui.txt"
node "$HERE/../../scripts/check-eager-mui.mjs" --wordpress-table > "$PACKAGE_FIXTURE_OUT/eager-mui-wordpress.txt"
head -1 "$PACKAGE_FIXTURE_OUT/eager-mui.txt"
mui_out=0
node "$HERE/../../scripts/check-eager-mui.mjs" --assert-zero > /dev/null || mui_out=1
node "$HERE/../../scripts/check-no-mui-runtime.mjs" "$ROOT" | tee "$PACKAGE_FIXTURE_OUT/no-mui-runtime.txt" || mui_out=1
packed="${PACKAGE_FIXTURE_TGZ:-$(ls "$PACKAGE_FIXTURE_OUT"/pack/*.tgz | head -1)}"
unpacked="$(mktemp -d "$PACKAGE_FIXTURE_OUT/no-mui-pack.XXXXXX")"
tar xzf "$packed" -C "$unpacked"
node "$HERE/../../scripts/check-no-mui-runtime.mjs" "$unpacked/package" | tee "$PACKAGE_FIXTURE_OUT/no-mui-runtime-pack.txt" || mui_out=1
# Redux removal (owner priority 2026-11-29, Option A): no Redux package imported by the .js or .d.ts of dist/ and
# dist-wordpress/, built and packed, and none in dependencies/peerDependencies.
node "$HERE/../../scripts/check-no-redux-runtime.mjs" "$ROOT" | tee "$PACKAGE_FIXTURE_OUT/no-redux-runtime.txt" || mui_out=1
node "$HERE/../../scripts/check-no-redux-runtime.mjs" "$unpacked/package" | tee "$PACKAGE_FIXTURE_OUT/no-redux-runtime-pack.txt" || mui_out=1
# moment removal (owner 2026-12-04, date-fns only): no moment package imported, referenced or bundled by dist/ and
# dist-wordpress/ (built and packed), none declared, and none installed in the package-fixture consumers (transitive).
node "$HERE/../../scripts/check-no-moment-runtime.mjs" "$ROOT" | tee "$PACKAGE_FIXTURE_OUT/no-moment-runtime.txt" || mui_out=1
node "$HERE/../../scripts/check-no-moment-runtime.mjs" "$unpacked/package" | tee "$PACKAGE_FIXTURE_OUT/no-moment-runtime-pack.txt" || mui_out=1
node "$HERE/../../scripts/check-no-moment-runtime.mjs" --installed "$PACKAGE_FIXTURE_OUT"/{default,wp}-{declared,mui} | tee "$PACKAGE_FIXTURE_OUT/no-moment-installed.txt" || mui_out=1
if [ "$mui_out" -ne 0 ]; then echo "MUI-out / Redux-out / moment-out gate FAILED (eager-mui --assert-zero, no-mui-runtime, no-redux-runtime or no-moment-runtime)" >&2; [ "$fixture" -ne 0 ] || fixture=1; fi
# Consumer prop-type contract (watchdog 2026-11-29): packed default-entry d.ts vs the frozen .472 baseline; no exported
# component's props may narrow or gain a non-string index signature (owner-ordered changes are allow-listed).
if ! node "$HERE/../../scripts/check-exported-prop-types.mjs" "$unpacked/package/dist/types/index.d.ts" | tee "$PACKAGE_FIXTURE_OUT/exported-prop-types.txt"; then
  echo "Exported prop-type gate FAILED (scripts/check-exported-prop-types.mjs)" >&2; [ "$fixture" -ne 0 ] || fixture=1
fi
# Declaration completeness (watchdog 2026-12-06, B's TS4023): vite-plugin-dts drops a module's .d.ts on a TS error
# and the build exits 0. Fail on any `error TS` in the build output (npm pack: stdout in pack.json, stderr in
# pack-lifecycle.log) and on any source module without its .d.ts / dangling .d.ts import in the packed types.
decl_logs=()
for f in "$PACKAGE_FIXTURE_OUT/pack.json" "$PACKAGE_FIXTURE_OUT/pack-lifecycle.log"; do [ -f "$f" ] && decl_logs+=(--log "$f"); done
[ ${#decl_logs[@]} -gt 0 ] || echo "declarations: no build log (PACKAGE_FIXTURE_TGZ given); checking the packed types only"
if ! node "$HERE/../../scripts/check-declarations.mjs" "$unpacked/package" ${decl_logs[@]+"${decl_logs[@]}"} | tee "$PACKAGE_FIXTURE_OUT/declarations.txt"; then
  echo "Declaration gate FAILED (scripts/check-declarations.mjs)" >&2; [ "$fixture" -ne 0 ] || fixture=1
fi
# CSS cascade order (watchdog 2026-12-04): packed dist/ and dist-wordpress/ vanguard.css keep the baseline rule order
# (entry export order drives it; 6d1ba080 broke it). Allow-list: baseline/css-order-allow.json (final7's set).
if ! node "$HERE/../../scripts/check-css-order.mjs" "$unpacked/package" | tee "$PACKAGE_FIXTURE_OUT/css-order.txt"; then
  echo "CSS order gate FAILED (scripts/check-css-order.mjs)" >&2; [ "$fixture" -ne 0 ] || fixture=1
fi
exit "$fixture"
