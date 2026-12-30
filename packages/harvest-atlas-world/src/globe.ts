// The animated globe, drawn on a 2D canvas. It knows nothing about seasons data: the page
// tells it which month it is, where to look and which crops to grow, and it does the moving.
import { geoArea, geoCentroid, geoContains, geoDistance, geoOrthographic, geoPath } from 'd3-geo';
import type { MultiPolygon } from 'geojson';
import { mix, svgOf } from './art';
import raw from './geo.json';
import type { SeasonName } from './season';

type Shape = { id: string; g: MultiPolygon };
type LonLat = [number, number];
const geo = raw as unknown as {
  far: Shape[];
  near: Shape[];
  around: Shape[];
  slots: Record<string, LonLat[]>;
};

export type Marker = {
  key: string;
  crop: string;
  at: LonLat;
  size: number;
  peak: boolean;
  /** Which way the plant leans, in pixels, when it stands on a stalk. */
  stalk?: [number, number];
  /** Where plants would overlap, the one with the lower rank stands and the other waits. */
  rank?: number;
  delay?: number;
  onPick: () => void;
};
export type Label = {
  text: string;
  at: LonLat;
  dx: number;
  dy: number;
  /** Labels are listed most important first. One that must always show is never hidden by others. */
  always?: boolean;
  /** Placed by hand to sit beside the plants, so it need not keep clear of them. */
  firm?: boolean;
  onPick: () => void;
};
type Sprite = Marker & {
  s: number;
  v: number;
  wait: number;
  gone: boolean;
  seed: number;
  /** 1 when there is room for it, 0 when another plant stands in the way. */
  room: number;
};

const INK = '#2b1233';
const SKY = [
  '#b5c6f0',
  '#c3c8f2',
  '#dcc6ee',
  '#ffc6d9',
  '#ffd0c4',
  '#ffdc7a',
  '#ffd84d',
  '#ffcb45',
  '#ffb24f',
  '#ff9a56',
  '#eaa58f',
  '#bfbcea',
];
const LEAVES = [
  '#cdd8cb',
  '#c6d3b4',
  '#a9cf6a',
  '#86c653',
  '#6abb49',
  '#4eab49',
  '#46a049',
  '#6da343',
  '#a3a93c',
  '#d9943a',
  '#c79a62',
  '#cbcfb9',
];
const TROPIC = '#4aaa52';

