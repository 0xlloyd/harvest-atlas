import { atlas, levelIn, MONTHS } from 'harvest-atlas';
import type { InSeasonItem, Month, Region, SeasonEntry } from 'harvest-atlas';
import { svgOf } from './art';
import { centreOf, Globe } from './globe';
import type { Label, Marker } from './globe';
import {
  CONTINENTS,
  continentOf,
  countIn,
  countTypical,
  cropName,
  cropPlaces,
  findPlace,
  hasOwnData,
  isGrowing,
  marksPeak,
  monthName,
  monthRanges,
  parseHash,
  placeName,
  places,
  regionMonth,
  seasonName,
  step,
} from './season';
import { cropPath, regionPath } from './pages';
import './style.css';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

const panel = $('panel');
const months = $('months');
const tip = $('tip');
const globe = new Globe($<HTMLCanvasElement>('globe'));

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const state = {
  month: (new Date().getMonth() + 1) as Month,
  region: null as string | null,
  /** With a region: the crop open in its panel. Without: the crop followed around the world. */
  crop: null as string | null,
  playing: false,
  /** Which crop each place on the far globe is showing. */
  turn: 0,
};
const region = () => (state.region ? atlas.getRegion(state.region) : undefined);

// Where plants stand on the far globe when a country's middle is not the best spot, and which way
// they lean so neighbours stay apart. Listed first come first: they win where there is no room.
type Stand = [code: string, at?: [number, number] | undefined, stalk?: [number, number]];
const FIRST: Stand[] = [
  ['IE', [-8, 53.2], [-34, -30]],
  ['FR', [2.5, 46.5], [-22, -6]],
  ['GB', [-2, 54], [4, -52]],
  ['US-CA', [-120, 37], [-22, -20]],
  ['US-FL', [-81.5, 28], [18, -20]],
  ['BR'],
  ['IN'],
  ['CN'],
  ['AU', [146, -24], [14, -32]],
  ['ZA'],
  ['CA-ON', [-85, 50], [-4, -30]],
  ['MX'],
  ['JP', undefined, [22, -20]],
  ['ID', [113, -1], [0, -26]],
  ['NG'],
  ['TR', undefined, [16, -20]],
  ['ES', undefined, [-16, -14]],
  ['IT', [12.5, 43], [14, -8]],
  ['SE', undefined, [8, -30]],
  ['PL', undefined, [30, -22]],
  ['RU'],
  ['EG'],
  ['KE'],
  ['PH', undefined, [20, -16]],
  ['PE', undefined, [-20, -18]],
  ['CO'],
  ['CL', [-71, -35], [-20, -20]],
  ['AR', undefined, [18, -22]],
  ['NZ', undefined, [16, -20]],
  ['AU-WA', [121, -26], [-12, -30]],
  ['SA'],
  ['IR'],
  ['TH'],
  ['FR-974', [55.5, -21.1], [14, -30]],
  ['US-WA', [-120.5, 47.3], [-14, -26]],
  ['US-TX', [-99, 31], [-10, -24]],
  ['US-NY', [-75, 43], [22, -28]],
  ['US-MI', [-85, 44], [-10, -34]],
  ['US-CO', [-105.5, 39], [-4, -30]],
  ['AU-VIC', [144.5, -37], [-26, -22]],
  ['AU-TAS', [146.7, -42.2], [24, -14]],
];
const STANDS = [
  ...FIRST,
  ...places.filter((p) => !FIRST.some(([c]) => c === p.code)).map((p): Stand => [p.code]),
].map(([code, at, stalk], rank) => ({
  code,
  at: at ?? centreOf(code),
  stalk: stalk ?? ([0, -26] as [number, number]),
  rank,
}));
/** Countries, the most prominent first: where names would overlap, the first one shows. */
const COUNTRY_LABELS = [
  ...new Set(
    ['US', 'GB', 'FR', 'BR', 'IN', 'CN', 'AU', 'ZA'].concat(
      STANDS.map(({ code }) => code).filter(
        (c) => !c.includes('-') || c === 'CA-ON' || c === 'FR-974',
      ),
    ),
  ),
].map((code) => {
  const nudge: Record<string, [number, number]> = {
    US: [-48, 40],
    IE: [-46, 6],
    GB: [76, -6],
    FR: [-32, 20],
    AU: [0, 30],
  };
  const stand = STANDS.find((s) => s.code === code);
  const [dx, dy] = nudge[code] ?? [0, 20];
  const at = nudge[code] || !stand ? centreOf(code) : stand.at;
  return { code, text: atlas.getRegion(code)!.name, at, dx, dy, firm: Boolean(nudge[code]) };
});

