import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Browser, chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { validationMessageKeys } from './agent-host-facts.mjs';
import { FORM_EXAMPLE_BODY } from './agent-skill.mjs';

/**
 * The skill's "Forms" and "Text" instructions, rendered in Chromium from the built dist (A1f points 1 and 2). jsdom does
 * not commit a form's pending state (src/core/Form/_FormAction.spec.tsx says so), so this runs in a browser: a page
 * bundled from FIXTURE with Vite's esbuild, one case per `?case=`.
 *
 * - `formstatus`: the pattern the skill shipped until A1f (`useFormStatus()` in a child of `<Form action={form.formAction}>`).
 *   Pinned: `pending` stays false while the action runs. If this starts to pass, the skill may go back to it.
 * - `optimistic`: the skill's Forms example as it ships (FORM_EXAMPLE_BODY of agent-skill.mjs, its `save` made to wait
 *   for the test): the `useOptimistic` flag set inside the action disables the button during the action, not after.
 * - `messages`: a required field submitted empty shows the validator's key; with `window.TranslationsData` set before
 *   the first render it shows the host's text.
 */
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
// A build is there when its entry is; an entry the fixture imports and the build lacks fails the bundling below.
const built = fs.existsSync(path.join(dist, 'index.js'));
const hasBrowser = fs.existsSync(chromium.executablePath());

const sub = (name: string) => JSON.stringify(path.join(dist, 'subpaths', `${name}.js`));
const SAVE = '/* your API call */';
// the skill's example; its API call becomes a wait the test ends (`held`), so the page is read while the action runs
const SKILL_EXAMPLE = FORM_EXAMPLE_BODY.join('\n').replace(SAVE, 'await held(); window.__done += 1;');
const FIXTURE = `
import { useOptimistic } from 'react';
import { useFormStatus } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Button } from ${sub('Button')};
import { Form } from ${sub('Form')};
import { Input } from ${sub('Input')};
import { useFormStore } from ${sub('hooks')};

const which = new URLSearchParams(location.search).get('case');
if (which === 'translated') Object.assign(window, { TranslationsData: { validation_required: 'Please fill this in' } });
// An action waits here until the test calls window.__release(): no fixed time, so a slow machine reads the same state.
window.__started = 0;
window.__done = 0;
const held = () => new Promise((release) => {
  window.__release = release;
  window.__started += 1;
});

const StatusButton = () => {
  const { pending } = useFormStatus();
  return <Button htmlType="submit" disabled={pending} isLoading={pending}><span id="state">{pending ? 'pending' : 'idle'}</span></Button>;
};

const WithFormStatus = () => {
  const form = useFormStore({ initialValues: { name: 'Ada' }, inputs: { name: { fieldType: 'Input', validation: { required: true } } }, action: async () => { await held(); window.__done += 1; return 'Saved'; } });
  return <Form config={form.formConfig} action={form.formAction}><Input label="Name" field="name" /><StatusButton /></Form>;
};

${SKILL_EXAMPLE}

const Messages = () => {
  const form = useFormStore({ initialValues: { name: '' }, inputs: { name: { fieldType: 'Input', validation: { required: true } } }, action: async () => 'Saved' });
  return <Form config={form.formConfig} action={form.formAction}><Input label="Name" field="name" /><Button htmlType="submit"><span id="state">Save</span></Button></Form>;
};

const App = which === 'formstatus' ? WithFormStatus : which === 'optimistic' ? ProfileForm : Messages;
createRoot(document.getElementById('root')).render(<App />);
`;

let browser: Browser;
let workDir = '';

