import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findOldNameSites, renamedComponents } from './check-controlled-prop-callers.mjs';

/**
 * R1-9 F1: a caller merged after a controlled-prop rename (BusinessLogoSquareEditor's `Slider onChange`) passed tsc-less
 * review and its own specs while the sliders did nothing. This gate runs the codemod in dry run over src/** and fails on
 * any old-name site of a component the prop-type gate already records as renamed.
 */
const repo = path.resolve(__dirname, '..');

describe('controlled-prop caller gate', () => {
  it('reads the renamed components from allow.removedProps', () => {
    expect(renamedComponents()).toEqual(expect.arrayContaining(['Menu', 'Slider', 'ToggleButtonGroup']));
  });

  it('src/** has no caller left that passes an old controlled-prop name', () => {
    const sites = findOldNameSites(path.join(repo, 'src'), renamedComponents());
    expect(sites).toEqual([]);
  });

  describe('fixture', () => {
    let src: string;
    const write = (rel: string, text: string) => {
      fs.mkdirSync(path.dirname(path.join(src, rel)), { recursive: true });
      fs.writeFileSync(path.join(src, rel), text);
    };
    beforeEach(() => {
      src = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-callers-'));
      write('core/Slider/Slider.tsx', 'export const Slider = (p: any) => null;\n');
      write('core/Menu/Menu.tsx', 'export const Menu = (p: any) => null;\n');
    });
    afterEach(() => fs.rmSync(src, { recursive: true, force: true }));

    it('finds an old name through an @vanguard alias, a relative path and next to a spread', () => {
      write(
        'common/Editor/Editor.tsx',
        "import { Slider } from '@vanguard/Slider/Slider';\nexport const E = () => <Slider onChange={(_e, v) => v} />;\n",
      );
      write(
        'core/Other/Other.tsx',
        "import { Menu } from '../Menu/Menu';\nexport const O = (p: any) => <Menu {...p} onClose={() => {}} />;\n",
      );
      const sites = findOldNameSites(src, ['Slider', 'Menu']);
      expect(sites.map((s: { file: string }) => s.file).sort()).toEqual([
        path.join('common', 'Editor', 'Editor.tsx'),
        path.join('core', 'Other', 'Other.tsx'),
      ]);
    });

    it('checks only removed names when a component also has a same-name signature migration', () => {
      write(
        'common/Demo.tsx',
        "import { Tabs } from '@vanguard/Tabs/Tabs';\nexport const Demo = () => <Tabs onValueChange={handleValue} />;\n",
      );
      expect(findOldNameSites(src, ['Tabs'])).toEqual([]);
      write(
        'common/Demo.tsx',
        "import { Tabs } from '@vanguard/Tabs/Tabs';\nexport const Demo = () => <Tabs onChange={handleOld} onValueChange={handleValue} />;\n",
      );
      expect(findOldNameSites(src, ['Tabs'])).toHaveLength(1);
    });

    it('passes the new names, and ignores a same-named component from elsewhere', () => {
      write(
        'common/Editor/Editor.tsx',
        "import { Slider } from '@vanguard/Slider/Slider';\nexport const E = () => <Slider onValueChange={(v) => v} />;\n",
      );
      write('common/Own/Slider.tsx', 'export const Slider = (p: any) => null;\n');
      write(
        'common/Own/Use.tsx',
        "import { Slider } from './Slider';\nexport const U = () => <Slider onChange={() => {}} />;\n",
      );
      expect(findOldNameSites(src, ['Slider'])).toEqual([]);
    });
  });
});
