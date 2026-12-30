// Every crop in the atlas, drawn as a small flat illustration in a 100 × 100 box.
// Light comes from the top left: each form has a base colour, a shaded edge that follows its
// own outline, and a highlight.

const n = (v: number) => Math.round(v * 10) / 10;

/** Mixes a #rrggbb colour towards another. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    '#' +
    [0, 1, 2]
      .map((i) =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
const dark = (c: string, t = 0.24) => mix(c, '#2b1233', t);
const light = (c: string, t = 0.4) => mix(c, '#ffffff', t);

let clip = 0;
/** A shaded form. `inner` is drawn on its surface, clipped to it. */
function form(d: string, c: string, inner = '', dx = -6, dy = -4): string {
  const id = `a${clip++}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${d}" fill="${dark(c)}"/><path d="${d}" fill="${c}" transform="translate(${dx} ${dy})"/>${inner}</g>`;
}
const at = (x: number, y: number, r: number, s: number, body: string) =>
  `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${s})">${body}</g>`;
const oval = (x: number, y: number, rx: number, ry = rx) =>
  `M${n(x - rx)} ${n(y)}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;
const dot = (x: number, y: number, rx: number, c: string, ry = rx, o = 1) =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
const line = (d: string, c: string, w: number) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shine = (x: number, y: number, rx = 7, ry = 11, r = 28, o = 0.45) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${o}" transform="rotate(${r} ${x} ${y})"/>`;

const LEAF = '#4da345';
/** A leaf growing from (x, y), `r` degrees from upright. */
function leaf(x: number, y: number, l: number, r: number, c = LEAF, w = 0.32): string {
  const k = l * w;
  return at(
    x,
    y,
    r,
    1,
    `<path d="M0 0C${n(k * 1.4)} ${n(-l * 0.25)} ${n(k)} ${n(-l * 0.8)} 0 ${-l}C${n(-k)} ${n(-l * 0.8)} ${n(-k * 1.4)} ${n(-l * 0.25)} 0 0z" fill="${c}"/><path d="M0 0C${n(k * 1.4)} ${n(-l * 0.25)} ${n(k)} ${n(-l * 0.8)} 0 ${-l}z" fill="${dark(c, 0.16)}"/>` +
      line(`M0 0V${n(-l * 0.8)}`, light(c, 0.35), Math.max(1.2, l * 0.04)),
  );
}
const tuft = (x: number, y: number, l: number, c = LEAF, angles = [-38, 36, -14, 14], w = 0.2) =>
  angles.map((a) => leaf(x, y, l * (1 - Math.abs(a) / 160), a, c, w)).join('');
const stem = (d: string, c = '#7a5230', w = 4.5) => line(d, c, w);
const spin = (count: number, f: (a: number, i: number) => string) =>
  Array.from({ length: count }, (_, i) => f((i * 360) / count, i)).join('');
const row = <T>(list: T[], f: (v: T, i: number) => string) => list.map(f).join('');

// Shared forms -------------------------------------------------------------------------------

const ball = (c: string, o: { r?: number; ry?: number; inner?: string; top?: string } = {}) => {
  const r = o.r ?? 33;
  const ry = o.ry ?? r;
  return (
    form(oval(50, 94 - ry, r, ry), c, (o.inner ?? '') + shine(50 - r * 0.45, 94 - ry * 1.42)) +
    (o.top ?? '')
  );
};
const stoneFruit = (c: string, blush: string, r = 34) =>
  ball(c, {
    r,
    inner:
      dot(50 + r * 0.55, 94 - r * 0.8, r * 0.75, blush, r * 0.95, 0.75) +
      line(
        `M50 ${94 - r * 2}C${50 - r * 0.6} ${94 - r * 1.4} ${50 - r * 0.5} ${94 - r * 0.5} ${50 - r * 0.1} 92`,
        dark(c, 0.3),
        2.4,
      ),
    top: stem(`M50 ${95 - r * 2}V${86 - r * 2}`) + leaf(51, 92 - r * 2, 26, 66),
  });
const citrus = (c: string, r: number) =>
  ball(c, {
    r,
    inner: row(
      [
        [0.3, 0.9],
        [0.5, 1.3],
        [0, 0.6],
        [-0.3, 0.8],
        [0.1, 1.1],
        [0.6, 0.8],
        [-0.55, 1.05],
        [0.25, 0.4],
      ],
      ([x, y]) => dot(50 + x! * r, 94 - y! * r, 1.3, dark(c, 0.3)),
    ),
    top:
      leaf(50, 96 - r * 2, 24, 62) +
      leaf(50, 96 - r * 2, 20, -58) +
      dot(50, 96 - r * 2, 4, '#5d7a34'),
  });
const root = (c: string, tip: string, top: string, bands = '') =>
  top +
  form(
    'M50 34C76 34 86 48 84 60C82 76 60 82 52 97C51 99 49 99 48 97C40 82 18 76 16 60C14 48 24 34 50 34z',
    c,
    `<path d="M0 66C30 74 70 74 100 66V100H0z" fill="${tip}"/>` + bands + shine(32, 52),
  );
const taproot = (c: string, top: string) =>
  top +
  form(
    'M50 32C66 30 74 38 71 48C67 66 58 84 52 97Q50 100 48 97C42 84 33 66 29 48C26 38 34 30 50 32z',
    c,
    line('M36 48H48M56 58H66M40 66H49M52 76H58', dark(c, 0.22), 2.4) + shine(39, 45, 4, 9, 12),
  );
const pod = (c: string, beans: string | null, count = 5) => {
  const shape = 'M10 74C22 88 58 82 90 24C94 18 88 14 84 18C64 44 40 54 14 62C8 64 6 70 10 74z';
  const pts = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.7) / (count + 0.2);
    return [20 + t * 58, 72 - t * 36 - Math.sin(t * 3) * -5] as const;
  });
  return (
    form(shape, c, beans ? '' : line('M16 68C42 64 66 48 86 20', light(c, 0.35), 2.5)) +
    (beans
      ? row([...pts], ([x, y]) => form(oval(x, y, 7.2), beans, shine(x - 2, y - 3, 1.6, 2.4)))
      : '') +
    leaf(87, 20, 16, 50) +
    stem('M87 19L94 10', '#4d8a3a', 3.5)
  );
};
const longPod = (c: string, w: number) =>
  row(
    [
      [-16, -9],
      [0, 0],
      [17, 9],
    ],
    ([x, r]) =>
      at(
        50 + x!,
        54,
        r! + 12,
        1,
        line('M0 -38C10 -14 10 14 -2 38', dark(c), w + 1.5) +
          line('M-1 -38C8 -14 8 14 -3 37', c, w - 1) +
          line('M-1 -30C5 -12 5 8 0 22', light(c), 1.8) +
          line('M0 -38L-3 -44', '#3f7a35', 3),
      ),
  );
const squashLong = (c: string, stripe: string, end: string) =>
  at(
    50,
    52,
    42,
    1,
    form(
      'M-13 -40C-8 -46 8 -46 13 -40C18 -10 20 20 17 36C13 48 -13 48 -17 36C-20 20 -18 -10 -13 -40z',
      c,
      line('M-8 -38C-11 -8 -11 18 -8 42M3 -40C4 -8 5 18 4 44', stripe, 3) +
        shine(-9, -8, 2.5, 16, 0),
    ) + `<path d="M-8 -42L-5 -54H6L8 -42z" fill="${end}"/>`,
  );
const bulb = (c: string, lines: string, top: string) =>
  top +
  form(
    'M50 22C54 34 84 42 84 66C84 84 68 92 50 92C32 92 16 84 16 66C16 42 46 34 50 22z',
    c,
    line('M50 26C36 44 32 70 42 91M50 26C64 44 68 70 58 91M50 26V91', lines, 1.8) + shine(31, 60),
  ) +
  line('M44 92L41 97M50 92V98M56 92L59 97', '#a08050', 2);
const headOf = (outer: string, mid: string, inner: string, vein: string) =>
  leaf(30, 82, 56, -30, outer, 0.5) +
  leaf(70, 82, 56, 30, outer, 0.5) +
  form(oval(50, 56, 34), mid, '') +
  form(
    'M50 24C74 26 80 60 58 88C36 80 26 44 50 24z',
    inner,
    line('M56 86C52 64 50 46 51 30M53 66L66 54M52 54L62 42M54 70L42 58M52 56L42 46', vein, 2.2),
  ) +
  line('M22 62C26 76 36 86 50 89', vein, 2.2);
