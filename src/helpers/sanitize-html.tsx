import render from 'dom-serializer';
import { type ChildNode, type Element, isTag, isText, Text } from 'domhandler';
import { domToReact } from 'html-react-parser';
import { parseDocument } from 'htmlparser2';
import type { ReactNode } from 'react';
import { devWarn, isDevBuild } from '../core/_internal/dev-build';

/*
 * Text markup cleaner (owner D22). Every markup sink of Text (translated and `translate={false}`, see-more variants,
 * animated words) renders through `markupToReactNode`. Node kinds are read from `node.type` only: html-react-parser and
 * htmlparser2 can hand over domhandler nodes of different classes (CommonJS vs ESM copies), so `instanceof` is never
 * used. The same htmlparser2 parse runs on the server and in the browser, so SSR and hydration see the same nodes.
 */

/** Removed with their content. An HTML `<link>` counts only with `rel` or `href`; a bare one is a Text placeholder. */
const TEXT_REMOVED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'noscript',
  'template',
  'frame',
  'frameset',
  'base',
  'meta',
  'svg',
  'math',
  'video',
  'audio',
  'source',
  'picture',
]);

const TEXT_ALLOWED_TAGS = new Set([
  'a',
  'abbr',
  'b',
  'blockquote',
  'br',
  'code',
  'del',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'img',
  'ins',
  'li',
  'mark',
  'ol',
  'p',
  'pre',
  's',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'u',
  'ul',
]);

/*
 * Tables are not kept (review 33 F4): a browser's HTML parse inserts tbody and moves misplaced content out of tables
 * (foster parenting) before React hydrates, so table markup cannot hydrate reliably. No Text caller uses tables (U1
 * scan); table tags are unwrapped like any other tag outside the list, which is also what a browser does with a stray
 * tr or td outside a table.
 */
const VOID_TAGS = new Set(['br', 'hr', 'img']);
const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
/**
 * Block-level tags the cleaner unwraps (tables, sectioning, definition lists, nested headings). A browser shows their
 * content on its own line or cell, so it keeps a word boundary to the text around it: one space where neither side
 * already has whitespace, nothing at the start or end (review 34 F3). Inline unwraps (`font`, `label`, a nested link)
 * join their text as a browser does.
 */
const BLOCK_UNWRAPPED_TAGS = new Set([
  ...HEADING_TAGS,
  'address',
  'article',
  'aside',
  'caption',
  'center',
  'dd',
  'details',
  'dialog',
  'dl',
  'dt',
  'fieldset',
  'figcaption',
  'figure',
  'footer',
  'form',
  'header',
  'hgroup',
  'legend',
  'main',
  'menu',
  'nav',
  'section',
  'summary',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'tr',
]);
/** `data-testid` is the only data attribute: QA test ids are mandatory in rc; libraries act on other data attributes. */
const GLOBAL_ATTRIBUTES = new Set(['class', 'id', 'title', 'dir', 'lang', 'data-testid']);
const IMG_ATTRIBUTES = new Set(['src', 'alt', 'title', 'width', 'height', 'class', 'data-testid']);
const INLINE_STYLE_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'span', 'mark', 'small', 'code', 'sub', 'sup']);
/** Text formatting only (review 33 F5): nothing that positions, sizes boxes, or paints outside the text. */
const STYLE_PROPERTIES = new Set([
  'color',
  'background-color',
  'font-weight',
  'font-style',
  'font-size',
  'text-decoration',
  'text-decoration-line',
  'text-decoration-color',
  'text-decoration-style',
  'text-align',
  'white-space',
  'vertical-align',
  'letter-spacing',
  'line-height',
  'word-break',
  'overflow-wrap',
]);
/** Resource-bearing or escaped values. `var(--x)` and `var(--x, <fallback>)` pass unless the fallback carries one. */
const UNSAFE_STYLE_VALUE =
  /(url|image-set|image|cross-fade|element|expression)\s*\(|@import|javascript\s*:|behavior|\\|[<>]/i;
const LINK_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);
const IMG_SCHEMES = new Set(['http', 'https']);

