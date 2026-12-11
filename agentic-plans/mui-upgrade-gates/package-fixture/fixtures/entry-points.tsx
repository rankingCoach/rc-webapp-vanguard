/**
 * GATED consumer fixture, default entry: per-component subpaths (arch stream step 2, review row 18). A subpath
 * import is the very same API as the root import (strict type equality), type-only exports included; non-component
 * modules (helpers, hooks, styles) stay root-only.
 */
import {
  Button as RootButton,
  ButtonSizes as RootButtonSizes,
  type ButtonProps as RootButtonProps,
  Menu as RootMenu,
  Text as RootText,
} from '@rankingcoach/vanguard';
import { Button, ButtonSizes, type ButtonProps } from '@rankingcoach/vanguard/Button';
import { Menu } from '@rankingcoach/vanguard/Menu';
import { FontWeights, Text } from '@rankingcoach/vanguard/Text';
// @ts-expect-error [no-subpath] helpers are root-only: no `./hex-to-rgba` subpath
import { hexToRgba } from '@rankingcoach/vanguard/hex-to-rgba';

import type { Equal, Expect } from './_helpers';
import { use } from './_helpers';

export type EntryPointChecks = [
  Expect<Equal<typeof Button, typeof RootButton>>,
  Expect<Equal<typeof ButtonSizes, typeof RootButtonSizes>>,
  Expect<Equal<ButtonProps, RootButtonProps>>,
  Expect<Equal<typeof Menu, typeof RootMenu>>,
  Expect<Equal<typeof Text, typeof RootText>>,
];

use(hexToRgba);

export const EntryPointUsage = () => (
  <>
    <Button size={ButtonSizes.small}>{'Subpath'}</Button>
    <Text fontWeight={FontWeights.medium}>{'Subpath text'}</Text>
  </>
);