const ruffle = (c: string, stalk: string, r: number, bumps: number) => {
  const pts = spin(bumps, (a) => {
    const t = (a * Math.PI) / 180;
    return dot(Math.sin(t) * r * 0.72, -30 - Math.cos(t) * 26, r * 0.36, c);
  });
  return `<g>${pts}<ellipse cx="0" cy="-30" rx="${r * 0.8}" ry="28" fill="${mix(c, '#2b1233', 0.1)}"/>${line('M0 34V-46M0 -8L-10 -22M0 -8L10 -22M0 -26L-9 -38M0 -26L9 -38', stalk, 4)}</g>`;
};
const bunch = (body: (r: number) => string) =>
  at(34, 62, -20, 0.92, body(0)) + at(67, 62, 20, 0.92, body(1)) + at(50, 60, 0, 1, body(2));
const cluster = (c: string, r: number, pts: number[][], top: string) =>
  top +
  row(pts, ([x, y]) =>
    form(oval(x!, y!, r), c, shine(x! - r * 0.35, y! - r * 0.4, r * 0.22, r * 0.32)),
  );
const drupe = (c: string, hollow: boolean) => {
  const pts: number[][] = [];
  [4, 5, 5, 4, 3, 2].forEach((k, j) => {
    for (let i = 0; i < k; i++) pts.push([50 + (i - (k - 1) / 2) * 13, 36 + j * 10.6]);
  });
  return (
    cluster(c, 8, pts, '') +
    spin(5, (a) => leaf(50, 30, 21, a * 0.5 - 100 + (hollow ? 0 : 4), LEAF, 0.26)) +
    stem('M50 28C50 20 53 14 57 10', '#4d8a3a', 4)
  );
};
const string = (c: string, big: number) =>
  line('M54 8C48 30 52 60 50 86', '#6d9a45', 3) +
  leaf(54, 14, 34, 74, LEAF, 0.5) +
  leaf(52, 16, 28, -78, LEAF, 0.5) +
  row(
    [
      [36, 34],
      [64, 40],
      [35, 54],
      [63, 60],
      [40, 73],
      [57, 78],
      [49, 48],
      [50, 65],
      [49, 91],
    ],
    ([x, y]) =>
      form(oval(x!, y!, big), c, shine(x! - 3, y! - 3, 2, 3)) +
      dot(x! + 2, y! + big - 2, 1.8, dark(c, 0.6)),
  );
const lobed = (c: string) => {
  const side = (s: number) =>
    `C${s * 16} -4 ${s * 16} -14 ${s * 6} -17C${s * 22} -22 ${s * 20} -34 ${s * 7} -34C${s * 24} -40 ${s * 18} -62 0 -64`;
  return `<path d="M0 6${side(1)}" fill="${dark(c, 0.14)}"/><path d="M0 6${side(-1)}" fill="${c}"/>${line('M0 34V-52', light(c, 0.45), 3)}`;
};
const curds = (c: string, pts: number[][]) =>
  row(pts, ([x, y, r]) =>
    form(oval(x!, y!, r!), c, dot(x! - 3, y! - 4, r! * 0.35, light(c, 0.4), r! * 0.3)),
  );

const CURDS = [
  [26, 46, 14],
  [74, 46, 14],
  [38, 32, 14],
  [62, 32, 14],
  [50, 26, 13],
  [36, 50, 13],
  [64, 50, 13],
  [50, 44, 15],
];
const melonNet = (c: string) =>
  line(
    'M14 60H86M20 42H80M20 78H80M50 26V94M34 30C24 48 24 74 34 90M66 30C76 48 76 74 66 90',
    light(c, 0.5),
    1.8,
  );

