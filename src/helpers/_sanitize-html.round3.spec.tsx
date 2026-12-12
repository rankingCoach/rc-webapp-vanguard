import { Text } from '@vanguard/Text/Text';
import { act, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sanitizeHTMLToReactNode } from './sanitize-html';

// Review 34 (R1) F1, F3, F4. Red at a046e19f.
const html = (markup: string) => renderToString(<>{sanitizeHTMLToReactNode(markup).children}</>);

/** The server HTML as a browser parses it. */
const dom = (element: ReactElement) => {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  return container;
};
const text = (element: ReactElement) => dom(element).textContent ?? '';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  vi.restoreAllMocks();
});

const hydrationErrors = async (element: ReactElement) => {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  document.body.appendChild(container);
  const errors: unknown[] = [];
  const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args));
  await act(async () => {
    hydrateRoot(container, element, { onRecoverableError: (error) => errors.push(error) });
  });
  consoleError.mockRestore();
  container.remove();
  return errors;
};

/*
 * F1: every Text transform works on displayed text. Each input: [name, source, displayed text, a displayed substring to
 * highlight, whether the source has elements]. A translated string with elements renders as markup without transforms
 * (as in round 1 and 4.x); `translate={false}` always transforms.
 */
const INPUTS = [
  ['plain', 'Tom and Jerry', 'Tom and Jerry', 'and', false],
  ['named entity', 'Tom &amp; Jerry', 'Tom & Jerry', '&', false],
  ['numeric entity', 'Caf&#233; &#x26; more', 'Café & more', 'é', false],
  ['escaped markup', '&lt;b&gt;x&lt;/b&gt; y', '<b>x</b> y', '<b>', false],
  ['double-escaped', '&amp;lt;i&amp;gt; z', '&lt;i&gt; z', '&lt;', false],
  ['markup', '<b>Tom</b> &amp; Jerry', 'Tom & Jerry', '&', true],
] as const;

const MATRIX = INPUTS.flatMap((input) => [true, false].map((translate) => [translate, ...input] as const));
/** Transforms apply: always without translation, and to translated strings without elements. */
const transforms = (translate: boolean, hasMarkup: boolean) => !translate || !hasMarkup;

const highlighted = (container: HTMLElement) =>
  [...container.querySelectorAll('span[style*="background-color"]')].map((span) => span.textContent);

describe('F1: Text transforms work on displayed text (translate × input × transform)', () => {
  it.each(MATRIX)('highlightWords (translate=%s, %s)', (translate, _name, source, displayed, word, hasMarkup) => {
    const container = dom(
      <Text translate={translate} highlightWords={[word]} highlightColor="yellow">
        {source}
      </Text>,
    );
    expect(container.textContent).toBe(displayed);
    expect(highlighted(container)).toEqual(transforms(translate, hasMarkup) ? [word] : []);
  });

  it.each(MATRIX)('allowNewLines (translate=%s, %s)', (translate, _name, source, displayed, _word, hasMarkup) => {
    const container = dom(
      <Text translate={translate} allowNewLines>
        {`${source}\nnext`}
      </Text>,
    );
    expect(container.textContent).toBe(transforms(translate, hasMarkup) ? `${displayed}next` : `${displayed}\nnext`);
    expect(container.querySelectorAll('br')).toHaveLength(transforms(translate, hasMarkup) ? 1 : 0);
  });

  it.each(MATRIX)(
    'seeMore with maxChar (translate=%s, %s)',
    (translate, _name, source, displayed, _word, hasMarkup) => {
      const out = text(
        <Text translate={translate} seeMore maxChar={5}>
          {source}
        </Text>,
      );
      expect(out).toBe(transforms(translate, hasMarkup) ? `${displayed.slice(0, 5)}... See More` : displayed);
    },
  );

  it.each(MATRIX)(
    'seeMore content with maxChar, collapsed (translate=%s, %s)',
    (translate, _name, source, displayed, _word, hasMarkup) => {
      const out = text(
        <Text
          translate={translate}
          maxChar={5}
          seeMore={{ seeMoreContent: <span>more</span>, seeLessContent: <span>less</span> }}
        >
          {source}
        </Text>,
      );
      expect(out).toBe(transforms(translate, hasMarkup) ? `${displayed.slice(0, 5)}...more` : displayed);
    },
  );

  it.each(MATRIX)('seeMore with maxLines (translate=%s, %s)', (translate, _name, source, displayed) => {
    const out = text(
      <Text translate={translate} maxLines={2} seeMore={{ seeMoreContent: <span>more</span> }}>
        {source}
      </Text>,
    );
    expect(out).toBe(displayed);
  });

  it.each(MATRIX)('animateWords (translate=%s, %s)', (translate, _name, source, displayed) => {
    expect(
      text(
        <Text translate={translate} animateWords={{ animation: 'fade-up' }}>
          {source}
        </Text>,
      ),
    ).toBe(displayed);
  });

  it.each(MATRIX)(
    'a replacement value carrying the input (translate=%s, %s)',
    (translate, _name, source, displayed, word, hasMarkup) => {
      const container = dom(
        <Text translate={translate} replacements={{ value: source }} highlightWords={[word]} highlightColor="yellow">
          {'Value: %value%'}
        </Text>,
      );
      expect(container.textContent).toBe(`Value: ${displayed}`);
      expect(highlighted(container)).toEqual(transforms(translate, hasMarkup) ? [word] : []);
    },
  );

  it('keeps the real elements of a transformed string', () => {
    const container = dom(
      <Text translate={false} highlightWords={['&']} highlightColor="yellow">
        {'<b>Tom</b> &amp; Jerry'}
      </Text>,
    );
    expect(container.querySelector('b')?.textContent).toBe('Tom');
  });
});

