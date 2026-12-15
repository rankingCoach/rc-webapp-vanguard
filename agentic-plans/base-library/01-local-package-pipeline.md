# 01. Local package pipeline and the cross-repo loop

Milestone M0. Read [`README.md`](README.md) §5 to §7 first.

**Goal:** one command turns a Vanguard commit into an archive that both apps install exactly as they would install a
published version, with a record of what was built and proof that the gates ran on that same archive. No registry,
no push.

## Current state (verified 2026-12-14)

- **Publishing is tag-driven, and the tag comes from a TeamCity run that a person starts** (confirmed by the owner on
  2026-12-15; a push alone publishes nothing). The only workflow is
  `.github/workflows/publish.yml` (triggers: `push: tags: ['v*']`, `workflow_dispatch`; Node 22, line 35).
  `.github/scripts/deploy-package.sh` is "called by TeamCity after `pnpm release`" and pushes a tag with message
  `dist-tag: <branch>`. Tags `v5.0.0-rc.1-release-5-0.2813` and `.2814` were created by `RC-TeamCity` 13 and 14
  minutes after pushes to `release/5.0`. For this branch the `release` script (`package.json:43`) would produce
  `5.0.0-rc.1-release-5-0-radu.<count>`. The owner's instruction for now: work locally, push and publish nothing
  (BL-O10).
- **The version is not compiled into any shipped file** (corrected 2026-12-15 from the measurement of §2).
  `vite.config.lib.ts:207` defines `__APP_VERSION__` from `npm_package_version`, but nothing in `src/` uses it. A
  local build (`5.0.0-rc.1`) and the published one (`…release-5-0.2814`) of the same commit differ in one place: the
  `version` field of `package.json`. The publish job uses Node 22 and this machine Node 24.14.1; the package bytes
  are the same under both, the tests are not (see §1 step 5).
- **Build inputs outside git change shipped bytes.** The main checkout has a git-ignored `.env` with an empty
  `VITE_GOOGLE_MAPS_API_KEY`: a build there compiles `googleMapsApiKey: ""` into `dist/index-apiKeys.js`, a build in
  a fresh worktree (and on CI) compiles `void 0`. `.vanguardrc` is read by the build as well. A build in the main
  checkout is therefore not comparable with a worktree build.
- **`prepare` runs a full build** (`package.json:63`: three Vite builds) on every `pnpm install` in this repo, on
  `npm pack` and on git installs.
- **The release gate packs for itself** unless told otherwise:
  `agentic-plans/mui-upgrade-gates/package.sh:26,43` and `package-fixture/run.sh:21` use `PACKAGE_FIXTURE_TGZ` when
  it is set.
- **`postinstall`** (`scripts/clean-assets-based-on-vanguardrc.js`) does nothing unless a `.vanguardrc` selects a
  mode. This machine has `ignore-scripts=true` in `~/.npmrc`; pnpm blocks dependency scripts by default. Install
  behaviour therefore depends on the machine unless the commands say it explicitly.
- **rc-webapp has a precedent for tarball installs:** 13 commits titled `spike(vanguard-5): TEMPORARY tarball install`
  and one untitled pin, all still in the history of `origin/feature/vanguard-5`;
  (11 to 13 December) pointing `package.json` at `file:…/<sha>/rankingcoach-vanguard-5.0.0-rc.1.tgz`, replaced by the
  registry pin in `90cf42b60c4`.
- **rc-webapp:** npm, `html/react/.npmrc` sets `legacy-peer-deps=true` and `registry=https://npm.rankingcoach.com/`,
  the lockfile is gitignored (`.gitignore:89`), installed `node_modules` are stale (Vanguard 3.0.0).
- **Dineful:** pnpm 12.16.1, `apps/web` is its own project (no workspace root); pnpm's defaults apply (isolated
  linker, peers installed automatically; the lockfile records `autoInstallPeers: true`); `pnpm-workspace.yaml` sets
  `allowBuilds` all `false` and an exclusion list for the minimum release age.
- Known issue 1.7 says the build is not byte-reproducible (`index-Parser2`). `verify:deterministic-build` exists and
  is opt-in. Measured 2026-12-15: four builds of `2b683654` gave an identical `dist/index-Parser2.js`, and two
  release-style builds gave archives with the same sha256; the issue did not reproduce.

## Work

### 1. `tools/pack-local.mjs`

`node agentic-plans/base-library/tools/pack-local.mjs [--ref <git ref>] [--label control|candidate]`

1. Control and candidate are both built in a detached worktree of their commit under
   `~/Projects/vanguard-packs/.work/<sha>` (`pnpm install --frozen-lockfile --ignore-scripts` there), never in the
   main checkout. With `--ref` the commit is that ref (the control). Without `--ref` it is `HEAD`, and the script
   refuses unless the branch ends in `-radu`; uncommitted paths are printed with the note that they are not in the
   archive. (Corrected 2026-12-15: the first version built the candidate in the main checkout and required a clean
   tree. Lanes work in that checkout in parallel and read its `dist/`, and two sides built the same way in the same
   kind of directory differ by less.)