/** A relative URL (no scheme) or one of `schemes`. Control characters and spaces are ignored, as browsers do. */
const isSafeUrl = (value: string, schemes: Set<string>) => {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: browsers strip control characters and spaces from URLs
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value.replace(/[\u0000- \u007f]/g, ''));
  return !scheme || schemes.has(scheme[1].toLowerCase());
};

/**
 * The anchor policy shared by cleaned markup and Text's `links` placeholders: `href` only with http, https, mailto, tel
 * or a relative URL; `target` only `_blank` or `_self`; a `_blank` target always gets `rel="noopener noreferrer"`.
 */
export const safeAnchorAttributes = ({ href, target, rel }: { href?: string; target?: string; rel?: string }) => {
  const kept: { href?: string; target?: string; rel?: string } = {};
  if (typeof href === 'string' && isSafeUrl(href, LINK_SCHEMES)) kept.href = href;
  const normalizedTarget = typeof target === 'string' ? target.toLowerCase() : undefined;
  if (normalizedTarget === '_blank' || normalizedTarget === '_self') kept.target = normalizedTarget;
  const relTokens = new Set((rel ?? '').split(/\s+/).filter(Boolean));
  if (kept.target === '_blank') {
    relTokens.add('noopener');
    relTokens.add('noreferrer');
  }
  if (relTokens.size > 0) kept.rel = [...relTokens].join(' ');
  return kept;
};

/**
 * Keeps the allowed text-formatting declarations of a style attribute; undefined when none is left. CSS comments
 * (an unclosed one runs to the end, as in CSS) become a space before the split (review 34 F4): a comment separates
 * tokens, so `co`, a comment, `lor` stays two words, and `url`, a comment, `(` still reads as `url (`.
 */
const safeStyle = (value: string) => {
  const declarations: string[] = [];
  for (const declaration of value.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, ' ').split(';')) {
    const colon = declaration.indexOf(':');
    if (colon < 0) continue;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const propertyValue = declaration.slice(colon + 1).trim();
    if (STYLE_PROPERTIES.has(property) && propertyValue && !UNSAFE_STYLE_VALUE.test(propertyValue)) {
      declarations.push(`${property}:${propertyValue}`);
    }
  }
  return declarations.length > 0 ? declarations.join(';') : undefined;
};

const textAttributes = (tag: string, attribs: Record<string, string>) => {
  const kept: Record<string, string> = {};
  for (const [rawName, value] of Object.entries(attribs)) {
    const name = rawName.toLowerCase();
    if (tag === 'img') {
      if (IMG_ATTRIBUTES.has(name) && (name !== 'src' || isSafeUrl(value, IMG_SCHEMES))) kept[name] = value;
    } else if (GLOBAL_ATTRIBUTES.has(name)) {
      kept[name] = value;
    } else if (name === 'style') {
      const style = INLINE_STYLE_TAGS.has(tag) ? safeStyle(value) : undefined;
      if (style) kept[name] = style;
    } else if (tag === 'a' && name === 'name') {
      kept[name] = value;
    }
  }
  if (tag !== 'a') return kept;
  const merged = { ...kept, ...safeAnchorAttributes({ href: attribs.href, target: attribs.target, rel: attribs.rel }) };
  // source attribute order, then a rel the policy added
  const ordered: Record<string, string> = {};
  for (const rawName of Object.keys(attribs)) {
    const name = rawName.toLowerCase();
    if (name in merged) ordered[name] = merged[name as keyof typeof merged] as string;
  }
  return Object.assign(ordered, merged);
};

const warnedTags = new Set<string>();
const warnRemoved = (tag: string) => {
  if (!isDevBuild() || warnedTags.has(tag)) return;
  warnedTags.add(tag);
  devWarn(`[vanguard] removed <${tag}> from rendered text`);
};

/** Where a node sits: inside a link, inside a heading (the markup's own or Text's heading element). */
type TextContext = { inLink: boolean; inHeading: boolean };

/** Marks the edge of an unwrapped block in a cleaned node list until `withBoundaries` resolves it. */
const BOUNDARY = { type: 'boundary' } as unknown as ChildNode;

