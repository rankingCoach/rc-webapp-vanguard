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

  // Scans all of src/** with the codemod (~1.6 s alone); under a loaded machine it passed 5 s (2026-12-12), so it gets
  // its own timeout. The assertion is unchanged.
  it('src/** has no caller left that passes an old controlled-prop name', { timeout: 60_000 }, () => {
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


    it('reports legacy same-name Tabs callbacks through the public barrel and the component directory', () => {
      write('core/Tabs/index.ts', 'export const Tabs = (props: unknown) => null;');
      write('index.ts', "export { Tabs } from './core/Tabs';");
      write('common/Demo/Barrel.tsx', `import { Tabs as PanelTabs } from '../../index';
        export const Demo = () => <PanelTabs onValueChange={(_, details) => details.stopPropagation()} />;`);
      write('common/Demo/Directory.tsx', `import { Tabs } from '../../core/Tabs';
        export const Demo = () => <Tabs onValueChange={(_, { type }) => record(type)} />;`);
      expect(findOldNameSites(src, ['Tabs']).map((site: { file: string }) => site.file).sort()).toEqual([
        path.join('common', 'Demo', 'Barrel.tsx'),
        path.join('common', 'Demo', 'Directory.tsx'),
      ]);
    });

    it('reports an old prop in an asserted spread from the public barrel and accepts new props from the same imports', () => {
      write('core/Tabs/index.ts', 'export const Tabs = (props: unknown) => null;');
      write('index.ts', "export { Tabs } from './core/Tabs';");
      write('common/Demo/Barrel.tsx', `import { Tabs } from '../../index';
        export const Demo = () => <Tabs {...({ onChange: oldHandler } as any)} />;`);
      write('common/Demo/Directory.tsx', `import { Tabs } from '../../core/Tabs';
        export const Demo = () => <Tabs onValueChange={(_, details) => details.cancel()} />;`);
      expect(findOldNameSites(src, ['Tabs']).map((site: { file: string }) => site.file)).toEqual([
        path.join('common', 'Demo', 'Barrel.tsx'),
      ]);
    });

    it('reports a mutable same-name handler and accepts known change details with rest destructuring', () => {
      write('core/Tabs/index.ts', 'export const Tabs = (props: unknown) => null;');
      write('common/Mutable.tsx', `import { Tabs } from '@vanguard/Tabs';
        let change: (value: string, event: React.SyntheticEvent) => void = () => {};
        change = (_, event) => event.stopPropagation();
        export const Demo = () => <Tabs onValueChange={change} />;`);
      write('common/Current.tsx', `import { Tabs } from '@vanguard/Tabs';
        export const Demo = () => <Tabs onValueChange={(_, { reason, ...details }) => record(reason, details.source)} />;`);
      expect(findOldNameSites(src, ['Tabs']).map((site: { file: string }) => site.file)).toEqual([
        path.join('common', 'Mutable.tsx'),
      ]);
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