2. Record the commit as `<sha>`, and the Node and pnpm versions. Control and candidate of one loop must be built
   with the same versions. **Pairing** (rewritten 2026-12-15 after the independent review: the first version
   compared five tool fields and called a manifest of another commit with a failed gate "pairable") requires: both
   manifests complete and labelled control and candidate; both archives present with their recorded sha256;
   `files.json` matching in digest, commit and count; the candidate's merge base with `origin/release/5.0` equal to
   the control's sha; the same Node, pnpm, npm, platform and architecture; the same gate environment; both gates
   passed on their own archive; no `error TS` line in either build log. `--check-pair` and a candidate run exit 3
   when any of these fails, and a candidate without a pairable control is refused before any work.
3. **Build once:** `pnpm run build` (library and WordPress). Nothing after this step may build again.
4. **Pack that build:** `npm pack --ignore-scripts --pack-destination ~/Projects/vanguard-packs/<sha>/`.
5. **Gate that archive:** `PACKAGE_FIXTURE_TGZ=<archive> bash agentic-plans/mui-upgrade-gates/package.sh` (BL-G2;
   the script uses bash features), in the gate environment below, then
   the tools of plan 02 that read an archive (import cost through an installed copy, stylesheet statistics, package
   footprint, entry fixture from M1 on).
   **Candidate only, the comparison with the paired control** (added 2026-12-15 after the review: measuring is not
   gating): every stylesheet the candidate ships has the same sha256 as in the control and both ship the same set
   (BL-G2), and every measuring tool passes `--from <candidate result> --check <control result>` with the
   tolerances of plan 02 §1 (BL-G3). A missing, stale or other-version result fails. The command exits non-zero
   when the comparison fails; `pack-local.mjs --compare <manifest>` repeats it read-only.
6. Write `manifest.json` beside the archive: sha, ref, label, date, tool versions, archive sha256 and the npm
   integrity string (sha512), sha256 of `dist/vanguard.css` and of every other shipped stylesheet, packed and
   unpacked size, file count, tool results, gate results, a fingerprint per measuring tool, and a `verdict` that
   keeps `built`, `gatePassed`, `measured` and `comparison` apart.
   Reuse is re-validated: a gate record counts only for the requested gate environment and this archive; a measure
   result only for the same tool fingerprint, measuring Node and npm, archive and result digest. A reused worktree
   with untracked or ignored files other than known build outputs (`.env`, `.vanguardrc`) is refused, and a build
   log with `error TS` lines fails the pack.
7. Print the install lines for the consumers.

The version inside the archive stays `5.0.0-rc.1`. Archives are told apart by directory and by hash. Nothing in
`package.json` is edited.

**The gate environment** (measured 2026-12-15; `pack-local.mjs --gate-node ~/.nvm/versions/node/v22.20.0/bin
--gate-npm-scripts`, recorded in `manifest.gate.env`). BL-G2 is red on this machine's defaults for three reasons
that have nothing to do with the archive, and `package.sh` stops at its first red step, so nothing after it runs:

| Default on this machine | Effect | In the gate environment |
|---|---|---|
| Node 24.14.1 (CLDR 48) | two locale specs expect `1.3K` and get `1.3k` | Node 22.20.0, the publish job's major |
| corepack's global pnpm 12.16.1 | inside `node_modules` the project's pnpm 11.5.1 is not picked up: `ERR_PNPM_BAD_PM_VERSION` in `_package-exports.spec.ts` | pnpm pinned to `packageManager` |
| `~/.npmrc` has `ignore-scripts=true` | the package `postinstall` does not run in the WordPress consumer of `_packed-declarations.spec.ts` | `npm_config_ignore_scripts=false` for the gate |

Control and candidate are always gated in the same environment. The build itself runs under the machine's Node 24;
its output is byte-identical under Node 22 (§2).

### 2. Is a local build the published build?

Once, in M0. Download `@rankingcoach/vanguard@5.0.0-rc.1-release-5-0.2814` with `npm pack` (built from `2b683654`,
the base of this branch). Build the same commit locally **as the release does**: Node 22, the version set by the
`release` script in a scratch worktree. Compare file lists and hashes. Expected differences: none, or only the files
known issue 1.7 names. Then build the same commit the local way (Node 24, version unchanged) and list what differs
from the release-style build; that list is the known, accepted difference between "local" and "published" and goes
into `PROGRESS.md`. Anything else is explained before M1 starts.

### 3. Installing in rc-webapp

On `feature/vanguard-5-radu`, in `html/react`. Install-script policy is explicit, so the result does not depend on
anyone's `~/.npmrc`:

