import { describe, expect, it } from 'vitest';
import { CAMPAIGN_DATA } from './campaign.data';
import type { MarketingCampaign } from './campaign.types';
import { evalFilter, parseFilter, parseOrderBy } from './odata-eval';
import { applyQuery } from './useMockCampaignsQuery';

describe('parseFilter / evalFilter', () => {
  it('parses substring atom and matches', () => {
    const ast = parseFilter("name eq '*black*'");
    expect(ast).not.toBeNull();
    const sample: MarketingCampaign = { ...CAMPAIGN_DATA[0], name: 'Black Friday Push' };
    expect(evalFilter(ast, sample)).toBe(true);
    const non: MarketingCampaign = { ...CAMPAIGN_DATA[0], name: 'Summer' };
    expect(evalFilter(ast, non)).toBe(false);
  });

  it('parses exact eq atom', () => {
    const ast = parseFilter("status eq 'ACTIVE'");
    expect(ast).not.toBeNull();
    const active: MarketingCampaign = { ...CAMPAIGN_DATA[0], status: 'ACTIVE' };
    const paused: MarketingCampaign = { ...CAMPAIGN_DATA[0], status: 'PAUSED' };
    expect(evalFilter(ast, active)).toBe(true);
    expect(evalFilter(ast, paused)).toBe(false);
  });

  it('evaluates or-group', () => {
    const ast = parseFilter("(name eq '*foo*' or description eq '*foo*')");
    expect(ast).not.toBeNull();
    const matchName: MarketingCampaign = { ...CAMPAIGN_DATA[0], name: 'foo', description: 'x' };
    const matchDesc: MarketingCampaign = { ...CAMPAIGN_DATA[0], name: 'x', description: 'foo' };
    const matchNone: MarketingCampaign = { ...CAMPAIGN_DATA[0], name: 'x', description: 'y' };
    expect(evalFilter(ast, matchName)).toBe(true);
    expect(evalFilter(ast, matchDesc)).toBe(true);
    expect(evalFilter(ast, matchNone)).toBe(false);
  });

  it('evaluates and-group', () => {
    const ast = parseFilter("name eq '*foo*' and channel eq '*facebook*'");
    expect(ast).not.toBeNull();
    const both: MarketingCampaign = { ...CAMPAIGN_DATA[0], name: 'foo', channel: 'facebook' };
    const onlyName: MarketingCampaign = { ...CAMPAIGN_DATA[0], name: 'foo', channel: 'google' };
    expect(evalFilter(ast, both)).toBe(true);
    expect(evalFilter(ast, onlyName)).toBe(false);
  });

  it('returns null for empty input', () => {
    expect(parseFilter('')).toBeNull();
    expect(parseFilter(undefined)).toBeNull();
  });
});

describe('parseOrderBy', () => {
  it('returns key + direction for primary clause', () => {
    expect(parseOrderBy('budget desc, id asc')).toEqual({ key: 'budget', direction: 'desc' });
  });

  it('defaults to asc when direction missing', () => {
    expect(parseOrderBy('name')).toEqual({ key: 'name', direction: 'asc' });
  });

  it('returns null for empty input', () => {
    expect(parseOrderBy(undefined)).toBeNull();
    expect(parseOrderBy('')).toBeNull();
  });
});

describe('applyQuery', () => {
  it('paginates via top/skip', () => {
    const first = applyQuery(CAMPAIGN_DATA, { top: 50, skip: 0 });
    const second = applyQuery(CAMPAIGN_DATA, { top: 50, skip: 50 });
    expect(first.length).toBe(50);
    expect(second.length).toBe(50);
    const firstIds = new Set(first.map((c) => c.id));
    const secondIds = new Set(second.map((c) => c.id));
    for (const id of secondIds) {
      expect(firstIds.has(id)).toBe(false);
    }
  });

  it('sorts numeric fields ascending', () => {
    const result = applyQuery(CAMPAIGN_DATA, { top: 20, skip: 0, orderBy: 'budget asc' });
    for (let i = 1; i < result.length; i += 1) {
      expect(result[i].budget).toBeGreaterThanOrEqual(result[i - 1].budget);
    }
  });

  it('sorts numeric fields descending', () => {
    const result = applyQuery(CAMPAIGN_DATA, { top: 20, skip: 0, orderBy: 'budget desc' });
    for (let i = 1; i < result.length; i += 1) {
      expect(result[i].budget).toBeLessThanOrEqual(result[i - 1].budget);
    }
  });

  it('sorts string fields', () => {
    const result = applyQuery(CAMPAIGN_DATA, { top: 20, skip: 0, orderBy: 'name asc' });
    for (let i = 1; i < result.length; i += 1) {
      expect(result[i].name.localeCompare(result[i - 1].name)).toBeGreaterThanOrEqual(0);
    }
  });

  it('applies filter + sort + pagination together', () => {
    const result = applyQuery(CAMPAIGN_DATA, {
      filters: "status eq 'ACTIVE'",
      orderBy: 'budget desc',
      top: 5,
      skip: 0,
    });
    expect(result.length).toBeLessThanOrEqual(5);
    for (const r of result) expect(r.status).toBe('ACTIVE');
    for (let i = 1; i < result.length; i += 1) {
      expect(result[i].budget).toBeLessThanOrEqual(result[i - 1].budget);
    }
  });
});
