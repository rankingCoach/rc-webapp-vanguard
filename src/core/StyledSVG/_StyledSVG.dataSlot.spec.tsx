import { render, waitFor } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { Icon } from '../Icon/Icon';
import { IconNames } from '../Icon/IconNames';
import { StyledSVG } from './StyledSVG';

// Inline data URI: react-inlinesvg parses it without a network request.
const SVG_SRC = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>')}`;

const svgIn = (container: HTMLElement) =>
  waitFor(() => {
    const el = container.querySelector('svg');
    expect(el).not.toBeNull();
    return el as SVGElement;
  });

describe('StyledSVG data-slot', () => {
  it('slots the inlined svg', async () => {
    const { container } = render(<StyledSVG src={SVG_SRC} />);
    expect((await svgIn(container)).getAttribute('data-slot')).toBe('styled-svg');
  });

  it('lets a consumer data-slot win', async () => {
    const { container } = render(<StyledSVG src={SVG_SRC} {...{ 'data-slot': 'mine' }} />);
    expect((await svgIn(container)).getAttribute('data-slot')).toBe('mine');
  });

  it('inside Icon: the svg is styled-svg, the Icon root keeps its own slot', async () => {
    const { container } = render(<Icon>{IconNames.caretDown}</Icon>);
    const svg = await svgIn(container);
    expect(svg.getAttribute('data-slot')).toBe('styled-svg');
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('icon');
  });
});

describe('StyledSVG accessible text', () => {
  it('renders markup-like title and description props as literal text', async () => {
    const title = '<b>x</b><script>y</script>';
    const description = 'Read the <em>description</em>.';
    const { container } = render(<StyledSVG role="img" src={SVG_SRC} title={title} description={description} />);

    const svg = await svgIn(container);
    expect(svg).toHaveAccessibleName(title);
    expect(svg.querySelector('title')?.textContent).toBe(title);
    expect(svg.querySelector('desc')?.textContent).toBe(description);
    expect(svg.querySelector('title *, desc *')).toBeNull();
  });

  it('preserves entity spellings in props supplied as plain text', async () => {
    const title = 'Research &amp; Development';
    const description = 'Use &lt; and &gt; as text.';
    const { container } = render(<StyledSVG role="img" src={SVG_SRC} title={title} description={description} />);

    const svg = await svgIn(container);
    expect(svg).toHaveAccessibleName(title);
    expect(svg.querySelector('desc')?.textContent).toBe(description);
  });
});
