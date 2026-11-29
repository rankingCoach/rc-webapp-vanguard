/**
 * GATED consumer prop-type contract (owner: "the lib still be a drop in replacement" for exported components).
 * Strict consumer settings (strictNullChecks, strictFunctionTypes), packed d.ts, package-root imports only. Every
 * shape compiled against the published .472 package (2.10.0-release-file-manager-variants.472) and must keep
 * compiling. Sources: rc-webapp consumer tsc (V1, 2026-11-29: BundleBadge.tsx:61, FrequencySelectOption.tsx:84) and
 * the .472 → head exported-props narrowing sweep (data-* numbers, ToggleButton form attributes, theme-typed sx,
 * ToggleButtonGroup Ref<unknown>).
 */
import {
  ComponentContainer,
  type ComponentContainerProps,
  FrostedGlass,
  GlobalStateComponent,
  StyledSVG,
  ToggleButton,
  ToggleButtonGroup,
} from '@rankingcoach/vanguard';
import type React from 'react';
import { useRef } from 'react';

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

export const ConsumerPropCompat = ({ logo }: { logo?: string }) => {
  const groupRef = useRef<HTMLElement>(null);
  return (
    <>
      <StyledSVG src={logo} width={32} height={32} />
      <StyledSVG src={'/a.svg'} fillOpacity={0.2} />
      <ComponentContainer data-index={3}>{'x'}</ComponentContainer>
      <FrostedGlass data-index={3}>{'x'}</FrostedGlass>
      <GlobalStateComponent data-index={3}>{'x'}</GlobalStateComponent>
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
      <ToggleButtonGroup ref={groupRef} sx={(theme: MuiLikeTheme) => ({ gap: theme.spacing(1) })} />
      {/* MUI SxProps arrays may hold null/false holes and typed style objects */}
      <ToggleButtonGroup sx={[{ gap: 8 }, null, false, (theme: MuiLikeTheme) => ({ padding: theme.spacing(1) })]} />
      <ComponentContainer {...toContainerProps({ children: 'x' })} />
      <ToggleButton {...toToggleProps({ value: 'a' })} />
      <ToggleButtonGroup {...toGroupProps({ children: 'x' })} />
    </>
  );
};
