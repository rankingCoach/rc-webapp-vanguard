READY FOR GATE RUNS (part B1): no — 2d-a 7, 8, 9, 10, 21, 23 and narrow A pixels 2, 22. The 5% rule also differs from the requested count.

[B1 report](/Users/radu/Projects/vanguard-packs/reviews/m0-narrow-b1-codex.md) · C = control, K = candidate. Line numbers refer to the requested revisions. I used the committed [side](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/side.sh:765) and [comparison](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/compare-sides.mjs:443) callers. Fixtures generated inputs in a private temporary directory. No repository edits.

## Build, entry and theme

[M](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/build-manifest.mjs) manifest 28/28 · [V](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/vite.stats.config.ts) collector · [B](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/build-all.sh) build-all · [D](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/bundle-diff.mjs) bundle 34/34 · [U](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/dup-check.mjs) duplicates 32/32 · [E](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/entry-closure-check.mjs) entry 70/70 · [T](/Users/radu/Projects/rc-webapp/scripts/vanguard-base/theme-build-capture.sh) theme

| 2d-a | Status | Lines and evidence | New fail-open path |
|---|---|---|---|
| 7 | not closed | M 98–149, 314–320, D 141–192, 442–490. The single-target switch fails correctly. In B3, reverse the two branches of `flag ? import("./index-abcdefgh.js") : import("./index-ijklmnop.js")` and their Rollup order. Running `show(true)` returned 1 on C and 2 on K. Both digests began `3d43ecde34af`. Nine-build `--require-identical` returned 0, no changes. | None new. Previously both hashes vanished. Now the set of targets survives, but their positions still disappear. Both edges are dynamic. |
| 8 | not closed | U 169–193, 264–269, 323–333, 370–379, 444–490. Same incomplete map on both sides fails, as do an extra inlined version and wrong archive bytes. With the same map missing Button, only C bundles Button. C records unresolved B1, exit 1. K drops Button and `--check` returns 0, `gate: pass`. Committed comparison 646–662 uses that verdict. | None new. Both versions test K’s unresolved list only. |
| 9 | not closed | E 128–141, 239–271, 319–403, 425–466. Matching invariant failures, lazy writers and missing Tweet stubs fail. Set `key=Symbol.for("@rankingcoach/vanguard/capabilities")`, then `const cache={}; cache[key]=globalThis[key]; export const compat=()=>cache[key]` in the package and eager chunk. Both sides report a writer for E1–E3. `--require-registration --check` exits 0 with matching B6–B9 failures. The assignment executes on a private object. | None new. Previously the symbol sufficed. The new expression accepts any receiver. |
| 10 | not closed | V 75–93, 165–175, B 415–425, 445–478, [Vite CLI](/Users/radu/Projects/rc-webapp/html/react/node_modules/vite/dist/node/cli.js:628) 628–642. B6 with `output: [{format:"es"}]` throws the wrapper’s own “an output array is not supported” before guarded hooks. Exercised the extracted throw, CLI error format and log predicate. Predicate exit 0. With one rewrite, exit 1 and this header on both sides, E 421–453 accepted the matching signatures, exit 0. | None new. The former fallback was broader. The required Vite header also covers wrapper setup errors. |
| 18 | closed | V 96–161, M 199–214, 272–311, U 118–145. Missing emitted chunks, unequal module IDs, dangling parts, unproven discards and collector errors refused. Proven zero-byte discard accepted. | None. |
| 19 | closed | D 210–249, 280–328, 334–390, 452–466, E 177–230, 459–464, 579–588. Missing folder, changed bytes, wrong build ID, missing assets/maps and broken single-quoted links refused. Extra entry and changed E4/E10 files fail. | None. Digest collision covered in 7. |
| 21 | not closed | B 54–76, 284–349, T 165, 319–323, D 518–546, U 204–227, E 494–557, M 410–431. Empty checks and baseline aliases refused. Direct CLI `--out` equal to E’s build inventory or U’s archive files manifest deleted that input, then exited 2. M with `--out <build>/index.html` replaced the HTML with JSON, exit 0. | New evidence loss on refusal. E 505, U 227 and M 418 unlink before reading. Previously they wrote after reading. The committed callers use separate outputs. |
| 22 | closed | T 79–103, 254–276, 437–465, 474–509. Read cases for grep exit 2, Sass error, copy race, deleted/changed twig and extra file. Scan errors fail and hashes come from retained copies. | None. |
| 23 | not closed | T 165, 277–296, 345–400, 411–420, 467–472. TERM is deferred. Kill a run named `.test` after moving a legacy CSS file without a source. The next run skips its journal, so the file stays in aside. Tested the exact Bash glob with `.test` and `show` journals. Only `show` was returned. A dot-prefixed loop has the same result. | None new. Previously there was no recovery. The new scan misses accepted hidden names. |
| 24 | closed | M 608–610, E 967–978. Through a symlinked directory both self-tests ran in full. Entry without arguments returned 2. | None. |
| 26 | closed | B 89–108, 290, 383, T 146–163, 297–304, 324–330. Both require a successful nonempty process listing before searching. Read the failed-query, empty-list and PhpStorm cases. | None. |
| 27 | closed | D 507–518, 539–546, 578–585. Next report returned 4 with no verdict. A Rollup baseline for Next returned 2. | None. |