// State ----------------------------------------------------------------------------------------

function go(next: { region?: string | null; crop?: string | null }, push = true) {
  const moved = next.region !== undefined && next.region !== state.region;
  Object.assign(state, next);
  const hash = state.region
    ? '#' + state.region.toLowerCase()
    : state.crop
      ? '#crop-' + state.crop
      : '';
  if (push && location.hash !== hash)
    history.pushState(null, '', hash || location.pathname + location.search);
  seen.clear();
  plotsFor = '';
  render();
  if (moved || push) panel.scrollTo({ top: 0 });
  if (push) panel.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
}

function setMonth(m: Month) {
  state.month = m;
  render();
}

let timer = 0;
function play(on: boolean) {
  state.playing = on;
  clearInterval(timer);
  if (on) timer = window.setInterval(() => setMonth(step(state.month, 1)), 2000);
  const b = $('play');
  b.querySelector('span')!.textContent = on ? 'Pause' : 'Play the year';
  b.classList.toggle('on', on);
}

function render() {
  const r = region();
  const lat = r ? centreOf(focusCode(r))[1] : 0;
  let weather = r ? seasonName(state.month, r.hemisphere) : null;
  // Snow only where winters bring it; the tropics have no autumn leaves either.
  if (weather === 'winter' && !(lat > 40)) weather = null;
  if (weather && Math.abs(lat) < 24) weather = 'summer';
  globe.setMonth(state.month);
  globe.look(r ? focusCode(r) : null, { south: r?.hemisphere === 'south', weather });
  plant();
  drawMonths();
  drawPanel();
}

/** Mainland French regions have no outline here, so the map shows France. */
const focusCode = (r: Region) => (r.parent === 'FR' && r.code !== 'FR-974' ? 'FR' : r.code);

// Crops on the globe ---------------------------------------------------------------------------

let plotsFor = '';
let plots: ReturnType<Globe['plots']> = { at: [], size: 0 };
/** Which plot each crop holds, so a crop stays put from month to month. */
const held = new Map<string, number>();

function plant() {
  const r = region();
  const { month } = state;
  if (r) globe.lit = null;
  if (r) {
    const code = focusCode(r);
    const labels: Label[] = r.parent
      ? []
      : places
          .filter((p) => p.parent === r.code && p.code !== 'FR-974')
          .map((p) => ({
            text: innerWidth < 760 ? p.code.split('-')[1]! : p.name,
            at: centreOf(p.code),
            dx: 0,
            dy: 0,
            always: true,
            onPick: () => go({ region: p.code, crop: null }),
          }));
    const key = `${code}:${innerWidth}x${innerHeight}`;
    const arriving = plotsFor !== key;
    if (arriving) {
      const most = Math.max(...MONTHS.map((m) => countIn(r.code, m)));
      plots = globe.plots(code, most, labels);
      held.clear();
      plotsFor = key;
    }
    const now = regionMonth(r.code, month);
    const show = [...now.peak, ...now.available].slice(0, plots.at.length);
    const ids = new Set(show.map((i) => i.produce.id));
    for (const id of held.keys()) if (!ids.has(id)) held.delete(id);
    const used = new Set(held.values());
    const markers = show.flatMap((item, i): Marker[] => {
      const id = item.produce.id;
      let plot = held.get(id);
      if (plot === undefined) {
        plot = plots.at.findIndex((_, n) => !used.has(n));
        if (plot < 0) return [];
        held.set(id, plot);
        used.add(plot);
      }
      return [
        {
          key: `${code}:${id}`,
          crop: id,
          at: plots.at[plot]!,
          size: plots.size,
          peak: item.level === 'peak',
          delay: (arriving ? 0.7 : 0) + i * 0.035,
          onPick: () => openCrop(id),
        },
      ];
    });
    return globe.grow(markers, labels);
  }

  const small = innerWidth < 760;
  const labels = COUNTRY_LABELS.map(({ code, text, at, dx, dy, firm }) => ({
    firm,
    text: small && code === 'GB' ? 'UK' : text,
    at,
    dx: small && code === 'GB' ? 34 : dx,
    dy,
    onPick: () => go({ region: code, crop: null }),
  }));
  if (state.crop) {
    const id = state.crop;
    const found = cropPlaces(id).filter(({ entry }) => isGrowing(entry, month));
    const markers = found.flatMap(({ region: p, entry }, i): Marker[] => {
      // A country's own record steps aside where its regions have theirs.
      if (found.some((o) => o.region.parent === p.code) && (p.code === 'US' || p.code === 'AU'))
        return [];
      const stand = STANDS.find(({ code }) => code === p.code)!;
      return [
        {
          key: `crop:${p.code}:${id}`,
          crop: id,
          at: stand.at,
          stalk: stand.stalk,
          rank: stand.rank,
          size: small ? 34 : 44,
          peak: Boolean(entry.peak?.includes(month)),
          delay: i * 0.05,
          onPick: () => go({ region: p.code, crop: id }),
        },
      ];
    });
    globe.lit = new Set(found.map(({ region: p }) => p.code));
    return globe.grow(markers, labels);
  }
  globe.lit = null;
  const markers = STANDS.flatMap(({ code, at, stalk, rank }, i): Marker[] => {
    if (small && (code === 'US-CO' || code === 'US-MI')) return [];
    const now = regionMonth(code, month);
    const list = now.peak.length ? now.peak : now.available;
    if (!list.length) return [];
    // Places take turns to change, and neighbours start at different points in the list.
    const item = list[(Math.floor((state.turn + i) / 3) + i * 5) % list.length]!;
    return [
      {
        key: `home:${code}:${item.produce.id}`,
        crop: item.produce.id,
        at,
        stalk,
        rank,
        size: small ? 40 : 54,
        peak: item.level === 'peak',
        delay: 0.18,
        onPick: () => go({ region: code, crop: item.produce.id }),
      },
    ];
  });
  globe.grow(markers, labels);
}

