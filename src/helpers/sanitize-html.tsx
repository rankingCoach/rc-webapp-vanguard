import { devWarn, isDevBuild } from '../core/_internal/dev-build';
import render from 'dom-serializer';
import { type ChildNode, type Element, isTag, isText } from 'domhandler';
import { domToReact } from 'html-react-parser';
import { parseDocument } from 'htmlparser2';
import type { ReactNode } from 'react';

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
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
]);

const GLOBAL_ATTRIBUTES = new Set(['class', 'id', 'title', 'dir', 'lang']);
const IMG_ATTRIBUTES = new Set(['src', 'alt', 'title', 'width', 'height', 'class']);
const INLINE_STYLE_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'span', 'mark', 'small', 'code', 'sub', 'sup']);
const LINK_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);
const IMG_SCHEMES = new Set(['http', 'https']);
const UNSAFE_STYLE = /(url|expression)\s*\(|@import|javascript\s*:|behavior|\\/i;

/** A relative URL (no scheme) or one of `schemes`. Control characters and spaces are ignored, as browsers do. */
const isSafeUrl = (value: string, schemes: Set<string>) => {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value.replace(/[\u0000-\u0020\u007f]/g, ''));
  return !scheme || schemes.has(scheme[1].toLowerCase());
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
      if (INLINE_STYLE_TAGS.has(tag) && !UNSAFE_STYLE.test(value)) kept[name] = value;
    } else if (tag === 'a') {
      if (name === 'href' && isSafeUrl(value, LINK_SCHEMES)) kept[name] = value;
      if (name === 'target' && ['_blank', '_self'].includes(value.toLowerCase())) kept[name] = value.toLowerCase();
      if (name === 'rel' || name === 'name') kept[name] = value;
    }
  }
  if (tag === 'a' && kept.target === '_blank') {
    const rel = new Set((kept.rel ?? '').split(/\s+/).filter(Boolean));
    rel.add('noopener');
    rel.add('noreferrer');
    kept.rel = [...rel].join(' ');
  }
  return kept;
};

const warnedTags = new Set<string>();
const warnRemoved = (tag: string) => {
  if (!isDevBuild() || warnedTags.has(tag)) return;
  warnedTags.add(tag);
  devWarn(`[vanguard] removed <${tag}> from rendered text`);
};

const cleanTextNodes = (nodes: ChildNode[], parent: Element | null): ChildNode[] => {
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
    if (!TEXT_ALLOWED_TAGS.has(tag)) {
      warnRemoved(tag);
      result.push(...cleanTextNodes(node.children, parent));
      continue;
    }
    node.name = tag;
    node.attribs = textAttributes(tag, node.attribs);
    node.children = cleanTextNodes(node.children, node);
    node.parent = parent;
    result.push(node);
  }
  return result;
};

/**
 * Renders a Text markup string as React nodes after the Text cleaner. Tags are matched case-insensitively and parsed
 * with `lowerCaseTags: false`, so `<Link>` placeholders reach the links flow as written. Keys come from position.
 */
export const markupToReactNode = (markup: string): ReactNode => {
  const doc = parseDocument(markup, { lowerCaseTags: false });
  // typed as ReactNode so the published declarations do not import html-react-parser (not a declared dependency)
  return domToReact(cleanTextNodes(doc.children, null) as Parameters<typeof domToReact>[0]);
};

/**
 * Cleans a Text markup string and returns it as React nodes (`{ children }`, spread onto the Text element).
 * @param str The markup, translated and with replacements applied
 */
export const sanitizeHTMLToReactNode = function (str: string | []): { children: ReactNode } {
  if (!str) return { children: null };

  if (typeof str !== 'string') {
    return str as never;
  }

  return { children: markupToReactNode(str) };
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