/** The displayed text at one edge of a node; a void element counts as whitespace (a break, a rule, an image). */
const edgeText = (node: ChildNode, edge: 'start' | 'end'): string => {
  if (isText(node)) return node.data;
  if (!isTag(node)) return '';
  if (VOID_TAGS.has(node.name)) return ' ';
  const children = edge === 'start' ? node.children : [...node.children].reverse();
  for (const child of children) {
    const text = edgeText(child, edge);
    if (text) return text;
  }
  return '';
};

/** Replaces block boundaries by one space where the text on both sides would otherwise touch. */
const withBoundaries = (nodes: ChildNode[], parent: Element | null): ChildNode[] => {
  const result: ChildNode[] = [];
  let before = '';
  let boundary = false;
  for (const node of nodes) {
    if (node === BOUNDARY) {
      boundary = true;
      continue;
    }
    const start = edgeText(node, 'start');
    if (start && boundary && before && !/\s$/.test(before) && !/^\s/.test(start)) {
      const space = new Text(' ');
      space.parent = parent;
      result.push(space);
    }
    if (start) {
      boundary = false;
      before = edgeText(node, 'end');
    }
    result.push(node);
  }
  return result;
};

const cleanTextNodes = (nodes: ChildNode[], parent: Element | null, context: TextContext): ChildNode[] => {
  const result: ChildNode[] = [];
  for (const node of nodes) {
    if (isText(node)) {
      node.parent = parent;
      result.push(node);
      continue;
    }
    if (!isTag(node)) continue; // comments, CDATA, directives
    const tag = node.name.toLowerCase();
    if (TEXT_REMOVED_TAGS.has(tag) || (tag === 'link' && ('rel' in node.attribs || 'href' in node.attribs))) {
      warnRemoved(tag);
      continue;
    }
    // A browser closes an open link or heading when another one starts, so nested ones would not hydrate: unwrap them.
    const nested = (tag === 'a' && context.inLink) || (HEADING_TAGS.has(tag) && context.inHeading);
    if (!TEXT_ALLOWED_TAGS.has(tag) || nested) {
      if (!nested) warnRemoved(tag);
      const block = BLOCK_UNWRAPPED_TAGS.has(tag);
      if (block) result.push(BOUNDARY);
      result.push(...cleanTextNodes(node.children, parent, context));
      if (block) result.push(BOUNDARY);
      continue;
    }
    const childContext = {
      inLink: context.inLink || tag === 'a',
      inHeading: context.inHeading || HEADING_TAGS.has(tag),
    };
    const children = withBoundaries(cleanTextNodes(node.children, node, childContext), node);
    node.name = tag;
    node.attribs = textAttributes(tag, node.attribs);
    node.parent = parent;
    // a void element never carries children (review 33 F1): anything parsed inside it follows it
    node.children = VOID_TAGS.has(tag) ? [] : children;
    result.push(node);
    if (VOID_TAGS.has(tag)) {
      for (const child of children) child.parent = parent;
      result.push(...children);
    }
  }
  return result;
};

export type MarkupOptions = {
  /** The markup renders inside a heading element (Text heading and display types): nested headings are unwrapped. */
  inHeading?: boolean;
};

/**
 * Renders a Text markup string as React nodes after the Text cleaner. Parsed with htmlparser2's default lower-case tag
 * names, so void elements close in any source case (review 33 F1). Case is not needed for `links` placeholders:
 * parseFullLinks matches `<key>` on the string before parsing, and the anchor's key is its text content. Keys come
 * from position.
 */
export const markupToReactNode = (markup: string, options: MarkupOptions = {}): ReactNode => {
  const doc = parseDocument(markup);
  const context = { inLink: false, inHeading: options.inHeading === true };
  // typed as ReactNode so the published declarations do not import html-react-parser (not a declared dependency)
  return domToReact(withBoundaries(cleanTextNodes(doc.children, null, context), null) as Parameters<typeof domToReact>[0]);
};

/**
 * Cleans a Text markup string and returns it as React nodes (`{ children }`, spread onto the Text element).
 * @param str The markup, translated and with replacements applied
 * @param options Where the markup renders
 */