// Month picker ---------------------------------------------------------------------------------

function drawMonths() {
  const r = region();
  const crop = !r && state.crop;
  const counts = MONTHS.map((m) =>
    r
      ? countIn(r.code, m)
      : crop
        ? cropPlaces(crop).filter(({ entry }) => isGrowing(entry, m)).length
        : countTypical(m),
  );
  const top = Math.max(1, ...counts);
  const unit = crop ? ['place', 'places'] : ['crop', 'crops'];
  if (!months.children.length)
    months.innerHTML = MONTHS.map(
      (m) =>
        `<button type="button" data-month="${m}"><b></b><i></i><span>${monthName(m).slice(0, 3)}</span></button>`,
    ).join('');
  months.querySelectorAll('button').forEach((el, i) => {
    const m = MONTHS[i]!;
    const n = counts[i]!;
    const what = `${plural(n, unit[0]!, unit[1])} in season`;
    const label = `${monthName(m)}, ${what}${r || crop ? '' : ' in a typical place'}`;
    el.setAttribute('aria-label', label);
    el.title = label;
    el.setAttribute('aria-pressed', String(m === state.month));
    el.querySelector('b')!.textContent = String(n);
    el.style.setProperty('--h', String(n / top));
  });
}

// Panel ----------------------------------------------------------------------------------------

/** Crops already on the page, so only new arrivals animate in. */
const seen = new Set<string>();

function strip(entry: SeasonEntry) {
  return `<div class="strip" aria-hidden="true">${MONTHS.map(
    (m) =>
      `<i class="${levelIn(entry, m) ?? 'none'}${m === state.month ? ' now' : ''}">${monthName(m).charAt(0)}</i>`,
  ).join('')}</div>`;
}

const card = (item: InSeasonItem, r: Region) => {
  const id = item.produce.id;
  const { name, local } = cropName(id, r);
  const fresh = seen.has(id) ? '' : ' class="new"';
  return `<li${fresh}><button type="button" data-crop="${id}">${svgOf(id, 64)}<span>${esc(capital(name))}${local ? `<small lang="fr">${esc(local)}</small>` : ''}</span></button></li>`;
};
const group = (title: string, items: InSeasonItem[], r: Region, cls = '') =>
  items.length
    ? `<section class="${cls}"><h3>${title} <span>${items.length}</span></h3><ul class="cards">${items.map((i) => card(i, r)).join('')}</ul></section>`
    : '';

const LEVEL_TEXT = {
  peak: 'At its best',
  available: 'In season',
  storage: 'From storage',
} as const;
const CONFIDENCE = {
  high: 'High confidence: independent sources agree.',
  medium: 'Medium confidence: one good source.',
  low: 'Low confidence: a broad or single source, so treat the months as a guide.',
} as const;

