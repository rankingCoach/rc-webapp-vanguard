/**
 * Per-component subpaths at run time (arch stream step 2, review row 18). Default bundle: `@rankingcoach/vanguard/<Dir>`
 * resolves through package.json exports to forwarders that re-export the root's own modules, so a subpath import is
 * the same object as the root import and renders. WordPress bundle (postinstall swaps dist for the single-file
 * dist-wordpress): subpaths are a default-bundle feature (watchdog ruling, M1): the import rejects and the root entry
 * keeps providing the components. The specifiers are runtime values so Vite does not resolve them at transform time
 * (a static `import('…/Button')` fails the whole file in the WordPress install).
 */
import * as Root from '@rankingcoach/vanguard';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { entryFile, installedBundle } from './installed-package';

const subpath = (dir: string) => `@rankingcoach/vanguard/${dir}`;
const load = (dir: string): Promise<Record<string, unknown>> => import(/* @vite-ignore */ subpath(dir));

describe('per-component entry points', () => {
  it('default: subpath modules are the root modules and render; wordpress: subpaths reject, the root entry is intact', async () => {
    if (installedBundle === 'wordpress') {
      await expect(load('Button')).rejects.toThrow();
      await expect(load('Menu')).rejects.toThrow();
      expect(entryFile).toMatch(/dist[\\/]index\.js$/);
      expect(typeof Root.Button).toBe('function');
      expect(typeof Root.Input).toBe('function'); // the WP entry is a subset (no Menu since 3.0.0)
      return;
    }
    const button = await load('Button');
    const text = await load('Text');
    const menu = await load('Menu');
    expect(button.Button).toBe(Root.Button);
    expect(button.ButtonSizes).toBe(Root.ButtonSizes);
    expect(text.Text).toBe(Root.Text);
    expect(menu.Menu).toBe(Root.Menu);
    const SubpathButton = button.Button as typeof Root.Button;
    render(<SubpathButton>{'From a subpath'}</SubpathButton>);
    expect(screen.getByText('From a subpath')).toBeTruthy();
  });

  /**
   * Compound parts at run time (plan §41.7, watchdog M2): the root import and the subpath import are the same object
   * and carry exactly the listed statics, each the same function through both paths. Static parts are plain members
   * (no Proxy), so a key list and `===` are the whole contract. WordPress: only Autocomplete ships, without parts.
   */
  const PARTS: Record<string, string[]> = {
    Menu: ['Item', 'Popup', 'Root', 'Trigger'],
    Modal: ['Body', 'Footer', 'Header', 'Root'],
    ToggleButtonGroup: ['Item', 'Root'],
    Tooltip: ['Arrow', 'Popup', 'Root', 'Trigger'],
    Autocomplete: ['Input', 'Listbox', 'Option', 'Root'],
  };
  const rootExports = Root as unknown as Record<string, Record<string, unknown>>;

  it('default: compound parts are one object through the root and the subpath, every static identical; wordpress: Autocomplete without parts', async () => {
    if (installedBundle === 'wordpress') {
      for (const name of ['Menu', 'Modal', 'ToggleButtonGroup']) expect(rootExports[name], name).toBeUndefined();
      // Tooltip is in the WordPress entry since 5.0 (U2b), with the same compound parts as the default entry.
      expect(Object.keys(rootExports.Tooltip).sort(), 'Tooltip: statics').toEqual(PARTS.Tooltip);
      for (const part of PARTS.Tooltip) expect(typeof rootExports.Tooltip[part], `Tooltip.${part}`).toBe('function');
      expect(typeof rootExports.Autocomplete).toBe('function');
      expect(Object.keys(rootExports.Autocomplete)).toEqual([]);
      return;
    }
    for (const [name, statics] of Object.entries(PARTS)) {
      const fromRoot = rootExports[name];
      const fromSubpath = (await load(name))[name] as Record<string, unknown>;
      expect(fromSubpath, `${name}: subpath === root`).toBe(fromRoot);
      expect(Object.keys(fromRoot).sort(), `${name}: statics`).toEqual(statics);
      for (const part of statics) {
        expect(typeof fromRoot[part], `${name}.${part}`).toBe('function');
        expect(fromSubpath[part], `${name}.${part}: subpath === root`).toBe(fromRoot[part]);
      }
    }
    // Parts that are existing exports stay those exports.
    expect(rootExports.Modal.Root).toBe(rootExports.Modal);
    expect(rootExports.Modal.Header).toBe(rootExports.ModalHeader);
    expect(rootExports.Modal.Body).toBe(rootExports.ModalBody);
    expect(rootExports.Modal.Footer).toBe(rootExports.ModalFooter);
    expect(rootExports.ToggleButtonGroup.Root).toBe(rootExports.ToggleButtonGroup);
    expect(rootExports.ToggleButtonGroup.Item).toBe(rootExports.ToggleButton);
    expect(rootExports.Menu.Item).toBe(rootExports.MenuItem);
  });
});
