READY FOR GATE RUNS (part A): no

Blocking items by review number — 2d-a **11, 15** and 2c **2, 4, 17, 22, 23, 24, 32, 33, 37**, plus both additions in **0a14cf55**. Points 2, 4 and 17 share a retry defect.

## Test gate · [test-report-diff.mjs](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/test-report-diff.mjs) · 115/115 passed

Checked the calls in [side.sh](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/side.sh:829) lines 829–909 and [compare-sides.mjs](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/compare-sides.mjs:546) lines 546–588.

| Point | Status | Evidence | New fail-open path in the repair lines |
|---|---|---|---|
| 4 | closed with a stated known limit | 839–865, 985–1013, 1755–59 reject filters, modified probes and unmarked skips. Line 128 limits detection when “files also carry a skip marker”. | none |
| 5 | closed with a stated known limit | 705–714, 780, 1165–76, 1249–74, 1706–07, 1752 bind runners and recheck each kind. Lines 112–116 say other files “are bound by the lock and versions only” and the manifest “is written after the run”. | none |
| 6 | closed | 353–358, 422–423, 527–530. Blank members invalidate failures and the 310-character prefix case goes red. | none |
| 12 | closed | 635–665. Existing names refused, complete partial linked exclusively. Racing writer test preserved its bytes. | none |
| 13 | closed with a stated known limit | 1193–94, 1443–45 reject repeated IDs or report hashes. Lines 117–119 say “the raw reports and outputs of the alone runs are not kept”. | none |
| 14 | closed with a stated known limit | 424–428, 459–460. Duplicate describes fail closed. Lines 122–127 say “Such a valid report is refused”. | none |
| Signal | closed | 1051–63, 1087–1105. SIGTERM fixture left no runner, detached helper or scratch. | none |

## Perf · [checks.mjs](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/perf/scenarios/checks.mjs), [mount.perf.jsx](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/perf/scenarios/mount.perf.jsx), [run.mjs](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/perf/run.mjs), [core.mjs](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/perf/core.mjs) · 192/192 passed

| Point | Status | Evidence | New fail-open path in the repair lines |
|---|---|---|---|
| 15 | not closed | checks 44–52, 70–103, mount 65–77. In jsdom put `<svg><path d="M0 1Z"/></svg>` in 300 icon slots, cycling x through 0–29. Zero drawn segments. `glyphsDrawn` returned true and `glyphChecks` returned `[]`. | none, the original empty-glyph shortcut survives with Z |
| 16 | closed with a stated known limit | run 479–494, 510–512, 548–563, 655–659 verify copies and final install, hash the parsed buffer. Lines 19–21 say “Playwright's metadata” and “a file replaced and restored between those two checks is not seen”. | none |
| 17 | closed with a stated known limit | core 409–430, 457–475, 501–502 reject the two-day edit and missing receipt. Run 17–18 says replay “does not open or validate the referenced A/A file”. | none |
| 27 | closed | core 250–264, run 734–737, 794–795. Passing A/A exits 8, replay 3, successful single run 7, passing C/K 0. | none |

## Lock · [with-heavy-lock.next.sh](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/with-heavy-lock.next.sh) · 9/9 selected checks passed

| Point | Status | Evidence | New fail-open path in the repair lines |
|---|---|---|---|
| 1 | closed with a stated known limit | Header 68–74 truthfully states “the sleep survives the run and the next run starts beside it” for the specified Node detach. | none |
| 2 | closed with a stated known limit | 208–223, 236–249, 290–305. Reader, argument observer and recycled group survived. Lines 77–79 disclose “a reuse of that pid in between”. | none |
| 3 | closed | 184, 326–352, 492–528. Time-zone and suspended-recoverer fixtures both recorded zero overlaps and no TERM to the live holder. | none |
| 11 | not closed | Timeout returned 124 and log failure 74. In a scratch copy of `f11-lsof-fails`, change only the shim to emit real fd 8 control rows then exit 2. Result `B started: yes; overlaps: 1`. The sleeper retained fd 9. | 268–273 discard the exit status if the control row exists. Parent of e85a6d28 lines 217–219 refused status above 1. |
| 25 | closed with a stated known limit | [heavy-lock.selftest.sh](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/_selftest/heavy-lock.selftest.sh:16) 16–18 says “reads (never writes) the real root”. Used `--real-root` with a fake root. Lines 79–100, 159–172, 223–228 validate first, isolate and restrict cleanup. | none |

## Pixels · [pixel-sweep.mjs](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/pixel-sweep.mjs) · 158/158 passed

Additional fixtures used the tool’s own synthetic control and candidate helpers at 1833–1895.

