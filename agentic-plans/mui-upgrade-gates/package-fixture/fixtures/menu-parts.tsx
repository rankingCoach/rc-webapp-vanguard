/**
 * GATED consumer fixture, default entry: Menu compound parts (arch stream gap 1, watchdog ruling (a)). The parts are
 * static members, so `Menu` keeps its exact props (ComponentProps unchanged) and keeps working when consumers wrap it
 * (memo, re-export, a forwarding component); the parts type-check as UI SDK-style composition.
 */
import { Menu, type MenuProps } from '@rankingcoach/vanguard/Menu';
import React, { memo } from 'react';
import type { Equal, Expect } from './_helpers';

export { Menu as ReexportedMenu } from '@rankingcoach/vanguard/Menu';

export type MenuPartsChecks = [
  Expect<Equal<React.ComponentProps<typeof Menu>, MenuProps>>,
  Expect<Equal<React.ComponentProps<typeof MemoMenu>, MenuProps>>,
];

const MemoMenu = memo(Menu);
const ForwardingMenu = (props: MenuProps) => <Menu {...props} />;

export const MenuPartsUsage = ({ anchor }: { anchor: HTMLElement | null }) => (
  <>
    <MemoMenu open anchorEl={anchor} onOpenChange={() => undefined} items={[{ key: 'a', children: 'A' }]} />
    <ForwardingMenu open={false} anchorEl={anchor} />
    <Menu.Root onOpenChange={(open, details) => [open, details.reason, details.event]}>
      <Menu.Trigger render={<a href="#menu" className="trigger" />}>{'Actions'}</Menu.Trigger>
      <Menu.Popup anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Menu.Item>{'One'}</Menu.Item>
      </Menu.Popup>
    </Menu.Root>
    {/* @ts-expect-error [Menu.Root.open] boolean only */}
    <Menu.Root open="yes" />
  </>
);