describe('F1: the review 34 repros', () => {
  it('highlight & in "Tom &amp; Jerry" keeps "Tom & Jerry"', () => {
    const container = dom(
      <Text highlightWords={['&']} highlightColor="yellow">
        {'Tom &amp; Jerry'}
      </Text>,
    );
    expect(container.textContent).toBe('Tom & Jerry');
    expect(highlighted(container)).toEqual(['&']);
  });

  it('highlight é finds &#233;', () => {
    const container = dom(
      <Text highlightWords={['é']} highlightColor="yellow">
        {'Caf&#233;'}
      </Text>,
    );
    expect(highlighted(container)).toEqual(['é']);
  });

  it.each([true, false])('allowNewLines turns an encoded newline into a line break (translate=%s)', (translate) => {
    const container = dom(
      <Text translate={translate} allowNewLines>
        {'A&#10;B'}
      </Text>,
    );
    expect(container.querySelectorAll('br')).toHaveLength(1);
    expect(container.textContent).toBe('AB');
  });

  it('a highlight in a replacement keeps an entity-encoded amount (PaymentLockBanner shape)', () => {
    // built at run time: a literal no-break space in the spec source could be normalised by tooling
    const NBSP = String.fromCharCode(0xa0);
    const amount = `1${NBSP}000${NBSP}€`;
    expect(amount).toHaveLength(7);
    const container = dom(
      <Text replacements={{ amount: '1&nbsp;000&nbsp;&euro;' }} highlightWords={[amount]} highlightColor="yellow">
        {'Open balance: %amount%'}
      </Text>,
    );
    expect(container.textContent).toBe(`Open balance: ${amount}`);
    expect(highlighted(container)).toEqual([amount]);
  });

  it.each([true, false])('truncation never cuts inside an entity (translate=%s)', (translate) => {
    for (let maxChar = 1; maxChar < 'A & B é C'.length; maxChar++) {
      const out = text(
        <Text translate={translate} seeMore maxChar={maxChar}>
          {'A &amp; B &#233; C'}
        </Text>,
      );
      expect(out).toBe(`${'A & B é C'.slice(0, maxChar)}... See More`);
    }
  });

  it.each([true, false])('see-more maxChar counts displayed characters (translate=%s)', (translate) => {
    const source = '&amp;'.repeat(30);
    expect(
      text(
        <Text translate={translate} seeMore maxChar={40}>
          {source}
        </Text>,
      ),
    ).toBe('&'.repeat(30));
    // the maxLines marker keeps the 4.x measure: translate=false the string as passed (150 > 100), translate=true
    // the decoded text (30), review 37 F1
    expect(
      text(
        <Text translate={translate} maxLines={2} seeMore={{ seeMoreContent: <span>more</span> }}>
          {source}
        </Text>,
      ),
    ).toBe(`${'&'.repeat(30)}${translate ? '' : 'more'}`);
  });

  it('a case-insensitive highlight marks every occurrence once', () => {
    const container = dom(
      <Text translate={false} highlightWords={['tom']} highlightCaseInsensitive highlightColor="yellow">
        {'Tom &amp; tom'}
      </Text>,
    );
    expect(highlighted(container)).toEqual(['Tom', 'tom']);
    expect(container.textContent).toBe('Tom & tom');
  });

  it('a case-sensitive highlight marks the first occurrence, as before', () => {
    const container = dom(
      <Text translate={false} highlightWords={['tom']} highlightColor="yellow">
        {'tom &amp; tom'}
      </Text>,
    );
    expect(highlighted(container)).toEqual(['tom']);
  });

  it('a highlight word never matches inside markup', () => {
    const container = dom(
      <Text translate={false} highlightWords={['span']} highlightColor="yellow">
        {'<span class="span">x</span> span'}
      </Text>,
    );
    expect(container.querySelector('.span')?.textContent).toBe('x');
    expect(highlighted(container)).toEqual(['span']);
  });

  it('animated words keep their markup and decode once', () => {
    const container = dom(
      <Text translate={false} animateWords={{ animation: 'fade-up' }}>
        {'<b>a b</b> &amp;lt;'}
      </Text>,
    );
    // review 35 F4: one animated word each, both bold
    expect([...container.querySelectorAll('b')].map((b) => b.textContent)).toEqual(['a ', 'b']);
    expect(container.textContent).toBe('a b &lt;');
  });
});

