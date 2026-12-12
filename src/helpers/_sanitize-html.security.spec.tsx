import { fireEvent, render } from '@testing-library/react';
import { Text } from '@vanguard/Text/Text';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sanitizeHTMLToReactNode, sanitizeHtml } from './sanitize-html';

// Owner D22 / U1 (review 31 F6): every markup sink of Text runs one cleaner. The old allow-list in
// sanitizeHTMLToReactNode never ran (an `instanceof Element` gate, false for html-react-parser's nodes in the ESM path),
// and the translated path had no cleaner at all. These specs were red at ad4201da (branch v5/sanitizer-red).
const DIRTY =
  'ok <b>bold</b><script>alert(1)</script><iframe src="//evil.example"></iframe><style>*{}</style><object data="x"></object><embed src="x">';
const dangerous = /<(script|iframe|style|object|embed)\b/i;
const html = (markup: string) => renderToString(<>{sanitizeHTMLToReactNode(markup).children}</>);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('markup sinks drop executable and embedding tags', () => {
  it('sanitizeHtml (reference, string helper)', () => {
    const out = sanitizeHtml(DIRTY);
    expect(out).not.toMatch(dangerous);
    expect(out).toContain('ok <b>bold</b>');
  });

  it('sanitizeHTMLToReactNode', () => {
    const out = html(DIRTY);
    expect(out).not.toMatch(dangerous);
    expect(out).toContain('ok <b>bold</b>');
  });

  it.each([
    ['translate={false}', false],
    ['translated (default)', true],
  ])('Text %s', (_, translate) => {
    const out = renderToString(<Text translate={translate}>{DIRTY}</Text>);
    expect(out).not.toMatch(dangerous);
    expect(out).toContain('ok <b>bold</b>');
  });
});

