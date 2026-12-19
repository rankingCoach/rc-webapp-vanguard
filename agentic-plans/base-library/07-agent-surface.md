# 07. Agent surface

Milestone M6. Can run beside M3 to M5.

**Goal:** an agent given a task and this package produces a screen that is correct, consistent and good-looking, and
a check can tell when it did not. "Good-looking" gets a number.

## Current state (verified 2026-12-14)

- No `AGENTS.md` or `CLAUDE.md` at the repository root. Rules for people and agents working in this repo live in
  `agentic-plans/` documents and in commit messages.
- `skills/vanguard/SKILL.md` (86 lines, hand-written, shipped). Out of date: line 17 says only
  `@rankingcoach/vanguard/dist/*` deep paths are supported (exports are closed and `./dist/*` is gone); it does not
  mention the subpaths (343 of the 346 export keys); line 78 says `react-redux` is still required.
- `scripts/generate-agent-docs.mjs` (609 lines) writes `docs/llms.txt` and one page per root value export (323
  pages): summary, import, keywords, DOM contract (slots and state attributes), parts, props, related, examples. The
  `llms.txt` header (507-535) repeats the two stale claims above. 6 of 323 pages mention presets or knobs.
- `src/exports-meta`: 206 JSON files (`id`, `kind`, `summary`, `keywords`, `tags`, `recommendations`) for 329 root
  exports. `scripts/check-meta-coverage.js` exists and no gate runs it. One recommendation points at an id that does
  not exist (`component:button-group`).
- `vanguard-mcp/`: a stdio MCP server with 8 tools (`search_components`, `get_component_details`,
  `get_component_examples`, `get_related_components`, `search_hooks`, `get_hook_details`, `search_helpers`,
  `get_helper_details`). Last commit 2026-02-25. Its `data/` is gitignored and empty here; its README describes files
  that do not exist. rc-webapp's agents are configured with these tool names.
- The CHANGELOG and the codemods reference `migration-guide-4-to-5.md`, which exists in no ref. The README's install
  section and examples describe an older package.
- Precedent in the same organisation: `ddd-admin-ui` ships `AGENTS.md`, `STANDARDS.md`, a skill, a `link-skills`
  command and checkers (`check-tokens`, `check-contrast`, `check-radix`); its standards say "a screen never re-draws
  the look".

**Superseded on 2026-12-19 (fast track F4, commits `e1d3d41d` to `dc88aec3`):** the skill is generated (tracked at
first; a build output since `73aebb78`: gitignored, shipped through `files`, written by every `build-lib`, because a
tracked copy changed with every commit that changed an export and `pack-local` refused such a worktree);
`scripts/generate-agent-docs.mjs` is the one writer of the skill, `docs/llms.txt`, the pages and the MCP data
(`docs/mcp/vanguard-mcp.json`); the MCP server ships as `scripts/vanguard-mcp.mjs` behind `vanguard mcp`, with no
dependency and the same eight tool names (the old `vanguard-mcp/src` is not shipped and its `start` script runs the
new server); `vanguard link-skills` exists; `AGENTS.md` and `CLAUDE.md` exist at the root; the README no longer
describes an older package. Measured with pnpm 12.16.1: an approved package skill is linked by pnpm itself as
`.claude/skills/pnpm-<package>-<skill>` (a symlink and its own `.gitignore`), never into `.agents/`, and for a
`file:` install the permission key must be the resolved spec, the bare name does not match. Of the work below, §4 to
§6 are left out by `09-fast-track.md`.

## Work

### 1. Rules for agents working in this repository

`AGENTS.md` at the root (and a one-line `CLAUDE.md` pointing to it): the tiers and the manifest, the gates to run for
each kind of change, the budgets and how to measure, the capability rule ("a primitive never imports a host ability"),
the third-party allow-list per tier, where plans go, what must not be pushed.

### 2. One source for everything an agent reads

The generator becomes the single writer of the skill, `llms.txt`, the component pages and the MCP data. Inputs:
`src/index.ts`, `src/tiers.json`, `exports-meta`, prop types, stories, `data-slot` literals, the theme contract
(plan 04), the probe results (plan 02).

- **`llms.txt`**: quick start (stylesheet choice, provider, theme file), then components by tier with one line each,
  then links. No hand-written claims about paths; the import line of each component comes from `exports`.
- **Component page** gains: tier; the lean and the compatible import line; import cost (gzip, from the probe); slots
  with `slotProps` examples; variants and sizes; keyboard behaviour; "use it when" and "use something else when";
  the stories tagged `recipe` that use it. A field whose source does not exist yet (the contract tables of plan 06,
  probe results in a build that skipped them) is left out with a marker and never invented. *Corrected 2026-12-19
  (review R-F4): "the generator never fails the pack" was wrong as a rule.* The generator fails the build when
  `dist/` is older than `src/` or when a built sheet gives no theme template, and the package gate
  (`check-package-contents.mjs`) fails when the fingerprint the generator recorded (`docs/agent-surface.inputs.json`)
  differs from the one recomputed from the archive and the checkout: stale docs do not ship. A story ships as an
  example only when it compiles stand-alone against the shipped declarations.