function cropFacts(entry: SeasonEntry) {
  const rows = (['peak', 'available', 'storage'] as const)
    .filter((l) => entry[l]?.length)
    .map((l) => `<li class="${l}"><b>${LEVEL_TEXT[l]}</b> ${monthRanges(entry[l])}</li>`);
  const sources = entry.sources.flatMap((s) => {
    const source = atlas.getSource(s);
    return source
      ? [
          `<li><a href="${esc(source.url)}" target="_blank" rel="noopener">${esc(source.title)}</a>, ${esc(source.publisher)}</li>`,
        ]
      : [];
  });
  return `${strip(entry)}<ul class="levels">${rows.join('')}</ul>${entry.note ? `<p>${esc(entry.note)}</p>` : ''}<p>${CONFIDENCE[entry.confidence]}</p><h3>Sources</h3><ul class="sources">${sources.join('')}</ul>`;
}

/** On the public site, a link to the readable page for what is on show. Absent anywhere else. */
const site = document.querySelector<HTMLMetaElement>('meta[name="atlas-pages"]')?.content;
const pageLink = (path: string, text: string) =>
  site === undefined ? '' : `<p><a href="${esc(site + path)}">${esc(text)}</a></p>`;

const back = (label: string, attrs: string) =>
  `<button type="button" class="back" ${attrs}><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(label)}</button>`;

function regionPanel(r: Region) {
  const now = regionMonth(r.code, state.month);
  const total = now.peak.length + now.available.length;
  const names = (list: InSeasonItem[]) =>
    list.map((i) => cropName(i.produce.id, r).name).join(', ');
  const parent = r.parent ? atlas.getRegion(r.parent) : undefined;
  const kids = places.filter((p) => p.parent === r.code);
  const tropical = Math.abs(centreOf(focusCode(r))[1]) < 24;
  const own = hasOwnData(r.code);
  const known = atlas.data.seasons[r.code]?.length ?? 0;
  return `${back(parent ? parent.name : 'The whole world', parent ? `data-region="${parent.code}"` : 'data-home')}
    <h2 tabindex="-1">${esc(r.name)}</h2>
    ${!own && !parent ? '' : `<p class="lead"><b>${plural(total, 'crop')}</b> in season in ${monthName(state.month)}${tropical ? '' : `, ${seasonName(state.month, r.hemisphere)} here`}.</p>`}
    ${!own && parent ? `<p class="note">${esc(r.name)} has no calendar of its own yet, so this is ${esc(parent.name)} as a whole.</p>` : ''}
    ${now.arriving.length ? `<p><b>Starting next month:</b> ${esc(names(now.arriving))}.</p>` : ''}
    ${now.leaving.length ? `<p><b>Last month for:</b> ${esc(names(now.leaving))}.</p>` : ''}
    ${group('At its best', now.peak, r, 'best')}
    ${group(now.peak.length ? 'Also in season' : 'In season', now.available, r)}
    ${!own && !parent ? `<p class="note">${esc(r.name)} has no calendar as a whole yet, only the places below.</p>` : ''}
    ${own && known < 12 ? `<p class="note">Our sources cover only ${plural(known, 'crop')} here so far, so plenty more will be growing.</p>` : ''}
    ${total || (!own && !parent) ? '' : '<p class="note">Nothing in our sources is harvested here this month.</p>'}
    ${group('From storage', now.storage, r, 'stored')}
    ${marksPeak(r.code) || (!own && !parent) ? '' : '<p class="note">The sources here say when crops are in season, but not which months are best.</p>'}
    ${kids.length ? `<h3>Look closer</h3><p class="chips">${kids.map((k) => `<button type="button" data-region="${k.code}">${esc(k.name)}</button>`).join('')}</p>` : ''}
    ${own ? pageLink(regionPath(r), `The full calendar for ${r.name}`) : ''}`;
}

