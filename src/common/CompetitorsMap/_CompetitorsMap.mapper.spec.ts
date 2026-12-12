import { describe, expect, it } from 'vitest';
import { getOwnBusiness, hasCompetitorCoordinates, mapCompetitors } from './CompetitorsMap.mapper';
import { isOwnLocationRanked, type CompetitorsMapCompetitor as LocationCompetitor } from './CompetitorsMap.types';

describe('competitor coordinates', () => {
  it('keeps an ungeocoded own business in the ranking without creating a map position', () => {
    const competitors = mapCompetitors([
      { externalId: 'local', address: { geoPoint: { lat: 45.098345, lng: -93.4472108 } } },
      { externalId: 'own', isOwnLocation: true },
      { externalId: 'next', address: { geoPoint: { lat: 45.0203163, lng: -93.480058 } } },
    ] as LocationCompetitor[]);

    expect(competitors).toHaveLength(3);
    expect(getOwnBusiness(competitors)?.position).toBe(2);
    expect(competitors.filter(hasCompetitorCoordinates).map(({ id, index }) => ({ id, index }))).toEqual([
      { id: 'local', index: 0 },
      { id: 'next', index: 2 },
    ]);
  });

  it('drops the position of an own business that has no real rank, keeping the others', () => {
    const competitors = mapCompetitors(
      [
        { externalId: 'first' },
        { externalId: 'second' },
        { externalId: 'own', isOwnLocation: true },
      ] as LocationCompetitor[],
      'NOT_IN_TOP',
    );

    expect(competitors.map(({ position }) => position)).toEqual([1, 2, null]);
  });

  it('keeps the own position when the state is ranked or missing', () => {
    const competitors = [{ externalId: 'first' }, { externalId: 'own', isOwnLocation: true }] as LocationCompetitor[];

    expect(getOwnBusiness(mapCompetitors(competitors, 'RANKED'))?.position).toBe(2);
    expect(getOwnBusiness(mapCompetitors(competitors, null))?.position).toBe(2);
  });

  it('treats a state this view does not know as not ranked, never as ranked', () => {
    const competitors = [{ externalId: 'first' }, { externalId: 'own', isOwnLocation: true }] as LocationCompetitor[];

    expect(isOwnLocationRanked('SOME_FUTURE_STATE')).toBe(false);
    expect(getOwnBusiness(mapCompetitors(competitors, 'SOME_FUTURE_STATE'))?.position).toBeNull();
  });

  it.each([
    [0, 0],
    [Number.NaN, 45],
    [45, Number.NaN],
    [Infinity, 45],
    [91, 20],
    [45, -181],
  ])('rejects unavailable or invalid coordinates (%s, %s)', (lat, lng) => {
    expect(hasCompetitorCoordinates({ lat, lng })).toBe(false);
  });

  it.each([
    [0, 45],
    [45, 0],
    [-45, -93],
  ])('keeps valid coordinates (%s, %s)', (lat, lng) => {
    expect(hasCompetitorCoordinates({ lat, lng })).toBe(true);
  });
});
