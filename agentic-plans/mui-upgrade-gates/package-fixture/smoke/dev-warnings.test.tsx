/**
 * Development warnings in the INSTALLED package (watchdog 2026-11-29: final9's dist had the dev guard inlined to false
 * and every console call stripped by the library build). Vanguard's dev check reads the CONSUMER's
 * `process.env.NODE_ENV` at run time; this consumer imports the packed tarball from node_modules unbundled, so
 * setting NODE_ENV here is what a consumer bundler would bake in.
 * Own file: the warnings are once-per-session module flags, so no other smoke case may consume them first.
 * Order matters: production first (silent, flags untouched), then development (exactly once each).
 * WordPress bundle: built with NODE_ENV fixed to "production" (no consumer bundler), so it is silent in both modes and
 * contains no `process.env.NODE_ENV` read at all.
 */
import { Autocomplete, Form, Input, useFormConfig } from '@rankingcoach/vanguard';
import { createSlice } from '@reduxjs/toolkit';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installedBundle, packageRoot } from './installed-package';

const slice = createSlice({
  name: 'devWarn',
  initialState: { name: '', initialState: { name: '' } },
  reducers: { setName: (s, a: { payload: string }) => ({ ...s, name: a.payload }) },
});

// A bound Input whose setter returns an action, with NO dispatch on the config and NO store anywhere.
const Unbacked = () => {
  const { formConfig } = useFormConfig({
    slice: slice.actions as never,
    reducer: ((s: { devWarn: { name: string } }) => s.devWarn) as never,
    inputs: { name: { fieldType: 'Input' } },
  });
  return (
    <Form config={formConfig}>
      <Input formconfig={formConfig.name} textFieldProps={{ inputProps: { 'aria-label': 'Unbacked' } }} />
    </Form>
  );
};

const typeInto = async (container: HTMLElement) =>
  userEvent.setup().type(container.querySelector('input') as HTMLInputElement, 'a');

const vanguardWarnings = (spy: ReturnType<typeof vi.spyOn>) =>
  spy.mock.calls.map(([message]) => String(message)).filter((message) => message.startsWith('Vanguard'));

const initialEnv = process.env.NODE_ENV;
afterEach(() => {
  process.env.NODE_ENV = initialEnv;
  vi.restoreAllMocks();
});

describe('development warnings decided by the consumer NODE_ENV', () => {
  it('NODE_ENV=production: a dropped action and an ignored MUI prop are silent', async () => {
    process.env.NODE_ENV = 'production';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { container } = render(<Unbacked />);
    await typeInto(container);
    render(<Autocomplete id="dev-warn-prod" options={[]} sx={{ maxWidth: 280 }} />);
    expect(vanguardWarnings(warn)).toEqual([]);
  });

  it('NODE_ENV=development: each warns exactly once', async () => {
    process.env.NODE_ENV = 'development';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const first = render(<Unbacked />);
    await typeInto(first.container);
    await typeInto(first.container);
    render(<Autocomplete id="dev-warn-dev-1" options={[]} sx={{ maxWidth: 280 }} />);
    render(<Autocomplete id="dev-warn-dev-2" options={[]} sx={{ maxWidth: 280 }} />);
    const messages = vanguardWarnings(warn);
    const expected = installedBundle === 'wordpress' ? 0 : 1;
    expect(messages.filter((m) => m.includes('it was dropped'))).toHaveLength(expected);
    expect(messages.filter((m) => m.startsWith('Vanguard Autocomplete: ignored MUI-only prop(s) sx'))).toHaveLength(
      expected,
    );
  });

  it('the WordPress bundle decides NODE_ENV at build time; the default bundle leaves it to the consumer', () => {
    const entry = fs.readFileSync(path.join(packageRoot, 'dist', installedBundle === 'wordpress' ? 'index.js' : 'index-dev-build.js'), 'utf8');
    if (installedBundle === 'wordpress') expect(entry).not.toContain('process.env.NODE_ENV');
    else expect(entry).toContain('process.env.NODE_ENV !== "production"');
  });
});
