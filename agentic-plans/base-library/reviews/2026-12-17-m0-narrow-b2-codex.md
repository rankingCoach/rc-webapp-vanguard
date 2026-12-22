READY FOR GATE RUNS (part B2): no — blockers 2c.20, 2c.21, 2a.4, 2c.23, 3c, 3e, 3f.

**Two independent refusals block the archive loop.** Candidate verification drops `--against`. Even if that step succeeds, comparison rejects both archives’ inlined-module maps. I found no real command sequence producing a green overall verdict with bad pixels. I did reproduce incorrect acceptance by the inventory checker and the probe.

[Report](/Users/radu/Projects/vanguard-packs/reviews/m0-narrow-b2-codex.md) · rc-webapp scripts at `5c07895fc91`. No in-scope working-tree changes. Line keys below refer to [S](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/side.sh), [C](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/compare-sides.mjs), [L](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/story-captures.mjs), [B](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/static-build.mjs), [P](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/pixel-probe.mjs), [T](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/busy-at-rest.mjs), [D](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/busy-at-rest.data.mjs), [H](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/pixel-part.sh), [V](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/static-serve.mjs), [I](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/run-isolated.mjs), [plan](/Users/radu/Projects/rc-webapp/plans/2026-12-14-vanguard-base-library-integration.md) and [contract](/Users/radu/Projects/rc-webapp-vanguard/agentic-plans/base-library/tools/pixel-sweep.README.md). Fixtures used temporary copies and stand-ins. “No” means no new fail-open path found.