| Point | Status | Evidence | New fail-open path in the repair lines |
|---|---|---|---|
| 1 | closed | 1172–1190, 1688–89 compare all candidate parts by receipt, tree and recipe. | none |
| 2 | not closed | 1640–45, 1663, 1752–58. On frozen `broken@S1`, a parallel tool error then three matching retries gave `PASS load-sensitive`. A tool error on control pass 1 followed by clean retries also froze successfully. | 1359, 1503–06 omit control screen errors. The previous freeze rejected mixed validity. |
| 3 | closed | 1542–49, 1665–72 require whole observed tuples. Empty, partial and recombined arrays failed. | none |
| 4 | not closed | 1438–44. On an unfinished candidate with no retries, clear flags and set `remeasured=false`. `verify` returned 0. Separately, removing candidate attempt 3 on a one-worker run gave `PASS` with `not-remeasured`. | 1743–54 select the passing one-worker screen before the missing or failing retry. Previously a failing attempt won. |
| 13 | closed with a stated known limit | 695–704, 978–983, 1011–12, 1024–25, 1695–99. Header 15 says a receipt “cannot prove the output was built from the archive”. Worker case below. | none in b3f5a5bc |
| 14 | closed | 319, 877–888, 901–908, 1193–1210, 1240–56 reject story overrides, redirects, undeclared masks and incomplete story/setup lists. | none |
| 15 | closed with a stated known limit | 389–417, 856–862, 1172–90, 1281–86, 1729–31 check hooks, inputs, origins and retry recipe. Header 16 says “bare package imports and undeclared runtime reads are not seen”. | none |
| 16 | closed | 1479, 1536–41, 1557–75, 1595–1614 require explicit approval mode, exact files, attempt binding and rederived exemptions. | none |
| 17 | not closed | 1642–61 detect the change. On one worker change one pixel of frozen `broken@S1` only in candidate retry 2. Result `PASS invalid-frozen` with `frozen-invalid-image-changed` in retry 2. | Same branch as 4 at 1753–54. |
| 22 | not closed | 347–359, 813–824 fix prefix and late requests. At 696, 841, serve worker fonts `/font?w=400` then `/font?w=700`. Change only the first body with unchanged visible pixels and face names. Only the second hash survives. | The old full-URL map retained both hashes. Keying by pathname silently loses the first. |
| 31 | closed | 919–934 require the original document nonce and a DOM mutation. A plain link reload fails. | none |
| 32 | not closed | 549–559 fix the pause case. After a rejected teardown, a browser-close rejection at 1300 skips the failure marker at 1301. A failed marker write is also swallowed. Completed attempts remain readable at 1042 despite failed cleanup. | none, residual publication gap |
| 36 | closed | 791–798, 1077–80, 1404–06, 1677. Deleted and replaced panels refused, unequal sizes produced a padded panel. | none |
| 37 | not closed | 599–600, 614–619. Put the two-frame fixture at 2187 in a pseudo-element background as `data:image/gif;charset=binary;base64,…`. Decoded bytes classified as GIF, yet `freezeAnimated` returned `{frozen:0,failed:[],css:[]}`. | The same parameterized URL in an img also skips freezing. The previous img regex matched the GIF prefix. |
| 38 | closed | 1629–34, 1771, 1798. Diagnostic success says DIAGNOSTIC, gate false, exit 3. | none |
| 0a14cf55 worker | not closed | 642–650, 701–704, 825–843. Two calls on one side and worker URL with current then stale script bytes returned `[]` twice, one fetch. Fresh contexts can load a stale second script while entry files and disk stay unchanged. | A non-tree 200 from that worker is accepted by method/path. b3f5a5bc line 676 refused it. |
| 0a14cf55 screen | not closed | 1133, 1275, 1713–16. Split 106 IDs into two parallel parts. Three transient pixel changes per part plus two frozen invalids gave 5 and 3 flags. Clean retries yielded `PASS`, six load-sensitive. | b3f5a5bc line 1661 rejected 8/106 in aggregate. The new broad-screen check runs per part only. |

## Vanguard · [probe](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/vanguard-pixel-probe.mjs), [generator](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/vanguard-captures.mjs), [data](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/vanguard-at-rest.data.mjs) · 87/87 passed

| Point | Status | Evidence | New fail-open path in the repair lines |
|---|---|---|---|
| 23 | not closed | Probe 595–605, 769–772. Add `--s100:#eeeeee` to the story sheet in the [hostless fixture](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/_selftest/vanguard-probe.selftest.mjs:320). Got `ambiguous:3, stockOnly:0, winner:unconfirmed`, no problems. [Plan §4](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/02-performance-harness-and-budgets.md:151) excludes unconfirmed themes. | none, the hostless exception still accepts zero evidence |
| 24 | not closed | Probe 458–461, 512–518. A box with only `url(data:image/png;base64,AAAA)` returned `box`. A borderless iframe containing only a blank canvas returned `iframe`. Both had no problems. A nonuniform surround avoids the uniform check. Busy and error fixtures passed. | none |
| 33 | not closed | Probe 159–173, 184–193, 288–297. Reverse ten rules `.c0` through `.c9` and change every `color:var(--Brand)` to `color:var(--brand)`. jsdom matcher returned 10/10 against 1/10 before. CSS variable names are case-sensitive. | Lowercasing values plus unordered matching accepts this changed prefix above the 90% threshold. |
| 14 | closed | Generator 70–98, 105–121 marks selections partial and verifies canonical bytes across all five setups. | none |
| 15 | closed | Generator 87–98, probe 222–226, 666–672 bind reviewed data and the side’s CSS. | none |
| 30 | closed | Generator 125–148 resolves parents, rejects colliding or existing names and creates both outputs exclusively. | none |

## Outside the list

None.

## Out of scope, noticed

None.

## Not checked

No builds, browser runs, application suites, live lock or part B review. Worker, animation and DOM reproductions used helpers or mocks. The lock self-test printed three `setpgid` warnings during the passing run. Both repositories stayed read-only.
