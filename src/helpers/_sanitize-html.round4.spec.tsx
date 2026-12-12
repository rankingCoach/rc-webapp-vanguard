import { Text } from '@vanguard/Text/Text';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

// Review 35 F1 and F4 and the watchdog's plain-text identity rows. Red at 76df9085.

/** The server HTML as a browser parses it. */
const dom = (element: ReactElement) => {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
};
const text = (element: ReactElement) => dom(element).textContent ?? '';
const marker = (container: HTMLElement) => container.querySelector('.see-more-content')?.textContent ?? null;

describe('R35 F1 / R36 F1: the maxLines overflow marker uses the 4.x measure (source length > 100)', () => {
  it('the rc review card: six bold lines joined by <br>, maxLines 4', () => {
    const description = Array.from({ length: 6 }, (_, i) => `<b>Review line ${i}</b>`).join('<br>');
    expect(description).toHaveLength(140);
    const container = dom(
      <Text translate={false} maxLines={4} seeMore={{ seeMoreContent: '...' }}>
        {description}
      </Text>,
    );
    expect(container.querySelector('.see-more')).not.toBeNull();
    expect(marker(container)).toBe('...');
  });

  // 4.x: the marker shows when the (source) string is longer than 100. Plain text: source = displayed.
  it.each([true, false])(
    'plain text around the 100-character threshold is identical to 4.x (translate=%s)',
    (translate) => {
      for (const length of [1, 99, 100, 101, 150]) {
        const value = 'x'.repeat(length);
        const container = dom(
          <Text translate={translate} maxLines={2} seeMore={{ seeMoreContent: <span>more</span> }}>
            {value}
          </Text>,
        );
        expect(marker(container), `length ${length}`).toBe(length > 100 ? 'more' : null);
        expect(container.querySelector('.see-more')?.firstChild?.textContent, `length ${length}`).toBe(value);
      }
    },
  );

  it('R36 F1: newlines that do not break (seeMore turns allowNewLines off) add no marker', () => {
    const container = dom(
      <Text translate={false} allowNewLines maxLines={4} seeMore={{ seeMoreContent: '...' }}>
        {'a\nb\nc\nd\ne'}
      </Text>,
    );
    expect(marker(container)).toBeNull();
  });

  // review 36 F1: the 4.x measure exactly, the string as passed with its markup
  it.each([true, false])('markup around the 100-unit source threshold (translate=%s)', (translate) => {
    for (const length of [99, 100, 101]) {
      const value = `<b>${'x'.repeat(length - 7)}</b>`;
      expect(value).toHaveLength(length);
      const container = dom(
        <Text translate={translate} maxLines={2} seeMore={{ seeMoreContent: <span>more</span> }}>
          {value}
        </Text>,
      );
      // a translated string with elements renders without the see-more variants, as in 4.x
      expect(marker(container), `length ${length}`).toBe(!translate && length > 100 ? 'more' : null);
    }
  });

  it('entities count in source units, as in 4.x', () => {
    const container = dom(
      <Text translate={false} maxLines={2} seeMore={{ seeMoreContent: <span>more</span> }}>
        {'&amp;'.repeat(21)}
      </Text>,
    );
    expect(marker(container)).toBe('more');
  });
});

describe('plain-text truncation is identical to 4.x around every threshold', () => {
  // 4.x: see-more shows when the string is longer than maxChar; the cut keeps the first maxChar characters and adds
  // '...'. Plain text: the source is the displayed text, so both rules give the same result.
  const CASES = [1, 5, 29, 30, 31].flatMap((maxChar) =>
    [maxChar - 1, maxChar, maxChar + 1]
      .filter((length) => length > 0)
      .flatMap((length) => [true, false].map((translate) => [maxChar, length, translate] as const)),
  );
  const value = (length: number) => 'abcdefghij klmnopqrst uvwxyz ABCDEFGHIJ'.slice(0, length);

  it.each(CASES)('boolean seeMore, maxChar %i, length %i (translate=%s)', (maxChar, length, translate) => {
    const out = text(
      <Text translate={translate} seeMore maxChar={maxChar}>
        {value(length)}
      </Text>,
    );
    expect(out).toBe(length > maxChar ? `${value(length).slice(0, maxChar)}... See More` : value(length));
  });

  it.each(CASES)('collapsed seeMore object, maxChar %i, length %i (translate=%s)', (maxChar, length, translate) => {
    const out = text(
      <Text
        translate={translate}
        maxChar={maxChar}
        seeMore={{ seeMoreContent: <span>more</span>, seeLessContent: <span>less</span> }}
      >
        {value(length)}
      </Text>,
    );
    expect(out).toBe(length > maxChar ? `${value(length).slice(0, maxChar)}...more` : value(length));
  });
});

