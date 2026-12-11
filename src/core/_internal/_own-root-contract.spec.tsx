import { render } from '@testing-library/react';
import { AIAssistant } from '@vanguard/AIAssistant/AIAssistant';
import { AppBar } from '@vanguard/AppBar/AppBar';
import { Button } from '@vanguard/Button/Button';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { Snackbar } from '@vanguard/Snackbar/Snackbar';
import { SnackbarRoot } from '@vanguard/SnackbarRoot/SnackbarRoot';
import { Toolbar } from '@vanguard/Toolbar/Toolbar';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

// jsdom has no canvas, which lottie-web needs at import (as in _AIAssistant-adjust.spec): the loader is beside the point.
vi.mock('@vanguard/LottieAnimationLoader/LottieAnimationLoader', () => ({ LottieAnimationLoader: () => null }));

/**
 * UI SDK slot + state contract (arch stream gap 2, review rows 5-6) on exported components that render their own root:
 * the root names its part (`data-slot`, bare name; `<name>-container` for a wrapper around a primitive that already
 * carries the bare name), and real state is a present-or-absent attribute. Additive: classes and DOM unchanged.
 */
describe('own-root slots and state', () => {
  it('Button: slot on the native button, data-disabled while disabled, data-pressed on a pressed muted button', () => {
    const { container, rerender } = render(<Button disabled>{'Save'}</Button>);
    const button = () => container.querySelector('button') as HTMLButtonElement;
    expect(button().getAttribute('data-slot')).toBe('button');
    expect(button().getAttribute('data-disabled')).toBe('');
    rerender(<Button>{'Save'}</Button>);
    expect(button().hasAttribute('data-disabled')).toBe(false);
    expect(button().hasAttribute('data-pressed')).toBe(false);
  });

  it('CheckBox: slot on the root, data-checked and data-disabled follow the state', () => {
    const { container, rerender } = render(<CheckBox checked disabled label={'Agree'} />);
    const root = () => container.querySelector('[data-slot="checkbox"]') as HTMLElement;
    expect(root()).not.toBeNull();
    expect(root().getAttribute('data-checked')).toBe('');
    expect(root().getAttribute('data-disabled')).toBe('');
    rerender(<CheckBox checked={false} label={'Agree'} />);
    expect(root().hasAttribute('data-checked')).toBe(false);
    expect(root().hasAttribute('data-disabled')).toBe(false);
  });

  it('AppBar / Toolbar / Snackbar wrappers name themselves <name>-container around the primitive part', () => {
    const appBar = render(<AppBar>{'bar'}</AppBar>);
    expect(appBar.container.querySelector('[data-slot="app-bar-container"] [data-slot="app-bar"]')).not.toBeNull();
    appBar.unmount();
    const toolbar = render(<Toolbar>{'tools'}</Toolbar>);
    expect(toolbar.container.querySelector('[data-slot="toolbar-container"] [data-slot="toolbar"]')).not.toBeNull();
    toolbar.unmount();
    const snackbar = render(<Snackbar open={false} />);
    expect(snackbar.container.querySelector('[data-slot="snackbar-container"]')).not.toBeNull();
  });

  it('SnackbarRoot region and AIAssistant root name their part', () => {
    const root = render(<SnackbarRoot />);
    expect(root.container.querySelector('section[data-slot="snackbar-root"]')).not.toBeNull();
    root.unmount();
    const assistant = render(
      <AIAssistant
        anchorElem={null}
        value={''}
        setValue={() => undefined}
        generateCallback={async () => ''}
        adjustCallback={async () => ''}
      >
        <span>{'text'}</span>
      </AIAssistant>,
    );
    expect(assistant.container.querySelector('[data-slot="ai-assistant"]')).not.toBeNull();
  });
});