function regionCropPanel(r: Region, id: string) {
  const entry = atlas.seasonOf(id, r.code);
  const { name, local } = cropName(id, r);
  const from = entry && entry.region !== r.code ? atlas.getRegion(entry.region)?.name : undefined;
  const level = entry && levelIn(entry, state.month);
  return `${back(`Everything in ${r.name}`, 'data-close')}
    <div class="hero">${svgOf(id, 132)}<div><h2 tabindex="-1">${esc(capital(name))}</h2>${local ? `<p lang="fr">${esc(local)}</p>` : ''}
    <p class="tag ${level ?? 'none'}">${level ? LEVEL_TEXT[level] : 'Out of season'} in ${monthName(state.month)}</p></div></div>
    ${from ? `<p class="note">This is the calendar for ${esc(from)} as a whole.</p>` : ''}
    ${entry ? cropFacts(entry) : `<p>No season recorded in ${esc(r.name)} yet.</p>`}
    <button type="button" class="big" data-follow="${id}">Follow ${esc(name)} around the world</button>`;
}

function cropPanel(id: string) {
  const list = cropPlaces(id);
  const growing = list.filter(({ entry }) => isGrowing(entry, state.month)).length;
  const name = cropName(id).name;
  const other = atlas.nameOf(id, 'en-US');
  return `${back('The whole world', 'data-home')}
    <div class="hero">${svgOf(id, 132)}<div><h2 tabindex="-1">${esc(capital(name))}</h2>${other && other !== name ? `<p>${esc(capital(other))} in the US</p>` : ''}</div></div>
    <p class="lead">In season in <b>${growing} of ${plural(list.length, 'place')}</b> in ${monthName(state.month)}.</p>
    <p class="key"><i class="peak"></i>At its best <i class="available"></i>In season <i class="storage"></i>From storage</p>
    <ul class="rows">${list
      .map(({ region: p, entry }) => {
        const level = levelIn(entry, state.month);
        return `<li><button type="button" data-region="${p.code}" data-with="${id}"><span class="${level && level !== 'storage' ? 'yes' : ''}">${esc(placeName(p))}</span>${strip(entry)}<em class="sr">${level ? LEVEL_TEXT[level] : 'Out of season'}</em></button></li>`;
      })
      .join('')}</ul>
    ${pageLink(cropPath(id), 'Sources and notes for every place')}`;
}

function worldPanel() {
  const { month } = state;
  const top = Math.max(...places.map((p) => countIn(p.code, month)));
  return `<h1 tabindex="-1">Harvest Atlas</h1>
    <p class="lead">What the land is giving in <b>${monthName(month)}</b>. It is ${seasonName(month, 'north')} in the north and ${seasonName(month, 'south')} in the south.</p>
    <form id="find"><label for="q">Find a crop or a place</label><div><input id="q" list="crops" placeholder="Try mangoes or Japan" autocomplete="off" /><button type="submit">Go</button></div><p id="miss" role="status"></p></form>
    <h3>Crops in season, by place</h3>
    ${CONTINENTS.map(
      (c) =>
        `<h4>${c}</h4><ul class="places">${places
          .filter((p) => continentOf(p) === c)
          .map((p) => {
            const n = countIn(p.code, month);
            return `<li class="${p.parent && hasOwnData(p.parent) ? 'sub' : ''}"><button type="button" data-region="${p.code}"><span>${esc(placeName(p))}</span><i style="--w:${n / top}"></i><b>${n}</b></button></li>`;
          })
          .join('')}</ul>`,
    ).join('')}
    ${pageLink('in-season/', 'Read every calendar as a page')}
    <p class="note">Paler land has no calendar yet, and some places have only a few crops so far: a low count can mean few sources, not a bare field. Seasons cover local growing only, never imports, and shift with the weather and the farm. Open data from <a href="https://github.com/0xlloyd/harvest-atlas" target="_blank" rel="noopener">Harvest Atlas</a>, CC BY 4.0.</p>`;
}

let shown = '';
function drawPanel() {
  const r = region();
  const view = `${state.region}/${state.crop}`;
  // A month change redraws the panel, so put back what the person was typing or had focused.
  const q = $<HTMLInputElement | (null & HTMLInputElement)>('q');
  const typed = q?.value ?? '';
  const active = document.activeElement;
  const focused =
    view === shown && active instanceof HTMLElement && panel.contains(active)
      ? active.id
        ? `#${active.id}`
        : ['crop', 'region', 'follow'].flatMap((k) =>
            active.dataset[k] ? [`[data-${k}="${active.dataset[k]}"]`] : [],
          )[0]
      : undefined;
  panel.innerHTML = r
    ? state.crop
      ? regionCropPanel(r, state.crop)
      : regionPanel(r)
    : state.crop
      ? cropPanel(state.crop)
      : worldPanel();
  const box = $<HTMLInputElement>('q');
  if (box && view === shown) box.value = typed;
  if (focused) panel.querySelector<HTMLElement>(focused)?.focus({ preventScroll: true });
  shown = view;
  seen.clear();
  panel
    .querySelectorAll<HTMLElement>('.cards [data-crop]')
    .forEach((el) => seen.add(el.dataset.crop!));
  $('where').textContent = monthName(state.month);
  if (!state.playing)
    $('live').textContent =
      `${panel.querySelector('h1, h2')?.textContent}. ${panel.querySelector('.lead, .tag')?.textContent}`;
}

