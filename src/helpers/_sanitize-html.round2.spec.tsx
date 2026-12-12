import { Text } from '@vanguard/Text/Text';
import { act, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sanitizeHTMLToReactNode } from './sanitize-html';

// Review 33 (R1) F1–F5 and the round-2 decisions (data-testid, custom link keys). Red at e8cadc2e.
const html = (markup: string) => renderToString(<>{sanitizeHTMLToReactNode(markup).children}</>);

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Server-render, let the DOM parse the HTML as a browser does, hydrate, and collect every recoverable error. */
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

describe('F1: void tags never carry children, in any source case', () => {
  it.each([
    ['First<BR>Next', '<br/>'],
    ['First<Br>Next', '<br/>'],
    ['First<bR/>Next', '<br/>'],
    ['First<HR>Next', '<hr/>'],
    ['First<Hr>Next', '<hr/>'],
    ['First<IMG src="/a.png">Next', '<img src="/a.png"/>'],
    ['First<Img SRC="/a.png" ALT="A">Next', '<img src="/a.png" alt="A"/>'],
  ])('%s renders the void element and keeps the text after it', (markup, element) => {
    let out = '';
    expect(() => {
      out = html(markup);
    }).not.toThrow();
    expect(out).toContain(element);
    expect(out).toMatch(/Next$/);
  });

  it.each(['INPUT', 'WBR', 'LINK', 'EMBED', 'SOURCE', 'META', 'BASE', 'AREA', 'COL', 'TRACK'])(
    'an uppercase <%s> does not swallow the text after it',
    (tag) => {
      const out = html(`First<${tag} src="x">Next`);
      expect(out).not.toMatch(new RegExp(`<${tag}\\b`, 'i'));
      expect(out).toContain('Next');
    },
  );

  it('a <Link> placeholder still becomes the link (lowerCaseTags no longer needed)', () => {
    const out = renderToString(
      <Text links={{ Link: { text: '', href: 'https://help.example' } }}>{'See <Link>the guide</Link><BR>now'}</Text>,
    );
    expect(out).toContain('<a href="https://help.example" style="cursor:pointer"><em>the guide</em></a>');
    expect(out).toContain('<br/>');
  });
});

describe('F3: one parse per string, escaped text stays literal', () => {
  const ESCAPED = '&lt;b&gt;Example&lt;/b&gt;';
  const literal = (out: string) => {
    expect(out).toContain('&lt;b&gt;Example&lt;/b&gt;');
    expect(out).not.toContain('<b>');
  };

  it.each([true, false])('children (translate=%s)', (translate) => {
    literal(renderToString(<Text translate={translate}>{ESCAPED}</Text>));
  });

  it.each([true, false])('an escaped replacement value (translate=%s)', (translate) => {
    literal(
      renderToString(
        <Text translate={translate} replacements={{ value: ESCAPED }}>
          {'Value: %value%'}
        </Text>,
      ),
    );
  });

  it.each([true, false])('allowNewLines (translate=%s)', (translate) => {
    literal(renderToString(<Text translate={translate} allowNewLines>{`${ESCAPED}\nnext`}</Text>));
  });

  it.each([true, false])('seeMore with maxChar (translate=%s)', (translate) => {
    literal(
      renderToString(
        <Text translate={translate} seeMore maxChar={500}>
          {ESCAPED}
        </Text>,
      ),
    );
  });

  it.each([true, false])('seeMore with maxLines (translate=%s)', (translate) => {
    literal(
      renderToString(
        <Text translate={translate} maxLines={2} seeMore={{ seeMoreContent: <span>more</span> }}>
          {ESCAPED}
        </Text>,
      ),
    );
  });

  it.each([true, false])('animateWords (translate=%s)', (translate) => {
    literal(
      renderToString(
        <Text translate={translate} animateWords={{ animation: 'fade-up' }}>
          {ESCAPED}
        </Text>,
      ),
    );
  });

  it.each([true, false])('highlightWords (translate=%s)', (translate) => {
    const out = renderToString(
      <Text translate={translate} highlightWords={['Example']} highlightColor="yellow">
        {ESCAPED}
      </Text>,
    );
    expect(out).toContain('&lt;b&gt;<span style="background-color:yellow">Example</span>&lt;/b&gt;');
  });

  it('markup in a translated string still renders once', () => {
    expect(renderToString(<Text>{'a <b>bold</b> &amp; b'}</Text>)).toContain('a <b>bold</b> &amp; b');
  });
});

describe('F4: markup hydrates without recoverable errors', () => {
  it.each([
    '<table><tr><td>Report</td></tr></table>',
    '<table><tbody><tr><td>a</td><td>b</td></tr></tbody></table>',
    '<tr><td>cell</td></tr>',
    '<td>cell</td>',
    '<li>item</li>',
    '<ul><li>a<li>b</ul>',
    '<p>a<div>b</div>c</p>',
    '<p>a<p>b</p></p>',
    '</p>stray',
    '<p>a<hr>b</p>',
    '<a href="/a">x<a href="/b">y</a></a>',
    '<b><p>x</p></b>',
    'a<br></br>b',
  ])('%s', async (markup) => {
    expect(await hydrationErrors(<Text translate={false}>{markup}</Text>)).toEqual([]);
  });

  it.each(['heading2', 'display1'] as const)('a heading in a %s Text', async (type) => {
    expect(
      await hydrationErrors(
        <Text translate={false} type={type === 'heading2' ? ('heading-2' as never) : ('display-1' as never)}>
          {'<h3>inner</h3> text'}
        </Text>,
      ),
    ).toEqual([]);
  });

  it('table markup keeps its cell text', () => {
    const out = html('<table><tr><td>Report</td><td>2024</td></tr></table>');
    expect(out).toContain('Report');
    expect(out).toContain('2024');
    expect(out).not.toMatch(/<(table|tr|td)\b/);
  });
});

