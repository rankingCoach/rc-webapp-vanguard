# 03. Lean primitives and package hygiene

Milestone M1. Read [`00-baseline.md`](00-baseline.md) §2 and §3 and [`README.md`](README.md) §3 (BL-O1, BL-O5, BL-O6,
BL-O7) first.

**Goal:** a new host that imports a primitive gets that primitive and nothing else. rankingCoach changes **nothing**
in its code and behaves exactly as today. The package stops carrying weight no application executes.

Revised on 2026-12-15 after an independent review (see [`PROGRESS.md`](PROGRESS.md), "Reviews"). The first draft made
today's import paths lean and asked rc-webapp to add a registration import. That is dropped: an import that must be
present in every bundle, server graph and test module graph fails silently when one is missed.

## Current state (verified 2026-12-14)

**Why a Button costs 101.6 KB gzip**

- `src/core/Text/Text.tsx` imports, statically: `parseTextMarkup` from `@helpers/sanitize-html` (line 7:
  `htmlparser2`, `domhandler`, `dom-serializer`, entity tables; 46.1 KB + 23.0 KB + 6.2 KB in the output);
  `translationHelper` (line 8) and `translationService` (line 9); `rcWindow` (line 10); `animateWordNodes` (line 12:
  `@react-spring/web`, 34.1 KB). `translate` defaults to `true` (line 75). The helper's constructor reads
  `window.location.search` and writes `rcWindow.translationHelper` at import
  (`helpers/translation-helper.ts:69-70`). Among shipped components, `animateWords` is used by `Text` and
  `src/common/OnboardingWelcomeAnimation` only.
- `Text` is not the only reader. In `src/core`, production files that import host modules directly:
  `translation.service` 26 files (among them `_internal/InputBase`, `Select`, `DatePicker`, `Modal`),
  `use-dynamic-import` 15, `device.service` 5, `sanitize-html` 4, `update-image-url-with-base-request` 3,
  `window.store` 2, `support.service` 1. `src/primitives` imports none of them.
- `src/core/Icon/Icon.tsx:116` calls `useDynamicImport('icons/Icon-…svg')`.
  `src/custom-hooks/use-dynamic-import/use-dynamic-import.ts:11-17` holds
  `import.meta.glob('./assets/**/*.*', { eager: false, query: '?url' })` (a smaller glob in the WordPress build): one
  module with 1,021 lazy loaders (106.1 KB in the output) and 1,021 chunks in every consumer build that imports
  `Icon`. The same file imports `rxjs` (lines 3, 4) for a one-value cache, and its cache is keyed by asset name only.
  67 distinct `IconNames.*` are used inside `src/core`, in 45 folders.
- `src/helpers/validators/valid-input/valid-input.ts:6` imports `isValidPhoneNumber` from `libphonenumber-js`
  (79.8 KB of metadata), reached from `src/primitives/react/form/use-field-binding.ts` and from
  `src/custom-hooks/use-form-store.ts`, which also validates in submit callbacks, outside React rendering. The public
  types import `CountryCode` from the same package (`validate-input-types.ts:2`).
- `VanguardEnvironment` (`src/core/VanguardEnvironment/VanguardEnvironment.tsx`) carries host facts (locale,
  currency, rights, features, Google Maps, `resolveAsset`) with safe defaults. No translator.
- Development warnings must go through `devWarn` (`src/core/_internal/dev-build.ts`): the library build drops plain
  `console.*` calls.

**Package**

- `vite.config.lib.ts:159` externalises `react`, `react-dom`, `react-redux`, `@reduxjs/toolkit`, `react-is`,
  `react/jsx-runtime`, `imask`, `react-imask`. Everything else that is reached is inlined. The build uses
  `preserveModules`; `treeshake.moduleSideEffects` follows `package.json` `sideEffects`
  (`["*.css", "**/*.css"]`, `config/module-side-effects.ts`).
