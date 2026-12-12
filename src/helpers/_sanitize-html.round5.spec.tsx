import { Text } from '@vanguard/Text/Text';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

// Review 37 F1 and F2 (red at 2f0182a1), review 38 F1 (red at 5737d6bf).

/** The server HTML as a browser parses it. */
const dom = (element: ReactElement) => {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
};
const marker = (container: HTMLElement) => container.querySelector('.see-more-content')?.textContent ?? null;
const linesMarker = (translate: boolean, value: string) =>
  marker(
    dom(
      <Text translate={translate} maxLines={4} seeMore={{ seeMoreContent: '...' }}>
        {value}
      </Text>,
    ),
  );

describe('R37 F1: the maxLines marker measures what 4.x measured on each path', () => {
  // 4.x: translate=true measured parse(value), the decoded text; translate=false the string as passed
  it('the review input: 21 entities, 105 source units, 21 displayed', () => {
    const value = '&#65;'.repeat(21);
    expect(value).toHaveLength(105);
    expect(linesMarker(true, value)).toBeNull();
    expect(linesMarker(false, value)).toBe('...');
  });

  it.each([99, 100, 101])('decoded entities, %i displayed characters', (count) => {
    const value = '&amp;'.repeat(count);
    expect(linesMarker(true, value), 'translate').toBe(count > 100 ? '...' : null);
    expect(linesMarker(false, value), 'translate=false').toBe('...');
  });
});

describe('R37 F2: a translation that had any element (or comment) skips the transforms, as in 4.x', () => {
  const long = 'a long label text';

  it('an element the allow-list unwraps: no truncation, no See More', () => {
    const container = dom(
      <Text seeMore maxChar={8}>
        {`<label>${long}</label>`}
      </Text>,
    );
    expect(container.textContent).toBe(long);
    expect(container.textContent).not.toContain('See More');
  });

  it('a comment between text nodes: no truncation, no See More', () => {
    const container = dom(
      <Text seeMore maxChar={8}>
        {`a long<!-- x --> label text`}
      </Text>,
    );
    expect(container.textContent).toBe(long);
  });

  // review 38 F1: html-react-parser 3.0.16 drops comments and directives at the top level and returns a string when
  // exactly one text node is left, so 4.x transformed these
  it.each([
    ['a leading comment', `<!-- x -->${long}`],
    ['a trailing comment', `${long}<!-- x -->`],
    ['a leading directive', `<?x?>${long}`],
    ['a trailing directive', `${long}<?x?>`],
    ['a leading doctype', `<!doctype html>${long}`],
    ['two leading comments', `<!--a--><!--b-->${long}`],
  ])('one text run with %s: truncated with See More, as in 4.x', (_, value) => {
    const container = dom(
      <Text seeMore maxChar={8}>
        {value}
      </Text>,
    );
    expect(container.textContent).toBe(`${long.slice(0, 8)}... See More`);
  });

  it('a directive between text nodes: no truncation, no See More', () => {
    const container = dom(
      <Text seeMore maxChar={8}>
        {`a long<?x?> label text`}
      </Text>,
    );
    expect(container.textContent).toBe(long);
  });

  it('plain text is still truncated', () => {
    const container = dom(
      <Text seeMore maxChar={8}>
        {long}
      </Text>,
    );
    expect(container.textContent).toBe(`${long.slice(0, 8)}... See More`);
  });
});
