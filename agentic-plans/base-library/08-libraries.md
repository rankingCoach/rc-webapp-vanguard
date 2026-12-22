# 08. Libraries on Vanguard

Milestone M7. **Outline only.** It is detailed after M5, because the Dineful pilot decides how much of M1 to M4 is
enough for a library.

**Goal:** `ddd-clouddrive`, then `ddd-admin-ui`, draw every control with Vanguard and style their own layout with
SCSS that reads the theme contract. One package, the same pixels in the rankingCoach customer app, in Nexus and in
Dineful, each in its own theme. No host needs Tailwind for them (BL-D3).

## Current state (verified 2026-12-14)

- `ddd-admin-ui`: `origin/main` is 0.24.0 (`3aae480`); branch `main-radu` is created from it. The audit behind the
  direction page read 0.12.0 and 0.13.1: 38 primitives on Radix and cmdk (3,519 lines); 2,034 of 2,167 `className`
  uses outside the primitives; uncompiled Tailwind 4 source that the host must build; peers `radix-ui`,
  `react-hook-form`, `zod`, `lucide-react`, `@mgamadeus/ddd-web`. **The numbers must be re-measured on 0.24.0.**
  Consumers are far apart: Dineful pins 0.3.8, rc-webapp 0.15.3.
- `ddd-clouddrive` 0.17.4 (read from the npm cache, not installed here): peer `ddd-admin-ui >= 0.15`; imports
  `ddd-admin-ui/primitives` 13 times, `/files` 15, `/i18n` 27, `/logic` 9, `/list` 3; its screen uses Tailwind class
  strings (167); 2 KB of plain CSS for the chat folder card.
- The rankingCoach customer app has no Tailwind build. It uses `ddd-clouddrive`'s helpers in 56 files and draws the
  drive again with Vanguard and 90 SCSS files.
- `ddd-agents` already lets the host pass components in; rc-webapp passes 23 Vanguard-backed ones
  (`html/react/src/components/ai-conversations/agents-environment/vanguard-components.tsx:591-615`).
- Nexus forbids Vanguard three ways (`biome.json:112-160`, `vite.nexus.config.ts:29-52`,
  `nexus/tsconfig.json:18-38`) and by ADR-062.

## Rules for a library on Vanguard

1. `@rankingcoach/vanguard` is a **peer** dependency, imported through the lean tier paths only
   (`…/primitives/*`, `…/core/*`). Modal, drawer and snackbar services are module singletons; two copies mean two
   sets of roots.
2. Controls come from the primitives and core tiers. No own Button, Input, Dialog.
3. Own layout is SCSS modules that read the theme contract (`theme-contract.json`). No colour literal, no token of
   its own for a colour.
4. Compiled CSS ships in a layer the host can place: `@layer libraries.<name>`. The host statement becomes
   `@layer properties, theme, base, vanguard, libraries, components, utilities;` (plan 05 §3).
5. Host abilities (translation, links, notifications) come through Vanguard capabilities or the library's own
   provider, not through globals.
6. `vanguard check --library` (plan 07 §4) passes.

## Steps

1. **Re-audit** `ddd-admin-ui` 0.24.0 and `ddd-clouddrive`: primitives, class counts, what the two import from each
   other. Map each primitive to its Vanguard counterpart and list what Vanguard lacks (command palette, context menu,
   sidebar shell, destructive button, segmented control with drag).
2. **Local registry.** A library resolves Vanguard as a peer by version range, so tarballs are not enough. Run
   Verdaccio locally; publish Vanguard and the library builds to it; point the consumers' `-radu` branches at it.
3. **`ddd-clouddrive` pilot.** Rebuild the chat folder card and the drive screen on Vanguard and SCSS, together with
   the parts of `ddd-admin-ui` it imports. Load the same package in the customer app (which deletes its own copy), in
   Nexus and on one Dineful page.
4. **`ddd-admin-ui` by family**, in the order the consumers use them: primitives, `form`, `list`, `page`, `shell`,
   `files`, then the screens. A family drops its Tailwind classes when it moves.
5. **Nexus** loads the rankingCoach theme file (partner themes included) and removes its 130 copied values and its
   Tailwind build. Rule 1 of `nexus/AGENTS.md` and ADR-062 are replaced by a new decision record.
6. **`ddd-agents`** keeps its passed-in components until it moves to the same rules; then its `--agents-*`
   variables and rc-webapp's mapping file go away.

## Gates

- Pixel sweep of the library's showcase (`ddd-admin-ui` ships `./showcase`) before and after each family, in the
  three hosts.
- `dup-check` in each host: one Vanguard, one React, no Radix left when the last family has moved.
- The host's bundle with the library: not larger than before, per family.

## Open

- Missing parts are built in Vanguard (core tier) or stay in the library on the engine. Decide per part in step 1.
- `lucide-react`: `ddd-admin-ui` accepts `>=0.550 <2`, Dineful has `^0.552.0`, Vanguard's `common` is written
  against 1.66. Libraries use lucide directly for their own icons and Vanguard's glyph components for control
  icons; no library imports Vanguard `common`.
- Release rhythm: `ddd-admin-ui` released 12 minors in 15 days at the time of the audit; Vanguard's stable 5.0.0
  waits for review. A peer range (`>=5.1 <6`) and a compatibility matrix in the library's CI are the minimum.

## Execution

```
lane:        libraries
needs:       M5 passed; the owner of ddd-admin-ui for scope and release rhythm
effort:      XL (one family at a time)
model:       per family: Opus- or Fable-class implementer, Codex review, Sonnet-class runner for the three-host sweep
risk:        high (two owners, three hosts)
needs-human: ADR for Nexus; owner agreement recorded before step 3
```