- Seven packages are inlined **and** in `dependencies`: `lucide-react` (about 20 files, all in `src/common`),
  `date-fns` (about 15 files), `htmlparser2`, `domhandler`, `dom-serializer`, `diff`, `uqr`. Twenty-nine more are
  inlined from `devDependencies` (among them `react-spring`, `rxjs`, `lexical`, `react-apexcharts`, `video.js`,
  `lottie-web`, `@react-google-maps/api`, `react-cropper`, `libphonenumber-js`, `react-date-range`). Twelve are
  undeclared. `THIRD_PARTY_NOTICES.txt` lists what is bundled; `scripts/check-package-contents.mjs:56` checks it.
- `typescript5` (23.4 MB) is a run-time dependency for the `vanguard-codemod` CLI (`codemods/lib/common.mjs:27-28`,
  pinned by `codemods/_shipping.spec.ts:20-41`).
- `dist-wordpress` (657 files, 3.0 MB) ships in every install; the `postinstall`
  (`scripts/clean-assets-based-on-vanguardrc.js`) swaps it into `dist` for `mode: "wordpress"` and also handles a
  `"vanguard"` mode. The publish workflow depends on the WordPress build (`.github/workflows/publish.yml:39`).
- `files` ships `scripts/` (52 files, 376 KB). `exports["."].require` points at the ES module. `prepare` runs three
  Vite builds on install.

## Design: one implementation, two kinds of entry

**Capabilities.** A capability is a host-specific ability a component may use but must not import.

```ts
// src/core/VanguardEnvironment/capabilities.ts  (new)
export interface VanguardCapabilities {
  translate?: (key: string, options: TranslateOptions) => TranslateResult;
  markup?: TextMarkupEngine;            // parse and sanitise markup in Text children
  animateWords?: WordAnimator;
  assets?: (name: string) => Promise<string | undefined> | string | undefined;
  validators?: { phone?: (value: string, country?: string) => boolean };
  imageUrl?: (url: string) => string;   // today: helpers/update-image-url-with-base-request
  support?: { open: () => void };       // today: services/support.service
  device?: DeviceFacts;                 // today: services/device.service
}
```

Lookup: `useCapabilities()` inside components (nearest `VanguardEnvironmentProvider`, then the process-wide registry,
then lean built-ins); `getCapabilities()` outside React (registry, then lean), for validators that run in submit
callbacks and for services. Functions that need a capability outside React also accept it as an argument.

The registry lives on `globalThis[Symbol.for('@rankingcoach/vanguard/capabilities')]`. It holds functions, never
per-request or per-user data, so sharing it between requests on a server is safe. It survives a second copy of the
package and Vitest's module resets, which a module-level variable does not.

**Entries.**

| Entry | Paths | Registers rankingCoach capabilities | For |
|---|---|---|---|
| Compatible | Every path that exists today: the root and the 343 component, helper and Sass subpaths | Yes: every value it exports passes through the registration module | rc-webapp, WordPress, anyone already on 5.0 |
| Lean | New: `@rankingcoach/vanguard/primitives/<Name>`, `@rankingcoach/vanguard/core/<Name>` | No | New hosts and libraries |

A compatible forwarder routes each value through an identity function that the registration module exports:

```js
// dist/subpaths/Button.js  (compatible)
import { compat } from '../index-rc-capabilities.js';     // registers at module scope, exports (x) => x
import { Button as B, ButtonTypes as T } from '../index-Button.js';
export const Button = /*#__PURE__*/ compat(B);
export const ButtonTypes = /*#__PURE__*/ compat(T);

// dist/subpaths/primitives/Button.js  (lean)
export { Button, ButtonTypes } from '../../index-Button.js';
```

Both kinds hand out the same object (`Button` from one path `===` `Button` from the other). A bundle that uses any
compatible export behaves as today everywhere; a bundle that only uses lean paths carries none of the rankingCoach
code. rc-webapp edits nothing. The root barrel gets the same treatment in a generated compatible root.

Only entries that can reach a capability are routed this way. The generator decides from the module graph: an entry
whose closure reads no capability (`./config` with `defineVanguardConfig`, most of `./helpers`, the theme entries)
stays a plain re-export, so a lean host can import it without switching its bundle to the compatible behaviour. A
spec lists which entries are routed, and the entry fixture imports `./config` beside lean components and checks
that nothing registered.