| Point | Status | Lines and result | New fail-open |
|---|---|---|---|
| 2c.7 | closed | S433–447,830–885, C191–192,539–549. Invocation and row IDs must match, B1–B9 in order. Exit 137 invalidates even a nonempty diagnostic list. | No |
| 2c.8 | closed | S321–338,380–388,625–655,1200–1205, C238–277. Immutable checks precede marker removal. Completion binds the final document. Changed options returned 2 in the resume fixture. | No |
| 2c.18 | closed | C182–214,243–278,315–320,406–429. Comparator owns steps and per-step files, checks roles, options, manifests, loop, environment and harness. | No. Refusal in 2c.20 |
| 2c.19 | closed with a stated known limit | S277–281,301–309,458–470,589–598,786–815,1171–1180, C160–168,289–299,361–368,747–754. Live Vanguard and snapshot trees hashed. S94–96 limits coverage to “the lockfile, npm's install record and @rankingcoach/vanguard, not every other package file in node_modules”. | No |
| 2c.20 | **not closed** | S754–760,1121–1133, C261–269, plan 698–715. Run archive C1 then K1 in one checkout with maps beside the packs. Both fixture sides completed. `compare-sides.mjs C1 K1 --mode m0` exited 2 before dispatch, twice reporting `dup: evidence …/inlined-modules.json lies outside the side's own folders`. Lock copies survived. | No. C265 rejects S1132 |
| 2c.21 | **not closed** | S699–701,1043–1069,1078–1087,1165–1169. Repeat completed C1 with `--redo captures`. Fixture printed `[captures] passed exit 0`, started zero parts and kept the merge. The merge input still records names only. Candidate failure in 3f. | S1044 reuses all parts on explicit redo. No false BL-G7 green demonstrated |
| 2c.26, wrapper only | closed | S894–907,914–928,935–958, C315–320,570–596. Fresh report paths, counted attempt window, manifest exit and output checks, explicit checkout for reruns. | No |
| 2c.28 | closed | C333–355,496–536. Unique physical match on each side, map resolved to its chunk, Vite header, matching diagnostic, exit and supplied signatures. | No |
| 2c.29 | closed | C392–405,435–453,735–740. Earlier publications moved before side loading, fresh work directory, verdict renamed last. | No |
| 2c.34, wrapper only | closed | C95–105,568–626,720–726,773–786. Parity, agreeing handoff, red on unexpected reruns or fixed failures, uncut cases and chunk deltas. | No |
| 2a.4 | **not closed** | L180–197,370–377,450–463,604–617, plan 591–595. Generate a fresh receipt for a five-story fixture whose index omits only the reviewed `!test` EndlessLoop. Keep the four-test report unchanged. Generation and verification both exited 0, `canonical full list of 12 captures` instead of 15, `isolated: []`. | L191–196 checks only present stories. Both indexes can omit the same three required captures |
| 2a.5 | closed | B171–231,267–306,359–373,470–496, P109–132, L505–529. Computed SRI, verified install, fresh rebuild, kept tree, paired receipts and attempt windows. | No |
| 2a.10 | closed | L277–299, T25–49, D1–24, P223–263,526–530,606–638. Account Logs S1 mock accepted exact requests, rejected a suffix, duplicate and extra spinner. All four F4 pending-plus-never-settled stories are absent from the exemption table. | No |
| 2a.11 | closed | T25–34, P373–382,435–472,600–625. Visible animated skeletons counted, static shimmers excluded, root and portal content checked. | No |
| 2a.20 | closed | T57–65, L450–463, S1047–1058, I51–90,99–131. Indexed EndlessLoop gets its own part, group deadline and record. Fixture ran the isolated part separately. Missing index entry covered by 2a.4. | No |
| 2a.21, list only | closed | L562–569,681–686,700–710. Output guards run before writing parts, list and binding. | No |
| 2a.22 | closed | T10–26, L284–286, P470–474. A progressbar with `aria-valuenow` misses the indeterminate selector. | No |
| 2c.23 | **not closed** | P336–363,479,549–595, plan 635. Applied sheet, setup and literal-token checks exist. The 3e fixture accepted a losing mandatory Strato token. | P582–594 extends the relaxed rule to story writes |
| 2c.24 | closed with a stated known limit | P373–433,449–473,601–602,624–625. Checks white canvas, readable empty frame, failed background, ancestor opacity and explicit error tags. P424 says “a cross-origin or sandboxed frame cannot be read and counts”. | No |
| 3a | closed | C300–314,411–417,632–657,726, contract 161–179,321–331. No false green reproduced. Admission checks parts and hashes. Comparison requires exit 0, gate true and PASS. See 2a.4 and 3e for upstream acceptance errors. | No additional path |
| 3b | closed | S248–265,627–632, H94, C411–417,638, contract 315–319. Candidate pins control, run, list and frozen digests. Comparison passes the recorded digest to `--expect-lists`. | No |
| 3c | **not closed** | S1042–1067. Return 124 on p02 after logging progress, then resume C1. Fixture kept p01 and ran p02 plus the isolated part. The original p02 log went from `partial progress before timeout` to empty, with no saved copy. S1046 saves the run and record, S1051 truncates the log. | No mixed-attempt pass found. Evidence lost |
| 3d | closed | H44–100, V67–101,105–128, B359–373. Receipts precede startup, each server must signal readiness, occupied ports are refused, cleanup and parent checks stop servers. No stale-server reuse found. | No |
| 3e | **not closed** | P211–215,574–597,641–654, plan 635. S3 mock, both attributes written by the story, 39/40 literals match, sheet `--p500: #005ea8`, computed `#badbad`. Actual `problems: []`. Preview writer produced three theme errors. Equal bad values on both sides give equal identities. | P582,589–594 checks declaration and ten matches without requiring `--p500` itself to win |
| 3f | **not closed** | S1078–1086, L495–499,611–617, contract 441–447,530. Direct candidate verifies had `--against`. The following list check omitted it and invoked verify again for every part. Real list checker with a contract stand-in exited 1, `the pass is void`. Adding `--against` alone returned 0. This also blocks frozen-only differences. Four-worker C1 passed 4 to both ordinary parts and the isolated part and completed with stand-ins. | No. False refusal |

## Outside the list

No additional reproduced wrong verdict or evidence loss.

## Out of scope, noticed

- The permitted [capture-list self-test](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/capture-list-selftest.mjs:565) failed. Its mock lacks `readDesignLanguageWrites`. The pinned-Strato case at 736–738 reported missing tracking.
- After the intended blank refusal, adding `--blank-control` on the same label returned 2 under the unchanged-options rule (S328,625–632, plan 710–711).

## Not checked

No live installs, builds, browser, application suites, real lock, full side suite or physical sleep. Chromium would be needed to confirm actual writer stacks, cascade, visibility, MSW and four-worker timing. I read the [side cases](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/side-compare-selftest.mjs:382) and [DOM cases](/Users/radu/Projects/rc-webapp/html/react/scripts/vanguard-base/pixel-probe-dom-selftest.mjs:75). The orchestrator supplied 87/87 and 38/38 respectively, with 35/38 on the prior probe. I did not re-review the called tools.
