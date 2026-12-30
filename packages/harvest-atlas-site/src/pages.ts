// Every readable page of the site, as a path and its HTML. No file access, so it can be tested.
import { atlas, levelIn, MONTHS } from 'harvest-atlas';
import type { InSeasonItem, Month, Region, SeasonEntry } from 'harvest-atlas';
import { cropPath, regionPath } from '../../harvest-atlas-world/src/pages';
import {
  countIn,
  cropName,
  cropPlaces,
  marksPeak,
  monthName,
  monthRanges,
  placeName,
  places,
  regionMonth,
  step,
} from '../../harvest-atlas-world/src/season';

const REPO = 'https://github.com/0xlloyd/harvest-atlas';
/**
 * A month page with fewer crops than this from the place's own sources says too little that its
 * country's page does not, so search engines are asked to skip it.
 */
const THIN = 5;

export type Page = { path: string; html: string; index: boolean };

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const crops = (n: number) => `${n} ${n === 1 ? 'crop' : 'crops'}`;
const are = (n: number) => (n === 1 ? 'is' : 'are');
/** The name as it reads mid-sentence: "in the United Kingdom". */
export const inText = (r: Region) =>
  (/^United |^Netherlands|^Philippines/.test(r.name) ? 'the ' : '') + placeName(r);
const monthPath = (r: Region, m: Month) => `${regionPath(r)}${monthName(m).toLowerCase()}/`;
/** The region above this one, if it has pages. Canada has none, only Ontario does. */
const parentOf = (r: Region) => places.find((p) => p.code === r.parent);
/** Every country with a calendar, and any region that stands in for a country without one. */
const countries = places.filter((p) => !parentOf(p));
const kidsOf = (r: Region) => places.filter((p) => p.parent === r.code);

const LEVEL = { peak: 'At its best', available: 'In season', storage: 'From storage' } as const;
const CONFIDENCE = {
  high: 'High: independent sources agree',
  medium: 'Medium: one good source',
  low: 'Low: a broad or single source, so treat the months as a guide',
} as const;

