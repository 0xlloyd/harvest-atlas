// What to show where and when. Pure functions over the atlas, so they can be tested.
import { atlas, MONTHS } from 'harvest-atlas';
import type { InSeasonItem, Level, Month, Region, SeasonEntry } from 'harvest-atlas';

export type SeasonName = 'spring' | 'summer' | 'autumn' | 'winter';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const monthName = (m: Month) => MONTH_NAMES[m - 1]!;
export const step = (m: Month, by: number) => (((((m - 1 + by) % 12) + 12) % 12) + 1) as Month;

/** Meteorological season: December to February is winter in the north and summer in the south. */
export function seasonName(month: Month, hemisphere: Region['hemisphere']): SeasonName {
  const m = hemisphere === 'south' ? step(month, 6) : month;
  if (m <= 2 || m === 12) return 'winter';
  return m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
}

export const CONTINENTS = [
  'Europe',
  'Asia',
  'Africa',
  'North America',
  'South America',
  'Oceania',
] as const;
export type Continent = (typeof CONTINENTS)[number];
const COUNTRIES: Record<Continent, string> = {
  Europe: 'AT BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IT LT LU LV MT NL PL PT RO RU SE SK',
  Asia: 'BD CN GE ID IL IN IR JP KH KR LA LK MY PH PK SA TH TR TW UZ VN',
  Africa: 'EG GH KE MA NG UG ZA',
  'North America': 'CA MX US',
  'South America': 'AR BR CL CO PE',
  Oceania: 'AU NZ',
};
const continents = new Map(
  CONTINENTS.flatMap((c) => COUNTRIES[c].split(' ').map((code) => [code, c] as const)),
);
/** The continent a region's country is on. A new country has to be added to the list above. */
export const continentOf = (r: Region) => continents.get(r.parent ?? r.code);

const countryName = (r: Region) => (r.parent && atlas.getRegion(r.parent)?.name) || r.name;
const rank = (r: Region) => CONTINENTS.indexOf(continentOf(r)!);

/** Regions with a calendar of their own, by continent: each country, then its regions by name. */
export const places: Region[] = atlas
  .regionsWithData()
  .sort(
    (a, b) =>
      rank(a) - rank(b) ||
      countryName(a).localeCompare(countryName(b)) ||
      (a.parent ? 1 : 0) - (b.parent ? 1 : 0) ||
      a.name.localeCompare(b.name),
  );

export const hasOwnData = (code: string) => places.some((p) => p.code === code);

/** The English name people in a region use, and the French one where that is the local word. */
export function cropName(id: string, region?: Region) {
  const locale = region && region.locale !== 'fr-FR' ? region.locale : 'en-GB';
  const name = atlas.nameOf(id, locale) ?? id;
  const local = region?.locale === 'fr-FR' ? atlas.nameOf(id, 'fr-FR') : undefined;
  return { name, local: local && local !== name ? local : undefined };
}

export type RegionMonth = {
  peak: InSeasonItem[];
  available: InSeasonItem[];
  storage: InSeasonItem[];
  /** In season next month but not now, and now but not next month. */
  arriving: InSeasonItem[];
  leaving: InSeasonItem[];
};

export function regionMonth(code: string, month: Month): RegionMonth {
  const now = atlas.inSeason(code, month, { levels: ['peak', 'available', 'storage'] });
  const of = (level: Level) => now.filter((i) => i.level === level);
  const growing = now.filter((i) => i.level !== 'storage');
  const next = atlas.inSeason(code, step(month, 1));
  const missing = (from: InSeasonItem[], other: InSeasonItem[]) =>
    from.filter((i) => !other.some((o) => o.produce.id === i.produce.id));
  return {
    peak: of('peak'),
    available: of('available'),
    storage: of('storage'),
    arriving: missing(next, growing),
    leaving: missing(growing, next),
  };
}

export const countIn = (code: string, month: Month) => atlas.inSeason(code, month).length;

/** Whether any of a region's sources say which months are best. */
export const marksPeak = (code: string) =>
  MONTHS.some((m) => atlas.inSeason(code, m, { levels: ['peak'] }).length > 0);

/**
 * A place's name where it stands alone. The country is added when the name would mislead: Georgia
 * is a country and a US state, and Ontario is all the atlas has of Canada.
 */
export function placeName(r: Region): string {
  const parent = r.parent ? atlas.getRegion(r.parent) : undefined;
  const unclear =
    parent && (!hasOwnData(parent.code) || places.some((p) => p !== r && p.name === r.name));
  return unclear ? `${r.name}, ${parent.name}` : r.name;
}

const ALIASES: Record<string, string> = {
  uk: 'GB',
  britain: 'GB',
  'great britain': 'GB',
  usa: 'US',
  america: 'US',
  holland: 'NL',
  korea: 'KR',
  turkey: 'TR',
  'czech republic': 'CZ',
};
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()
    .replace(/^the /, '');
/** A place by name, for the search box. Places with a calendar win over ones without. */
export function findPlace(query: string): Region | undefined {
  const q = plain(query);
  if (ALIASES[q]) return atlas.getRegion(ALIASES[q]);
  return q
    ? [...places, ...atlas.regions()].find((r) => plain(r.name) === q || plain(placeName(r)) === q)
    : undefined;
}

/** A crop's calendar in every place that has its own record of it. */
export function cropPlaces(id: string): Array<{ region: Region; entry: SeasonEntry }> {
  return places.flatMap((region) => {
    const entry = atlas.data.seasons[region.code]?.find((e) => e.produce === id);
    return entry ? [{ region, entry }] : [];
  });
}

export const isGrowing = (entry: SeasonEntry, month: Month) =>
  Boolean(entry.peak?.includes(month) || entry.available?.includes(month));

/** How many crops a typical place has in season: the mean across every place with a calendar. */
export const countTypical = (month: Month) =>
  Math.round(places.reduce((sum, p) => sum + countIn(p.code, month), 0) / places.length);

/** Months as readable ranges, joined across the new year: "November to February". */
export function monthRanges(months: readonly Month[] = []): string {
  if (months.length === 12) return 'all year';
  const starts = months.filter((m) => !months.includes(step(m, -1)));
  return starts
    .map((start) => {
      let end = start;
      while (months.includes(step(end, 1))) end = step(end, 1);
      return start === end ? monthName(start) : `${monthName(start)} to ${monthName(end)}`;
    })
    .join(', ');
}

/** `#us-ca` is a region, `#crop-fig` a crop. */
export function parseHash(hash: string): { region?: string; crop?: string } {
  const h = hash.replace(/^#/, '').toLowerCase();
  if (h.startsWith('crop-')) {
    const crop = h.slice(5);
    return atlas.getProduce(crop) ? { crop } : {};
  }
  const region = h && atlas.getRegion(h);
  return region ? { region: region.code } : {};
}