const ramp = (list: string[], t: number) => {
  const i = Math.floor(t);
  return mix(list[((i % 12) + 12) % 12]!, list[(((i + 1) % 12) + 12) % 12]!, t - i);
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const turn = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

const FAR_OFF = new Set(['US-AK', 'US-HI', 'FR-974']);
const CENTRES: Record<string, LonLat> = {
  US: [-96.5, 38.3],
  AU: [134, -27.5],
  GB: [-3.4, 54.8],
  FR: [2.9, 46.3],
  RU: [60, 60],
  CA: [-95, 60],
};
const belongs = (id: string, code: string) =>
  id === code || (id.startsWith(code + '-') && !FAR_OFF.has(id));
const countryOf = (id: string) => id.split('-')[0]!;
/** Countries the detailed map draws, whether or not they have a calendar. */
const DETAILED = new Set(geo.near.map((f) => countryOf(f.id)));
const ON_FAR_MAP = new Set(geo.far.map((f) => f.id));

/** The parts of a region that matter when framing it: not its far islands. */
function mainland(code: string): MultiPolygon {
  const polys = geo.near.filter((f) => belongs(f.id, code)).flatMap((f) => f.g.coordinates);
  const area = (c: MultiPolygon['coordinates'][number]) =>
    geoArea({ type: 'Polygon', coordinates: c });
  const biggest = Math.max(...polys.map(area));
  return { type: 'MultiPolygon', coordinates: polys.filter((c) => area(c) > biggest * 0.03) };
}
const centres = new Map<string, LonLat>();
export function centreOf(code: string): LonLat {
  let c = centres.get(code) ?? CENTRES[code];
  if (!c) c = geoCentroid(mainland(code)) as LonLat;
  centres.set(code, c);
  return c;
}
/** A circle around each shape, so ones that are out of sight can be skipped. */
const circles = new Map<object, { at: LonLat; r: number }>();
function circleOf(f: Shape) {
  let c = circles.get(f);
  if (!c) {
    const at = geoCentroid(f.g) as LonLat;
    let r = 0;
    for (const [ring] of f.g.coordinates)
      for (const p of ring!) r = Math.max(r, geoDistance(at, p as LonLat));
    circles.set(f, (c = { at, r }));
  }
  return c;
}
const latitude = new Map<object, number>();
const latOf = (f: Shape) => {
  let lat = latitude.get(f);
  if (lat === undefined) latitude.set(f, (lat = geoCentroid(f.g)[1]));
  return lat;
};

/** Each crop as a sticker with a white edge, so green crops stand out on green land. */
const STICKER = 192;
const stickers = new Map<string, HTMLCanvasElement | null>();
function sticker(id: string, ready: () => void): HTMLCanvasElement | null {
  const known = stickers.get(id);
  if (known !== undefined) return known;
  stickers.set(id, null);
  const img = new Image();
  img.onload = () => {
    const make = () =>
      Object.assign(document.createElement('canvas'), { width: STICKER, height: STICKER });
    const white = make();
    const w = white.getContext('2d')!;
    const inset = 12;
    const size = STICKER - inset * 2;
    w.drawImage(img, inset, inset, size, size);
    w.globalCompositeOperation = 'source-in';
    w.fillStyle = '#fff';
    w.fillRect(0, 0, STICKER, STICKER);
    const out = make();
    const o = out.getContext('2d')!;
    for (let a = 0; a < 20; a++)
      o.drawImage(white, Math.cos((a * Math.PI) / 10) * 7, Math.sin((a * Math.PI) / 10) * 7);
    o.drawImage(img, inset, inset, size, size);
    stickers.set(id, out);
    ready();
  };
  img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgOf(id, STICKER * 2));
  return null;
}