const CROPS: Record<string, () => string> = {
  // Vegetables
  artichoke: () => {
    const c = '#7da05a';
    const scale = (x: number, y: number, r: number) => leaf(x, y, 30, r, c, 0.46);
    return (
      stem('M50 78V97', '#7da05a', 9) +
      form(oval(50, 56, 31, 29), dark(c, 0.1)) +
      row(
        [
          [50, 44, 0],
          [38, 46, -14],
          [62, 46, 14],
        ],
        ([x, y, r]) => leaf(x!, y!, 32, r!, '#9b7fb0', 0.4),
      ) +
      row(
        [
          [28, 62, -26],
          [44, 60, -7],
          [58, 60, 7],
          [73, 62, 26],
          [36, 76, -18],
          [50, 77, 0],
          [65, 76, 18],
          [43, 88, -10],
          [57, 88, 10],
        ],
        ([x, y, r]) => scale(x!, y!, r!),
      )
    );
  },
  asparagus: () =>
    row(
      [
        [32, -9],
        [68, 9],
        [50, 0],
      ],
      ([x, r]) =>
        at(
          x!,
          56,
          r!,
          1,
          form(
            'M-7 40V-22C-7 -34 -3 -44 0 -48C3 -44 7 -34 7 -22V40z',
            '#6fae4c',
            row(
              [
                [-3, 12],
                [3, -2],
                [-3, -14],
              ],
              ([a, b]) => leaf(a!, b!, 13, 0, '#8d6aa6', 0.4),
            ),
            -3,
            0,
          ) +
            leaf(-3, -22, 17, -6, '#5b9440', 0.36) +
            leaf(3, -20, 17, 6, '#5b9440', 0.36) +
            leaf(0, -27, 18, 0, '#8d6aa6', 0.3),
        ),
    ) + `<rect x="24" y="68" width="52" height="8" rx="3" fill="#e8402a"/>`,
  aubergine: () =>
    at(
      50,
      50,
      24,
      1,
      form(
        'M0 -30C16 -30 16 -8 24 10C32 32 18 46 0 46C-18 46 -32 32 -24 10C-16 -8 -16 -30 0 -30z',
        '#5b2a78',
        shine(-12, 12, 4, 17, 8, 0.4),
      ) +
        spin(5, (a) => leaf(0, -30, 20, 180 + (a - 144) * 0.62, '#5f9a3f', 0.32)) +
        stem('M0 -30C0 -38 3 -44 8 -47', '#5f9a3f', 6),
    ),
  beetroot: () =>
    root(
      '#8e1f4f',
      '#6d153c',
      tuft(50, 38, 40, '#4b8f3f', [-30, 30, 0], 0.3) +
        line('M50 40V12M50 40L34 14M50 40L66 14', '#c2305f', 3),
      line('M22 52C36 58 64 58 78 52', '#a93767', 2),
    ),
  'broad-bean': () => pod('#6cb04a', '#c4dd8a', 4),
  broccoli: () =>
    form('M40 54H60L62 88C60 95 40 95 38 88z', '#8dbb62') +
    line('M42 66L28 54M58 66L72 54', '#8dbb62', 9) +
    curds('#3d8a43', CURDS),
  'brussels-sprout': () =>
    at(-4, 8, 0, 0.62, headOf('#6da544', '#8cc152', '#a4d265', '#dcefb0')) +
    at(38, 0, 0, 0.62, headOf('#6da544', '#8cc152', '#a4d265', '#dcefb0')) +
    at(20, 34, 0, 0.66, headOf('#6da544', '#8cc152', '#a4d265', '#dcefb0')),
  'butternut-squash': () =>
    form(
      'M50 14C64 14 66 26 65 40C66 52 84 56 82 74C80 92 64 95 50 95C36 95 20 92 18 74C16 56 34 52 35 40C34 26 36 14 50 14z',
      '#eeb868',
      shine(36, 66, 5, 13, 12),
    ) + `<path d="M44 16L42 5H57L56 16z" fill="#8a7a45"/>`,
  cabbage: () => headOf('#5aa04a', '#86c266', '#a9d886', '#e4f5cc'),
  'red-cabbage': () => headOf('#5d2f6e', '#853f8c', '#a55aa8', '#edcdf0'),
  carrot: () => taproot('#f5832a', tuft(50, 36, 34, '#58a845', [-34, 34, -12, 12], 0.16)),
  cauliflower: () =>
    leaf(38, 92, 66, -36, '#69ad4c', 0.42) +
    leaf(62, 92, 66, 36, '#69ad4c', 0.42) +
    curds(
      '#fbf1d3',
      CURDS.map(([x, y, r]) => [x!, y! + 12, r!]),
    ) +
    leaf(42, 95, 40, -24, '#86c266', 0.5) +
    leaf(58, 95, 40, 24, '#86c266', 0.5),
  celeriac: () =>
    tuft(50, 40, 34, '#5aa04a', [-24, 24, 0], 0.22) +
    form(
      'M50 34C74 32 86 46 84 64C82 84 68 94 50 94C32 94 18 84 16 64C14 46 26 32 50 34z',
      '#dcc79a',
      line(
        'M28 60Q34 56 38 62M58 52Q66 50 68 58M44 76Q50 72 56 78M66 74Q70 70 74 74',
        '#a98f5e',
        2.4,
      ) + shine(33, 50),
    ) +
    line('M36 90L30 98M46 94L44 100M56 94L60 100M66 89L73 96', '#b89d6a', 3),
  celery: () =>
    tuft(34, 36, 26, '#5aa845', [-30, 0, 26], 0.4) +
    tuft(66, 36, 26, '#5aa845', [-26, 0, 30], 0.4) +
    tuft(50, 30, 26, '#6cb84f', [-28, 28, 0], 0.4) +
    row(
      [
        [28, -8],
        [72, 8],
        [39, -3],
        [61, 3],
        [50, 0],
      ],
      ([x, r]) =>
        at(
          x!,
          62,
          r!,
          1,
          form('M-6 -30H6L8 30Q0 37 -8 30z', '#a8d67a', line('M-1 -28V28', '#d5efb4', 2), -3, 0),
        ),
    ),
  chard: () => bunch((i) => ruffle('#3f8f45', ['#e0315c', '#f2b32c', '#e0315c'][i]!, 19, 9)),
  chicory: () =>
    leaf(38, 94, 74, -20, '#cfe08a', 0.3) +
    leaf(62, 94, 74, 20, '#cfe08a', 0.3) +
    form(
      'M50 8C66 24 76 60 62 90Q50 98 38 90C24 60 34 24 50 8z',
      '#f6f3d0',
      line(
        'M50 92C48 60 49 36 50 18M44 88C38 62 40 44 43 32M56 88C62 62 60 44 57 32',
        '#dfe09a',
        2.6,
      ) + `<path d="M50 8C62 20 66 30 68 42C58 30 42 30 32 42C34 30 38 20 50 8z" fill="#c9dc6e"/>`,
    ),
  chilli: () =>
    form(
      'M30 26C40 16 54 24 58 36C64 58 76 74 92 84C94 87 91 90 87 89C60 88 34 66 28 42C26 34 26 30 30 26z',
      '#e23222',
      shine(40, 42, 3.5, 11, -24, 0.55),
    ) +
    form('M27 30C28 20 46 14 53 26C46 30 38 26 27 30z', '#4f9a3c') +
    stem('M39 21C36 14 30 10 23 10', '#4f9a3c', 5),
  courgette: () => squashLong('#4a8f3c', '#7ab85c', '#a9c46a'),
  cucumber: () =>
    at(
      50,
      52,
      46,
      1,
      form(
        'M-13 -34C-13 -50 13 -50 13 -34V34C13 50 -13 50 -13 34z',
        '#2f7d3b',
        line('M-6 -36V38M5 -36V38', '#5ba656', 2.4) +
          row([-26, -12, 2, 16, 30], (y) => dot(-1, y, 1.6, '#9bd07e')) +
          shine(-8, -8, 2, 14, 0),
      ),
    ) +
    at(
      74,
      78,
      0,
      1,
      form(
        oval(0, 0, 17),
        '#3f8f45',
        dot(0, 0, 14, '#d8efb0') +
          spin(6, (a) => at(0, 0, a, 1, dot(0, -7.5, 1.6, '#f6fbe0', 3.4))),
        -2,
        -2,
      ),
    ),
  fennel: () =>
    line('M36 52L22 14M50 48V8M64 52L78 14', '#9fce78', 7) +
    row(
      [
        [22, 14],
        [50, 8],
        [78, 14],
      ],
      ([x, y]) =>
        spin(5, (a) =>
          line(
            `M${x} ${y! + 8}l${n(Math.sin((a * 0.5 - 72) / 57.3) * 15)} ${n(-Math.cos((a * 0.5 - 72) / 57.3) * 15)}`,
            '#5fa848',
            2.4,
          ),
        ),
    ) +
    form(
      'M34 48C40 42 60 42 66 48C70 60 86 64 84 78C80 94 62 95 50 95C38 95 20 94 16 78C14 64 30 60 34 48z',
      '#e9f5d2',
      line(
        'M50 94C48 74 49 60 50 48M36 92C28 78 36 62 41 50M64 92C72 78 64 62 59 50',
        '#b5d692',
        2.6,
      ),
    ),
  garlic: () => bulb('#f6eef4', '#c9a5cc', stem('M50 30C50 20 47 14 50 5', '#e2d3b8', 9)),
  'green-bean': () => longPod('#5aa845', 8),
  'jerusalem-artichoke': () =>
    form(
      'M22 58C16 44 30 34 40 40C42 26 60 26 62 38C76 32 88 46 80 58C92 66 84 82 70 80C66 94 44 94 42 82C26 88 12 74 22 58z',
      '#cfa274',
      line('M30 54Q36 50 40 56M56 46Q62 44 66 50M50 70Q56 66 62 72', '#9a6d47', 2.6) +
        dot(38, 41, 3, '#b3667a') +
        dot(76, 62, 3, '#b3667a') +
        shine(34, 50, 4, 7),
    ),
  kale: () => bunch(() => ruffle('#3b7f55', '#a8d6a0', 20, 13)),
  kohlrabi: () =>
    line('M36 48L20 16M50 44V10M64 48L80 16', '#a8d67a', 4.5) +
    leaf(21, 26, 26, -18, '#4f9a4a', 0.44) +
    leaf(50, 24, 26, 0, '#4f9a4a', 0.44) +
    leaf(79, 26, 26, 18, '#4f9a4a', 0.44) +
    form(
      oval(50, 66, 32, 28),
      '#b7dc86',
      line('M24 60Q36 52 50 54M50 80Q64 82 76 72', '#8fbf62', 2.4) + shine(34, 56),
    ),
  leek: () =>
    at(
      50,
      50,
      28,
      1,
      leaf(-3, -8, 44, -28, '#3f8757', 0.2) +
        leaf(3, -8, 44, 26, '#3f8757', 0.2) +
        leaf(0, -6, 46, 0, '#58a06a', 0.24) +
        form(
          'M-9 -14C-9 -18 9 -18 9 -14V36C12 46 -12 46 -9 36z',
          '#fbfbee',
          `<path d="M-12 -20H12V-2C4 6 -4 6 -12 -2z" fill="#a9d28d"/>`,
          -4,
          0,
        ) +
        line('M-5 43L-8 50M0 44V52M5 43L8 50', '#c9b98d', 2),
    ),
  lettuce: () =>
    leaf(50, 92, 76, -44, '#5fae45', 0.4) +
    leaf(50, 92, 76, 44, '#5fae45', 0.4) +
    curds('#7cc653', [
      [22, 50, 11],
      [78, 50, 11],
      [32, 34, 12],
      [68, 34, 12],
      [50, 26, 13],
    ]) +
    leaf(50, 94, 70, -22, '#8fd362', 0.42) +
    leaf(50, 94, 70, 22, '#8fd362', 0.42) +
    leaf(50, 95, 60, 0, '#b9e88a', 0.44),
  okra: () =>
    row(
      [
        [34, -14],
        [66, 16],
      ],
      ([x, r]) =>
        at(
          x!,
          54,
          r!,
          1,
          form(
            'M-12 -26C-6 -32 6 -32 12 -26C14 0 8 24 0 42C-8 24 -14 0 -12 -26z',
            '#79b551',
            line('M-5 -28C-6 0 -4 20 0 38M5 -28C6 0 4 20 0 38', '#a5d57c', 2.2),
          ) +
            form('M-13 -24C-12 -36 12 -36 13 -24C4 -20 -4 -20 -13 -24z', '#5a9440') +
            stem('M0 -32V-42', '#5a9440', 5),
        ),
    ),
  onion: () => bulb('#d98a3d', '#a95f25', stem('M50 28C49 18 52 12 48 5', '#c99a5a', 6)),
  parsnip: () => taproot('#f3e2b0', tuft(50, 36, 32, '#64a84c', [-30, 30, 0], 0.26)),
  pea: () => pod('#5fae45', '#9fdc66', 5),
  pepper: () =>
    form(
      'M50 32C60 22 86 26 86 48C86 70 76 94 64 93C58 93 54 90 50 90C46 90 42 93 36 93C24 94 14 70 14 48C14 26 40 22 50 32z',
      '#e23a26',
      line('M50 34C46 52 46 72 50 88', dark('#e23a26', 0.3), 2.6) + shine(28, 50, 5, 13, 8, 0.55),
    ) +
    form('M36 32C42 24 58 24 64 32C58 38 42 38 36 32z', '#4f9a3c') +
    stem('M50 30C50 20 54 14 60 10', '#4f9a3c', 7),
  potato: () =>
    form(
      'M22 40C36 20 70 24 82 44C92 64 80 88 56 90C30 92 8 66 22 40z',
      '#d9ac6b',
      row(
        [
          [38, 48],
          [62, 44],
          [52, 66],
          [72, 66],
          [36, 72],
        ],
        ([x, y]) => line(`M${x! - 4} ${y}q4 4 8 0`, '#8f6636', 2.6),
      ) + shine(34, 42, 5, 10, 40, 0.35),
    ),
  pumpkin: () =>
    row(
      [
        [24, 20],
        [76, 20],
      ],
      ([x, r]) => form(oval(x!, 62, r!, 29), '#e8731c'),
    ) +
    row(
      [
        [36, 20],
        [64, 20],
      ],
      ([x, r]) => form(oval(x!, 62, r!, 32), '#f28425'),
    ) +
    form(oval(50, 62, 17, 33), '#f9983a', shine(44, 48, 4, 11, 6)) +
    stem('M50 32C50 22 54 16 61 12', '#6b8a3a', 8),
  radish: () => root('#e62e5c', '#fff3f5', tuft(50, 38, 38, '#5aa845', [-28, 28, 0], 0.32)),
  rocket: () => bunch(() => lobed('#4d9c47')),
  'runner-bean': () => longPod('#3f8c3f', 12),
  shallot: () =>
    at(-6, 14, -14, 0.72, bulb('#c4715c', '#8e4638', stem('M50 28V8', '#b98a6a', 6))) +
    at(36, -2, 12, 0.76, bulb('#cf7f66', '#8e4638', stem('M50 28V8', '#b98a6a', 6))),
  spinach: () => bunch(() => line('M0 36V-10', '#9ed07a', 6) + leaf(0, 6, 64, 0, '#2f8344', 0.46)),
  'spring-onion': () =>
    row(
      [
        [34, -10],
        [66, 10],
        [50, 0],
      ],
      ([x, r]) =>
        at(
          x!,
          58,
          r!,
          1,
          line('M-1 10C-2 -20 -8 -34 -12 -50M1 10C2 -20 8 -34 11 -50', '#4fa04a', 6) +
            form(
              'M-5 -8H5C5 10 10 16 10 24C10 36 -10 36 -10 24C-10 16 -5 10 -5 -8z',
              '#fdfdf2',
              `<path d="M-8 -10H8V2C3 7 -3 7 -8 2z" fill="#b7dd95"/>`,
              -3,
              0,
            ) +
            line('M-3 33L-5 40M3 33L5 40', '#c9b98d', 2),
        ),
    ) + `<rect x="27" y="52" width="46" height="7" rx="3" fill="#e8402a"/>`,
  swede: () =>
    root(
      '#8a4f7d',
      '#f0cf8e',
      tuft(50, 38, 28, '#5a9a58', [-26, 26, 0], 0.3),
      line('M20 60C36 66 64 66 80 60', '#c69a86', 5),
    ),
  'sweet-potato': () =>
    at(
      50,
      54,
      -28,
      1,
      form(
        'M-46 4C-40 -12 -20 -26 4 -24C28 -22 40 -8 47 2C40 14 24 26 0 25C-24 24 -40 14 -46 4z',
        '#c8603f',
        line('M-26 -4Q-20 -8 -14 -4M4 8Q12 4 18 8M10 -12Q16 -15 22 -11', '#8f3b28', 2.6) +
          shine(-12, -14, 3.5, 10, 74, 0.35),
      ),
    ),
  sweetcorn: () =>
    form(
      'M50 6C66 14 70 40 66 78H34C30 40 34 14 50 6z',
      '#fcc931',
      row([14, 23, 32, 41, 50, 59, 68], (y) =>
        row(
          [33, 42, 51, 60],
          (x) => `<rect x="${x}" y="${y}" width="7.4" height="7.4" rx="2.6" fill="#ffe27a"/>`,
        ),
      ),
    ) +
    leaf(50, 97, 68, -30, '#63ab48', 0.34) +
    leaf(50, 97, 68, 30, '#63ab48', 0.34) +
    leaf(50, 98, 42, 0, '#86c662', 0.4),
  tomato: () =>
    ball('#ea3b24', {
      r: 38,
      ry: 33,
      top:
        spin(6, (a) => leaf(50, 31, 21, a + 30, '#4f9a3c', 0.24)) +
        stem('M50 31C50 22 52 18 56 14', '#4f9a3c', 5),
    }),
  turnip: () =>
    root(
      '#b04a90',
      '#fbf5ec',
      tuft(50, 38, 34, '#62aa4c', [-28, 28, 0], 0.3),
      line('M10 62C34 70 66 70 90 62', '#e3b6d2', 5),
    ),
  watercress: () =>
    line('M50 96C48 70 50 50 50 26M50 74L28 54M50 66L74 48M50 50L34 32M50 46L66 28', '#7dbb5c', 4) +
    row(
      [
        [50, 22, 13],
        [26, 52, 12],
        [76, 46, 12],
        [32, 29, 11],
        [68, 25, 11],
        [36, 72, 9],
        [64, 70, 9],
      ],
      ([x, y, r]) =>
        form(oval(x!, y!, r!), '#4aa04a', line(`M${x} ${y! + 7}V${y! - 5}`, '#93d083', 2)),
    ),
  'wild-garlic': () =>
    leaf(50, 97, 76, -36, '#3f944a', 0.26) +
    leaf(50, 97, 76, 36, '#3f944a', 0.26) +
    leaf(50, 97, 66, -14, '#58ac58', 0.26) +
    stem('M50 97C52 70 54 52 54 32', '#8ec86c', 4) +
    row(
      [
        [54, 14],
        [40, 22],
        [68, 22],
        [46, 36],
        [63, 36],
      ],
      ([x, y]) =>
        spin(6, (a) => at(x!, y!, a, 1, dot(0, -5.5, 2.6, '#ffffff', 5.5))) +
        dot(x!, y!, 2.6, '#d5e27a'),
    ),

  // Fruit
  apple: () =>
    form(
      'M50 34C58 24 88 22 88 54C88 78 70 96 60 95C55 95 54 92 50 92C46 92 45 95 40 95C30 96 12 78 12 54C12 22 42 24 50 34z',
      '#e0332c',
      dot(26, 46, 12, '#f7c948', 20, 0.55) + shine(29, 48, 5, 11, 14, 0.6),
    ) +
    stem('M50 36C49 26 52 18 57 11') +
    leaf(53, 23, 28, 66),
  apricot: () => stoneFruit('#f9a63c', '#f0702c', 31),
  avocado: () =>
    form(
      'M50 8C64 8 68 28 76 44C86 66 76 94 50 94C24 94 14 66 24 44C32 28 36 8 50 8z',
      '#3c5b32',
      '',
      -3,
      -2,
    ) +
    `<path d="M50 15C60 15 62 32 70 47C78 66 70 87 50 87C30 87 22 66 30 47C38 32 40 15 50 15z" fill="#e9ec9c"/><path d="M50 15C60 15 62 32 70 47C78 66 70 87 50 87" fill="none" stroke="#b5cf62" stroke-width="5"/>` +
    form(oval(50, 64, 15), '#8f5a30', shine(45, 58, 3.5, 5)),
  blackberry: () => drupe('#4a2460', false),
  blackcurrant: () => string('#3a1d4a', 9.5),
  blueberry: () =>
    leaf(66, 34, 32, 40, LEAF, 0.4) +
    leaf(40, 34, 30, -36, LEAF, 0.4) +
    row(
      [
        [31, 68, 20],
        [69, 68, 20],
        [50, 48, 21],
      ],
      ([x, y, r]) =>
        form(oval(x!, y!, r!), '#4a6bc0', shine(x! - 8, y! - 6, 3.5, 6)) +
        spin(5, (a) => at(x! + 3, y! - 5, a, 1, `<path d="M-3 -2L0 -8L3 -2z" fill="#263c80"/>`)) +
        dot(x! + 3, y! - 5, 3.4, '#1d2f68'),
    ),
  cherry: () =>
    stem('M32 58C36 34 48 18 64 8M70 64C70 40 68 22 64 8', '#6b8a3a', 3.6) +
    leaf(64, 9, 34, 82, LEAF, 0.4) +
    form(oval(31, 73, 20), '#c4122f', shine(24, 66, 4, 6, 28, 0.65)) +
    form(oval(71, 78, 19), '#d81f3b', shine(64, 71, 4, 6, 28, 0.65)),
  clementine: () =>
    at(-4, 8, 0, 0.78, citrus('#fb8b1e', 34)) +
    at(
      54,
      50,
      0,
      1,
      `<path d="M-14 26A26 26 0 0 1 36 22C28 38 -4 42 -14 26z" fill="#e8730f"/><path d="M-9 25A22 22 0 0 1 31 21C24 33 -2 36 -9 25z" fill="#ffb04a"/>` +
        line('M12 31L-2 18M12 31L10 13M12 31L22 15', '#ffe0ae', 2),
    ),
  fig: () =>
    form(
      'M50 10C54 26 86 42 84 68C82 88 66 95 50 95C34 95 18 88 16 68C14 42 46 26 50 10z',
      '#6a3a75',
      line('M50 22C36 44 30 66 36 92M50 22C64 44 70 66 64 92M50 22V94', '#8d5a96', 2.2) +
        shine(33, 62, 4, 12),
    ) + stem('M50 14V6', '#7f9a4a', 6),
  gooseberry: () =>
    leaf(50, 28, 30, -56, LEAF, 0.5) +
    leaf(52, 28, 30, 56, LEAF, 0.5) +
    stem('M50 40V12', '#6b8a3a', 3.5) +
    form(
      oval(50, 63, 27, 31),
      '#b9d65a',
      line('M50 32C34 44 34 80 50 94M50 32C66 44 66 80 50 94M50 32V94', '#e6f2a8', 2) +
        shine(37, 52, 4, 8),
    ) +
    line('M47 94L45 99M53 94L55 99', '#8a6a3a', 2.4),
  grape: () =>
    cluster(
      '#7a3f98',
      10,
      [
        [28, 40],
        [44, 38],
        [60, 38],
        [74, 42],
        [35, 54],
        [51, 53],
        [67, 55],
        [42, 68],
        [59, 68],
        [50, 82],
      ],
      stem('M50 32C50 22 52 14 58 7', '#7a5230', 4) +
        leaf(50, 26, 34, -72, LEAF, 0.6) +
        leaf(53, 22, 26, 76, LEAF, 0.6),
    ),
  grapefruit: () =>
    at(
      50,
      53,
      0,
      1,
      form(
        oval(0, 0, 41),
        '#f7a83c',
        dot(0, 0, 36, '#fff0d8') +
          dot(0, 0, 32, '#f0626a') +
          spin(9, (a) => at(0, 0, a, 1, line('M0 0V-32', '#ffd9d4', 2.6))) +
          spin(9, (a) => at(0, 0, a + 20, 1, dot(0, -20, 2, '#f88f90', 6))) +
          dot(0, 0, 4, '#fff0d8'),
        -3,
        -2,
      ),
    ),
  kiwi: () =>
    at(
      50,
      53,
      0,
      1,
      form(
        oval(0, 0, 40, 36),
        '#8a6a3c',
        dot(0, 0, 36, '#8fc63f', 32) +
          spin(16, (a) => at(0, 0, a, 1, line('M0 -10V-28', '#b9e06a', 2.2))) +
          dot(0, 0, 10, '#f3f6d4', 8) +
          spin(16, (a) => at(0, 0, a + 11, 1, dot(0, -14, 1.7, '#2a2416', 3.4))),
        -3,
        -2,
      ),
    ),
  lemon: () =>
    at(
      50,
      54,
      -24,
      1,
      form(
        'M-44 0C-42 -6 -36 -6 -30 -14C-16 -32 18 -32 30 -14C36 -6 42 -6 44 0C42 6 36 6 30 14C18 32 -16 32 -30 14C-36 6 -42 6 -44 0z',
        '#ffd92e',
        shine(-14, -13, 4.5, 11, 66, 0.7) +
          row(
            [
              [8, 8],
              [18, -4],
              [-6, 14],
              [4, -8],
            ],
            ([x, y]) => dot(x!, y!, 1.4, '#d9a90f'),
          ),
      ),
    ) + leaf(82, 34, 26, -26),
  lime: () =>
    at(
      42,
      58,
      -20,
      0.9,
      form(
        'M-42 0C-40 -6 -34 -6 -28 -14C-14 -32 18 -32 30 -14C36 -6 40 -6 42 0C40 6 36 6 30 14C18 32 -14 32 -28 14C-34 6 -40 6 -42 0z',
        '#66b82f',
        shine(-14, -13, 4, 10, 66, 0.6),
      ),
    ) +
    at(
      70,
      70,
      0,
      1,
      form(
        oval(0, 0, 21),
        '#4f9f28',
        dot(0, 0, 18, '#f0f8cf') +
          dot(0, 0, 15.5, '#a5d94c') +
          spin(8, (a) => at(0, 0, a, 1, line('M0 0V-15', '#f0f8cf', 1.8))),
        -2,
        -1,
      ),
    ),
  mandarin: () => citrus('#fa7a14', 34),
  mango: () =>
    at(
      50,
      54,
      22,
      1,
      form(
        'M4 -36C30 -36 38 -8 32 14C27 34 8 42 -10 38C-34 32 -40 6 -28 -12C-20 -26 -10 -36 4 -36z',
        '#fbb02d',
        dot(20, -16, 24, '#e8452c', 28, 0.75) +
          dot(-24, 26, 18, '#8fb53c', 16, 0.55) +
          shine(-14, -8, 5, 12, 26),
      ),
    ) +
    stem('M64 24L68 13') +
    leaf(67, 17, 24, 74),
  melon: () =>
    ball('#d9bf74', {
      r: 36,
      ry: 34,
      inner: melonNet('#d9bf74'),
      top: stem('M50 28C50 20 53 16 58 13', '#7f9a4a', 5),
    }),
  nectarine: () => stoneFruit('#f2622e', '#c41f35', 33),
  orange: () => citrus('#fb8c14', 37),
  passionfruit: () =>
    form(oval(36, 46, 28), '#6c3569', shine(26, 36, 4, 8)) +
    at(
      63,
      66,
      0,
      1,
      form(
        oval(0, 0, 28),
        '#6c3569',
        dot(0, 0, 23, '#f7e6ea') +
          dot(0, 0, 18, '#f4ab26') +
          spin(8, (a) => at(0, 0, a, 1, dot(0, -11, 2.4, '#33251f', 4))) +
          dot(0, 0, 2.6, '#33251f', 4),
        -3,
        -2,
      ),
    ),
  peach: () => stoneFruit('#fdb573', '#ef5f57', 36),
  pear: () =>
    form(
      'M51 18C64 18 65 34 70 46C76 58 84 62 82 76C80 92 64 95 50 95C36 95 20 92 18 76C16 62 24 58 31 46C37 34 38 18 51 18z',
      '#bfd04a',
      dot(76, 74, 18, '#d98a3a', 24, 0.5) + shine(34, 66, 5, 12, 16),
    ) +
    stem('M51 20C51 12 54 8 58 5') +
    leaf(53, 14, 26, 74),
  plum: () =>
    form(
      oval(50, 60, 30, 34),
      '#6b2f7d',
      line('M52 26C64 44 64 74 54 94', '#4a1d5a', 2.6) + dot(38, 50, 12, '#a27ab8', 19, 0.5),
    ) +
    stem('M50 28C50 20 52 14 56 9') +
    leaf(53, 18, 26, 68),
  pomegranate: () =>
    form(
      'M40 26L36 10L45 17L50 8L55 17L64 10L60 26C80 30 88 46 86 62C84 84 68 95 50 95C32 95 16 84 14 62C12 46 20 30 40 26z',
      '#d42c40',
      shine(29, 50, 5, 11),
    ) +
    `<path d="M50 46C68 42 76 58 70 74C62 84 46 82 42 72C38 60 42 50 50 46z" fill="#fbe3bd"/>` +
    row(
      [
        [53, 54],
        [62, 55],
        [48, 63],
        [57, 63],
        [66, 64],
        [52, 72],
        [61, 73],
      ],
      ([x, y]) => dot(x!, y!, 4.4, '#b0122e', 5),
    ),
  quince: () =>
    form(
      'M50 26C62 20 74 30 80 44C92 62 80 94 56 93C52 93 50 91 47 93C22 95 8 64 20 44C26 30 38 20 50 26z',
      '#f3cd36',
      line('M50 30C46 40 46 48 49 54', '#c79a18', 2.6) + shine(31, 50, 5, 12, 18, 0.6),
    ) +
    stem('M50 28V14') +
    leaf(51, 20, 26, 60, '#6a9a58', 0.44),
  raspberry: () => drupe('#e23a5f', true),
  redcurrant: () => string('#e02436', 9),
  rhubarb: () =>
    leaf(28, 38, 34, -22, '#4d9a45', 0.7) +
    leaf(72, 38, 34, 22, '#4d9a45', 0.7) +
    leaf(50, 36, 34, 0, '#64b152', 0.7) +
    row(
      [
        [35, -10],
        [65, 10],
        [50, 0],
      ],
      ([x, r]) =>
        at(
          x!,
          64,
          r!,
          1,
          form('M-6 -32H6L8 30Q0 36 -8 30z', '#e2436a', line('M-2 -30V26', '#f8a3b4', 2), -3, 0),
        ),
    ),
  strawberry: () =>
    form(
      'M50 28C66 20 88 28 84 50C80 74 60 94 50 96C40 94 20 74 16 50C12 28 34 20 50 28z',
      '#ea2f3a',
      row(
        [
          [32, 44],
          [50, 42],
          [68, 44],
          [40, 57],
          [60, 57],
          [50, 70],
          [33, 62],
          [67, 62],
          [43, 80],
          [57, 80],
        ],
        ([x, y]) => dot(x!, y!, 1.7, '#ffe08a', 2.6),
      ) + shine(27, 42, 3.5, 8, 18),
    ) +
    row([-84, -50, -16, 18, 52, 84], (a) =>
      leaf(50, 29, 25, a + (a > 0 ? 40 : -40), '#4f9f3f', 0.26),
    ) +
    stem('M50 29C50 20 53 14 58 9', '#4f9f3f', 4.5),
  watermelon: () =>
    `<path d="M6 38A46 46 0 0 0 94 38z" fill="#2f7d3b"/><path d="M11 38A40 40 0 0 0 89 38z" fill="#d7efb0"/><path d="M15 38A36 36 0 0 0 85 38z" fill="#ef4351"/><path d="M50 72A36 36 0 0 0 85 38H62z" fill="#d42c40" opacity=".5"/>` +
    row(
      [
        [30, 46],
        [44, 45],
        [58, 46],
        [71, 45],
        [38, 57],
        [52, 57],
        [64, 56],
        [49, 66],
      ],
      ([x, y]) => dot(x!, y!, 2.2, '#2b1233', 3.4),
    ),
  // Fruit of the warmer countries
  banana: () => {
    const one = (r: number, c: string) =>
      at(
        44,
        18,
        r,
        1,
        form(
          'M-5 -4C-6 26 8 54 38 62C44 64 46 69 41 72C12 80 -20 44 -15 0C-14 -8 -5 -10 -5 -4z',
          c,
          line('M-9 2C-10 32 6 58 36 67', dark(c, 0.16), 2.4),
          3,
          -3,
        ) + `<path d="M36 62C44 63 47 69 40 73z" fill="#6b4a2a"/>`,
      );
    return (
      one(24, '#f2b91f') +
      one(4, '#fbc92c') +
      one(-16, '#ffdc4a') +
      stem('M42 20L48 8', '#8a8a3a', 9)
    );
  },
  pineapple: () =>
    tuft(50, 40, 40, '#3f944a', [-52, 52, -28, 28, -10, 10], 0.18) +
    form(
      oval(50, 65, 25, 31),
      '#f2a52c',
      row([-60, -45, -30, -15, 0, 15, 30, 45, 60], (o) =>
        line(`M${o + 10} 30L${o + 80} 100M${o + 90} 30L${o + 20} 100`, '#c9771c', 1.8),
      ) + shine(39, 54, 4, 10),
    ),
  papaya: () =>
    form(
      'M50 6C64 6 68 26 76 44C86 66 74 95 50 95C26 95 14 66 24 44C32 26 36 6 50 6z',
      '#e9a13a',
      '',
      -3,
      -2,
    ) +
    `<path d="M50 14C60 14 63 32 70 47C77 66 68 88 50 88C32 88 23 66 30 47C37 32 40 14 50 14z" fill="#fb8544"/><path d="M50 32C57 36 62 50 60 64C58 76 42 76 40 64C38 50 43 36 50 32z" fill="#d9572a"/>` +
    row(
      [
        [50, 42],
        [45, 51],
        [55, 51],
        [50, 58],
        [44, 64],
        [56, 64],
        [50, 70],
      ],
      ([x, y]) => dot(x!, y!, 3.4, '#33251f', 3.8) + dot(x! - 1, y! - 1.2, 0.9, '#9a8a7a'),
    ),
  guava: () =>
    form(oval(38, 50, 29, 31), '#9cc653', shine(27, 38, 4, 9)) +
    stem('M38 20V11', '#6b8a3a', 4) +
    leaf(39, 16, 26, 66) +
    form(
      oval(66, 70, 25),
      '#9cc653',
      dot(66, 70, 21, '#fbe3dc') + dot(66, 70, 16, '#f27d86'),
      -2,
      -1,
    ) +
    spin(9, (a) => at(66, 70, a, 1, dot(0, -9, 1.7, '#fbe9c4', 2.2))),
  lychee: () => {
    const fruit = (x: number, y: number, r: number) =>
      form(
        oval(x, y, r),
        '#d8344e',
        row([-0.6, -0.2, 0.2, 0.6], (i) =>
          row([-0.6, -0.2, 0.2, 0.6], (j) => dot(x + i * r, y + j * r, 1.7, '#a81f3b')),
        ) + shine(x - r * 0.4, y - r * 0.45, 3, 5),
      );
    return (
      stem('M34 44C38 28 46 16 56 8M66 48C64 30 60 18 56 8') +
      leaf(56, 10, 34, 78) +
      leaf(54, 12, 28, -70) +
      fruit(31, 60, 22) +
      form(oval(69, 68, 22), '#d8344e') +
      `<path d="M47 68A22 22 0 0 1 91 68C84 60 76 72 69 63C62 72 54 60 47 68z" fill="#fbf4ee"/>` +
      `<path d="M48 64A21 21 0 0 1 90 64C82 56 58 56 48 64z" fill="#ffffff"/>`
    );
  },
  durian: () =>
    stem('M50 26V8', '#7a6a3a', 7) +
    row([20, 60, 100, 140, 180, 220, 260, 300, 340, 40, 80, 120, 160, 200, 240, 280, 320, 0], (a) =>
      at(50, 60, a, 1, `<path d="M-7 -28L0 -43L7 -28z" fill="#8a9a3a"/>`),
    ) +
    form(
      oval(50, 60, 34),
      '#a9b548',
      row([38, 50, 62, 74, 86], (y, i) =>
        row(
          [18, 32, 46, 60, 74],
          (x) =>
            `<path d="M${x + (i % 2) * 7 - 6} ${y + 4}l6 -11l6 11z" fill="#c9d06a"/><path d="M${x + (i % 2) * 7} ${y - 7}l6 11h-6z" fill="#7f8c34"/>`,
        ),
      ),
    ),
  jackfruit: () =>
    stem('M50 16C50 10 54 6 60 4', '#7a5230', 6) +
    form(
      'M50 12C74 12 84 36 82 60C80 84 68 96 50 96C32 96 20 84 18 60C16 36 26 12 50 12z',
      '#a8b84a',
      row([20, 29, 38, 47, 56, 65, 74, 83, 92], (y, i) =>
        row([18, 27, 36, 45, 54, 63, 72, 81], (x) => dot(x + (i % 2) * 4.5, y, 2.3, '#7f9136')),
      ) + shine(35, 38, 6, 14, 14, 0.3),
    ) +
    leaf(56, 10, 26, 80),
  mangosteen: () =>
    form(oval(38, 54, 30), '#5b2347', shine(27, 44, 4, 9)) +
    spin(4, (a) => at(38, 27, a * 0.55 - 82, 1, dot(0, -9, 7, '#7fae4a', 10))) +
    stem('M38 26V16', '#7fae4a', 5) +
    form(oval(68, 72, 24), '#5b2347', dot(68, 72, 19, '#8e3358'), -2, -1) +
    spin(6, (a) => at(68, 72, a, 1, dot(0, -8, 5, '#fffaf2', 7))),
  rambutan: () => {
    const hairy = (x: number, y: number, r: number) =>
      spin(20, (a) =>
        at(
          x,
          y,
          a,
          1,
          line(`M0 ${-r + 3}Q3 ${-r - 5} -1 ${-r - 9}`, a % 36 ? '#b9cf52' : '#e2434a', 2.4),
        ),
      ) + form(oval(x, y, r), '#dd3240', shine(x - r * 0.4, y - r * 0.4, 3, 5));
    return (
      stem('M34 50C38 30 46 18 56 8M68 58C66 36 62 20 56 8') +
      leaf(56, 10, 28, 78) +
      hairy(34, 58, 19) +
      hairy(68, 68, 19)
    );
  },
  persimmon: () =>
    ball('#f5762a', {
      r: 38,
      ry: 32,
      top:
        spin(4, (a) => leaf(50, 32, 20, a * 0.5 - 76, '#7f9a4a', 0.5)) +
        stem('M50 32V22', '#7a5230', 5),
    }),
  date: () =>
    stem('M50 4C48 24 50 40 50 60', '#d99a3a', 4) +
    row(
      [
        [30, 32],
        [70, 34],
        [28, 56],
        [72, 58],
        [40, 74],
        [61, 76],
        [50, 48],
      ],
      ([x, y]) =>
        line(`M50 ${y! - 18}L${x} ${y! - 10}`, '#d99a3a', 3) +
        form(oval(x!, y!, 9, 14), '#8a4a22', shine(x! - 3, y! - 5, 1.8, 5, 8)),
    ),
  'dragon-fruit': () => {
    const scale = (x: number, y: number, r: number, l = 24) => leaf(x, y, l, r, '#8fc653', 0.24);
    return (
      scale(22, 46, -52) +
      scale(20, 66, -80) +
      scale(40, 26, -24) +
      scale(56, 24, 10, 26) +
      scale(76, 40, 46) +
      form(oval(48, 60, 32, 35), '#e8327a', shine(30, 46, 4, 10)) +
      scale(34, 60, -34, 22) +
      scale(30, 80, -50, 20) +
      form(oval(66, 70, 25), '#e8327a', dot(66, 70, 21, '#ffffff'), -2, -1) +
      row(
        [
          [58, 60],
          [68, 57],
          [77, 63],
          [54, 70],
          [64, 69],
          [74, 73],
          [59, 80],
          [69, 82],
          [79, 80],
          [66, 76],
        ],
        ([x, y]) => dot(x!, y!, 1.7, '#2b1233'),
      )
    );
  },
  starfruit: () => {
    const star = (r: number, k: number) =>
      'M' +
      Array.from({ length: 10 }, (_, i) => {
        const t = (i * Math.PI) / 5;
        const q = i % 2 ? r * k : r;
        return `${n(Math.sin(t) * q)} ${n(-Math.cos(t) * q)}`;
      }).join('L') +
      'z';
    return at(
      50,
      54,
      0,
      1,
      `<g stroke-linejoin="round"><path d="${star(38, 0.52)}" fill="#c9a01c" stroke="#c9a01c" stroke-width="10"/><path d="${star(38, 0.52)}" fill="#f2cf3a" stroke="#f2cf3a" stroke-width="10" transform="translate(-2 -2)"/><path d="${star(32, 0.5)}" fill="#fdee9a" stroke="#fdee9a" stroke-width="5"/></g>` +
        spin(5, (a) =>
          at(0, 0, a, 1, line('M0 -6V-28', '#e3bd35', 2) + dot(0, -13, 2.4, '#8a5a2a', 4)),
        ),
    );
  },
  longan: () =>
    stem('M30 46C38 26 48 16 58 8M50 40L58 8M72 46C68 28 62 18 58 8') +
    leaf(58, 10, 28, 80) +
    row(
      [
        [28, 54, 16],
        [52, 50, 16],
        [75, 56, 15],
        [40, 76, 16],
      ],
      ([x, y, r]) => form(oval(x!, y!, r!), '#c99a55', shine(x! - 5, y! - 6, 3, 5)),
    ) +
    form(oval(68, 80, 16), '#f3efe6', dot(68, 81, 7.5, '#33251f') + shine(62, 74, 3, 5)),
  soursop: () =>
    stem('M52 18V8') +
    leaf(53, 12, 28, 72) +
    form(
      'M54 14C76 16 86 40 80 62C74 84 56 97 42 94C22 90 16 66 24 44C30 26 40 13 54 14z',
      '#5f9a3f',
      shine(36, 44, 5, 13, 20, 0.3),
    ) +
    row(
      [
        [42, 32],
        [58, 28],
        [70, 40],
        [34, 48],
        [52, 46],
        [68, 58],
        [30, 64],
        [46, 64],
        [60, 74],
        [38, 80],
        [52, 86],
      ],
      ([x, y]) => line(`M${x} ${y! + 3}Q${x! + 1} ${y! - 2} ${x! + 5} ${y! - 4}`, '#b9d67a', 3),
    ),
  'sugar-apple': () =>
    stem('M50 26V10') +
    leaf(51, 16, 26, 68) +
    form(oval(50, 60, 34, 33), '#6f9a4a') +
    row([34, 47, 60, 73, 86], (y, i) =>
      row([-2, -1, 0, 1, 2], (k) => {
        const x = 50 + (k + (i % 2) * 0.5) * 15;
        return Math.hypot((x - 50) / 32, (y - 60) / 32) < 1
          ? form(oval(x, y, 8.6, 8), '#a3c573', dot(x - 2, y - 2.5, 2.4, '#d3e6a8'))
          : '';
      }),
    ),
  'star-apple': () =>
    form(oval(38, 48, 29), '#6b3f86', shine(27, 37, 4, 9)) +
    stem('M38 20V11') +
    leaf(39, 15, 28, 68) +
    form(
      oval(66, 70, 26),
      '#6b3f86',
      dot(66, 70, 22, '#c9a3d6') + dot(66, 70, 16, '#f6ecf5'),
      -2,
      -1,
    ) +
    spin(8, (a) => at(66, 70, a, 1, dot(0, -8, 2, '#4a2a3a', 4.6))),
  tamarind: () => {
    const pods = (r: number, x: number, c: string) =>
      at(
        x,
        14,
        r,
        1,
        form(
          'M-6 0C-12 16 -4 24 -8 38C-12 54 0 62 8 74C14 82 26 76 20 66C12 54 14 46 14 34C14 20 8 18 8 0C8 -6 -4 -6 -6 0z',
          c,
          shine(-1, 22, 2, 12, 0, 0.3),
        ),
      );
    return (
      leaf(52, 12, 34, 84) +
      leaf(48, 12, 30, -84) +
      pods(20, 42, '#a8693a') +
      pods(-14, 56, '#bd7d48') +
      stem('M36 12H64', '#7a5230', 5)
    );
  },
  pomelo: () =>
    form(
      'M50 14C62 14 88 36 88 62C88 84 70 95 50 95C30 95 12 84 12 62C12 36 38 14 50 14z',
      '#c9d84c',
      row(
        [
          [40, 40],
          [58, 34],
          [66, 52],
          [48, 58],
          [70, 72],
          [34, 72],
          [54, 80],
        ],
        ([x, y]) => dot(x!, y!, 1.5, '#97a82e'),
      ) + shine(30, 50, 6, 13),
    ) +
    leaf(50, 18, 30, 64) +
    leaf(50, 18, 24, -58),
  sapodilla: () =>
    form(oval(36, 46, 28, 30), '#a87546', shine(25, 34, 4, 9)) +
    stem('M36 18V9') +
    leaf(37, 13, 28, 68) +
    form(oval(66, 70, 25), '#a87546', dot(66, 70, 21, '#e0a262'), -2, -1) +
    row([-60, 0, 60, 180], (a) => at(66, 70, a, 1, dot(0, -9, 2.6, '#33251f', 6))),
  'wax-apple': () =>
    stem('M50 22V9') +
    leaf(51, 14, 30, 72) +
    form(
      'M50 18C58 18 62 34 74 52C88 74 80 90 66 90C60 90 56 86 50 86C44 86 40 90 34 90C20 90 12 74 26 52C38 34 42 18 50 18z',
      '#e8455e',
      line('M50 26V80', '#c22c48', 2.2) + shine(34, 62, 4, 12, 20, 0.6),
    ),
  salak: () =>
    form(
      'M50 8C62 24 82 44 82 66C82 84 68 95 50 95C32 95 18 84 18 66C18 44 38 24 50 8z',
      '#8a4a2a',
      row([30, 40, 50, 60, 70, 80, 90], (y, i) =>
        row([14, 26, 38, 50, 62, 74, 86], (x) =>
          line(
            `M${x + (i % 2) * 6 - 6} ${y - 4}Q${x + (i % 2) * 6} ${y + 6} ${x + (i % 2) * 6 + 6} ${y - 4}`,
            '#c98a56',
            2,
          ),
        ),
      ) + shine(34, 58, 4, 12, 16, 0.25),
    ),
  cranberry: () =>
    stem('M16 26C40 14 64 16 88 30', '#7a5230', 3.5) +
    row([24, 40, 58, 74, 86], (x, i) =>
      leaf(x, 22 + (i % 2) * 2, 18, i % 2 ? 24 : -24, LEAF, 0.4),
    ) +
    line('M34 20V42M56 18V56M76 24V46', '#8a5a3a', 2.4) +
    row(
      [
        [32, 56, 16],
        [77, 58, 16],
        [55, 72, 18],
      ],
      ([x, y, r]) => form(oval(x!, y!, r!), '#c4162e', shine(x! - 6, y! - 6, 3, 5, 28, 0.6)),
    ),
  loquat: () =>
    leaf(50, 34, 40, -62, '#3f8f45', 0.28) +
    leaf(50, 34, 40, 62, '#3f8f45', 0.28) +
    stem('M34 48L50 30L68 50M50 30V12') +
    row(
      [
        [31, 64],
        [69, 66],
        [50, 76],
      ],
      ([x, y]) =>
        form(oval(x!, y!, 17, 20), '#f9b03a', shine(x! - 6, y! - 7, 3, 6)) +
        dot(x!, y! + 18, 3, '#7a5230', 2),
    ),
  feijoa: () =>
    at(
      40,
      44,
      -24,
      1,
      form(oval(0, 0, 21, 30), '#5f9a55', shine(-8, -9, 4, 9, 10)) +
        spin(4, (a) => leaf(0, -27, 9, a * 0.4 - 54, '#8fb07a', 0.4)),
    ) +
    form(
      oval(67, 70, 24),
      '#5f9a55',
      dot(67, 70, 20, '#f3f0cf') + dot(67, 70, 12, '#dfe6b0'),
      -2,
      -1,
    ) +
    spin(4, (a) => at(67, 70, a + 45, 1, dot(0, -6, 3, '#b9cc7a', 4.4))),
  tamarillo: () =>
    form(oval(36, 50, 21, 31), '#c42a34', shine(27, 38, 3.5, 9, 12, 0.55)) +
    stem('M36 21C36 12 42 8 48 6', '#6b8a3a', 4) +
    form(oval(67, 68, 23, 27), '#c42a34', dot(67, 68, 19, '#f9b45a', 23), -2, -1) +
    row(
      [-1, 1],
      (k) =>
        dot(67 + k * 8, 68, 6.5, '#8a1f3a', 14) +
        row([-8, -2, 4, 9], (y) => dot(67 + k * 8, 68 + y, 1.7, '#f6d9a0')),
    ),
  nashi: () =>
    ball('#dcae4c', {
      r: 36,
      ry: 34,
      inner: row(
        [
          [34, 50],
          [50, 44],
          [66, 52],
          [42, 64],
          [58, 62],
          [74, 68],
          [32, 76],
          [50, 78],
          [66, 82],
        ],
        ([x, y]) => dot(x!, y!, 1.5, '#fbe9b8'),
      ),
      top: stem('M50 30C50 20 52 14 57 9') + leaf(53, 18, 26, 72),
    }),
  coconut: () =>
    form(
      oval(38, 46, 31),
      '#7a4f30',
      row([20, 32, 44, 56], (x) => line(`M${x} 18Q${x - 6} 46 ${x + 2} 76`, '#9a6a44', 2)) +
        shine(27, 34, 4, 9, 28, 0.25),
    ) +
    row(
      [
        [38, 26],
        [30, 34],
        [44, 36],
      ],
      ([x, y]) => dot(x!, y!, 3, '#3a2418'),
    ) +
    form(
      oval(66, 70, 27, 25),
      '#7a4f30',
      dot(66, 69, 23, '#ffffff', 21) + dot(66, 72, 16, '#dfeef0', 14),
      -2,
      -1,
    ),
  'chinese-cabbage': () =>
    form(
      'M50 8C74 10 82 40 76 70C72 90 62 96 50 96C38 96 28 90 24 70C18 40 26 10 50 8z',
      '#a9d470',
    ) +
    leaf(50, 96, 78, -14, '#c4e48a', 0.36) +
    leaf(50, 96, 78, 14, '#c4e48a', 0.36) +
    form(
      'M50 24C64 30 68 60 62 88Q50 98 38 88C32 60 36 30 50 24z',
      '#f7f8e2',
      line('M50 94V36M44 90C40 70 40 56 42 44M56 90C60 70 60 56 58 44', '#cfe3a4', 2.4),
    ),
  daikon: () =>
    tuft(50, 30, 34, '#4f9f47', [-44, 44, -18, 18], 0.24) +
    form(
      'M50 24C64 24 68 34 67 48C66 68 58 86 52 97Q50 100 48 97C42 86 34 68 33 48C32 34 36 24 50 24z',
      '#fbfaf2',
      `<path d="M28 20H72V36C60 42 40 42 28 36z" fill="#c9e2a0"/>` +
        line('M40 56H50M54 66H61M43 76H50', '#d6d2c0', 2.2),
    ),
  cassava: () => {
    const tuber = (x: number, y: number, r: number, k: number) =>
      at(
        x,
        y,
        r,
        k,
        form(
          'M-10 -36C-4 -44 6 -44 11 -36C18 -14 16 14 4 40Q0 46 -4 40C-16 14 -18 -14 -10 -36z',
          '#8f5f3c',
          line('M-9 -20H2M-4 -4H9M-10 10H0M-3 24H5', '#6a4228', 2.2) +
            shine(-6, -10, 2.5, 12, 4, 0.25),
        ),
      );
    return (
      tuber(32, 52, 14, 1) +
      tuber(56, 50, -10, 1) +
      form(
        oval(74, 76, 17),
        '#8f5f3c',
        dot(74, 76, 13.5, '#fffaf0') + dot(74, 76, 2.4, '#d9cdb4'),
        -2,
        -1,
      )
    );
  },
  yam: () =>
    form(
      'M30 16C46 6 66 14 70 34C74 54 86 68 78 82C70 96 50 92 40 78C28 62 16 32 30 16z',
      '#7a5a42',
      line('M34 30L44 26M48 44L58 40M42 58L52 56M60 66L68 62M56 80L66 78', '#5a3f2c', 2.4) +
        shine(34, 36, 4, 12, -10, 0.25),
    ) +
    line('M28 24L18 20M36 60L26 62M72 44L82 40M50 88L44 96', '#5a3f2c', 2) +
    form(oval(74, 78, 17, 15), '#7a5a42', dot(74, 78, 13.5, '#fbf1dc', 11.5), -2, -1),
  ginger: () =>
    form(
      'M14 58C12 44 26 38 34 44C32 30 44 20 52 28C60 32 56 42 56 48C66 40 74 30 84 36C94 44 84 56 76 60C86 64 88 78 78 82C66 86 60 72 54 70C52 80 44 90 34 84C26 78 30 70 32 66C24 70 16 68 14 58z',
      '#e0bd7c',
      line(
        'M26 46Q24 54 28 62M44 26Q50 32 54 30M66 42Q72 48 74 56M66 66Q72 68 74 76M38 70Q44 74 48 72M44 46Q50 50 56 48',
        '#b98f4e',
        2.4,
      ) + shine(38, 36, 3, 7, 10, 0.35),
    ) +
    dot(85, 41, 5, '#f6e6b8', 6) +
    dot(80, 77, 4.5, '#f6e6b8', 5),
};

export const drawn = (id: string) => id in CROPS;

const cache = new Map<string, string>();
function artOf(id: string): string {
  let art = cache.get(id);
  if (!art) cache.set(id, (art = (CROPS[id] ?? (() => ball('#8fc63f')))()));
  return art;
}
/** A complete svg. The box has a margin because some leaves reach past 0–100. */
export const svgOf = (id: string, size = 100) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 116 116" width="${size}" height="${size}" aria-hidden="true">${artOf(id)}</svg>`;