export const sanitizeHTMLToReactNode = function (str: string | [], options?: MarkupOptions): { children: ReactNode } {
  if (!str) return { children: null };

  if (typeof str !== 'string') {
    return str as never;
  }

  return { children: markupToReactNode(str, options) };
};

/**
 * sanitizeHtml - Options
 */
export interface SanitizeHtmlOptions {
  allowedTags?: string[];
  allowedAttributes?: Record<string, string[]>;
  allowedClasses?: string[];
}

const REMOVED_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript']);

const DEFAULT_ALLOWED_TAGS = new Set([
  'a',
  'abbr',
  'b',
  'blockquote',
  'br',
  'code',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'li',
  'ol',
  'p',
  'pre',
  'span',
  'strong',
  'sub',
  'sup',
  'table',
  'thead',
  'tbody',
  'td',
  'th',
  'tr',
  'u',
  'ul',
]);

const DEFAULT_ALLOWED_ATTRIBUTES: Record<string, string[]> = {
  a: ['href', 'name', 'target', 'rel'],
};

const DANGEROUS_URL_PATTERN = /^\s*(javascript|vbscript|data)\s*:/i;
const URL_ATTRIBUTES = new Set(['href', 'src', 'action', 'formaction', 'xlink:href']);

function isAllowedAttribute(
  tagName: string,
  attrName: string,
  attrValue: string,
  allowedAttributes: Record<string, string[]>,
): boolean {
  if (attrName.toLowerCase().startsWith('on')) return false;
  if (URL_ATTRIBUTES.has(attrName) && DANGEROUS_URL_PATTERN.test(attrValue)) return false;

  const tagAllowed = allowedAttributes[tagName];
  if (!tagAllowed) return false;
  return tagAllowed.includes(attrName);
}

function cleanNodes(
  nodes: ChildNode[],
  allowedTags: Set<string>,
  allowedAttributes: Record<string, string[]>,
  allowedClasses?: Set<string>,
): ChildNode[] {
  const result: ChildNode[] = [];

  for (const node of nodes) {
    if (node.type === 'text') {
      result.push(node);
      continue;
    }

    if (node.type === 'comment') {
      continue;
    }

    if (isTag(node)) {
      const tagName = node.tagName.toLowerCase();

      if (REMOVED_TAGS.has(tagName)) {
        continue;
      }

      const cleanedChildren = cleanNodes(node.children, allowedTags, allowedAttributes, allowedClasses);

      if (!allowedTags.has(tagName)) {
        result.push(...cleanedChildren);
        continue;
      }

      const filteredAttribs: Record<string, string> = {};
      for (const [attr, value] of Object.entries(node.attribs)) {
        if (isAllowedAttribute(tagName, attr, value, allowedAttributes)) {
          filteredAttribs[attr] = value;
        }
      }

      if (allowedClasses && 'class' in filteredAttribs) {
        const filtered = filteredAttribs['class']
          .split(/\s+/)
          .filter((cls) => cls && allowedClasses.has(cls))
          .join(' ');
        if (filtered) {
          filteredAttribs['class'] = filtered;
        } else {
          delete filteredAttribs['class'];
        }
      }

      node.attribs = filteredAttribs;
      node.children = cleanedChildren;
      result.push(node);
    }
  }

  return result;
}

/**
 * Sanitize HTML string by stripping dangerous tags, attributes, and URL schemes.
 * @param dirty - The untrusted HTML string
 * @param options - Optional configuration for allowed tags and attributes
 * @returns A sanitized HTML string
 */
export function sanitizeHtml(dirty: string, options?: SanitizeHtmlOptions): string {
  if (!dirty) return '';

  const allowedTags = options?.allowedTags ? new Set(options.allowedTags) : DEFAULT_ALLOWED_TAGS;
  const allowedAttributes = options?.allowedAttributes ?? DEFAULT_ALLOWED_ATTRIBUTES;
  const allowedClasses = options?.allowedClasses ? new Set(options.allowedClasses) : undefined;

  const doc = parseDocument(dirty);
  doc.children = cleanNodes(doc.children, allowedTags, allowedAttributes, allowedClasses);

  return render(doc);
}