describe('R35 F4: animated words keep their formatting, one wrapper per word as in 4.x', () => {
  const words = (container: HTMLElement) =>
    [...(container.firstElementChild?.children ?? [])].map((word) => ({
      text: word.textContent,
      bold: word.querySelector('b')?.textContent ?? null,
      link: word.querySelector('a')?.textContent ?? null,
    }));

  it('A <b>bold phrase</b> comes next: five wrappers, both phrase words bold', () => {
    const container = dom(
      <Text translate={false} animateWords={{ animation: 'fade-up' }}>
        {'A <b>bold phrase</b> comes next'}
      </Text>,
    );
    expect(words(container)).toEqual([
      { text: 'A ', bold: null, link: null },
      { text: 'bold ', bold: 'bold ', link: null },
      { text: 'phrase ', bold: 'phrase', link: null },
      { text: 'comes ', bold: null, link: null },
      { text: 'next', bold: null, link: null },
    ]);
  });

  it('the WithAnimateWords story string: the same nine wrappers and texts as 4.x, "#27" now bold too', () => {
    const container = dom(
      <Text translate={false} animateWords={{ duration: 200, delay: 50, animation: 'fade-up' }}>
        {'Testing qa is <b>ranked #27</b> for Tracy — CA'}
      </Text>,
    );
    expect(words(container).map((word) => word.text)).toEqual([
      'Testing ',
      'qa ',
      'is ',
      'ranked ',
      '#27 ',
      'for ',
      'Tracy ',
      '— ',
      'CA',
    ]);
    expect(words(container).map((word) => word.bold)).toEqual([
      null,
      null,
      null,
      'ranked ',
      '#27',
      null,
      null,
      null,
      null,
    ]);
  });

  it('a link stays one link in the word where it starts', () => {
    const container = dom(
      <Text translate={false} animateWords={{ animation: 'fade-up' }}>
        {'go <a href="/x">to the page</a> now'}
      </Text>,
    );
    expect(container.querySelectorAll('a')).toHaveLength(1);
    expect(words(container)).toEqual([
      { text: 'go ', bold: null, link: null },
      { text: 'to the page ', bold: null, link: 'to the page' },
      { text: 'now', bold: null, link: null },
    ]);
  });

  it('an element with an id stays whole (no duplicate ids)', () => {
    const container = dom(
      <Text translate={false} animateWords={{ animation: 'fade-up' }}>
        {'a <span id="x">b c</span> d'}
      </Text>,
    );
    expect(container.querySelectorAll('#x')).toHaveLength(1);
    expect(words(container).map((word) => word.text)).toEqual(['a ', 'b c ', 'd']);
  });

  it('nested formatting is repeated per word', () => {
    const container = dom(
      <Text translate={false} animateWords={{ animation: 'fade-up' }}>
        {'<b>x <i>y z</i></b>'}
      </Text>,
    );
    expect(container.firstElementChild?.innerHTML).toContain('<b>x </b>');
    expect([...container.querySelectorAll('b > i')].map((i) => i.textContent)).toEqual(['y ', 'z']);
  });

  it('R36 F3: an empty inline element stays, in the next word', () => {
    const container = dom(
      <Text translate={false} animateWords={{ animation: 'fade-up' }}>
        {'Read <span title="detail"></span>now'}
      </Text>,
    );
    expect(container.querySelectorAll('span[title="detail"]')).toHaveLength(1);
    expect(words(container).map((word) => word.text)).toEqual(['Read ', 'now']);
  });

  it('a highlight in animated text marks the word without a stray style fragment', () => {
    const container = dom(
      <Text
        translate={false}
        highlightWords={['selected']}
        highlightMode="bold"
        animateWords={{ animation: 'fade-up' }}
      >
        {'Look selected here'}
      </Text>,
    );
    expect(container.textContent).toBe('Look selected here');
    expect(container.querySelector('span[style*="font-weight:bold"]')?.textContent).toBe('selected');
  });
});