- **Skill** (`skills/vanguard/SKILL.md`, generated, a build output like `docs/`, not tracked): how to choose a component (a decision table: "one choice of few"
  → ToggleButtonGroup, "one of many" → Select, and so on), the theme contract in one screen, the extension levels and
  what to do instead of overriding, the Next.js notes, the forbidden list of §4.
- **`vanguard link-skills`** copies the skill into a consumer's `.claude/skills/` (and `.agents/skills/` when the
  host has `.agents/`) and prints the snippet for its `AGENTS.md`. *Added 2026-12-19 (review R-F4):* it never removes
  a directory; it keeps a manifest of the files it wrote and removes only files of that manifest the package no
  longer ships; it refuses a destination that resolves outside the host root and never writes through a symbolic
  link.
- `exports-meta` gains `tier`, `useWhen`, `avoidWhen`; `check-meta-coverage.js` becomes a spec; coverage goes from
  206 of 329 to all exports in the engine-facing tiers first.
- The missing migration guide is written or the references are removed.

### 3. MCP

The generator writes the MCP data during the build. The server ships with the package (`vanguard mcp`) so its data
always matches the installed version. Tools keep their names (rc-webapp's agents depend on them) and gain: tier and
cost in details, `get_recipe`, `get_theme_contract`, `check_usage` (runs §4 on a snippet).

### 4. A checker for consumers

`vanguard check <dir>` reports, as text and as JSON:

- raw `<button>`, `<input>`, `<select>`, `<textarea>` in files that import Vanguard;
- colour literals (hex, `rgb`, `hsl`) in SCSS or TSX outside theme files;
- selectors on `.Mui*`, on hashed class prefixes (`[class*="…_"]`) or on undocumented slots;
- imports from paths that are not in `exports`;
- a Vanguard component rendered with no `VanguardThemeProvider` above it (best effort, per entry file);
- for a library: any theme variable outside the contract, any Tailwind class string.

In a consumer it starts permissive (report only) and the consumer turns rules into errors in its own configuration.
In this repository's recipes and in the evaluation of §6 every rule is an error, so "the checker passes" means
something there.

### 5. Recipes

`src/recipes/`: page-level patterns built only from primitives and core, each a story tagged `recipe` with its source
embedded in the docs. First set: form page with validation, list with toolbar and table, detail page with tabs,
settings sections, empty, loading and error states, overview tiles, confirm dialog, form in a drawer. The tier gate
checks their imports; the checker of §4 runs on them; the pixel sweep covers them in the three looks.

Recipes are what an agent copies. They carry the spacing, hierarchy and state handling that component pages cannot.

### 6. Evaluation

`evals/ui/`: a fixed set of 12 tasks ("settings page with a profile form", "orders list with filters and bulk
actions", "plan comparison", "empty project state", "usage overview", …) and a runner.

For each task and each agent model:

1. A fixture app (Vite, the packed tarball, the skill linked) and the task text. The agent writes one page.
2. Hard checks: type check and build pass; `vanguard check` with every rule as an error; axe reports no serious
   violation; the page renders at 1440 and 390 wide, light and dark, without horizontal scroll or overflow.
3. Scored checks: screenshots judged against a written rubric (hierarchy, spacing consistency, alignment, contrast,
   choice of component, states covered, copy). Two judges from different providers; a person reviews a sample each
   run and every disagreement.
4. Results per Vanguard commit in `evals/ui/results/`. A drop against the last recorded run is investigated before a
   release.

Inputs are pinned per run and stored with the results: task texts, rubric version, skill and docs as shipped in the
archive, agent model identifiers, judge model identifiers. Scores are only compared between runs with the same task
set and rubric version.

Run with at least two agent families (Claude and Codex), because the goal is agent flows in general, not one model.
The first run, before any change of this plan, is the baseline: it says how good a screen an agent builds with
today's package and docs.

## Acceptance

- An agent with only the linked skill and the MCP builds the 12 tasks; hard checks pass on all; the score is recorded
  and above the baseline run.
- No hand-written file states an import path, a dependency or a version.
- rc-webapp's agents work with the regenerated MCP.

## Decisions

- ⚑ Skill, `llms.txt`, pages and MCP data are generated from one source.
- ⚑ The checker reports; consumers decide what fails their build.
- ⚑ The evaluation is run per release and when the skill or recipes change, not on every commit.

## Execution

```
lane:        docs-and-tooling (parallel to vanguard-core)
needs:       plan 05 §1 (tiers, in M0) for the docs; an archive for the evaluation fixture; plan 06 for slot and keyboard sections
effort:      M (generator, skill, MCP), M (checker), M (recipes), M (evaluation)
model:       Sonnet-class for generator and checker; recipes by an Opus- or Fable-class agent with design review by a person
risk:        low for the code; the evaluation rubric needs a person's judgement to calibrate
verify:      test -f scripts/generate-agent-docs.mjs && pnpm exec vitest run --project scripts scripts/_agent-docs.spec.ts scripts/_agent-surface.spec.ts scripts/_host-theme.spec.ts
needs-human: rubric calibration; review of the first recipe set
```