The registration module and the lean forwarders are generated by `scripts/build-subpaths.mjs`, the lean list from the
tier manifest (plan 05 §1, which therefore lands first; see README §5). `exports` stays closed: every new path is
listed.

**Why an identity function and not a bare import.** Tried on 2026-12-15 with a stand-in package (esbuild 0.25 and
Vite 7, production builds):

| Forwarder | `sideEffects` | esbuild keeps the registration | Vite / Rollup keeps it |
|---|---|---|---|
| `import './register.js'` then re-export | CSS only (today's value) | no | no |
| same | plus the registration module | yes | **no** |
| same | plus the registration module and the forwarder | yes | yes |
| identity function, as above | CSS only | yes | yes |
| identity function, import present but unused | CSS only | dropped | dropped |

Rollup skips a re-exporting module that is declared free of side effects and goes straight to the module the binding
comes from, so a bare import inside the forwarder is never seen. rc-webapp builds with Vite. The identity function
makes the export originate in the forwarder, needs no `sideEffects` entry, and still disappears when the import is
unused. It stays the one thing that can fail without a sign on another bundler, so it is proven on the packed
archive with four bundlers: see Work §2.

**What "lean" means, exactly.** Written down so it can be tested:

| Ability | Compatible | Lean |
|---|---|---|
| `translate` | Lookup in `window.TranslationsData`, writing style, plural variant | Identity. Replacements (`%name%`, `{name}`) are still applied |
| Markup in `Text` children | Parsed, sanitised, links and highlights rendered | Rendered as text. `devWarn` when a string looks like markup or contains an entity |
| `animateWords` | Animated | Words rendered without motion |
| Line clamp, balance, `type`, colour | Same | Same |
| Icons | All 1,021 bundled assets, lazily | Glyphs of the icons the tiers use themselves; other names need a registered set |
| Phone validation | `libphonenumber-js` | **Throws** a named error if a phone rule is evaluated and no validator was supplied. Never passes silently |
| Image URL rewriting, support widget, device facts | Today's | Identity, no-op, read from `matchMedia` |

## Work

### 1. Characterise first, in both modes

Before touching any component, add specs that record today's output. They run in the existing `spec` project (with
capabilities registered by the setup file) and stay green through the whole milestone:

- `Text`: rendered HTML for a corpus taken from the stories: plain, markup, links, entities, `translate` on and off,
  replacements, writing style, plural variant, highlights, truncation marker, `animateWords`, `balanced`, every
  `type`; also with the dictionary absent at first render and present on the second.
- `Icon`: for every `IconNames` member the resolved asset key; for five names the final DOM.
- Form controls: accessible names and built-in strings of `InputBase`, `Select`, `DatePicker`, `Modal`.
- `validInput`: valid and invalid submissions for the phone cases, through a field binding and through a submit
  callback.

A second Vitest project, `lean`, has a setup file that registers nothing. It gets its own expectations for the same
corpus, following the table above.

### 2. Plumbing, and the proof on the packed tarball

`capabilities.ts`, the registry, the provider field, `src/rc/rc-capabilities.ts` (registration at module scope and
the `compat` identity export), the forwarder generation for both kinds, the generated compatible root. Storybook's preview and `src/test-utils/vitest.setup.tsx` import the registration, so the
2,970 story tests and the specs run as today. BL-G1 must be unchanged at this point: nothing reads a capability yet.

Then `tools/entry-fixture/`: four tiny consumers that install the **packed tarball** and build for production with
esbuild, Vite 7 (Rollup), webpack 5 and Next.js 16 (Turbopack, the version Dineful pins). Each has two pages:

- a compatible import (`@rankingcoach/vanguard/Text`) that must render a translated, markup-parsed string on the
  **first** render, on the server and after hydration;
- a lean import (`@rankingcoach/vanguard/primitives/Text`) whose bundle must not contain the sanitiser, the
  translation service or an asset loader (checked on the emitted files).

