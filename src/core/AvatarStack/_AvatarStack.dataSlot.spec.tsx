import { render } from '@test-utils/test-utils';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';

import { AvatarStack } from './AvatarStack';

const slot = (container: HTMLElement, name: string) => container.querySelector(`[data-slot="${name}"]`) as HTMLElement;

describe('AvatarStack data-slot contract', () => {
  it('slots the existing elements', () => {
    const { container } = render(<AvatarStack className={'mine'} items={[{ image: 'avatar.png' }]} />);
    expect(slot(container, 'avatar-stack').tagName).toBe('DIV');
    expect(slot(container, 'avatar-stack-item').tagName).toBe('DIV');
    expect(slot(container, 'avatar-stack-avatar').tagName).toBe('DIV');
    expect(slot(container, 'avatar-stack-image').tagName).toBe('IMG');
    expect(slot(container, 'avatar-stack').classList.contains('mine')).toBe(true);
  });

  it.each([
    ['default', undefined, 'max-content', ''],
    ['default', '180px', '180px', '-16px'],
    ['', undefined, '180px', '-16px'],
    [null, undefined, '180px', '-16px'],
  ] as const)('uses the intrinsic stack only for the implicit default-look width (%s, %s)', (look, width, expected, left) => {
    const previous = document.body.getAttribute('data-design-language');
    if (look === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', look);
    try {
      const { container } = render(<AvatarStack stackWidth={width} items={[{ image: 'avatar.png' }]} />);
      expect(slot(container, 'avatar-stack').style.width).toBe(expected);
      expect(slot(container, 'avatar-stack-avatar').style.left).toBe(left);
    } finally {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
    }
  });

  it('restores a distributed implicit-width stack in the default look before hydration', () => {
    const config = { preset: 'default', behaviour: { 'avatarStack.layout': 'distributed' } } as const;
    const html = renderToString(
      <VanguardThemeProvider config={config}>
        <AvatarStack items={[{ image: 'avatar.png' }]} />
      </VanguardThemeProvider>,
    );

    const container = document.createElement('div');
    container.innerHTML = html;
    expect(slot(container, 'avatar-stack').style.width).toBe('180px');
    expect(slot(container, 'avatar-stack-avatar').style.left).toBe('-16px');
  });
});