const openCrop = (crop: string) => go({ crop });

// Events ---------------------------------------------------------------------------------------

panel.addEventListener('click', (e) => {
  const b = (e.target as Element).closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.region) go({ region: d.region, crop: d.with ?? null });
  else if (d.crop) openCrop(d.crop);
  else if (d.follow) go({ region: null, crop: d.follow });
  else if ('close' in d) go({ crop: null });
  else if ('home' in d) go({ region: null, crop: null });
});
panel.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $<HTMLInputElement>('q').value;
  const place = findPlace(q);
  const crop = atlas.findProduce(q)[0];
  if (place) go({ region: place.code, crop: null });
  else if (crop) go({ region: null, crop: crop.id });
  else
    $('miss').textContent = q.trim()
      ? `No crop or place called “${q.trim()}” in the atlas yet.`
      : 'Type the name of a crop or a place.';
});
months.addEventListener('click', (e) => {
  const m = Number((e.target as Element).closest('button')?.dataset.month);
  if (!m) return;
  play(false);
  setMonth(m as Month);
});
months.addEventListener('keydown', (e) => {
  const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!by) return;
  e.preventDefault();
  play(false);
  setMonth(step(state.month, by));
  months.querySelector<HTMLElement>(`[data-month="${state.month}"]`)?.focus();
});
$('play').addEventListener('click', () => play(!state.playing));
$('in').addEventListener('click', () => globe.zoom(1.5));
$('out').addEventListener('click', () => globe.zoom(1 / 1.5));
$('still').addEventListener('click', () => setMotion(!globe.motion));
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || (!state.region && !state.crop)) return;
  if (state.region && state.crop) go({ crop: null });
  else go({ region: region()?.parent ?? null, crop: null });
});

function setMotion(on: boolean) {
  globe.motion = on;
  const b = $('still');
  b.setAttribute('aria-label', on ? 'Pause background motion' : 'Resume background motion');
  b.title = b.getAttribute('aria-label')!;
  b.classList.toggle('off', !on);
  globe.wake();
}
const follow = () => {
  globe.instant = calm.matches;
  setMotion(!calm.matches);
};
calm.addEventListener('change', follow);

globe.known = hasOwnData;
globe.onRegion = (code) => go({ region: code, crop: null });
globe.onHover = (code, x, y) => {
  tip.hidden = !code || code === state.region;
  if (!code || tip.hidden) return;
  tip.textContent = `${atlas.getRegion(code)?.name}, ${countIn(code, state.month)} in season`;
  tip.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
};

const fromHash = () => {
  const h = parseHash(location.hash);
  go({ region: h.region ?? null, crop: h.crop ?? null }, false);
};
addEventListener('popstate', fromHash);
addEventListener('hashchange', fromHash);

const stage = $('stage');
const fit = () => {
  const s = stage.getBoundingClientRect();
  const wide = innerWidth >= 760;
  const right = wide ? s.right - panel.getBoundingClientRect().left : 0;
  const bottom = wide ? s.bottom - $('year').getBoundingClientRect().top : 0;
  globe.resize(s.width, s.height, {
    x: 0,
    y: 44,
    w: s.width - right,
    h: s.height - bottom - 44,
  });
  plotsFor = '';
  render();
};

$('crops').innerHTML = [
  ...new Set([
    ...atlas.produce().flatMap((p) => [atlas.nameOf(p.id), atlas.nameOf(p.id, 'en-US')]),
    ...places.map(placeName),
  ]),
]
  .sort()
  .map((n) => `<option value="${esc(n ?? '')}"></option>`)
  .join('');
follow();
Object.assign(state, { region: null, crop: null, ...parseHash(location.hash) });
new ResizeObserver(fit).observe(stage);
document.fonts?.ready.then(() => globe.wake());
setInterval(() => {
  if (state.region || state.crop || !globe.motion || document.hidden) return;
  state.turn++;
  plant();
}, 1100);
