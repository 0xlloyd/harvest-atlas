import { atlas, MONTHS } from 'harvest-atlas';
import { describe, expect, it } from 'vitest';
import { drawn, svgOf } from '../src/art';
import raw from '../src/geo.json';
import {
  CONTINENTS,
  continentOf,
  countIn,
  cropName,
  cropPlaces,
  findPlace,
  monthRanges,
  parseHash,
  places,
  regionMonth,
  seasonName,
  step,
} from '../src/season';

const geo = raw as unknown as { near: Array<{ id: string }>; slots: Record<string, unknown[]> };

describe('coverage', () => {
  it('has a drawing for every crop in the atlas', () => {
    expect(atlas.produce().filter((p) => !drawn(p.id))).toEqual([]);
    for (const p of atlas.produce()) expect(svgOf(p.id)).not.toMatch(/NaN|undefined/);
  });

  it('can grow crops in every region with a calendar', () => {
    expect(places).toHaveLength(atlas.regionsWithData().length);
    expect(places.filter((p) => !geo.slots[p.code]?.length)).toEqual([]);
  });

  it('only outlines regions the atlas knows', () => {
    expect(geo.near.filter((f) => !atlas.getRegion(f.id))).toEqual([]);
  });
});

describe('seasons', () => {
  it('turns the year over for the south', () => {
    expect(seasonName(12, 'north')).toBe('winter');
    expect(seasonName(12, 'south')).toBe('summer');
    expect(seasonName(4, 'south')).toBe('autumn');
    expect(step(12, 1)).toBe(1);
    expect(step(1, -1)).toBe(12);
  });

  it('counts what the library says is in season', () => {
    for (const p of places)
      for (const m of MONTHS) {
        const now = regionMonth(p.code, m);
        expect(now.peak.length + now.available.length).toBe(countIn(p.code, m));
      }
  });

  it('lists arrivals and departures against next month', () => {
    const may = regionMonth('GB', 5);
    const june = atlas.inSeason('GB', 6).map((i) => i.produce.id);
    expect(may.arriving.every((i) => june.includes(i.produce.id))).toBe(true);
    expect(may.leaving.every((i) => !june.includes(i.produce.id))).toBe(true);
    expect(may.arriving.length).toBeGreaterThan(0);
  });

  it('lists only places with their own record of a crop', () => {
    const found = cropPlaces('strawberry');
    expect(found.length).toBeGreaterThan(5);
    for (const { region } of found)
      expect(atlas.seasonOf('strawberry', region.code)?.region).toBe(region.code);
  });
});

describe('the whole world', () => {
  it('puts every place on a continent, with regions under their country', () => {
    expect(places.filter((p) => !continentOf(p)).map((p) => p.code)).toEqual([]);
    expect(new Set(places.map(continentOf))).toEqual(new Set(CONTINENTS));
    const codes = places.map((p) => p.code);
    expect(codes.indexOf('US-CA')).toBeGreaterThan(codes.indexOf('US'));
    expect(codes.indexOf('US-CA')).toBeLessThan(codes.indexOf('AR'));
  });

  it('finds places by the names people type', () => {
    expect(findPlace('japan')?.code).toBe('JP');
    expect(findPlace('The Netherlands')?.code).toBe('NL');
    expect(findPlace('Turkey')?.code).toBe('TR');
    expect(findPlace('la reunion')?.code).toBe('FR-974');
    expect(findPlace('Georgia')?.code).toBe('GE');
    expect(findPlace('Georgia, United States')?.code).toBe('US-GA');
    expect(findPlace('tomato')).toBeUndefined();
    expect(findPlace('')).toBeUndefined();
  });
});

describe('words', () => {
  it('writes months as ranges, across the new year too', () => {
    expect(monthRanges([1, 2, 11, 12])).toBe('November to February');
    expect(monthRanges([5])).toBe('May');
    expect(monthRanges([3, 4, 9])).toBe('March to April, September');
    expect(monthRanges([...MONTHS])).toBe('all year');
  });

  it('uses the words people use there', () => {
    expect(cropName('aubergine', atlas.getRegion('US-CA')).name).toBe('eggplants');
    expect(cropName('aubergine', atlas.getRegion('FR'))).toEqual({
      name: 'aubergines',
      local: undefined,
    });
    expect(cropName('strawberry', atlas.getRegion('FR')).local).toBe('fraises');
  });

  it('reads links and ignores ones it does not know', () => {
    expect(parseHash('#us-ca')).toEqual({ region: 'US-CA' });
    expect(parseHash('#crop-fig')).toEqual({ crop: 'fig' });
    expect(parseHash('#crop-nope')).toEqual({});
    expect(parseHash('#elsewhere')).toEqual({});
    expect(parseHash('')).toEqual({});
  });
});