The fixture also covers the root barrel, a `./common/*` path, and a Vitest run that resets modules between two
renders. It runs in the pack step from here on. If one bundler drops the registration, the milestone stops there.

### 3. Move every direct import behind a capability

Not `Text` alone. Work through the inventory in "Current state", file by file, in this order, running §1 after each
group:

1. `Text` (translate, markup, animate). `translationHelper`'s write to `window` moves into the registration module.
2. The 25 other importers of `translation.service` in `src/core`, starting with `_internal/InputBase`, `Select`,
   `DatePicker`, `Modal`.
3. The 3 other importers of `sanitize-html`.
4. `use-dynamic-import` (see §4).
5. `device.service` (5 files), `update-image-url-with-base-request` (3), `support.service` (1), `window.store` (2).

`@rankingcoach/vanguard/Text/markup` (new entry) exports the markup engine for a host that wants markup without the
rankingCoach set.

### 4. `Icon` and assets, phase 1

1. `use-dynamic-import.ts` loses the glob. It asks the `assets` capability, then `resolveAsset`. The `rxjs` cache
   becomes a `Map` of promises, keyed by resolver identity and name, so a host-resolved or signed URL is never served
   to another resolver.
2. The full glob moves to `src/rc/rc-assets.ts`, registered with the other capabilities. Compatible bundles keep every
   asset and the same lazy loading.
3. A generated module `src/core/Icon/system-icons.generated.ts` holds lazy loaders for the icon names the engine,
   primitives and core tiers use (67 names today). It is the lean default, so a lean `Select` shows its chevron.
4. A spec fails when a component in those tiers uses an icon name that is not in the generated list.

Phase 2 is in plan 06 §4: primitives import their glyphs as components and a lean consumer has no asset chunk.

### 5. Validators

`validInput` stays public and synchronous. Its phone branch calls `getCapabilities().validators.phone`, or the
validator passed in the form configuration. Compatible entries register today's validator. A lean host imports
`@rankingcoach/vanguard/validators/phone` and passes it; if it does not, the rule throws. The public types stop
importing `CountryCode` from `libphonenumber-js` (a local string type), so declarations resolve without the package;
`scripts/_dts-package-imports.spec.ts` checks it.

Found by the tier gate on 2026-12-15: `valid-input.ts:4` also imports `translation.service`, for the root-domain
error message. That makes `useFormConfig`, `use-form-store` and `prevent-input` `host` by closure, and with them 17
form-control files below `common` and the engine's `use-field-binding.ts`. The message goes through the `translate`
capability with a lean default, like the built-in strings of §3; without that the form controls cannot have a lean
closure.

### 6. The rest of the closure

Run `closure-check` (02 §2) on the lean entries. For each remaining deny-list hit in a primitive (service singletons,
`VanguardStoreProvider` through `use-legacy-dispatch`, `react-wrap-balancer`), move it behind a capability or record
why it stays. The baseline only shrinks. (`knobs.generated` was measured: 1.5 KB in a closure. It stays.)

### 7. Dependencies and the package

**7A. Safe inside 5.x.** Each is its own commit and its own run of the loop.

| # | Change | Why | Check |
|---|---|---|---|
| a | Externalise `date-fns`, `htmlparser2`, `domhandler`, `dom-serializer`, `diff`, `uqr`. They stay in `dependencies` | They are installed already; bundled once instead of twice when the host uses them too | `dup-check` by bundled module path, not by version; rc-webapp bundle not larger; `THIRD_PARTY_NOTICES.txt` and its gate updated |
| b | The twelve undeclared packages are declared | A strict `node_modules` layout must be able to build this repo | `pnpm install` without hoisting in a scratch copy |
| c | `prepare` no longer builds on install; the build is explicit in CI and in the pack script | Three Vite builds on every install | Publish workflow dry run |

**7B. Changes what consumers install or resolve.** None of these starts without a recorded decision on versioning
(5.x minor, or 6.0), a migration note, and a build of the WordPress consumer, which is not on this machine.