export class Globe {
  /** Idle movement: turning, swaying, weather. Moves the person asks for always run. */
  motion = true;
  /** Skip every transition. */
  instant = false;
  /** Whether a place has a calendar, so it can be coloured in and picked. */
  known: (code: string) => boolean = () => false;
  /** With a crop to follow: the places where it is growing now. */
  lit: Set<string> | null = null;
  onRegion: (code: string) => void = () => {};
  onHover: (code: string | null, x: number, y: number) => void = () => {};

  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private free = { x: 0, y: 0, w: 0, h: 0 };
  private cam = { lon: -46, lat: 26, r: 200 };
  private goal = { lon: -46, lat: 26, r: 200 };
  private zoomBy = 1;
  private month = 0;
  private monthGoal = 0;
  private focus: string | null = null;
  private south = false;
  private weather: SeasonName | null = null;
  private sprites: Sprite[] = [];
  private labels: Label[] = [];
  private shownLabels = new Map<string, number>();
  private hits: Array<{ x: number; y: number; w: number; h: number; pick: () => void }> = [];
  private hovered: string | null = null;
  private frame = 0;
  /** Something is still fading in or out to make room. */
  private settling = false;
  private last = 0;
  private clock = 0;
  private rest = 0;
  private paths: { key: string; list: Array<{ f: Shape; p: Path2D; known: boolean }> } = {
    key: '',
    list: [],
  };
  private flakes = Array.from({ length: 46 }, (_, i) => ({
    x: (i * 0.618) % 1,
    y: (i * 0.377) % 1,
    k: 0.6 + ((i * 7) % 10) / 14,
  }));
  private clouds = Array.from({ length: 10 }, (_, i) => ({
    lon: i * 37 - 180,
    lat: [38, -12, 58, 8, -36, 24, -48, 48, -4, 30][i]!,
    k: 0.7 + ((i * 3) % 5) / 8,
  }));
  private pointers = new Map<number, { x: number; y: number }>();
  private dragged = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (this.pointers.size === 1) this.dragged = 0;
    });
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => {
      const tap = this.pointers.size === 1 && this.dragged < 6;
      this.pointers.delete(e.pointerId);
      if (tap) this.tap(e.offsetX, e.offsetY);
    });
    canvas.addEventListener('pointercancel', (e) => this.pointers.delete(e.pointerId));
    canvas.addEventListener('pointerleave', () => this.hover(null, 0, 0));
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(Math.exp(-clamp(e.deltaY, -80, 80) * 0.004));
      },
      { passive: false },
    );
  }

  /** `free` is the part of the canvas that nothing covers, in CSS pixels. */
  resize(w: number, h: number, free: { x: number; y: number; w: number; h: number }) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const first = !this.w;
    Object.assign(this, { w, h, free });
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.paths.key = '';
    this.aim();
    if (first)
      this.cam = {
        ...this.goal,
        lon: this.goal.lon - (this.instant ? 0 : 70),
        r: this.goal.r * (this.instant ? 1 : 0.7),
      };
    this.wake();
  }

  private get home() {
    return Math.min(this.free.w * 0.4, this.free.h * 0.42);
  }

  /** Radius at which a region fills the free space. */
  private fit(code: string) {
    const c = centreOf(code);
    const p = geoOrthographic().rotate([-c[0], -c[1]]).scale(1000).translate([0, 0]);
    const [[x0, y0], [x1, y1]] = geoPath(p).bounds(mainland(code));
    const rx = Math.max(-x0, x1) / 1000;
    const ry = Math.max(-y0, y1) / 1000;
    const room = code.includes('-') ? 0.68 : 0.88;
    return clamp(
      Math.min(this.free.w / 2 / rx, this.free.h / 2 / ry) * room,
      this.home * 1.4,
      60000,
    );
  }

  private aim() {
    if (this.focus) {
      const [lon, lat] = centreOf(this.focus);
      this.goal = { lon, lat, r: this.fit(this.focus) * this.zoomBy };
    } else this.goal = { ...this.goal, r: this.home * this.zoomBy };
  }

  look(focus: string | null, opts: { south: boolean; weather: SeasonName | null }) {
    this.south = opts.south;
    this.weather = opts.weather;
    if (focus !== this.focus) {
      this.zoomBy = 1;
      const from = this.focus;
      this.focus = focus;
      this.aim();
      if (!focus) this.goal.lat = from && centreOf(from)[1] < 0 ? -8 : 26;
    }
    this.wake();
  }

  zoom(by: number) {
    this.zoomBy = clamp(this.zoomBy * by, this.focus ? 0.35 : 0.8, this.focus ? 4 : 8);
    this.goal.r = (this.focus ? this.fit(this.focus) : this.home) * this.zoomBy;
    this.wake();
  }

  setMonth(m: number) {
    this.monthGoal = m - 1;
    this.wake();
  }

  /** Places for `n` crops inside a region, and the size that fits them there. */
  plots(code: string, max: number, avoid: Label[]): { at: LonLat[]; size: number } {
    const c = centreOf(code);
    const r = this.fit(code);
    const p = geoOrthographic().rotate([-c[0], -c[1]]).scale(r).translate([0, 0]);
    const area = geoPath(p).area(mainland(code));
    const small = this.free.w < 600;
    const count = Math.min(max, clamp(Math.floor(area / (small ? 900 : 2300)), 6, small ? 18 : 30));
    const size = clamp(
      Math.sqrt(area / Math.max(count, 1)) * 0.86,
      small ? 30 : 38,
      small ? 46 : 74,
    );
    const spots = avoid.map((a) => ({ at: p(a.at)!, half: a.text.length * 4 + 9 }));
    const clear = (geo.slots[code] ?? []).filter((s) => {
      const [x, y] = p(s)!;
      // A crop stands above its plot, so the space it needs is above it too.
      return spots.every(
        (q) =>
          Math.abs(q.at[0] - x) > size * 0.45 + q.half ||
          q.at[1] + 14 < y - size ||
          q.at[1] - 14 > y,
      );
    });
    return { at: clear.slice(0, count), size };
  }

  /** Grow these crops, and shrink away any that are no longer listed. */
  grow(markers: Marker[], labels: Label[]) {
    this.labels = labels;
    const next = new Map(markers.map((m) => [m.key, m]));
    for (const s of this.sprites) {
      const m = next.get(s.key);
      s.gone = !m;
      if (m) {
        Object.assign(s, m);
        next.delete(s.key);
      }
    }
    for (const m of next.values()) {
      let seed = 0;
      for (const ch of m.key) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
      this.sprites.push({
        ...m,
        s: 0,
        v: 0,
        wait: this.instant ? 0 : (m.delay ?? 0),
        gone: false,
        seed,
        room: 0,
      });
      sticker(m.crop, () => this.wake());
    }
    this.wake();
  }

  // Pointer ----------------------------------------------------------------------------------

  private move(e: PointerEvent) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return this.hover(this.regionAt(e.offsetX, e.offsetY), e.offsetX, e.offsetY);
    const dx = e.offsetX - p.x;
    const dy = e.offsetY - p.y;
    if (this.pointers.size === 2) {
      const other = [...this.pointers.entries()].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(p.x - other.x, p.y - other.y);
      const after = Math.hypot(e.offsetX - other.x, e.offsetY - other.y);
      if (before > 10) this.zoom(after / before);
      this.dragged = 99;
    } else {
      this.dragged += Math.abs(dx) + Math.abs(dy);
      const k = 57.3 / this.cam.r;
      this.goal.lon = this.cam.lon -= (dx * k) / Math.max(0.3, Math.cos(this.cam.lat / 57.3));
      this.goal.lat = this.cam.lat = clamp(this.cam.lat + dy * k, -75, 75);
      this.rest = 4;
    }
    p.x = e.offsetX;
    p.y = e.offsetY;
    this.wake();
  }

  private regionAt(x: number, y: number): string | null {
    const { cx, cy } = this.centre;
    if (Math.hypot(x - cx, y - cy) > this.cam.r) return null;
    const at = this.projection().invert!([x, y]);
    if (!at) return null;
    // The last match is the most specific: a province lies on top of its country.
    const hit = geo.near.findLast((f) => {
      const c = circleOf(f);
      return geoDistance(c.at, at) <= c.r && geoContains(f.g, at);
    });
    if (!hit) return null;
    const country = countryOf(hit.id);
    // From afar, or from another country, pick the country first.
    const inside = FAR_OFF.has(hit.id) || (this.focus && countryOf(this.focus) === country);
    return inside || !this.known(country)
      ? this.known(country) || this.known(hit.id)
        ? hit.id
        : null
      : country;
  }

  private hover(code: string | null, x: number, y: number) {
    const over = this.hits.some((h) => x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h);
    this.canvas.style.cursor = over || code ? 'pointer' : this.pointers.size ? 'grabbing' : 'grab';
    this.onHover(over ? null : code, x, y);
    if (code !== this.hovered) {
      this.hovered = code;
      this.wake();
    }
  }

  private tap(x: number, y: number) {
    const hit = this.hits.findLast((h) => x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h);
    if (hit) return hit.pick();
    const code = this.regionAt(x, y);
    if (code) this.onRegion(code);
  }

  // Drawing ----------------------------------------------------------------------------------

  private get centre() {
    return { cx: this.free.x + this.free.w / 2, cy: this.free.y + this.free.h / 2 };
  }

  private projection() {
    const { cx, cy } = this.centre;
    return geoOrthographic()
      .rotate([-this.cam.lon, -this.cam.lat])
      .scale(this.cam.r)
      .translate([cx, cy])
      .clipAngle(90)
      .clipExtent([
        [-20, -20],
        [this.w + 20, this.h + 20],
      ])
      .precision(0.6);
  }

  wake() {
    if (!this.frame && this.w) {
      this.last = performance.now();
      this.frame = requestAnimationFrame((t) => this.tick(t));
    }
  }

  private tick(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.frame = 0;
    const moving = this.advance(dt);
    this.settling = false;
    this.draw();
    if (moving || this.settling || this.motion)
      this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  /** Moves everything on by `dt` seconds. True while something is still on its way. */
  private advance(dt: number): boolean {
    const { cam, goal } = this;
    if (this.motion) {
      this.clock += dt;
      this.rest = Math.max(0, this.rest - dt);
      if (!this.focus && !this.rest && !this.pointers.size && this.zoomBy < 1.6)
        goal.lon += dt * 3.2;
      for (const c of this.clouds) c.lon += dt * 1.6 * c.k;
    }
    const dLon = turn(cam.lon, goal.lon);
    const far = geoDistance([cam.lon, cam.lat], [goal.lon, goal.lat]) * 57.3;
    // Long trips rise off the ground first, then come down on the place.
    const lift = Math.min(
      goal.r,
      this.home * 1.15 + (goal.r - this.home) * (1 - smooth(4, 30, far)),
    );
    const dR = Math.log((goal.r > this.home * 1.3 ? lift : goal.r) / cam.r);
    const dMonth = turn(this.month * 30, this.monthGoal * 30) / 30;
    if (this.instant) {
      Object.assign(cam, goal);
      this.month = this.monthGoal;
    } else {
      const ease = 1 - Math.exp(-dt * 3.4);
      cam.lon += dLon * ease;
      cam.lat += (goal.lat - cam.lat) * ease;
      cam.r *= Math.exp(dR * ease);
      this.month = (this.month + dMonth * (1 - Math.exp(-dt * 4)) + 12) % 12;
    }
    let busy =
      Math.abs(dLon) > 0.01 ||
      Math.abs(goal.lat - cam.lat) > 0.01 ||
      Math.abs(dR) > 0.001 ||
      Math.abs(dMonth) > 0.01;
    for (const s of this.sprites) {
      if (s.wait > 0) {
        s.wait -= dt;
        busy = true;
        continue;
      }
      const to = s.gone ? 0 : 1;
      if (this.instant) s.s = to;
      else {
        s.v += ((to - s.s) * (s.gone ? 160 : 130) - s.v * (s.gone ? 24 : 12)) * dt;
        s.s = Math.max(0, s.s + s.v * dt);
      }
      if (Math.abs(to - s.s) > 0.004 || Math.abs(s.v) > 0.02) busy = true;
    }
    this.sprites = this.sprites.filter((s) => !(s.gone && (s.s < 0.02 || s.wait > 0)));
    return busy;
  }

  private draw() {
    const { ctx, w, h, cam, month } = this;
    const { cx, cy } = this.centre;
    const R = cam.r;
    const near = smooth(1.2, 2.4, R / this.home);

    // Sky: the north's season above, the south's below; one season once you land somewhere.
    const north = ramp(SKY, month);
    const south = ramp(SKY, month + 6);
    const here = this.south ? south : north;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0.1, mix(north, here, near));
    sky.addColorStop(0.9, mix(south, here, near));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // The sun climbs in June and sinks in December, as it does over the equator.
    const height = Math.cos(((month - 5.7) / 12) * 2 * Math.PI);
    const angle = Math.PI + height * 0.75;
    const [sx, sy] = [Math.cos(angle), Math.sin(angle)];
    if (near < 1) {
      ctx.save();
      ctx.translate(cx + sx * R * 1.12, cy + sy * R * 1.12);
      ctx.rotate(this.clock * 0.12);
      ctx.fillStyle = '#fff3b8';
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.beginPath();
        ctx.moveTo(-R * 0.035, -R * 0.24);
        ctx.lineTo(0, -R * (0.33 + 0.02 * Math.sin(this.clock * 2 + i * 2)));
        ctx.lineTo(R * 0.035, -R * 0.24);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.21, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#ffe26a';
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.165, 0, 7);
      ctx.fill();
      ctx.restore();
    }

    // Sea
    const globe = new Path2D();
    globe.arc(cx, cy, R, 0, 7);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, R + Math.min(12, R * 0.035), 0, 7);
    ctx.fill();
    const sea = ctx.createLinearGradient(0, Math.max(0, cy - R), 0, Math.min(h, cy + R));
    sea.addColorStop(0, '#2b9aa3');
    sea.addColorStop(1, '#0f6a80');
    ctx.fillStyle = sea;
    ctx.fill(globe);

    ctx.save();
    ctx.clip(globe);
    this.land(near);
    if (near < 1) {
      const shade = new Path2D();
      shade.rect(cx - R * 2, cy - R * 2, R * 4, R * 4);
      shade.moveTo(cx + sx * R * 0.3 + R * 1.06, cy + sy * R * 0.3);
      shade.arc(cx + sx * R * 0.3, cy + sy * R * 0.3, R * 1.06, 0, 7, true);
      ctx.globalAlpha = 0.2 * (1 - near);
      ctx.fillStyle = INK;
      ctx.fill(shade, 'evenodd');
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (near < 1) this.sky(1 - near);
    this.crops();
    if (this.motion && this.focus && near > 0.6) this.flurry();
  }

  private land(near: number) {
    const { ctx, cam } = this;
    const projection = this.projection();
    const detailed = near > 0.45;
    const key = [cam.lon.toFixed(3), cam.lat.toFixed(3), cam.r.toFixed(1), detailed].join();
    if (this.paths.key !== key) {
      const add = (f: Shape, known: boolean) => {
        const p = new Path2D();
        geoPath(projection, p as unknown as CanvasRenderingContext2D)(f.g);
        return { f, p, known };
      };
      const has = (f: Shape) => this.known(f.id) || this.known(countryOf(f.id));
      // How far round the globe the screen reaches, as an angle from the middle of the view.
      const reach = Math.hypot(this.w, this.h);
      const angle = reach >= cam.r ? Math.PI / 2 : Math.asin(reach / cam.r);
      const seen = (f: Shape) => {
        const c = circleOf(f);
        return geoDistance(c.at, [cam.lon, cam.lat]) - c.r < angle;
      };
      const skip = new Set([...DETAILED, ...geo.around.map((f) => f.id)]);
      const shapes = detailed
        ? [...geo.far.filter((f) => !skip.has(f.id)), ...geo.around, ...geo.near]
        : [
            ...geo.far,
            // Places too small for the coarse map, or known where their country is not.
            ...geo.near.filter(
              (f) =>
                f.id === 'FR-974' ||
                (this.known(f.id) &&
                  (!ON_FAR_MAP.has(countryOf(f.id)) || !this.known(countryOf(f.id)))),
            ),
          ];
      this.paths = { key, list: shapes.filter(seen).map((f) => add(f, has(f))) };
    }
    ctx.lineJoin = 'round';
    for (const { f, p, known } of this.paths.list) {
      const lat = latOf(f);
      const season = ramp(LEAVES, this.month + (lat < 0 ? 6 : 0));
      let c =
        f.id === 'AQ' || f.id === 'GL'
          ? '#f3f7fb'
          : mix(TROPIC, season, smooth(18, 46, Math.abs(lat)));
      const inFocus = this.focus ? belongs(f.id, this.focus) || f.id === this.focus : known;
      if (this.lit && !this.focus && known && !this.litUp(f.id)) c = mix(c, '#2f8f97', 0.42);
      if (!inFocus && f.id !== 'AQ' && f.id !== 'GL') c = mix(c, '#2f8f97', known ? 0.3 : 0.5);
      if (known && this.hovered && (belongs(f.id, this.hovered) || f.id === this.hovered))
        c = mix(c, '#ffffff', 0.35);
      ctx.fillStyle = c;
      ctx.fill(p);
      ctx.strokeStyle = known ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.18)';
      ctx.lineWidth = known ? (detailed ? 1 : 1.4) : 0.7;
      ctx.stroke(p);
    }
    if (this.focus?.includes('-')) {
      const own = this.paths.list.find(({ f }) => f.id === this.focus);
      if (own) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.stroke(own.p);
      }
    }
    if (!detailed) {
      // Winter snow creeps down from the Arctic, over land only.
      const edge = 70 - 9 * Math.cos((this.month / 12) * 2 * Math.PI);
      const ring: LonLat[] = [];
      for (let lon = 180; lon >= -180; lon -= 6)
        ring.push([lon, edge + 2.2 * Math.sin(lon / 9) + 1.6 * Math.sin(lon / 23)]);
      const cap = { type: 'Polygon' as const, coordinates: [ring] };
      if (geoArea(cap) > 2 * Math.PI) ring.reverse();
      const snow = new Path2D();
      geoPath(projection, snow as unknown as CanvasRenderingContext2D)(cap);
      const northern = new Path2D();
      for (const { f, p } of this.paths.list) if (latOf(f) > 45) northern.addPath(p);
      ctx.save();
      ctx.clip(northern);
      ctx.fillStyle = 'rgba(246,250,253,.92)';
      ctx.fill(snow);
      ctx.restore();
    }
  }

  private litUp(id: string) {
    const { lit } = this;
    if (!lit) return true;
    if (lit.has(id)) return true;
    const country = countryOf(id);
    if (id !== country) return lit.has(country);
    return [...lit].some(
      (code) => countryOf(code) === country && !FAR_OFF.has(code) && this.known(country),
    );
  }

  private sky(alpha: number) {
    const { ctx, cam } = this;
    const projection = this.projection();
    for (const c of this.clouds) {
      const away = geoDistance([c.lon, c.lat], [cam.lon, cam.lat]);
      const seen = alpha * (1 - smooth(1.05, 1.4, away));
      if (seen <= 0) continue;
      const [x, y] = projection([c.lon, c.lat])!;
      const u = cam.r * 0.055 * c.k;
      const puff = (dy: number) => {
        ctx.beginPath();
        for (const [px, py, pr] of [
          [-1.5, 0.1, 0.7],
          [-0.5, -0.35, 1],
          [0.7, -0.1, 0.85],
          [1.7, 0.2, 0.55],
        ] as const) {
          ctx.moveTo(x + px * u + pr * u, y + py * u + dy);
          ctx.arc(x + px * u, y + py * u + dy, pr * u, 0, 7);
        }
        ctx.fill();
      };
      ctx.globalAlpha = seen * 0.16;
      ctx.fillStyle = INK;
      puff(u * 1.5);
      ctx.globalAlpha = seen * 0.9;
      ctx.fillStyle = '#fff';
      puff(0);
    }
    ctx.globalAlpha = 1;
  }

  /** Where plants on stalks crowd together, lets the most important stand and the rest wait. */
  private makeRoom(placed: Array<{ s: Sprite; xy: [number, number] | null; away: number }>) {
    const standing: Array<[number, number, number]> = [];
    for (const { s, xy, away } of [...placed].sort((a, b) => (a.s.rank ?? 0) - (b.s.rank ?? 0))) {
      let to = 1;
      if (s.stalk && !s.gone) {
        const [x, y] = [xy![0] + s.stalk[0], xy![1] + s.stalk[1]];
        const free = standing.every(
          ([a, b, size]) => Math.hypot(a - x, b - y) > (size + s.size) * 0.46,
        );
        to = away < 1.3 && free ? 1 : 0;
        if (to) standing.push([x, y, s.size]);
      }
      s.room = this.instant ? to : s.room + (to - s.room) * 0.16;
      if (Math.abs(to - s.room) > 0.01) this.settling = true;
      else s.room = to;
    }
  }

  private crops() {
    const { ctx, cam } = this;
    const projection = this.projection();
    this.hits = [];
    const placed = this.sprites
      .map((s) => ({ s, xy: projection(s.at), away: geoDistance(s.at, [cam.lon, cam.lat]) }))
      .filter((p) => p.xy)
      .sort((a, b) => a.xy![1] - b.xy![1]);
    this.makeRoom(placed);
    for (const { s, xy, away } of placed) {
      const k = s.s * s.room * (1 - smooth(1.05, 1.35, away));
      if (k < 0.02) continue;
      const [x0, y0] = xy!;
      const sway = this.motion ? Math.sin(this.clock * 1.7 + s.seed) : 0;
      const hop =
        this.motion && s.peak
          ? Math.max(0, Math.sin(this.clock * 1.5 + s.seed * 1.3) - 0.72) * 24
          : 0;
      const size = s.size * (s.peak ? 1.16 : 0.92) * k;
      const lean = s.stalk ?? [0, 0];
      const x = x0 + lean[0] * k + sway * (s.stalk ? 2 : 0);
      const y = y0 + lean[1] * k;
      if (s.stalk) {
        ctx.strokeStyle = '#fff';
        ctx.lineCap = 'round';
        for (const [width, colour] of [
          [7, '#ffffff'],
          [3.2, '#2f7d3b'],
        ] as const) {
          ctx.strokeStyle = colour;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(x0, y0 + lean[1] * k * 0.6, x, y);
          ctx.stroke();
        }
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x0, y0, 4.5 * k, 0, 7);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(43,18,51,.2)';
        ctx.beginPath();
        ctx.ellipse(x0, y0, size * 0.36 * (1 - hop / 60), size * 0.11, 0, 0, 7);
        ctx.fill();
      }
      const art = sticker(s.crop, () => this.wake());
      // Crops stand on their base, and stretch as they spring up.
      const stretch = clamp(1 + s.v * 0.025, 0.8, 1.25);
      ctx.save();
      ctx.translate(x, y - hop + (s.stalk ? size * 0.4 : size * 0.13));
      ctx.rotate(sway * 0.05);
      ctx.scale(1 / stretch, stretch);
      if (art) ctx.drawImage(art, -size / 2, -size * 0.95, size, size);
      ctx.restore();
      if (!s.gone)
        this.hits.push({
          x: x - size / 2,
          y: y - size * (s.stalk ? 0.6 : 0.95),
          w: size,
          h: size,
          pick: s.onPick,
        });
    }

    ctx.font = '700 14px "Figtree Variable", Figtree, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    // Names keep clear of each other and of the plants.
    const plants = this.hits.filter((h) => h.w > 14);
    const taken: Array<[number, number, number]> = [];
    for (const l of this.labels) {
      const xy = projection(l.at);
      const near = 1 - smooth(1, 1.25, geoDistance(l.at, [cam.lon, cam.lat]));
      const before = this.shownLabels.get(l.text) ?? (l.always ? 1 : 0);
      if (!xy || near < 0.05) {
        this.shownLabels.set(l.text, 0);
        continue;
      }
      const tw = ctx.measureText(l.text).width + 18;
      const x = Math.min(Math.max(xy[0] + l.dx, tw / 2 + 4), this.w - tw / 2 - 4);
      const y = xy[1] + l.dy;
      const free =
        l.always ||
        (taken.every(([a, b, w]) => Math.abs(a - x) > (w + tw) / 2 + 4 || Math.abs(b - y) > 30) &&
          (l.firm ||
            plants.every(
              (h) =>
                h.x + h.w * 0.85 < x - tw / 2 ||
                h.x + h.w * 0.15 > x + tw / 2 ||
                h.y + h.h * 0.9 < y - 13 ||
                h.y + h.h * 0.1 > y + 13,
            )));
      if (free) taken.push([x, y, tw]);
      const to = free ? 1 : 0;
      let shown = this.instant ? to : before + (to - before) * 0.16;
      if (Math.abs(to - shown) > 0.01) this.settling = true;
      else shown = to;
      this.shownLabels.set(l.text, shown);
      const seen = near * shown;
      if (seen < 0.05) continue;
      ctx.globalAlpha = seen;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, y - 13, tw, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(l.text, x, y + 1);
      if (seen > 0.5) this.hits.push({ x: x - tw / 2, y: y - 16, w: tw, h: 32, pick: l.onPick });
    }
    ctx.globalAlpha = 1;
  }

  /** Blossom, sunlit pollen, falling leaves or snow, by the season where you are. */
  private flurry() {
    const { ctx, w, h, weather } = this;
    if (!weather) return;
    const up = weather === 'summer';
    for (const [i, f] of this.flakes.entries()) {
      const t = f.y + this.clock * 0.045 * f.k * (up ? -0.5 : 1);
      const y = (((t % 1) + 1) % 1) * (h + 40) - 20;
      const x =
        ((f.x + Math.sin(this.clock * 0.5 * f.k + i) * 0.02 + (up ? 0 : this.clock * 0.008)) % 1) *
          (w + 40) -
        20;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.clock * f.k + i);
      if (weather === 'winter' || up) {
        ctx.fillStyle = up ? 'rgba(255,240,150,.8)' : 'rgba(255,255,255,.92)';
        ctx.beginPath();
        ctx.arc(0, 0, (up ? 2 : 3.4) * f.k, 0, 7);
        ctx.fill();
      } else {
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(this.clock * 1.3 + i)));
        ctx.fillStyle =
          weather === 'spring'
            ? i % 3
              ? '#ffd3e1'
              : '#fff'
            : ['#d9582b', '#f0a02c', '#a8452c'][i % 3]!;
        ctx.beginPath();
        ctx.ellipse(0, 0, 7 * f.k, 4 * f.k, 0, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