describe('F5: inline style keeps text formatting only', () => {
  it.each([
    ['overflow-wrap: break-word', 'overflow-wrap:break-word'], // rc WrongKeywordsModal.tsx:52
    ['color: var(--p500)', 'color:var(--p500)'], // Vanguard CompetitorsMapSidebar.tsx:97,101
    ['color: var(--p500, #123456)', 'color:var(--p500, #123456)'],
    ['background-color:yellow', 'background-color:yellow'], // highlightWords
    ['font-weight:bold', 'font-weight:bold'],
    ['font-style:italic;font-size:12px', 'font-style:italic;font-size:12px'],
    [
      'text-decoration:underline;text-decoration-line:underline;text-decoration-color:red;text-decoration-style:wavy',
      'text-decoration:underline;text-decoration-line:underline;text-decoration-color:red;text-decoration-style:wavy',
    ],
    ['text-align:center;white-space:nowrap', 'text-align:center;white-space:nowrap'],
    [
      'vertical-align:super;letter-spacing:1px;line-height:1.5',
      'vertical-align:super;letter-spacing:1px;line-height:1.5',
    ],
    ['word-break:break-all', 'word-break:break-all'],
  ])('keeps %j', (style, rendered) => {
    expect(html(`<span style="${style}">x</span>`)).toBe(`<span style="${rendered}">x</span>`);
  });

  it.each([
    'position:fixed;inset:0',
    'display:block',
    'width:100vw;height:100vh',
    'z-index:9999',
    'margin:-100px',
    'transform:scale(10)',
    'content:"x"',
  ])('drops %j', (style) => {
    expect(html(`<span style="${style}">x</span>`)).toBe('<span>x</span>');
  });

  it('keeps the allowed declarations of a mixed style', () => {
    expect(html('<b style="color:red;position:fixed;inset:0;font-weight:bold">x</b>')).toBe(
      '<b style="color:red;font-weight:bold">x</b>',
    );
  });

  it.each([
    'background-color:image-set("a.png" 1x)',
    'color:image(red)',
    'background-color:cross-fade(red, blue)',
    'background-color:element(#x)',
    'color:var(--x, url(https://evil.example/a))',
    'color:expression(alert(1))',
    'color:re\\64',
    'color:red;@import "x"',
  ])('drops a value of %j', (style) => {
    expect(html(`<span style='${style}'>x</span>`)).not.toMatch(/image|cross-fade|element\(|url|expression|\\|@import/);
  });
});

describe('F2: placeholder anchors share the href policy', () => {
  it.each([
    ['ftp://example.invalid/report', null],
    ['javascript:alert(1)', null],
    ['data:text/html,x', null],
    ['https://help.example/a', 'https://help.example/a'],
    ['/relative/page', '/relative/page'],
    ['mailto:help@example.test', 'mailto:help@example.test'],
  ])('href %j', (href, kept) => {
    const out = renderToString(<Text links={{ link: { text: '', href } }}>{'See <link>Read</link>.'}</Text>);
    if (kept) expect(out).toContain(`href="${kept}"`);
    else expect(out).not.toMatch(/href=/);
    expect(out).toContain('<em>Read</em>');
  });

  it('a new-tab placeholder link gets rel="noopener noreferrer"', () => {
    const out = renderToString(
      <Text links={{ link: { text: '', href: 'https://help.example', target: '_blank' } }}>
        {'See <link>Read</link>.'}
      </Text>,
    );
    expect(out).toContain('target="_blank"');
    expect(out).toContain('rel="noopener noreferrer"');
  });

  it('rc keys <terms>, <privacy>, <mandate> still become links (W3 scan)', () => {
    const out = renderToString(
      <Text
        links={{
          terms: { text: '', href: 'https://example.test/terms', target: '_blank' },
          privacy: { text: '', href: 'https://example.test/privacy', target: '_blank' },
          mandate: { text: '', href: '/mandate' },
        }}
      >
        {'Accept the <terms>terms</terms> and <privacy>privacy policy</privacy>, see <mandate>mandate</mandate>.'}
      </Text>,
    );
    expect(out).toContain('href="https://example.test/terms" target="_blank"');
    expect(out).toContain('href="https://example.test/privacy" target="_blank"');
    expect(out).toContain('href="/mandate"');
    expect(out.match(/rel="noopener noreferrer"/g)).toHaveLength(2);
  });
});

describe('data-testid (rc QA ids) is the only data attribute kept', () => {
  it('keeps data-testid on a span from a replacement and drops other data-*', () => {
    const out = renderToString(
      <Text replacements={{ count: '<span class="count" data-testid="drive-bulk-count" data-action="go">3</span>' }}>
        {'%count% selected'}
      </Text>,
    );
    expect(out).toContain('<span class="count" data-testid="drive-bulk-count">3</span>');
    expect(out).not.toContain('data-action');
  });

  it('keeps data-testid on img', () => {
    expect(html('<img src="/a.png" data-testid="pic" data-src="x">')).toContain(
      '<img src="/a.png" data-testid="pic"/>',
    );
  });
});