| # | Change | Open point |
|---|---|---|
| d | `lucide-react` becomes an optional peer | Vanguard's `common` is written against 1.66; Dineful has `^0.552.0`; `ddd-admin-ui` accepts `>=0.550 <2`. The range is whatever the 20 `common` files build and test against at both ends. Prove packed root and `common` imports with the peer absent, present and out of range |
| e | Codemods move to `@rankingcoach/vanguard-codemods` with `typescript5` | `_shipping.spec.ts`; the old bin name keeps working as a pointer |
| f | WordPress output becomes its own package | An extra export would still ship the files to everyone. The `.vanguardrc` modes need a migration |
| g | Heavy inlined libraries become optional peers, one decision each (BL-O6) | First `dup-check` report in rc-webapp; licence notices |
| h | `files` stops shipping `scripts/`; CLI commands that cannot work in an installed package are removed | Who uses the `vanguard` CLI |
| i | `exports["."].require` removed | Consumers that resolve with `require` |

Policy for the tiers, enforced by the boundary gate of plan 05: the engine and primitives import `react`,
`react-dom`, `imask`, `react-imask` and nothing else from `node_modules`; core adds `date-fns`. A core component that
needs a large library (`RichTextEditor`, `VideoPlayer`, `DateRange`) is marked `integration` in the manifest and gets
the library as an optional peer under 7B.g.

### 8. Acceptance for M1

- Compatible entries: import cost not above the baseline for any case; all characterisation specs and BL-G1 green;
  rc-webapp loop green **with no change in rc-webapp** except the tarball pin.
- Lean entries: the lean column of 02 §2 met for `Text`, `Icon`, `Button`, `Switch`, `CheckBox`; measured and
  recorded for `Input`, `Select`, `Modal`, `DatePicker`, with the remaining cause named where a target is missed.
- Entry fixture green on four bundlers.
- 7A done. Installed size is unchanged by 7A (the same packages are installed); the 95 MB target belongs to 7B.

## Decisions

- ⚑ BL-O1: today's paths stay compatible; lean paths are new and carry the tier name. No consumer edit.
- ⚑ The registry is process-wide and holds functions only. A provider can override it for a subtree.
- ⚑ Lean phone validation throws instead of passing.
- ⚑ `DEFAULT_VANGUARD_ENVIRONMENT` (`de-DE`, `EUR`) is not changed in M1.
- ⚑ Assets stay `data:` URI modules for now. Shipping real files changes rc-webapp's chunking and is a separate,
  measured step.
- Considered and dropped: lean as the default with a registration import in the consumer; a custom export condition
  per bundler configuration. Both fail silently when one entry is missed.

## Risks

- **A bundler drops the registration.** Measured for esbuild and Vite with the identity function (table above); the
  entry fixture proves four bundlers on the packed archive; the rc-webapp loop proves the app.
- **A refactored component reads a capability in a different order than it used to call the service** (a render
  earlier, a default applied later). The characterisation corpus compares rendered HTML, not calls.
- **Two flavours drift**, with the lean one rotting because rankingCoach never runs it. The `lean` Vitest project,
  lean stories and the Dineful pilot run it.
- **rc-webapp gets no smaller in M1.** Its paths stay compatible on purpose. It shrinks through 7A, and later by
  moving imports to lean paths with its own provider, which is rc-webapp's decision and not part of this program.

## Execution

```
lane:        vanguard-core
needs:       M0 (harness, baselines, walking skeleton, tier manifest); sign-off README §8.2 (new exports); §8.3 before any 7B item
effort:      L (sections 1 to 6), S (7A). 7B is planned separately after its decisions
model:       Opus- or Fable-class implementer; independent review of the diff by Codex after §3 and after §6
risk:        high for rc-webapp behaviour (26 files translate directly), contained by §1, §2 and the loop
verify:      pnpm exec vitest run --project spec src/core/Text src/core/Icon src/helpers/validators
             node agentic-plans/base-library/tools/treeshake-probe.mjs "$PWD" /tmp/vg-probe --check agentic-plans/base-library/baseline/treeshake-2b683654.json
needs-human: BL-O1, BL-O5, BL-O6; the WordPress consumer for 7B.f
```
