# 09. Fast track: Vanguard usable in three hosts and by agents

**Status: in force since 2026-12-19 (owner direction, README BL-D9). It replaces the order M0 to M7 and the
per-milestone rc-webapp loop of README §5 and §6. Plans 01 to 08 stay as the reference for how a thing is built;
what is built, and how it is proven, is decided here.**

## Why

The owner, in chat on 2026-12-19: the program went in a wrong direction and must close quickly. What he wants:
Vanguard is a library that can be included in several projects (rankingCoach, Dineful) and in the libraries of the
`ddd-framework` (`ddd-admin-ui` and its like), and it works very well with agentic coding.

What went wrong: BL-D8 was applied so strictly that 88 of the 106 work items of plans 03 to 06 were parked, which are
the items the other hosts need, while four days went into a harness that proves by pixels that rankingCoach does not
change. Vanguard's source did not change in that time. The questions put to the owner (blank list, setups, judging
policy) came out of that harness; he does not answer them, the orchestrator decides them (below).

## What "done" means

| # | Deliverable | Done when |
|---|---|---|
| F1 | **The package can be put into any host.** Additive: (a) `'use client'` on the component forwarders (plan 06 §5, items 1 and 2); (b) a layered stylesheet, `style.layered.css`, that sets nothing on the host's root or bare elements; (c) a host theme template: the variables a host sets, with neutral values, and the `light-dark()` note (plan 04 §9, items 1 and 2) | A packed archive; in Dineful a server page renders a Vanguard component (finding F8 gone), and the host pages do not change with the layered sheet loaded (findings F10 and F12 gone) |
| F2 | **Dineful pilot.** One real admin page built with Vanguard controls in Dineful's colours | `next build` passes, the page works in light and dark, no other route changes |
| F3 | **Library proof.** On `ddd-admin-ui` `main-radu`: Vanguard as a peer dependency, one or two primitives drawn with Vanguard beside Tailwind 4 | The library builds, its render fixtures pass, the showcase shows the Vanguard-backed controls. The library is not rewritten |
| F4 | **Agent surface** (plan 07 §1, §2, §3 without the new MCP tools): the generator is the one writer of the skill, `llms.txt`, the component pages and the MCP data; they ship in the package and state nothing stale; `AGENTS.md`; `vanguard link-skills` | A new agent with only the shipped material builds three screens in a fixture: type check and build pass, screenshots looked at by the orchestrator, with two agent families (Claude, Codex) |
| F5 | **rankingCoach is unchanged.** The cheap proof below on the archive that holds F1 and F4; a pixel comparison only where the built bytes differ | The final report: identical bytes, or the differences with their images |

Order: F1 and F4 start together; F2 and F3 start when F1's archive exists; F5 closes. One bounded Codex review per
deliverable (the diff and its checks; blockers are repaired, no second round).

## How rankingCoach is proven unchanged (replaces the loop per milestone)

1. **Archive difference.** The candidate archive against the control archive `2b683654`, file by file: every file is
   identical, new, or changed in a way named beforehand (the directive line of a forwarder, `package.json` keys).
   `style.css` keeps its sha256.
2. **The side's steps without captures** in rc-webapp, control and candidate on the same commit and lockfile:
   install, identity, builds, `tsc`, Vitest, story tests, bundle, duplicates, entries (about 46 minutes on side
   `C0-2`). The built bundles are compared; identical bytes need no pixel comparison.
3. **A pixel comparison only where bytes differ** (corrected 2026-12-19, 02:37). When the builds of point 2 and the
   kept static Storybook are byte-identical on control and candidate, the browser receives the same files and no
   pixel comparison is run: it could only measure the noise of the captures (trial3: 3.6 % of the rows of two
   identical builds fail). When they differ, the stories that load the changed chunks are compared, and if that set
   cannot be named, the control side `C0-2` is completed and the whole list is compared once. A pixel comparison is
   read as a report: exact, and a second time with the ids that the control itself does not repeat set apart (the
   policy file of `pixel-sweep compare`, limit 10 %, written by the orchestrator and named as such). Every remaining
   difference goes to the owner with its images.

4. **A later archive with the same built bytes** (added 2026-12-19, 06:41, while the side of the last archive ran its builds).
   The agent material changed after the archive that went through point 2 (`74f27c24`), so the archive that stays
   pinned is a later one. When the tool's file lists (`files.json`) show that `dist`, `dist-wordpress`,
   `package.json` and the install script are the same bytes in both, the later archive's side runs install,
   identity, builds, `tsc`, the static Storybook, bundle, duplicates and entries, and **leaves out the unit and story
   tests**: they would execute the same files (rc-webapp reads nothing of the package's `docs`, `scripts` or
   `skills`; searched). The report says which archive the tests ran on. A difference in any of those four parts
   means the whole of point 2 again.

**The control side `C0-2` is paused at 39 of 49 capture parts** (2026-12-19). Its parts take the heavy-run lock for
up to 105 minutes each and held the builds of the lanes for over an hour; the product work comes first. Its steps
without captures are complete and are the control of point 2. The candidate of point 2 is a side of its own label
made with `side.sh --role control` and the steps without captures (a candidate role needs a complete control), and
the comparison calls the tools directly (`lock-diff`, `bundle-diff --require-identical`, `test-report-diff --check`,
`entry-closure-check --check`, the digests of the two static Storybook builds).

## Decided by the orchestrator in place of the open questions

- **The blank story.** `AgentCustomerProgressStepper` "No steps" is accepted as an intended blank on the evidence of
  rc-webapp's source: the story's comment says it "must render nothing at all", the component returns `null` for no
  steps. The blank list names the orchestrator and that evidence, not the owner. (Before: only a person signs a list
  with entries.)
- **Setups.** No pixel sweep per step, so no choice per step. A comparison of the whole list, if one is needed, uses
  the three setups of `C0-2`.
- **Judging policy.** No signature is asked. Point 3 above.
- **M0 as written is closed without its remaining runs**: the pixel candidates `R0-2` and `K0-2` (the archive of
  `60eba4a5` is byte-identical to the control's, and trial3 measured what an identical build gives: 3.6 % failing
  rows of noise), the planted-differences candidate, the Vanguard-side control sweep and the repeated perf pair are
  **not run**. No M0 gate of README §6 is reported as passed.

## Left out, on purpose

- Lean entries and the capability refactor (plan 03 §1 to §6): a new host pays about 115 KB gzip for a page with one
  Button (Dineful finding F14). It works; it is heavy. Decided after the pilot.
- The theme engine lift, the contract list and `theme-default.css` (plan 04 §1 to §8); the tier-projected sheets
  `core.css` and `common.css` (plan 05 §3); the open contract and overlays (plan 06 §1 to §4).
- Rewriting `ddd-admin-ui` or `ddd-clouddrive` on Vanguard, Nexus (plan 08 steps 3 to 6).
- The checker `vanguard check`, recipes and the scored evaluation of 12 tasks (plan 07 §4 to §6), unless F4 ends
  early.
- New review rounds of the harness.

## Rules that stay

Branches ending in `-radu` only; nothing is pushed, published or deployed; small commits by the orchestrator; no
check is weakened to get a green result; rc-webapp's safety rules; numbers from tools. In rc-webapp nothing is
committed until the control side is no longer needed (a commit there voids a side); what is uncommitted there is
listed in PROGRESS.