describe('F4: CSS comments in inline style', () => {
  it.each([
    ['color:red; /* note */ font-weight:bold', 'color:red;font-weight:bold'],
    ['color:red/* trailing */', 'color:red'],
    ['/* lead */color:red', 'color:red'],
    ['color:red; /* font-size: 99px; */ font-style:italic', 'color:red;font-style:italic'],
    ['color:red; /* unclosed font-weight:bold', 'color:red'],
  ])('%s keeps %s', (style, kept) => {
    expect(html(`<span style="${style}">x</span>`)).toBe(`<span style="${kept}">x</span>`);
  });

  it.each([
    'co/**/lor:red',
    'color/**/:red',
    'background-color:url/**/(https://x.test/a.png)',
    'background-color:var(--a, url/**/(https://x.test/a.png))',
    'color:red/**/;position:fixed',
    'position/**/:fixed',
  ])('a comment does not smuggle %s', (style) => {
    const out = html(`<span style="${style}">x</span>`);
    expect(out).not.toMatch(/url|position|co lor/);
    expect(out).not.toMatch(/style="[^"]*background/);
  });
});

describe('F3: unwrapped block content keeps word boundaries', () => {
  const COMPACT = '<table><tr><td>Name</td><td>Value</td></tr><tr><td>Status</td><td>Active</td></tr></table>';

  it('a compact table reads as words', () => {
    expect(text(<Text translate={false}>{COMPACT}</Text>)).toBe('Name Value Status Active');
  });

  it.each([
    ['<td>A</td>', 'A'],
    ['x<td>A</td>y', 'x A y'],
    ['<td><b>Name</b></td><td>Value</td>', 'Name Value'],
    ['<table><tr><td>A</td><td></td><td>B</td></tr></table>', 'A B'],
    ['<table>\n<tr>\n<td>A</td>\n<td>B</td>\n</tr>\n</table>', '\n\nA\nB\n\n'],
    ['<td>A </td><td> B</td>', 'A  B'],
    ['<caption>Cap</caption><tr><th>H</th></tr>', 'Cap H'],
    ['<section>One</section><section>Two</section>', 'One Two'],
    ['<b>Name</b><article>x</article>', 'Name x'],
    ['<dl><dt>Term</dt><dd>Def</dd></dl>', 'Term Def'],
    ['<header>H</header><footer>F</footer>', 'H F'],
    ['<figure>Img<figcaption>Cap</figcaption></figure>', 'Img Cap'],
  ])('%j reads %j', (markup, expected) => {
    expect(text(<Text translate={false}>{markup}</Text>)).toBe(expected);
  });

  it.each([
    ['a<font>b</font>c', 'abc'],
    ['a<a href="/x">b<a href="/y">c</a></a>d', 'abcd'],
    ['a<script>x</script>b', 'ab'],
    ['a<label>b</label>c', 'abc'],
  ])('inline unwraps add nothing: %j reads %j', (markup, expected) => {
    expect(text(<Text translate={false}>{markup}</Text>)).toBe(expected);
  });

  it('a nested heading in a heading Text is a block boundary', () => {
    expect(
      text(
        <Text translate={false} type={'heading-2' as never}>
          {'A<h3>B</h3>C'}
        </Text>,
      ),
    ).toBe('A B C');
  });

  it('a compact table still hydrates without errors', async () => {
    expect(await hydrationErrors(<Text translate={false}>{COMPACT}</Text>)).toEqual([]);
  });
});
