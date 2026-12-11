import type { MarketingCampaign } from './campaign.types';

type AstAtom = { kind: 'atom'; field: string; op: 'eq' | 'ft' | 'fb'; value: string; isSubstring: boolean };
type AstGroup = { kind: 'group'; op: 'and' | 'or'; children: Ast[] };
export type Ast = AstAtom | AstGroup;

const tokenize = (input: string): string[] => {
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === ' ' || ch === '\t' || ch === '\n') {
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push(ch);
      i += 1;
      continue;
    }
    if (ch === "'") {
      let j = i + 1;
      let buf = '';
      while (j < input.length) {
        if (input[j] === "'" && input[j + 1] === "'") {
          buf += "'";
          j += 2;
          continue;
        }
        if (input[j] === "'") break;
        buf += input[j];
        j += 1;
      }
      tokens.push(`'${buf}'`);
      i = j + 1;
      continue;
    }
    let j = i;
    while (j < input.length && !/[\s()]/.test(input[j]) && input[j] !== "'") j += 1;
    tokens.push(input.slice(i, j));
    i = j;
  }
  return tokens;
};

class Parser {
  private pos = 0;
  constructor(private tokens: string[]) {}

  private peek(): string | undefined {
    return this.tokens[this.pos];
  }

  private consume(): string | undefined {
    return this.tokens[this.pos++];
  }

  parseOr(): Ast {
    let left = this.parseAnd();
    while (this.peek()?.toLowerCase() === 'or') {
      this.consume();
      const right = this.parseAnd();
      if (left.kind === 'group' && left.op === 'or') {
        left.children.push(right);
      } else {
        left = { kind: 'group', op: 'or', children: [left, right] };
      }
    }
    return left;
  }

  parseAnd(): Ast {
    let left = this.parsePrimary();
    while (this.peek()?.toLowerCase() === 'and') {
      this.consume();
      const right = this.parsePrimary();
      if (left.kind === 'group' && left.op === 'and') {
        left.children.push(right);
      } else {
        left = { kind: 'group', op: 'and', children: [left, right] };
      }
    }
    return left;
  }

  parsePrimary(): Ast {
    const tok = this.peek();
    if (tok === '(') {
      this.consume();
      const inner = this.parseOr();
      if (this.peek() === ')') this.consume();
      return inner;
    }
    const field = this.consume();
    const opTok = this.consume();
    const valTok = this.consume();
    if (!field || !opTok || !valTok) {
      throw new Error(`Invalid OData expression near "${field}"`);
    }
    const op = opTok.toLowerCase();
    if (op !== 'eq' && op !== 'ft' && op !== 'fb') {
      throw new Error(`Unsupported operator '${opTok}'`);
    }
    let raw = valTok;
    if (raw.startsWith("'") && raw.endsWith("'")) raw = raw.slice(1, -1);
    const isWrapped = raw.startsWith('*') && raw.endsWith('*') && raw.length >= 2;
    const value = isWrapped ? raw.slice(1, -1) : raw;
    return { kind: 'atom', field, op, value, isSubstring: isWrapped };
  }
}

export const parseFilter = (input: string | undefined | null): Ast | null => {
  if (!input || !input.trim()) return null;
  try {
    const tokens = tokenize(input);
    if (tokens.length === 0) return null;
    const parser = new Parser(tokens);
    return parser.parseOr();
  } catch {
    return null;
  }
};

export const evalFilter = (ast: Ast | null, item: MarketingCampaign): boolean => {
  if (!ast) return true;
  if (ast.kind === 'group') {
    return ast.op === 'and'
      ? ast.children.every((c) => evalFilter(c, item))
      : ast.children.some((c) => evalFilter(c, item));
  }
  const raw = (item as unknown as Record<string, unknown>)[ast.field];
  const fieldStr = raw == null ? '' : String(raw).toLowerCase();
  const needle = ast.value.toLowerCase();
  if (ast.op === 'eq' && !ast.isSubstring) return fieldStr === needle;
  if (ast.op === 'fb') {
    return needle
      .split(/\s+/)
      .filter(Boolean)
      .every((tok) => {
        const t = tok.replace(/\*$/, '');
        return fieldStr.includes(t);
      });
  }
  return fieldStr.includes(needle);
};

export const parseOrderBy = (input?: string): { key: string; direction: 'asc' | 'desc' } | null => {
  if (!input) return null;
  const first = input.split(',')[0].trim();
  if (!first) return null;
  const parts = first.split(/\s+/);
  const key = parts[0];
  const dir = parts[1]?.toLowerCase();
  return { key, direction: dir === 'desc' ? 'desc' : 'asc' };
};
