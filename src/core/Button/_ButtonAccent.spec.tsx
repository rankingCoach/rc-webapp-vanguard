import styles from '@vanguard/Button/Button.module.scss';
import { act, appScreen, fireEvent, render } from '@test-utils/test-utils';
import { Button, ButtonProps, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

const getButton = () => appScreen.getByTestId('accent-btn_button') as HTMLButtonElement;
// The icon colour Button hands to Icon ends up on the svg's `color` attribute
const findIconSvg = () => appScreen.findByTestId('accent-btn_icon-svg');
const hasClass = (el: HTMLElement, className: string) => el.classList.contains(className);

describe('Vanguard accent primary & shimmer buttons', () => {
  it.each([
    ['primary', ButtonTypes.primary, styles.buttonPrimary],
    ['shimmer', ButtonTypes.shimmer, styles.buttonShimmer],
  ] as const)('adds the accent class to %s', async (_, type, typeClass) => {
    await render(
      <Button testId={'accent-btn'} type={type} accent>
        Label
      </Button>,
    );
    const btn = getButton();
    expect(hasClass(btn, typeClass)).toBe(true);
    expect(hasClass(btn, styles.accent)).toBe(true);
  });

  it('applies to the default type (primary)', async () => {
    await render(
      <Button testId={'accent-btn'} accent>
        Label
      </Button>,
    );
    const btn = getButton();
    expect(hasClass(btn, styles.buttonPrimary)).toBe(true);
    expect(hasClass(btn, styles.accent)).toBe(true);
  });

  it('has no accent class by default', async () => {
    await render(
      <Button testId={'accent-btn'} type={ButtonTypes.shimmer}>
        Label
      </Button>,
    );
    expect(hasClass(getButton(), styles.accent)).toBe(false);
  });

  it.each([
    ['default', ButtonTypes.default],
    ['secondary', ButtonTypes.secondary],
  ] as const)('ignores accent on %s', async (_, type) => {
    await render(
      <Button testId={'accent-btn'} type={type} accent>
        Label
      </Button>,
    );
    expect(hasClass(getButton(), styles.accent)).toBe(false);
  });

  it('ignores accent on muted and keeps its inverted', async () => {
    await render(<Button testId={'accent-btn'} type={ButtonTypes.muted} inverted accent ariaLabel={'m'} />);
    const btn = getButton();
    expect(hasClass(btn, styles.inverted)).toBe(true);
    expect(hasClass(btn, styles.accent)).toBe(false);
  });

  it.each([
    ['primary', ButtonTypes.primary],
    ['shimmer', ButtonTypes.shimmer],
  ] as const)('accent wins over inverted on %s', async (_, type) => {
    await render(
      <Button testId={'accent-btn'} type={type} inverted accent>
        Label
      </Button>,
    );
    const btn = getButton();
    expect(hasClass(btn, styles.accent)).toBe(true);
    expect(hasClass(btn, styles.inverted)).toBe(false);
  });

  it('keeps the icon on the text colour at rest, on hover and when disabled', async () => {
    const { rerender } = await render(
      <Button testId={'accent-btn'} type={ButtonTypes.shimmer} accent icon={IconNames.add}>
        Label
      </Button>,
    );
    expect((await findIconSvg()).getAttribute('color')).toBe('currentColor');
    act(() => {
      fireEvent.mouseOver(getButton());
    });
    expect((await findIconSvg()).getAttribute('color')).toBe('currentColor');

    rerender(
      <Button testId={'accent-btn'} type={ButtonTypes.shimmer} accent icon={IconNames.add} disabled>
        Label
      </Button>,
    );
    expect((await findIconSvg()).getAttribute('color')).toBe('currentColor');
  });

  it('ignores iconHoverColor', async () => {
    await render(
      <Button testId={'accent-btn'} type={ButtonTypes.primary} accent icon={IconNames.add} iconHoverColor={'#abcdef'}>
        Label
      </Button>,
    );
    act(() => {
      fireEvent.mouseOver(getButton());
    });
    expect((await findIconSvg()).getAttribute('color')).toBe('currentColor');
  });

  it('loading: the default icon follows the text colour and clicks are ignored', async () => {
    const onClick = vi.fn();
    await render(
      <Button testId={'accent-btn'} accent isLoading onClick={onClick}>
        Label
      </Button>,
    );
    expect((await findIconSvg()).getAttribute('color')).toBe('currentColor');
    act(() => {
      fireEvent.click(getButton());
    });
    expect(onClick).not.toHaveBeenCalled();
  });
});

/**
 * Type-level checks: compiled by `tsc -p tsconfig.spec.json`, never run.
 */
const accentTypeChecks = () => {
  const ok: ButtonProps[] = [
    { accent: true },
    { type: ButtonTypes.shimmer, accent: true },
    // allowed by the types (so spreading ButtonProps over a fixed type keeps compiling), ignored at runtime
    { type: ButtonTypes.default, accent: true },
    { type: ButtonTypes.muted, accent: true },
    // accent wins at runtime
    { type: ButtonTypes.primary, inverted: true, accent: true },
  ];

  // A type picked at runtime that can be muted (the recommended tile), or any ButtonTypes value
  const rec = ok.length > 0;
  const dl = ok.length > 1;
  const anyType = ButtonTypes.default as ButtonTypes;
  const existing = [
    <Button
      key={1}
      type={rec ? ButtonTypes.shimmer : dl ? ButtonTypes.primary : ButtonTypes.muted}
      inverted={rec && !dl}
      accent={rec && dl}
    />,
    <Button key={2} type={anyType} accent={false} />,
  ];

  const invalid = [
    // @ts-expect-error accent is a boolean
    <Button key={1} accent={'yes'} />,
  ];

  return [ok, existing, invalid];
};

void accentTypeChecks;