const open = async (which: string) => {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${pathToFileURL(path.join(workDir, 'index.html')).href}?case=${which}`);
  await page.waitForSelector('button[type=submit]');
  return { page, errors };
};

/**
 * Types a name, clicks submit and reads whether the submit button is disabled while the action runs and after it. The
 * action waits for the test (the fixture's `held`), so "during" is read with the action known to be running: the
 * button is watched for a second of that time (`true` as soon as it is disabled, `false` if it never is), then the
 * action is released. "after" is read once the action has ended, and waits for the button to be enabled again. Both
 * patterns disable the button with the same value they pass to `isLoading`.
 */
type Held = { __started: number; __done: number; __release: () => void };
const SUBMIT = 'button[type=submit]';
const disabled = (page: import('playwright').Page) => page.$eval(SUBMIT, (b) => (b as HTMLButtonElement).disabled);
/** Whether the submit button reaches `state` within `timeout`. */
const becomes = (page: import('playwright').Page, state: boolean, timeout: number) =>
  page
    .waitForFunction(([selector, want]) => (document.querySelector(selector as string) as HTMLButtonElement | null)?.disabled === want, [SUBMIT, state] as const, { timeout })
    .then(() => true, () => false);
const pendingDuringAction = async (which: string) => {
  const { page, errors } = await open(which);
  try {
    await page.fill('input', 'Ada Lovelace');
    const before = await disabled(page);
    await page.click(SUBMIT);
    await page.waitForFunction(() => (window as unknown as Held).__started === 1, null, { timeout: 15_000 });
    const during = await becomes(page, true, 1000);
    expect(await page.evaluate(() => (window as unknown as Held).__done), 'the action is still held').toBe(0);
    await page.evaluate(() => (window as unknown as Held).__release());
    await page.waitForFunction(() => (window as unknown as Held).__done === 1, null, { timeout: 15_000 });
    const after = !(await becomes(page, false, 5000));
    return { before, during, after, errors };
  } finally {
    await page.close();
  }
};

describe.skipIf(!built || !hasBrowser)('forms in a browser (skill, "Forms" and "Text")', () => {
  beforeAll(async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-agent-forms-'));
    const esbuild = createRequire(createRequire(path.join(root, 'package.json')).resolve('vite'))('esbuild');
    await esbuild.build({
      stdin: { contents: FIXTURE, resolveDir: root, loader: 'tsx', sourcefile: 'agent-forms-fixture.tsx' },
      absWorkingDir: root,
      bundle: true,
      format: 'iife',
      jsx: 'automatic',
      outfile: path.join(workDir, 'page.js'),
      define: { 'process.env.NODE_ENV': '"production"' },
      loader: { '.svg': 'dataurl', '.png': 'dataurl', '.woff': 'dataurl', '.woff2': 'dataurl' },
      charset: 'utf8',
      logLevel: 'error',
    });
    fs.writeFileSync(path.join(workDir, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"></head><body data-design-language="default"><div id="root"></div><script src="page.js"></script></body></html>');
    browser = await chromium.launch();
  }, 120_000);
  afterAll(async () => {
    await browser?.close();
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
  });

  test('useFormStatus in a child of <Form action={form.formAction}> stays false during the action (the old pattern)', async () => {
    const r = await pendingDuringAction('formstatus');
    expect(r.errors).toEqual([]);
    expect([r.before, r.during, r.after]).toEqual([false, false, false]);
  });

  test('useOptimistic set inside the action is true during the action and false after (the skill\'s pattern)', async () => {
    const r = await pendingDuringAction('optimistic');
    expect(r.errors).toEqual([]);
    expect([r.before, r.during, r.after]).toEqual([false, true, false]);
  });

  test('a required field shows its validator key, or the host\'s text from window.TranslationsData', async () => {
    const keys = validationMessageKeys(root);
    const required = keys.find((k) => k.member === 'REQUIRED');
    expect(required?.key).toBe('validation_required');
    for (const [which, text] of [['raw', 'validation_required'], ['translated', 'Please fill this in']]) {
      const { page, errors } = await open(which);
      try {
        await page.click('button[type=submit]');
        await page.waitForTimeout(200);
        expect(errors).toEqual([]);
        const shown = await page.textContent('#root');
        expect(shown, which).toContain(text);
        if (which === 'translated') expect(shown).not.toContain('validation_required');
      } finally {
        await page.close();
      }
    }
  });
});