## Lock and pixels

[Lock](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/with-heavy-lock.next.sh:265) · [isolated case](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/_selftest/heavy-lock.selftest.sh:535) · [P](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/pixel-sweep.mjs) pixels 178/178 · [README](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/pixel-sweep.README.md:96) · [plan](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/02-performance-harness-and-budgets.md:209) §4

**Can different captures pass? Yes, through point 2.** I found no false pass caused specifically by shortening identical-invalid confirmations. The control tool-error path can still freeze a difference that the README requires it to reject.

| Point | Status | Lines and evidence | New fail-open path |
|---|---|---|---|
| Lock 11 | closed | 265–276, 388, 502–504. Real fd 8 rows plus status 2 returned unknown before parsing. Isolated `f11-lsof-status` with fake account root passed, B started, zero overlaps. | None. Previously the status was discarded. |
| P 2 | not closed | 1424–1427, 1581–1587, 1616–1622, 1865–1876, README 140–147. C screen pass 1 had `pending-reads`. Five retries showed white at (1,1), pass 2 retry 2 showed red. `freeze --first-approval` exited 0 with a one-pixel mask. K showed green there throughout. `verify` and `compare` exited 0, `PASS excluded-only`. With six equal retries, comparison counted the same C error as both a tool failure and load-sensitive. | None new. The repair counts the error but retains the old unstable-pixel mask when retries disagree. |
| P 4 | closed | 1089–1096, 1166–1173, 1191–1203, 1504–1522, 1833–1847. Unfinished K returned 1 from verify and compare. Missing retry 3 failed the self-test fixture. | None. |
| P 17 | closed | 1724–1744, 1833–1851. One-worker K screen matched within frozen motion. One extra pixel outside it only in retry 2 gave `FAIL frozen-invalid-image-changed`. | None. |
| P 22 | not closed | 655–656, 685–700, 845. Changing only `?w=400` now fails. Fed the request handlers two approved origins, a.example then b.example, both serving `/brand.woff2`. Changed only A’s body with equal pixels and face names. Only B’s hash survived. Compare returned 0, `same-bytes`. | None new. The former pathname key and new path-plus-query key both omit origin. |
| 0a14cf55 screen | closed | 1310–1314, 1323–1349, 1458–1462. Three disagreements in each of two 53-ID control parts refused at merge. Six transient K changes passed after all retries. Six persistent ones failed with six rows. | None. Broad K screens now receive full retries. |
| Confirmation and attempts | closed | 1116–1127, 1146–1173, 1364–1369, 1400–1427, 1800–1851. Matching invalid took zero extra looks at one worker and one in parallel. A changed confirmation escalated to six looks and failed. A changed C retry gave `control-drifted`. Mixed tool classes never confirmed. | None found in the shortened path. |
| 5% count | not closed | 1119, 1146–1148, 1311–1314, 1458–1460, 2374. Six identical `pending-reads` records in both 106-ID passes gave zero pair differences but `ruleCount=6`, void, verify 1. This is a false refusal under the requested disagreement-only rule. README 99–104 and the self-test explicitly count `invalid:tool`. | None. Previously all invalids counted. |

**Parallel controls.** Eight plus eight and eight plus four workers merged and froze successfully. With one confirmation and three full retries per pass, merged attempt sizes were `106/4/3/3` and `106/3/3/3`. Mixing eight and one was refused as documented at README 412–414.

| Known limit | Truthfulness |
|---|---|
| 10 | Inaccurate. README 56–59 says “before it closes the browser”. P 1354–1356 and 1390–1391 await close first. Rejection skips the marker. |
| 11 | Accurate. README 60–65 says “a data URL with a parameter before `;base64` … is not decoded”. P 600–619 skips it for images and CSS. |
| 12 | Partly accurate. README 66–69 says “once per side and URL”. P 643–650 caches completed fetches. Two simultaneous first calls fetched twice. Later calls reuse the cache. |

## Outside the list

None.

## Out of scope, noticed

None.

## Not checked

No builds, application suites, browsers, Storybook, live lock or theme execution. Pixel capture and retry inputs were synthetic. Merge, freeze, verify and compare used the real CLI. Point 10 used extracted logic without running Vite. Point 23 tested journal discovery only.