export function createPages(site: string) {
  const origin = site.replace(/\/*$/, '/');
  const root = new URL(origin).pathname;
  const link = (path: string, text: string, attrs = '') =>
    `<a href="${root}${path}"${attrs}>${esc(text)}</a>`;

  const jsonLd = (data: object) =>
    `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

  /** The tags search engines and link previews read. */
  function head(path: string, title: string, description: string, index = true) {
    return `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${index ? '' : '<meta name="robots" content="noindex">\n'}<link rel="canonical" href="${origin}${path}">
<link rel="icon" href="${root}assets/crops/tomato.svg" type="image/svg+xml">
<meta property="og:site_name" content="Harvest Atlas">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${origin}${path}">
<meta property="og:image" content="${origin}assets/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Harvest Atlas globe, with crops growing where they are in season">
<meta name="twitter:card" content="summary_large_image">`;
  }

  type Crumb = [path: string, name: string];
  function page(
    path: string,
    o: { title: string; description: string; crumbs?: Crumb[]; body: string; index?: boolean },
  ): Page {
    const index = o.index ?? true;
    const crumbs = o.crumbs ?? [];
    const trail = crumbs.length
      ? `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map(([p, n]) => `<li>${link(p, n)}</li>`).join('')}</ol></nav>`
      : '';
    const ld = crumbs.length
      ? jsonLd({
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [...crumbs, [path, o.title] as Crumb].map(([p, name], i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name,
            item: origin + p,
          })),
        })
      : '';
    return {
      path,
      index,
      html: `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head(path, `${o.title} | Harvest Atlas`, o.description, index)}
<link rel="stylesheet" href="${root}assets/site.css">
${ld}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header><nav aria-label="Main">${link('', 'Harvest Atlas', ' class="brand"')}<span>${link('in-season/', 'Places')}${link('crops/', 'Crops')}${link('', 'Globe')}</span></nav></header>
<main id="main">
${trail}
<h1>${esc(o.title)}</h1>
${o.body}
</main>
<footer><p>Seasons cover local growing only, never imports, and shift with the weather and the farm. Treat months as a guide.</p>
<p>Open data under CC BY 4.0: <a href="${root}data.json">download it</a> or <a href="${REPO}">see how it is made</a>. Something wrong? <a href="${REPO}/issues/new?template=season-correction.yml">Send a correction</a>.</p></footer>
</body>
</html>
`,
    };
  }

  // Shared pieces ------------------------------------------------------------------------------

  function sourceList(ids: Iterable<string>) {
    const items = [...new Set(ids)].flatMap((id) => {
      const s = atlas.getSource(id);
      return s ? [`<li><a href="${esc(s.url)}">${esc(s.title)}</a>, ${esc(s.publisher)}</li>`] : [];
    });
    return `<h2>Sources</h2><ul class="sources">${items.join('')}</ul>`;
  }

  const months = (entry: SeasonEntry) =>
    MONTHS.map((m) => {
      const level = levelIn(entry, m);
      return `<td class="${level ?? 'none'}">${level ? `<span class="sr">${LEVEL[level]}</span>` : ''}</td>`;
    }).join('');
  const table = (caption: string, first: string, rows: string[]) =>
    `<p class="key"><i class="peak"></i>At its best <i class="available"></i>In season <i class="storage"></i>From storage</p>
<div class="scroll" tabindex="0" role="region" aria-label="${esc(caption)}"><table><caption class="sr">${esc(caption)}</caption><thead><tr><th scope="col">${first}</th>${MONTHS.map((m) => `<th scope="col"><abbr title="${monthName(m)}">${monthName(m).slice(0, 3)}</abbr></th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

  function card(item: InSeasonItem, r: Region) {
    const { name, local } = cropName(item.produce.id, r);
    const s = atlas.seasonOf(item.produce.id, r.code)!;
    const growing = MONTHS.filter((m) => s.peak?.includes(m) || s.available?.includes(m));
    const facts = growing.length
      ? `In season ${monthRanges(growing)}`
      : `Stored ${monthRanges(s.storage)}`;
    return `<li><img src="${root}assets/crops/${item.produce.id}.svg" alt="" width="56" height="56" loading="lazy"><div>${link(cropPath(item.produce.id), capital(name))}${local ? ` <span lang="fr">${esc(local)}</span>` : ''}<p>${facts}${s.confidence === 'low' ? '. Low confidence' : ''}</p></div></li>`;
  }
  const cards = (title: string, items: InSeasonItem[], r: Region) =>
    items.length
      ? `<h2>${esc(title)}</h2><ul class="cards">${items.map((i) => card(i, r)).join('')}</ul>`
      : '';

  const chips = (items: string[]) =>
    `<ul class="chips">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

  // Pages --------------------------------------------------------------------------------------

  function regionCrumbs(r: Region): Crumb[] {
    const parent = parentOf(r);
    return [
      ...(parent ? regionCrumbs(parent) : [['in-season/', 'Places'] as Crumb]),
      [regionPath(r), r.name],
    ];
  }

  function monthPage(r: Region, m: Month): Page {
    const now = regionMonth(r.code, m);
    const growing = [...now.peak, ...now.available];
    const all = [...growing, ...now.storage];
    const names = (items: InSeasonItem[]) =>
      list.format(items.map((i) => cropName(i.produce.id, r).name));
    const where = inText(r);
    const month = monthName(m);
    const parent = parentOf(r);
    const borrowed = all.filter((i) => i.region !== r.code).length;
    const stored = now.storage.length
      ? growing.length
        ? `, and ${now.storage.length} more ${are(now.storage.length)} sold from storage`
        : `, but ${now.storage.length} ${are(now.storage.length)} sold from storage`
      : '';
    const lead = `${growing.length ? crops(growing.length) : 'No crops'} ${are(growing.length)} in season in ${where} in ${month}${stored}.`;
    const pick = (growing.length ? growing : now.storage).slice(0, 4);
    const elsewhere = (parent ? kidsOf(parent) : countries).filter((p) => p.code !== r.code);
    return page(monthPath(r, m), {
      title: `What’s in season in ${where} in ${month}`,
      description: `${lead}${pick.length ? ` Look for ${names(pick)}.` : ''} Every month is sourced.`,
      index: all.length - borrowed >= THIN,
      crumbs: regionCrumbs(r),
      body: `<p class="lead">${esc(lead)}</p>
${now.arriving.length ? `<p><strong>Starting in ${monthName(step(m, 1))}:</strong> ${esc(names(now.arriving))}.</p>` : ''}
${now.leaving.length ? `<p><strong>Last month for:</strong> ${esc(names(now.leaving))}.</p>` : ''}
${borrowed && parent ? `<p class="note">${borrowed === all.length ? 'All' : borrowed} of these ${borrowed === 1 ? 'uses' : 'use'} the calendar for ${esc(inText(parent))} as a whole, because our ${esc(r.name)} sources don’t cover ${borrowed === 1 ? 'it' : 'them'}.</p>` : ''}
${cards('At its best', now.peak, r)}
${cards(now.peak.length ? 'Also in season' : 'In season', now.available, r)}
${cards('From storage', now.storage, r)}
${marksPeak(r.code) ? '' : '<p class="note">The sources here say when crops are in season, but not which months are best.</p>'}
<nav class="turn" aria-label="Months">${link(monthPath(r, step(m, -1)), monthName(step(m, -1)), ' rel="prev"')}${link(regionPath(r), 'Whole year')}${link(monthPath(r, step(m, 1)), monthName(step(m, 1)), ' rel="next"')}</nav>
${elsewhere.length ? `<h2>${month} elsewhere</h2>${chips(elsewhere.map((p) => link(monthPath(p, m), `${placeName(p)}: ${countIn(p.code, m)}`)))}` : ''}
${sourceList(all.flatMap((i) => i.sources))}`,
    });
  }

  function regionPage(r: Region): Page {
    const where = inText(r);
    const rows = atlas
      .produce()
      .flatMap((p) => {
        const s = atlas.seasonOf(p.id, r.code);
        return s ? [{ id: p.id, s, ...cropName(p.id, r) }] : [];
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    const own = rows.filter((x) => x.s.region === r.code).length;
    const parent = parentOf(r);
    const counts = MONTHS.map((m) => countIn(r.code, m));
    const best = MONTHS[counts.indexOf(Math.max(...counts))]!;
    const kids = kidsOf(r);
    return page(regionPath(r), {
      title: `Seasonal fruit and vegetables in ${where}`,
      description: `A month-by-month calendar of ${rows.length} crops grown in ${where}, with a source for each one. ${monthName(best)} has the most in season.`,
      crumbs: regionCrumbs(r).slice(0, -1),
      body: `<p class="lead">${rows.length} crops have a recorded season in ${esc(where)}. ${monthName(best)} has the most in season, with ${Math.max(...counts)}.</p>
${parent && own < rows.length ? `<p class="note">${own} of these come from ${esc(r.name)}’s own sources. The rest, marked *, use the calendar for ${esc(inText(parent))} as a whole.</p>` : ''}
<h2>Month by month</h2>
${chips(MONTHS.map((m, i) => link(monthPath(r, m), `${monthName(m)}: ${counts[i]}`)))}
<p><a class="big" href="${root}#${r.code.toLowerCase()}">See ${esc(where)} on the globe</a></p>
${kids.length ? `<h2>Look closer</h2>${chips(kids.map((k) => link(regionPath(k), k.name)))}` : ''}
<h2>The whole year</h2>
${table(
  `Crop seasons in ${where}`,
  'Crop',
  rows.map(
    ({ id, s, name }) =>
      `<tr><th scope="row">${link(cropPath(id), capital(name))}${s.region === r.code ? '' : '*'}</th>${months(s)}</tr>`,
  ),
)}
${marksPeak(r.code) ? '' : '<p class="note">The sources here say when crops are in season, but not which months are best.</p>'}
${sourceList(rows.flatMap((x) => x.s.sources))}`,
    });
  }

  function cropPage(id: string): Page | undefined {
    const found = cropPlaces(id);
    if (!found.length) return undefined;
    const one = atlas.nameOf(id, 'en-GB', 'one')!;
    const others = [
      ...new Set((['en-US', 'en-AU', 'fr-FR'] as const).map((l) => atlas.nameOf(id, l, 'one'))),
    ].filter((n): n is string => Boolean(n) && n !== one);
    const top = found.filter(({ region }) => !parentOf(region));
    const growing = ({ entry }: (typeof found)[number]) =>
      MONTHS.filter((m) => entry.peak?.includes(m) || entry.available?.includes(m));
    const say = (f: (typeof found)[number]) =>
      `${growing(f).length ? monthRanges(growing(f)) : `stored ${monthRanges(f.entry.storage)}`} in ${inText(f.region)}`;
    const summary = list.format((top.length ? top : found).slice(0, 3).map(say));
    return page(cropPath(id), {
      title: `${capital(one)} season: when and where`,
      description: `${capital(one)} season: ${summary}. Compare ${found.length} ${found.length === 1 ? 'place' : 'places'} month by month, with sources.`,
      crumbs: [['crops/', 'Crops']],
      body: `<div class="hero"><img src="${root}assets/crops/${id}.svg" alt="" width="112" height="112"><p class="lead">In season ${esc(summary)}.${others.length ? ` Also called ${esc(list.format(others))}.` : ''}</p></div>
<p><a class="big" href="${root}#crop-${id}">Follow it around the globe</a></p>
<h2>By place</h2>
${table(
  `${capital(one)} season by place`,
  'Place',
  found.map(
    ({ region: r, entry }) =>
      `<tr><th scope="row">${link(regionPath(r), placeName(r))}</th>${months(entry)}</tr>`,
  ),
)}
<h2>How sure we are</h2>
<ul class="sources">${found
        .map(
          ({ region: r, entry }) =>
            `<li><strong>${esc(placeName(r))}.</strong> ${CONFIDENCE[entry.confidence]}.${entry.note ? ` ${esc(entry.note)}` : ''}</li>`,
        )
        .join('')}</ul>
${sourceList(found.flatMap(({ entry }) => entry.sources))}`,
    });
  }

  function placesPage(): Page {
    return page('in-season/', {
      title: 'What’s in season, by place',
      description: `Local fruit and vegetable calendars for ${countries.length} countries, by place and month.`,
      body: `<p class="lead">Choose a place to see what is grown there each month.</p>
${countries
  .map(
    (c) =>
      `<h2>${link(regionPath(c), placeName(c))}</h2>${chips([...kidsOf(c).map((k) => link(regionPath(k), k.name)), ...(kidsOf(c).length ? [] : MONTHS.map((m) => link(monthPath(c, m), monthName(m))))])}`,
  )
  .join('')}`,
    });
  }

  function cropsPage(all: string[]): Page {
    const named = all
      .map((id) => ({ id, name: atlas.nameOf(id)! }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return page('crops/', {
      title: 'Fruit and vegetable seasons, by crop',
      description: `When ${named.length} kinds of fruit and vegetables are in season, compared from place to place.`,
      body: `<p class="lead">Choose a crop to compare its season from place to place.</p>
<ul class="cards">${named
        .map(
          ({ id, name }) =>
            `<li><img src="${root}assets/crops/${id}.svg" alt="" width="56" height="56" loading="lazy"><div>${link(cropPath(id), capital(name))}</div></li>`,
        )
        .join('')}</ul>`,
    });
  }

  /** The globe page with everything a search engine or link preview needs added to it. */
  function home(globe: string): Page {
    const title = 'Harvest Atlas: what’s in season around the world';
    const description =
      'An animated globe of local fruit and vegetables. See what is in season by place and month, or follow one crop around the world. Every season has a source.';
    const dataset = {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'Harvest Atlas',
      description:
        'Months when fruit and vegetables are grown locally and in season, by country and region, with a source and a confidence level for every entry.',
      url: origin,
      sameAs: REPO,
      license: 'https://creativecommons.org/licenses/by/4.0/',
      isAccessibleForFree: true,
      creator: { '@type': 'Organization', name: 'Harvest Atlas', url: REPO },
      spatialCoverage: countries.map(placeName),
      distribution: [
        {
          '@type': 'DataDownload',
          encodingFormat: 'application/json',
          contentUrl: `${origin}data.json`,
        },
      ],
    };
    const swap = (html: string, from: RegExp, to: string) => {
      if (!from.test(html)) throw new Error(`The globe page no longer has ${from}`);
      return html.replace(from, () => to);
    };
    let html = swap(globe, /<meta\s+name="description"[^>]*>/, '');
    html = swap(
      html,
      /<title>[^<]*<\/title>/,
      `${head('', title, description)}\n<meta name="atlas-pages" content="${root}">\n${jsonLd(dataset)}`,
    );
    // Shown until the globe starts, and to anything that does not run scripts.
    html = swap(
      html,
      /<main id="panel"><\/main>/,
      `<main id="panel"><h1>Harvest Atlas</h1><p>${esc(description)}</p><h2>Places</h2><ul>${places.map((p) => `<li>${link(regionPath(p), p.name)}</li>`).join('')}</ul><p>${link('crops/', 'All crops')}</p></main>`,
    );
    return { path: '', html, index: true };
  }

  function all(globe: string): Page[] {
    const cropPages = atlas.produce().flatMap((p) => cropPage(p.id) ?? []);
    return [
      home(globe),
      placesPage(),
      cropsPage(cropPages.map((p) => p.path.split('/')[1]!)),
      ...places.flatMap((r) => [regionPage(r), ...MONTHS.map((m) => monthPage(r, m))]),
      ...cropPages,
    ];
  }

  const notFound = () =>
    page('404.html', {
      title: 'Nothing growing here',
      description: 'This page does not exist.',
      index: false,
      body: `<p class="lead">That page doesn’t exist. Try ${link('in-season/', 'a place')}, ${link('crops/', 'a crop')} or ${link('', 'the globe')}.</p>`,
    });

  const sitemap = (pages: Page[]) =>
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .filter((p) => p.index)
  .map((p) => `<url><loc>${origin}${p.path}</loc></url>`)
  .join('\n')}
</urlset>
`;

  return {
    all,
    notFound,
    sitemap,
    robots: `User-agent: *\nAllow: /\n\nSitemap: ${origin}sitemap.xml\n`,
  };
}
