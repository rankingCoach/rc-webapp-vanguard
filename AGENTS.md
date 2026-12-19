# Rules for agents working in this repository

`@rankingcoach/vanguard`: React 19 component library consumed by rankingCoach (`rc-webapp`, `html/react`) and other
hosts. Source in `src/`, built into `dist/` (library) and `dist-wordpress/` (single WordPress bundle). The root entry
`src/index.ts` exports the components, hooks and helpers; rankingCoach product blocks under `src/common/` that it does
not re-export are public only through their `@rankingcoach/vanguard/common/<Name>` subpath. `package.json` `exports` is
closed (only its keys resolve for consumers).

## Rules that do not bend

1. **rankingCoach must not change.** A change ships to rankingCoach unless proven otherwise: keep `dist/vanguard.css`
   byte-identical unless the change is about styles, keep every `exports` key and target, add no dependency.
2. **Tiers.** Every folder of `src/primitives`, `src/core` and `src/common` has a tier in `src/tiers.json`
   (`engine` < `primitives` < `core` < `common`); shared files outside the folders are `pure` or `host`. A folder never
   imports a higher tier; a primitive never imports a host ability (`host` files: translation, the store, services,
   URL rewriting, the asset map). Third-party packages per tier and the full rules: the header of
   `agentic-plans/base-library/tools/tier-boundary.mjs`; gate: `scripts/_tier-boundary.spec.ts`.
3. **Generated files are never edited by hand.** `skills/vanguard/SKILL.md`, `docs/` and
   `codemods/export-map.json` are build outputs (gitignored, never committed, shipped): `scripts/generate-agent-docs.mjs`
   and the build write them, so a checkout has them only after `pnpm run build-lib`. Knob files under
   `src/vanguard-config/` named `*.generated.*`: `node scripts/generate-vanguard-config.mjs` (see that folder's
   README). Change the source (`src/`, `src/exports-meta/*.json`, `src/vanguard-config/knobs.registry.json`) and
   regenerate.
4. **Never weaken a check** to get it green: no edited baselines, skipped tests or raised tolerances.
5. **Git.** Commits follow commitlint (`feat`, `fix`, `chore`,
   `refactor`, `style`, `test`, `perf`; lower-case scope; subject without a full stop). Never push or publish unless
   the owner asks; publishing is `.github/workflows/publish.yml`.

## Gates per kind of change

| Change | Run |
|---|---|
| Any `src/` code | `pnpm run check` (Biome on `src`), `pnpm exec vitest run --project spec <dir>`, the component's stories: `pnpm exec vitest run --project storybook <dir>` |
| Types or exports | `pnpm exec vitest run --project scripts scripts/_typecheck.spec.ts scripts/_package-exports.spec.ts scripts/_subpath-exports.spec.ts` |
| Build, packaging, `scripts/` | `pnpm run build-lib`, then `pnpm exec vitest run --project scripts` |
| Agent docs, skill, MCP, theme template | `node scripts/generate-agent-docs.mjs` (needs a built `dist/` newer than `src/`), then `pnpm exec vitest run --project scripts scripts/_agent-docs.spec.ts scripts/_agent-surface.spec.ts scripts/_agent-examples.spec.ts scripts/_host-theme.spec.ts scripts/_package-contents.spec.ts scripts/_agent-dark-wrapper.spec.ts scripts/_agent-forms.spec.ts` (the last two need Playwright's Chromium) |
| Knobs and looks | `node scripts/generate-vanguard-config.mjs --check`, `pnpm exec vitest run --project spec src/vanguard-config` |
| Release | the gates of `agentic-plans/mui-upgrade-gates/README.md` (`package.sh` runs the specs against the packed archive) |

Builds and browser test runs are heavy: run one at a time.

## Where things go

- Plans, investigations and reviews: `agentic-plans/` (the base-library program: `agentic-plans/base-library/`,
  status in its `PROGRESS.md`; budgets and how to measure: `02-performance-harness-and-budgets.md` and its `tools/`).
- A component: its own folder with the component, `index.ts`, stories (`_<Name>.stories.tsx` or `stories/*.story.tsx`)
  and specs (`_*.spec.tsx`); its metadata in `src/exports-meta/<Name>.json` (summary, keywords, tags), which the
  generated docs, skill and MCP read.
- What agents in host repositories read is shipped and generated: `skills/vanguard/SKILL.md`, `docs/llms.txt`,
  `docs/components/`, `docs/mcp/` (served by `vanguard mcp`, `scripts/vanguard-mcp.mjs`), `docs/theme/` (the host
  theme template).