describe('Text markup allow-list', () => {
  it.each([
    'a',
    'abbr',
    'b',
    'code',
    'del',
    'em',
    'i',
    'ins',
    'mark',
    's',
    'small',
    'span',
    'strong',
    'sub',
    'sup',
    'u',
  ])('keeps inline <%s>', (tag) => {
    expect(html(`x <${tag}>kept</${tag}> y`)).toContain(`<${tag}>kept</${tag}>`);
  });

  it.each(['blockquote', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'pre'])('keeps block <%s>', (tag) => {
    expect(html(`<${tag}>kept</${tag}>`)).toBe(`<${tag}>kept</${tag}>`);
  });

  it.each(['ul', 'ol'])('keeps <%s> with <li>', (tag) => {
    expect(html(`<${tag}><li>one</li></${tag}>`)).toBe(`<${tag}><li>one</li></${tag}>`);
  });

  // review 33 F4 (decision): tables cannot hydrate reliably after a browser's parse, and no Text caller uses them;
  // review 34 F3: cells and rows keep a word boundary
  it('unwraps a table and keeps its text', () => {
    const table = '<table><thead><tr><th>h</th></tr></thead><tbody><tr><td>c</td></tr></tbody></table>';
    expect(html(table)).toBe('h<!-- --> <!-- -->c');
  });

  it.each(['br', 'hr'])('keeps void <%s>', (tag) => {
    expect(html(`a<${tag}>b`)).toContain(`<${tag}/>`);
  });

  it('keeps <img> with an http(s) or relative src and only its allowed attributes', () => {
    const out = html(
      '<img src="https://cdn.example/a.png" alt="A" title="T" width="10" height="20" class="c" id="i" style="color:red" data-x="1" onerror="alert(1)">',
    );
    // React 19's server renderer adds its own `<link rel="preload" as="image">` before an img with a src
    expect(out).toContain('<img src="https://cdn.example/a.png" alt="A" title="T" width="10" height="20" class="c"/>');
    expect(out).not.toMatch(/\bid=|style=|data-x|onerror/);
    expect(html('<img src="/a.png">')).toContain('<img src="/a.png"/>');
    expect(html('<img src="a.png">')).toContain('<img src="a.png"/>');
  });

  it.each([
    'data:image/png;base64,AAAA',
    'javascript:alert(1)',
    ' jav\tascript:alert(1)',
    'vbscript:x',
    'ftp://x/a.png',
  ])('drops an <img> src of %j', (src) => {
    expect(html(`<img src="${src}" alt="A">`)).toBe('<img alt="A"/>');
  });

  it.each([
    ['script', 'alert(1)'],
    ['style', '*{color:red}'],
    ['iframe', 'SECRET'],
    ['object', 'SECRET'],
    ['embed', ''],
    ['noscript', 'SECRET'],
    ['template', 'SECRET'],
    ['frameset', 'SECRET'],
    ['frame', ''],
    ['base', ''],
    ['meta', ''],
    ['svg', '<text>SECRET</text>'],
    ['math', '<mi>SECRET</mi>'],
    ['video', 'SECRET'],
    ['audio', 'SECRET'],
    ['source', ''],
    ['picture', 'SECRET'],
  ])('drops <%s> with its content', (tag, inner) => {
    const out = html(`before<${tag} src="x">${inner}</${tag}>after`);
    expect(out).not.toMatch(new RegExp(`<${tag}\\b`, 'i'));
    expect(out).not.toContain('SECRET');
    expect(out).not.toContain('alert');
    expect(out).toContain('before');
    expect(out).toContain('after');
  });

  it('drops an HTML <link> (rel or href) and unwraps a Text link placeholder', () => {
    expect(html('a<link rel="stylesheet" href="https://evil.example/x.css">b')).toBe('a<!-- -->b');
    // htmlparser2 parses `<link>` as a void element: the placeholder goes, its text stays in place
    expect(html('see <link>the guide</link> now')).toBe('see <!-- -->the guide now');
  });

  it.each(['font', 'center', 'label', 'button', 'form', 'section', 'link1', 'Link'])(
    'unwraps <%s> and keeps its text',
    (tag) => {
      const out = html(`x <${tag} color="red">KEEP <b>bold</b></${tag}> y`);
      expect(out).not.toMatch(new RegExp(`<${tag}\\b`, 'i'));
      expect(out).toContain('KEEP');
      expect(out).toContain('<b>bold</b>');
    },
  );

  it('keeps class, id, title, dir and lang on any allowed tag and drops event, data and URL attributes', () => {
    expect(
      html(
        '<p class="c" id="i" title="t" dir="rtl" lang="ar" onclick="x()" data-x="1" srcset="a" formaction="f">x</p>',
      ),
    ).toBe('<p class="c" id="i" title="t" dir="rtl" lang="ar">x</p>');
  });

  it('keeps a safe style on inline tags only', () => {
    expect(html('<span style="color: var(--p500)">x</span>')).toBe('<span style="color:var(--p500)">x</span>');
    expect(html('<b style="font-size:12px">x</b>')).toBe('<b style="font-size:12px">x</b>');
    expect(html('<div style="color:red">x</div>')).toBe('<div>x</div>');
  });

  it.each([
    'background:url(https://evil.example/x)',
    'width:expression(alert(1))',
    '@import "x"',
    'background:javascript:alert(1)',
    'behavior:url(x.htc)',
    'background:\\75rl(x)',
  ])('drops a style of %j', (style) => {
    expect(html(`<span style='${style}'>x</span>`)).toBe('<span>x</span>');
  });

  it('keeps safe link attributes and forces rel on a new-tab link', () => {
    expect(html('<a href="https://x.example" target="_blank" name="n" title="t" onclick="x()">x</a>')).toBe(
      '<a href="https://x.example" target="_blank" name="n" title="t" rel="noopener noreferrer">x</a>',
    );
    expect(html('<a href="/p" target="_self" rel="nofollow">x</a>')).toBe(
      '<a href="/p" target="_self" rel="nofollow">x</a>',
    );
    expect(html('<a href="#top" target="_parent">x</a>')).toBe('<a href="#top">x</a>');
  });

  it.each([
    'https://x.example',
    'http://x.example',
    'mailto:a@b.example',
    'tel:+4912',
    '/relative',
    '#anchor',
    'page.html',
  ])('keeps a link href of %j', (href) => {
    expect(html(`<a href="${href}">x</a>`)).toBe(`<a href="${href}">x</a>`);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'java&#x09;script:alert(1)',
    'data:text/html,x',
    'vbscript:x',
    'file:///etc',
  ])('drops a link href of %j', (href) => {
    expect(html(`<a href="${href}">x</a>`)).toBe('<a>x</a>');
  });

  it('keys come from position: two renders are identical and no index reaches the DOM', () => {
    const markup = 'a <b>1</b> <em>2</em> <span>3</span><br>';
    const first = html(markup);
    expect(html(markup)).toBe(first);
    expect(first).not.toMatch(/\bindex=/);
  });

  it('keeps entities as text', () => {
    expect(html('&lt;script&gt;alert(1)&lt;/script&gt; &amp; <b>x</b>')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt; &amp; <b>x</b>',
    );
  });
});

