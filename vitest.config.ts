import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { configDefaults, coverageConfigDefaults, defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';

// Agent worktrees and evidence copies under .claude/ hold stale duplicates of the suites; never collect them.
const staleCopies = ['.claude/**', '.kilocode/**', 'out/**', 'agentic-plans/**', 'storybook-static/**', 'dist/**', 'dist-wordpress/**'];

/**
 * jsdom only (spec project): drop `:has()` selectors from the sheets jsdom loads. nwsapi's `:has()` resolver re-queries
 * with a rewritten selector that its throwing instance rejects (e.g. an `<input id="1">` under InputBase.scss's
 * `a:has(.vanguard-input-helper-link-button)`), so user-event's pointer-events check threw. jsdom then behaves like a
 * browser without `:has()`; product CSS and the builds are unchanged.
 */
const dropHasSelectorsForJsdom = {
  postcssPlugin: 'vanguard-jsdom-drop-has-selectors',
  Rule(rule: { selector: string; selectors: string[]; remove: () => void }) {
    if (!rule.selector.includes(':has(')) return;
    const kept = rule.selectors.filter((selector) => !selector.includes(':has('));
    if (kept.length) rule.selectors = kept;
    else rule.remove();
  },
};

const dirname = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
export default defineConfig({
  resolve: {
    alias: {
      '@storybook/jest': 'vitest',
      // More specific aliases should come first
      '@test-utils/get-storybook-decorator': path.resolve(dirname, 'src/test-utils/get-storybook-decorator.tsx'),
      '@test-utils/test-utils': path.resolve(dirname, 'test-utils/test-utils.tsx'),
      '@test-utils': path.resolve(dirname, 'src/test-utils'),
      '@common': path.resolve(dirname, 'src/common'),
      '@services': path.resolve(dirname, 'src/services'),
      '@stores': path.resolve(dirname, 'src/stores'),
      '@redux-stores': path.resolve(dirname, 'src/stores'),
      '@helpers': path.resolve(dirname, 'src/helpers'),
      '@vanguard': path.resolve(dirname, 'src/core'),
      '@config': path.resolve(dirname, 'config'),
      '@custom-hooks': path.resolve(dirname, 'src/custom-hooks'),
      '@styles': path.resolve(dirname, 'src/styles'),
    },
  },
  test: {
    // Evidence copies are never product code or tests, regardless of .gitignore.
    coverage: { exclude: [...coverageConfigDefaults.exclude, ...staleCopies] },
    projects: [
      {
        test: {
          name: 'scripts',
          environment: 'node',
          // CPU-bound release checks (vite config resolution, api-extractor subprocesses, TypeScript module graphs):
          // 1.8 s worst alone, past the 5 s default at load 31. One project-level budget, no per-test values.
          testTimeout: 20_000,
          include: ['scripts/**/_*.spec.ts'],
          exclude: [...configDefaults.exclude, ...staleCopies],
        },
      },
      {
        test: {
          name: 'codemods',
          // node codemods; one spec checks emitted selectors with a real querySelector
          environment: 'jsdom',
          include: ['codemods/**/_*.spec.ts'],
          exclude: [...configDefaults.exclude, ...staleCopies],
        },
      },
      {
        extends: true,
        // Prebundle these dependencies before the first story: mid-run discovery reloads the browser runner.
        optimizeDeps: {
          include: [
            'react/jsx-dev-runtime',
            'react-dom/server',
            '@emotion/react',
            '@mui/material/ButtonBase',
            '@mui/material/FormControl',
            '@mui/material/InputAdornment',
            '@mui/material/Modal',
            '@mui/material/Popper',
            '@mui/material/useAutocomplete',
            '@mui/system/RtlProvider',
            '@mui/x-date-pickers/DateCalendar',
            '@mui/x-date-pickers/LocalizationProvider',
            '@mui/x-date-pickers/PickersLayout',
            '@mui/x-date-pickers/DateField',
            '@mui/x-date-pickers/dateViewRenderers',
            // The frozen DatePicker reference (open/close parity story) imports these; without them Vite re-optimises
            // mid-run and loads a second React.
            '@mui/x-date-pickers',
            '@mui/x-date-pickers/AdapterMoment',
            '@mui/x-date-pickers/DatePicker',
            '@mui/x-date-pickers/hooks',
            '@mui/x-date-pickers/models',
          ],
        },
        plugins: [
          // The plugin will run tests for the stories defined in your Storybook config
          // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
          storybookTest({ configDir: path.join(dirname, '.storybook') }),
        ],
        test: {
          name: 'storybook',
          // Screenshot-based contrast stories hit the 15 s browser default at load 25–31 (7.2 s observed at load 16).
          testTimeout: 30_000,
          exclude: [...configDefaults.exclude, ...staleCopies],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
          setupFiles: ['.storybook/vitest.setup.ts'],
        },
      },
      {
        extends: true,
        resolve: { dedupe: ['react', 'react-dom'] },
        optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-dev-runtime'] },
        css: {
          modules: { localsConvention: 'camelCase', generateScopedName: '[local]_[hash:base64:2]' },
          preprocessorOptions: { scss: { loadPaths: [dirname, path.join(dirname, 'src/styles')] } },
        },
        test: {
          name: 'knob-sweep',
          include: ['test-utils/standalone-knobs/_*.browser.tsx'],
          fileParallelism: false,
          testTimeout: 45_000,
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
            commands: {
              knobSweepTabs: async ({ context }) => context.pages().length,
              knobSweepPark: async ({ context }) => context.pages()[0].mouse.move(8, 8),
              knobSweepPointer: async ({ context }, x: number, y: number) => {
                const runner = context.pages()[0];
                const frame = await runner.locator('[data-vitest="true"]').boundingBox({ timeout: 2_000 });
                if (!frame) throw new Error('Standalone knob browser frame is hidden');
                await runner.mouse.move(frame.x + x, frame.y + y);
              },
              knobSweepKeyboard: async ({ context }) => context.pages()[0].keyboard.press('Shift'),
            },
          },
        },
      },
      {
        extends: true,
        css: { postcss: { plugins: [dropHasSelectorsForJsdom] } },
        test: {
          name: 'spec',
          environment: 'jsdom',
          // Own-core components paint with plain SCSS (no runtime CSS-in-JS), so jsdom must see those sheets for
          // the computed-style characterization tests. Scoped to migrated code; grow it per migrated component.
          css: { include: [/src\/styles\/mui-compat\.scss/, /src\/primitives\//, /src\/core\/ToggleButton(Group)?\//, /src\/core\/_internal\/InputBase\//] },
          include: ['**/_*.spec.{ts,tsx}'],
          exclude: [...configDefaults.exclude, 'scripts/**', ...staleCopies],
          setupFiles: ['src/test-utils/vitest.setup.tsx'],
        },
      },
    ],
  },
});
