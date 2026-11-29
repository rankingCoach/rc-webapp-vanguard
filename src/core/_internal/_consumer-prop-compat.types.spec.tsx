import { ComponentContainer, type ComponentContainerProps } from '@vanguard/ComponentContainer/ComponentContainer';
import { FrostedGlass } from '@vanguard/FrostedGlass/FrostedGlass';
import { GlobalStateComponent } from '@vanguard/GlobalStateComponent/GlobalStateComponent';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import { ToggleButtonGroup } from '@vanguard/ToggleButtonGroup/ToggleButtonGroup';
import React, { useRef } from 'react';
import { describe, expect, it } from 'vitest';

/**
 * Consumer prop-type contract (owner: "the lib still be a drop in replacement" for exported components). Every shape
 * here compiled against the published .472 package (2.10.0-release-file-manager-variants.472) and must keep compiling:
 * `tsc -p tsconfig.spec.json` (static gate) fails if an exported prop type narrows again. Sources: rc-webapp
 * consumer tsc (V1, 2026-11-29) for StyledSVG, and the .472 → head d.ts narrowing sweep for the rest.
 */
type MuiLikeTheme = { spacing: (n: number) => string };

// A consumer's own props interface (no data-* index signature) handed on as Vanguard props.
interface ConsumerCardProps {
  className?: string;
  children: React.ReactNode;
  id?: string;
}
type ConsumerToggleProps = { value: string; name?: string };

const toContainerProps = (props: ConsumerCardProps): ComponentContainerProps => props;
const toToggleProps = (props: ConsumerToggleProps): React.ComponentProps<typeof ToggleButton> => props;
const toGroupProps = (props: ConsumerCardProps): React.ComponentProps<typeof ToggleButtonGroup> => props;

const ConsumerShapes = ({ logo }: { logo?: string }) => {
  const groupRef = useRef<HTMLElement>(null);
  return (
    <>
      {/* rc-webapp BundleBadge.tsx:61: optional logo url */}
      <StyledSVG src={logo} width={32} height={32} />
      {/* rc-webapp FrequencySelectOption.tsx:84: numeric fill opacity */}
      <StyledSVG src={'/a.svg'} fillOpacity={0.2} />
      {/* numeric data-* attributes */}
      <ComponentContainer data-index={3}>{'x'}</ComponentContainer>
      <FrostedGlass data-index={3}>{'x'}</FrostedGlass>
      <GlobalStateComponent data-index={3}>{'x'}</GlobalStateComponent>
      {/* MUI ToggleButton: native button form attributes and a theme-typed sx callback */}
      <ToggleButton
        value={'a'}
        name={'mode'}
        form={'f'}
        formAction={'/save'}
        formMethod={'post'}
        formNoValidate
        formTarget={'_self'}
        formEncType={'multipart/form-data'}
        sx={(theme: MuiLikeTheme) => ({ padding: theme.spacing(1) })}
      />
      {/* MUI ToggleButtonGroup: Ref<unknown> and a theme-typed sx callback */}
      <ToggleButtonGroup ref={groupRef} sx={(theme: MuiLikeTheme) => ({ gap: theme.spacing(1) })} />
      {/* MUI SxProps arrays may hold null/false holes and typed style objects */}
      <ToggleButtonGroup sx={[{ gap: 8 }, null, false, (theme: MuiLikeTheme) => ({ padding: theme.spacing(1) })]} />
      <ComponentContainer {...toContainerProps({ children: 'x' })} />
      <ToggleButton {...toToggleProps({ value: 'a' })} />
      <ToggleButtonGroup {...toGroupProps({ children: 'x' })} />
    </>
  );
};

describe('consumer prop-type contract', () => {
  it('compiles (enforced by tsc on the spec project)', () => {
    expect(ConsumerShapes).toBeTypeOf('function');
  });
});