describe('removed-tag warning', () => {
  it('warns once per distinct removed tag in a development build', async () => {
    vi.resetModules();
    const { sanitizeHTMLToReactNode: fresh } = await import('./sanitize-html');
    const warn = vi.spyOn(globalThis.console, 'warn').mockImplementation(() => {});
    renderToString(<>{fresh('<font>a</font><font>b</font><script>x</script><center>c</center><b>ok</b>').children}</>);
    renderToString(<>{fresh('<font>again</font>').children}</>);
    expect(warn.mock.calls.map(([message]) => message)).toEqual([
      '[vanguard] removed <font> from rendered text',
      '[vanguard] removed <script> from rendered text',
      '[vanguard] removed <center> from rendered text',
    ]);
  });

  it('is silent in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.resetModules();
    const { sanitizeHTMLToReactNode: fresh } = await import('./sanitize-html');
    const warn = vi.spyOn(globalThis.console, 'warn').mockImplementation(() => {});
    renderToString(<>{fresh('<font>a</font><script>x</script>').children}</>);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('Text paths run the cleaner', () => {
  const PAYLOAD = '<img src=x onerror=alert(1)><script>alert(2)</script><iframe src="//evil.example"></iframe>';
  const inert = (out: string) => {
    // no element carries onerror (escaped text such as `onerror=…&gt;` from a split word is inert)
    expect(out).not.toMatch(/<[^>]*\sonerror|<script|<iframe|alert\(2\)/i);
  };

  it.each([true, false])('a replacement carrying markup comes out inert (translate=%s)', (translate) => {
    const out = renderToString(
      <Text translate={translate} replacements={{ name: PAYLOAD }}>
        {'Hello <b>%name%</b>'}
      </Text>,
    );
    inert(out);
    expect(out).toContain('<b><img src="x"/></b>');
  });

  it.each(['link', 'Link'])('a <%s> placeholder with an href entry becomes the link, the rest is cleaned', (key) => {
    const out = renderToString(
      <Text links={{ [key]: { text: '', href: 'https://help.example' } }}>
        {`Read <${key}>the guide</${key}> ${PAYLOAD} now`}
      </Text>,
    );
    inert(out);
    expect(out).toContain('<a href="https://help.example" style="cursor:pointer"><em>the guide</em></a>');
  });

  it('a placeholder with an onClick entry calls it', () => {
    const onClick = vi.fn();
    const { getByRole } = render(
      <Text links={{ link: { text: '', onClick } }}>{`Read <link>the guide</link> ${PAYLOAD}`}</Text>,
    );
    fireEvent.click(getByRole('link'));
    expect(onClick).toHaveBeenCalledTimes(1);
    inert(document.body.innerHTML);
  });

  it('a placeholder without a links entry keeps its text', () => {
    const out = renderToString(<Text>{'Read <link>the guide</link> now'}</Text>);
    expect(out).not.toMatch(/<link\b/i);
    expect(out).toContain('the guide');
  });

  it('highlightWords marks the word and the rest is cleaned', () => {
    const out = renderToString(
      <Text translate={false} highlightWords={['world']} highlightColor="yellow">
        {`hello world ${PAYLOAD}`}
      </Text>,
    );
    inert(out);
    expect(out).toContain('<span style="background-color:yellow">world</span>');
  });

  it('seeMore (boolean, maxChar) cleans the truncated and the full text', () => {
    const { container, getByText } = render(
      <Text translate={false} seeMore maxChar={200}>
        {`${'long text '.repeat(25)}${PAYLOAD}`}
      </Text>,
    );
    inert(container.innerHTML);
    fireEvent.click(getByText('See More'));
    inert(container.innerHTML);
  });

  it('seeMore with seeMoreContent and maxLines cleans the text', () => {
    const { container } = render(
      <Text translate={false} maxLines={2} seeMore={{ seeMoreContent: <span>more</span> }}>
        {`${'long text '.repeat(15)}${PAYLOAD}`}
      </Text>,
    );
    inert(container.innerHTML);
    expect(container.innerHTML).toContain('long text');
  });

  it('seeMore with seeMore/seeLess content cleans the expanded text', () => {
    const { container, getByText } = render(
      <Text translate={false} maxChar={20} seeMore={{ seeMoreContent: <b>more</b>, seeLessContent: <b>less</b> }}>
        {`${'long text '.repeat(5)}${PAYLOAD}`}
      </Text>,
    );
    inert(container.innerHTML);
    fireEvent.click(getByText('more'));
    inert(container.innerHTML);
    expect(getByText('less')).toBeTruthy();
  });

  it('animateWords cleans every word', () => {
    const out = renderToString(
      <Text translate={false} animateWords={{ animation: 'fade-up' }}>
        {`hello <b>big</b> ${PAYLOAD}`}
      </Text>,
    );
    inert(out);
    expect(out).toContain('<b>big</b>');
  });
});