```sh
npm install --ignore-scripts                      # once: a lockfile that matches package.json
npx patch-package --error-on-fail && npx ddd-web link-skills    # the app's own postinstall, run by hand
cp package-lock.json "$BASE/lock.L0.json"            # $BASE: the evidence folder the rc-webapp plan defines (its §3.1)

npm install --ignore-scripts --save-exact "@rankingcoach/vanguard@file:../../../vanguard-packs/<sha>/rankingcoach-vanguard-5.0.0-rc.1.tgz"
node <tools>/lock-diff.mjs "$BASE/lock.L0.json" package-lock.json
node <tools>/verify-install.mjs node_modules/@rankingcoach/vanguard ../../../vanguard-packs/<sha>/manifest.json
```

Control and candidate are installed with the same commands, each starting from the same base lockfile.
rc-webapp's rules allow no new top-level folder under `tmp/`; where evidence goes is defined in its plan, not here.

`lock-diff.mjs` must report changes only under `@rankingcoach/vanguard` and the dependencies the milestone names.
`verify-install.mjs` checks the archive and `files.json` against the manifest first, then the lock entry of exactly
the installed path (pnpm: the importer's selected record), whose integrity and resolved archive path must be the
manifest's, then every installed file, so a cached or stale archive of the same name cannot be mistaken for the new
one.

The `package.json` change is committed alone as `spike(vanguard-base): TEMPORARY tarball install <sha>`.

### 4. Installing in Dineful

In the worktree, `apps/web`:

```sh
pnpm add --save-exact "@rankingcoach/vanguard@file:/Users/radu/Projects/vanguard-packs/<sha>/rankingcoach-vanguard-5.0.0-rc.1.tgz"
pnpm why react react-dom lucide-react date-fns imask
node <tools>/verify-install.mjs node_modules/@rankingcoach/vanguard /Users/radu/Projects/vanguard-packs/<sha>/manifest.json
```

To check in M0, because none of it is verified: whether pnpm asks for the package in `allowBuilds` while the
`postinstall` still exists (add `'@rankingcoach/vanguard': false` if so), whether the minimum release age rule applies
to a `file:` dependency, and whether `autoInstallPeers` installs `imask` and `react-imask`. Dineful's Docker build
copies only manifests into its context, so an image cannot be built from a branch with a `file:` dependency. The
`-radu` branch is never deployed.

### 5. The loop

For every Vanguard milestone:

1. Merge `origin/release/5.0` into `release/5.0-radu`; regenerate generated files; BL-G1 on the branch.
2. `pack-local.mjs --ref origin/release/5.0 --label control` (skipped when a control for that commit exists) and
   `pack-local.mjs --label candidate`.
3. rc-webapp: install the control, run its gates and captures; install the candidate, run them again; compare
   (BL-G5 to BL-G9, as its plan describes).
4. Append the evidence to [`PROGRESS.md`](PROGRESS.md): both commits, both archive hashes, the lockfile hash, results.
5. Only then: next milestone, or the Dineful step that depends on this one.

A red gate in rc-webapp is fixed in Vanguard, followed by a new candidate and the comparison again. The loop is the
unit of work; partial runs are not recorded as passes.

### 6. Backups without pushing

The Vanguard branch stays local for now (BL-O10). After each milestone:
`git bundle create ~/Projects/vanguard-packs/release-5.0-radu-<sha>.bundle origin/release/5.0..release/5.0-radu`.

## Decisions

- ⚑ Archives live in `~/Projects/vanguard-packs/<sha>/`, outside every repository.
- ⚑ The version string is not changed locally; the difference this makes to the bytes is measured once (§2).
- ⚑ A local Verdaccio registry is not needed until a library (`ddd-admin-ui`) has to resolve Vanguard as a peer by
  version range. That is M7; archives cover M0 to M5.

## Risks

- **A gate runs on one build and the consumer installs another.** Build once, pack once, gate with
  `PACKAGE_FIXTURE_TGZ`, verify the installed files against the manifest.
- **Control and candidate differ for a reason other than the change** (Node version, a dependency resolved
  differently). Both are built by the same script in the same session; the manifest records the tool versions and the
  lockfile hash of the Vanguard repo at each commit.
- **Someone pushes the branch out of habit.** rc-webapp has a rule "a commit is not done until it is pushed", written
  for its shared working tree. It does not apply to Vanguard: BL-O10 forbids the push, and the first line of
  `PROGRESS.md` says so. Whether `feature/vanguard-5-radu` is pushed is Radu's decision in the rc-webapp plan.

## Execution

```
lane:        tooling
needs:       nothing (first plan to run, together with 02)
effort:      S to M (two scripts, the release-style comparison, two install rehearsals)
model:       Sonnet-class
risk:        low
verify:      git -C "$(git rev-parse --show-toplevel)" rev-parse --abbrev-ref HEAD | grep -q -- '-radu$'
             test -f agentic-plans/mui-upgrade-gates/package.sh
needs-human: approval before any push of any Vanguard branch and before any TeamCity publish run
```
