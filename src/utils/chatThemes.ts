export const CHAT_THEME_STORAGE_KEY = 'beepboop_chat_theme_v1';

export type ThemeCategoryId =
  | 'default'
  | 'cubes'
  | 'y2k'
  | 'neon'
  | 'fairycore'
  | 'botanical'
  | 'pastel';

export interface ThemeCategoryMeta {
  id: ThemeCategoryId;
  label: string;
  badge: string;
}

export const THEME_CATEGORIES: ThemeCategoryMeta[] = [
  { id: 'default', label: 'Default', badge: '✨' },
  { id: 'cubes', label: 'Cube Duniya', badge: '🧊' },
  { id: 'y2k', label: 'Y2K', badge: '💿' },
  { id: 'neon', label: 'Neon', badge: '🌃' },
  { id: 'fairycore', label: 'Fairycore', badge: '🧚' },
  { id: 'botanical', label: 'Botanical', badge: '🪴' },
  { id: 'pastel', label: 'Cotton Pastel', badge: '☁️' },
];

export interface ChatThemeDefinition {
  id: string;
  name: string;
  emoji: string;
  category: ThemeCategoryId;
  isAnimated: boolean;
  /** Default themes use curated CSS/canvas rendering; collection themes use the ported canvas engine index */
  engineKind: 'silk' | 'preset' | 'collection';
  collectionIndex?: number;
  presetConfig?: {
    darkGradient: [string, string, string];
    lightGradient: [string, string, string];
    accentDark: string;
    accentLight: string;
    stars?: boolean;
    aurora?: boolean;
  };
}

export const DEFAULT_CHAT_THEMES: ChatThemeDefinition[] = [
  {
    id: 'default-silk',
    name: 'Architectural Silk',
    emoji: '✨',
    category: 'default',
    isAnimated: false,
    engineKind: 'silk',
  },
  {
    id: 'default-midnight-velvet',
    name: 'Midnight Velvet',
    emoji: '🌌',
    category: 'default',
    isAnimated: true,
    engineKind: 'preset',
    presetConfig: {
      darkGradient: ['#120826', '#251249', '#170B30'],
      lightGradient: ['#EFE8FC', '#E3D5FA', '#D6C2F7'],
      accentDark: '#A855F7',
      accentLight: '#7C3AED',
      stars: true,
    },
  },
  {
    id: 'default-royal-amethyst',
    name: 'Royal Amethyst',
    emoji: '💎',
    category: 'default',
    isAnimated: true,
    engineKind: 'preset',
    presetConfig: {
      darkGradient: ['#1E0B38', '#3B1463', '#230D42'],
      lightGradient: ['#F5E8FD', '#EAD6FB', '#DFC1FA'],
      accentDark: '#E879F9',
      accentLight: '#9333EA',
      aurora: true,
    },
  },
  {
    id: 'default-obsidian-aurora',
    name: 'Obsidian Iris',
    emoji: '🔮',
    category: 'default',
    isAnimated: true,
    engineKind: 'preset',
    presetConfig: {
      darkGradient: ['#080C1C', '#141D42', '#1B113B'],
      lightGradient: ['#E8EEFC', '#DDDDFB', '#ECE6FC'],
      accentDark: '#38BDF8',
      accentLight: '#4F46E5',
      aurora: true,
    },
  },
  {
    id: 'default-starlight-nebula',
    name: 'Starlight Nebula',
    emoji: '🌠',
    category: 'default',
    isAnimated: true,
    engineKind: 'preset',
    presetConfig: {
      darkGradient: ['#070617', '#1C1142', '#2E144F'],
      lightGradient: ['#F3EEFF', '#E9DEFF', '#F8E8FF'],
      accentDark: '#C084FC',
      accentLight: '#6D28D9',
      stars: true,
      aurora: true,
    },
  },
  {
    id: 'default-amber-dusk',
    name: 'Amber Dusk',
    emoji: '🌇',
    category: 'default',
    isAnimated: false,
    engineKind: 'preset',
    presetConfig: {
      darkGradient: ['#1E1028', '#3B1B3D', '#2A1830'],
      lightGradient: ['#FDF2EC', '#F9E4DC', '#EFE2FA'],
      accentDark: '#FB923C',
      accentLight: '#D97706',
    },
  },
];

// Helper types and primitives ported cleanly from ASCII Zoo collection
const TAU = Math.PI * 2;
const CH = '@#%&*+=<>?/{}[]$01xo';
const R = (a = 1, b = 0) => b + Math.random() * (a - b);
const h = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5;
  return v - Math.floor(v);
};

interface CubeEntrySpec {
  rawLabel: string;
  cols: string;
  mode: 'fly' | 'rise' | 'fall' | 'matrix' | 'warp' | 'aurora' | 'y2k' | 'neon';
  size: number;
  count: number;
  category: ThemeCategoryId;
  draw?: (
    ctx: CanvasRenderingContext2D,
    s: number,
    baseCol: string,
    mode: 'dark' | 'light'
  ) => void;
  sceneDraw?: (
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    t: number,
    dpr: number,
    mode: 'dark' | 'light'
  ) => void;
}

// Drawing helpers bound to a target 2D context
function makeDrawPrimitives(g: CanvasRenderingContext2D, base: string, themeMode: 'dark' | 'light') {
  const E = (a: number, b: number, rx: number, ry: number, r = 0, c?: string | null) => {
    g.fillStyle = c || base;
    g.beginPath();
    g.ellipse(a, b, rx, Math.max(0.01, ry), r, 0, TAU);
    g.fill();
  };
  const P = (p: number[][], c?: string | null) => {
    g.fillStyle = c || base;
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])));
    g.fill();
  };
  const L = (p: number[][], w = 0.09, c?: string | null) => {
    g.strokeStyle = c || base;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])));
    g.stroke();
  };
  const both = (f: (m: number) => void) => {
    f(1);
    f(-1);
  };
  const bird = (s: number, bk: number) => {
    E(0, 0, 0.5, 0.16);
    E(0.5, 0, 0.17, 0.14);
    L(
      [
        [0.6, 0],
        [bk, 0],
      ],
      0.06
    );
    both((m) =>
      P([
        [0.2, 0],
        [-0.2, m * (0.95 - 0.4 * Math.abs(s))],
        [-0.3, 0],
      ])
    );
    P([
      [-0.4, 0],
      [-0.85, 0.25],
      [-0.85, -0.25],
    ]);
  };
  const fish = (s: number, w: number) => {
    E(0.1, 0, 0.65, w);
    P([
      [-0.45, 0],
      [-0.95, 0.35 + s * 0.2],
      [-0.8, s * 0.15],
      [-0.95, -0.35 + s * 0.2],
    ]);
    both((m) =>
      P([
        [0.2, m * w * 0.8],
        [-0.2, m * (w + 0.3)],
        [-0.05, m * w * 0.7],
      ])
    );
  };
  const legs = (s: number, n: number, len: number) =>
    both((m) => {
      for (let i = 0; i < n; i++) {
        const a = 0.35 - (i * 0.7) / (n - 1);
        const k = (i % 2 ? s : -s) * 0.12;
        L([
          [a, 0],
          [a * 1.6 + k, m * len * 0.7],
          [a * 2 + k, m * len],
        ]);
      }
    });
  const whiteSwap = themeMode === 'light' ? '#3b2c63' : '#fff';
  return { E, P, L, both, bird, fish, legs, whiteSwap };
}

// Chrome sprite cache
const ENV = [
  [0, 248, 251, 255],
  [0.28, 150, 170, 215],
  [0.47, 22, 26, 52],
  [0.56, 96, 74, 112],
  [0.68, 255, 222, 238],
  [0.84, 140, 165, 215],
  [1, 255, 255, 255],
];
const spr: Record<string, HTMLCanvasElement> = {};
const puffs: Record<string, HTMLCanvasElement> = {};

function envColor(v: number): number[] {
  const clamped = Math.max(0, Math.min(1, v));
  let i = 1;
  while (clamped > ENV[i][0]) i++;
  const a = ENV[i - 1];
  const b = ENV[i];
  const k = (clamped - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k);
}

function getChromeSprite(
  key: string,
  path: (q: CanvasRenderingContext2D) => void,
  tint: number[] = [255, 255, 255],
  deco?: (q: CanvasRenderingContext2D) => void
): HTMLCanvasElement {
  if (spr[key]) return spr[key];
  const S = 220;
  const m = document.createElement('canvas');
  m.width = m.height = S;
  const q = m.getContext('2d', { willReadFrequently: true })!;
  q.translate(S / 2, S / 2);
  q.scale(S * 0.43, S * 0.43);
  path(q);
  q.fill();

  const im = q.getImageData(0, 0, S, S);
  const d = im.data;
  let hm = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) hm[i] = d[i * 4 + 3] / 255;

  for (let p = 0; p < 5; p++) {
    const o = new Float32Array(S * S);
    const st = p % 2 ? S : 1;
    const ln = p % 2 ? 1 : S;
    const n = 10;
    for (let l = 0; l < S; l++) {
      let sum = 0;
      for (let k = -n; k < S; k++) {
        if (k + n < S) sum += hm[l * ln + (k + n) * st];
        if (k - n - 1 >= 0) sum -= hm[l * ln + (k - n - 1) * st];
        if (k >= 0) o[l * ln + k * st] = sum / (2 * n + 1);
      }
    }
    hm = o;
  }

  for (let y = 1; y < S - 1; y++) {
    for (let a = 1; a < S - 1; a++) {
      const i = y * S + a;
      if (!d[i * 4 + 3]) continue;
      const nx = (hm[i - 1] - hm[i + 1]) * 20;
      const ny = (hm[i - S] - hm[i + S]) * 20;
      const c = envColor(
        0.5 +
          ny * 0.55 +
          (y / S - 0.5) * 0.75 +
          nx * 0.12 +
          Math.sin((a / S) * 7 + (y / S) * 3) * 0.07
      );
      const sp = Math.pow(Math.max(0, 1 - Math.hypot(nx + 0.55, ny + 0.65)), 4) * 255;
      for (let j = 0; j < 3; j++) d[i * 4 + j] = (c[j] * tint[j]) / 255 + sp;
    }
  }
  q.putImageData(im, 0, 0);
  if (deco) {
    q.setTransform(S * 0.43, 0, 0, S * 0.43, S / 2, S / 2);
    q.lineCap = 'round';
    deco(q);
  }
  const out = document.createElement('canvas');
  out.width = out.height = S + 60;
  const z = out.getContext('2d')!;
  z.shadowColor = '#10083066';
  z.shadowBlur = 20;
  z.shadowOffsetY = 12;
  z.drawImage(m, 30, 30);
  spr[key] = out;
  return out;
}

const pStar = (q: CanvasRenderingContext2D) => {
  q.beginPath();
  q.moveTo(0, -1);
  [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ].forEach((p) => q.quadraticCurveTo(0, 0, p[0], p[1]));
};
const pStar5 = (q: CanvasRenderingContext2D) => {
  q.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10 - 1.571;
    const r = i % 2 ? 0.48 : 1;
    q.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
};
const pHeart = (q: CanvasRenderingContext2D) => {
  q.beginPath();
  q.moveTo(0, 0.9);
  q.bezierCurveTo(-1.55, -0.1, -0.65, -1.25, 0, -0.42);
  q.bezierCurveTo(0.65, -1.25, 1.55, -0.1, 0, 0.9);
};
const pFly = (q: CanvasRenderingContext2D) => {
  q.beginPath();
  for (const m of [1, -1]) {
    q.moveTo(0, 0);
    q.ellipse(m * 0.52, -0.36, 0.5, 0.36, -m * 0.55, 0, TAU);
    q.moveTo(0, 0);
    q.ellipse(m * 0.38, 0.42, 0.33, 0.29, m * 0.6, 0, TAU);
  }
  q.rect(-0.07, -0.55, 0.14, 1.2);
};
const pBody = (q: CanvasRenderingContext2D) => {
  q.beginPath();
  q.ellipse(0, 0.12, 0.085, 0.52, 0, 0, TAU);
  q.moveTo(0.1, -0.45);
  q.arc(0, -0.45, 0.1, 0, TAU);
};
const lineEng = (q: CanvasRenderingContext2D, w: number, c: string, f: () => void) => {
  q.lineWidth = w;
  q.strokeStyle = c;
  q.beginPath();
  f();
  q.stroke();
};
const dWing = (hue: number) => (q: CanvasRenderingContext2D) => {
  q.globalCompositeOperation = 'source-atop';
  for (const m of [1, -1]) {
    const g1 = q.createRadialGradient(0, 0, 0.05, m * 0.4, 0, 1);
    g1.addColorStop(0, `hsla(${hue},95%,45%,.75)`);
    g1.addColorStop(0.45, `hsla(${hue + 60},95%,65%,.5)`);
    g1.addColorStop(0.8, `hsla(${hue + 140},95%,75%,.3)`);
    g1.addColorStop(1, '#fff0');
    q.fillStyle = g1;
    q.fillRect(m > 0 ? 0 : -1.1, -1.1, 1.1, 2.2);
    for (const [u, v] of [
      [0.72, -0.78],
      [0.96, -0.55],
      [0.98, -0.28],
      [0.78, -0.08],
      [0.58, 0.3],
      [0.62, 0.6],
      [0.38, 0.68],
    ]) {
      const c = () => {
        q.moveTo(m * 0.06, v < 0 ? -0.08 : 0.12);
        q.quadraticCurveTo(m * u * 0.35, v * 0.95, m * u, v);
      };
      lineEng(q, 0.028, '#1a1040aa', c);
      q.save();
      q.translate(0, -0.012);
      lineEng(q, 0.01, '#fffc', c);
      q.restore();
      q.fillStyle = '#fff';
      q.beginPath();
      q.arc(m * u * 0.86, v * 0.86, 0.028, 0, TAU);
      q.fill();
    }
    for (const [a, b, w, e] of [
      [0.52, -0.36, 0.4, 0.27],
      [0.38, 0.42, 0.24, 0.2],
    ]) {
      lineEng(q, 0.022, '#ffffffcc', () =>
        q.ellipse(m * a, b, w, e, m * (b < 0 ? -0.55 : 0.6), 0, TAU)
      );
    }
  }
  q.globalCompositeOperation = 'source-over';
};
const dBody = (q: CanvasRenderingContext2D) => {
  for (const m of [1, -1]) {
    lineEng(q, 0.025, '#e8ecff', () => {
      q.moveTo(0, -0.5);
      q.quadraticCurveTo(m * 0.08, -0.85, m * 0.3, -0.95);
    });
    q.fillStyle = '#fff';
    q.beginPath();
    q.arc(m * 0.3, -0.95, 0.045, 0, TAU);
    q.fill();
  }
  for (let i = 0; i < 5; i++)
    lineEng(q, 0.018, '#1a1040bb', () => {
      q.moveTo(-0.07, -0.1 + i * 0.12);
      q.quadraticCurveTo(0, -0.06 + i * 0.12, 0.07, -0.1 + i * 0.12);
    });
};
const dStar = (n: number) => (q: CanvasRenderingContext2D) => {
  q.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n - TAU / 4;
    const b = a + TAU / n / 2;
    const c = a - TAU / n / 2;
    for (const [e, col] of [
      [b, '#10143a55'],
      [c, '#ffffff55'],
    ] as [number, string][]) {
      q.fillStyle = col;
      q.beginPath();
      q.moveTo(0, 0);
      q.lineTo(Math.cos(a) * 1.1, Math.sin(a) * 1.1);
      q.lineTo(Math.cos(e) * 0.7, Math.sin(e) * 0.7);
      q.fill();
    }
    lineEng(q, 0.016, '#fffd', () => {
      q.moveTo(0, 0);
      q.lineTo(Math.cos(a), Math.sin(a));
    });
  }
  q.globalCompositeOperation = 'source-over';
};
const dHeart = (q: CanvasRenderingContext2D) => {
  q.save();
  q.translate(0, -0.01);
  q.scale(0.72, 0.72);
  pHeart(q);
  q.lineWidth = 0.06;
  q.strokeStyle = '#ffffffbb';
  q.stroke();
  q.translate(0, 0.04);
  pHeart(q);
  q.lineWidth = 0.025;
  q.strokeStyle = '#40104a88';
  q.stroke();
  q.restore();
  q.fillStyle = '#ffffffdd';
  q.beginPath();
  q.ellipse(-0.5, -0.45, 0.17, 0.08, -0.7, 0, TAU);
  q.fill();
};

function makeSceneHelpers(x: CanvasRenderingContext2D, W: number, H: number, dpr: number) {
  const lin = (a: number, b: number, c: number, d: number, cols: string[]) => {
    const q = x.createLinearGradient(a, b, c, d);
    cols.forEach((v, i) => q.addColorStop(i / (cols.length - 1), v));
    return q;
  };
  const sky = (...c: string[]) => {
    x.fillStyle = lin(0, 0, 0, H, c);
    x.fillRect(0, 0, W, H);
  };
  const dot = (a: number, b: number, r: number, c: string | CanvasGradient) => {
    x.fillStyle = c;
    x.beginPath();
    x.arc(a, b, r, 0, TAU);
    x.fill();
  };
  const spark = (a: number, b: number, r: number, c = '#fff') => {
    x.fillStyle = c;
    x.beginPath();
    x.moveTo(a, b - r);
    [
      [a + r, b],
      [a, b + r],
      [a - r, b],
      [a, b - r],
    ].forEach((p) => x.quadraticCurveTo(a, b, p[0], p[1]));
    x.fill();
  };
  const heart = (r: number) => {
    x.beginPath();
    x.moveTo(0, r);
    x.bezierCurveTo(-r * 1.7, -r * 0.2, -r * 0.7, -r * 1.4, 0, -r * 0.45);
    x.bezierCurveTo(r * 0.7, -r * 1.4, r * 1.7, -r * 0.2, 0, r);
  };
  const at = (a: number, b: number, rot: number, f: () => void) => {
    x.save();
    x.translate(a, b);
    x.rotate(rot);
    f();
    x.restore();
  };
  const up = (i: number, t: number, sp: number, m = 80) =>
    H + m - ((t * sp * (0.5 + h(i, 5)) + h(i, 6) * (H + 2 * m)) % (H + 2 * m));
  const put = (sp: HTMLCanvasElement, r: number) =>
    x.drawImage(sp, -r * 1.45, -r * 1.45, r * 2.9, r * 2.9);
  const flow = (i: number, t: number, r: number, f: () => void) =>
    at(h(i, 4) * W + Math.sin(t / 110 + i) * 30, up(i, t, 0.35, r * 2), Math.sin(t / 130 + i * 2) * 0.35, f);
  const glow = (c: string, w: number, f: () => void, fill?: string) => {
    x.save();
    x.lineJoin = x.lineCap = 'round';
    x.shadowColor = c;
    x.beginPath();
    f();
    if (fill) {
      x.fillStyle = fill;
      x.fill();
    }
    x.strokeStyle = c;
    x.lineWidth = w;
    for (const b of [28, 10]) {
      x.shadowBlur = b;
      x.stroke();
    }
    x.shadowBlur = 0;
    x.strokeStyle = '#ffffffcc';
    x.lineWidth = w * 0.35;
    x.stroke();
    x.restore();
  };
  const poly = (p: number[][]) => () =>
    p.forEach((v, i) => (i ? x.lineTo(v[0], v[1]) : x.moveTo(v[0], v[1])));
  const seg = (c: string, w: number, ...p: number[][]) => glow(c, w, poly(p));
  const stars = (n: number, y: number) => {
    for (let i = 0; i < n; i++) dot(h(i, 11) * W, h(i, 12) * y, h(i, 13) * 1.3, '#ffffffaa');
  };
  const moon = (a: number, b: number, r: number, c: string) => {
    x.save();
    x.shadowColor = c;
    x.shadowBlur = 60;
    dot(a, b, r, lin(a, b - r, a, b + r, ['#fff', c]));
    x.restore();
    for (let i = 0; i < 7; i++)
      dot(
        a + (h(i, 14) - 0.5) * r * 1.3,
        b + (h(i, 15) - 0.5) * r * 1.3,
        r * (0.05 + h(i, 16) * 0.12),
        '#00000014'
      );
  };
  const water = (y: number, cv: HTMLCanvasElement) => {
    x.fillStyle = '#05031a';
    x.fillRect(0, y, W, H - y);
    for (let i = 0; i < H - y; i += 3) {
      x.globalAlpha = Math.max(0.08, 0.7 - i / (H - y));
      const sy = y - i * Math.min(1.6, y / (H - y)) - 3;
      if (sy > 0) x.drawImage(cv, 0, sy * dpr, cv.width, 3 * dpr, Math.sin(i * 0.35) * (2 + i / 30), y + i, W, 3);
    }
    x.globalAlpha = 1;
    seg('#6ff6ff', 1.5, [0, y], [W, y]);
  };
  const ridge = (base: number, amp: number, c: string, k: number, fill: string) => {
    const p: number[][] = [[-20, base]];
    for (let i = 0; i <= 12; i++)
      p.push([(i * W) / 12, base - amp * (i % 2 ? 0.45 + h(i, k) * 0.55 : h(i, k + 1) * 0.3)]);
    p.push([W + 20, base]);
    glow(c, 2, poly(p), fill);
    for (let i = 1; i < 12; i += 2) {
      const [a, b] = p[i + 1];
      seg(c, 0.7, [a, b], [a + W / 30, base]);
    }
  };
  const palm = (a: number, b: number, l: number, m: number) => {
    const t = [a + m * l * 0.12, b - l];
    glow('#14f1d9', 4, () => {
      x.moveTo(a, b);
      x.quadraticCurveTo(a - m * l * 0.08, b - l * 0.6, t[0], t[1]);
    });
    for (let i = 0; i < 7; i++) {
      const g = -3.4 + i * 0.6;
      const e = [t[0] + Math.cos(g) * l * 0.45, t[1] + Math.sin(g) * l * 0.25 + l * 0.1];
      glow('#ff2bd6', 2, () => {
        x.moveTo(t[0], t[1]);
        x.quadraticCurveTo((t[0] + e[0]) / 2, t[1] - l * 0.2, e[0], e[1]);
      });
    }
  };
  const sign = (txt: string, a: number, b: number, c: string, sz: number) => {
    x.save();
    x.font = `bold ${sz}px sans-serif`;
    x.textAlign = 'center';
    [...txt].forEach((ch, i) => {
      x.shadowColor = c;
      x.shadowBlur = 18;
      x.fillStyle = c;
      x.fillText(ch, a, b + i * sz * 1.15);
      x.fillText(ch, a, b + i * sz * 1.15);
    });
    x.restore();
    glow(c, 1.5, () => x.rect(a - sz * 0.75, b - sz * 1.1, sz * 1.5, txt.length * sz * 1.15 + sz * 0.4));
  };
  const soft = (a: number, b: number, r: number, c: string) => {
    const q = x.createRadialGradient(a, b, 0, a, b, r);
    q.addColorStop(0, c);
    q.addColorStop(1, c.slice(0, 7) + '00');
    dot(a, b, r, q);
  };
  const oval = (a: number, b: number, rx: number, ry: number, rot: number, c: string) => {
    x.fillStyle = c;
    x.beginPath();
    x.ellipse(a, b, rx, ry, rot, 0, TAU);
    x.fill();
  };
  const motes = (n: number, y0 = 0, y1 = H) => {
    for (let i = 0; i < n; i++) {
      const a = h(i, 81) * W;
      const b = y0 + h(i, 82) * (y1 - y0);
      const r = 2 + h(i, 83) * 9;
      soft(a, b, r, '#fff3b0cc');
      dot(a, b, r * 0.16, '#fff');
    }
  };
  const rays = (a: number, b: number) => {
    x.save();
    x.globalCompositeOperation = 'screen';
    for (let i = 0; i < 7; i++) {
      const e = (i - 3) * W * 0.2 + h(i, 84) * 40;
      x.fillStyle = lin(a, b, a + e, H, ['#fff6d855', '#fff6d800']);
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(a + e - 24, H);
      x.lineTo(a + e + 24, H);
      x.fill();
    }
    x.restore();
  };
  const cloud = (a: number, b: number, w: number, c: string) => {
    for (let i = 0; i < 22; i++)
      soft(a + (h(i, 85) - 0.5) * w * 1.6, b + (h(i, 86) - 0.5) * w * 0.35, w * (0.18 + h(i, 87) * 0.22), c);
  };
  const hill = (y: number, amp: number, c1: string, c2: string, k: number) => {
    x.fillStyle = lin(0, y - amp, 0, H, [c1, c2]);
    x.beginPath();
    x.moveTo(0, H);
    for (let a = 0; a <= W + 6; a += 6)
      x.lineTo(a, y + Math.sin((a / W) * 5 + k) * amp * 0.6 + Math.sin((a / W) * 11 + k * 2) * amp * 0.25);
    x.lineTo(W, H);
    x.fill();
  };
  const flower = (a: number, b: number, r: number, c: string) => {
    for (let i = 0; i < 6; i++) {
      const g = (i * TAU) / 6 + a;
      oval(a + Math.cos(g) * r * 0.6, b + Math.sin(g) * r * 0.6, r * 0.58, r * 0.3, g, c);
      oval(a + Math.cos(g) * r * 0.6, b + Math.sin(g) * r * 0.6, r * 0.3, r * 0.05, g, '#ffffff99');
    }
    dot(a, b, r * 0.28, '#ffe27a');
  };
  const meadow = (y0: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const b = y0 + (i / n) ** 1.2 * (H - y0);
      const k = 0.35 + (b - y0) / (H - y0);
      const a = h(i, 88) * W;
      x.strokeStyle = '#5f9c6e';
      x.lineWidth = 1.2 * k;
      x.beginPath();
      x.moveTo(a, b + 22 * k);
      x.quadraticCurveTo(a + 5, b + 10 * k, a, b);
      x.stroke();
      flower(a, b, 7 * k, ['#ffc4e1', '#d9c2ff', '#fff', '#bfe3ff'][i % 4]);
    }
  };
  const shroom = (a: number, b: number, r: number, c: string) => {
    soft(a, b - r, r * 2.4, '#ffd9a055');
    x.fillStyle = lin(a - r * 0.35, 0, a + r * 0.35, 0, ['#cdb7a6', '#fff8ec', '#bba293']);
    x.beginPath();
    x.moveTo(a - r * 0.24, b - r);
    x.quadraticCurveTo(a - r * 0.2, b - r * 0.4, a - r * 0.4, b);
    x.lineTo(a + r * 0.4, b);
    x.quadraticCurveTo(a + r * 0.2, b - r * 0.4, a + r * 0.24, b - r);
    x.fill();
    oval(a, b - r, r * 0.95, r * 0.2, 0, '#f1d3c4');
    x.fillStyle = lin(a - r, b - r * 2, a + r * 0.6, b - r, ['#ffe3ee', c, '#7a3b78']);
    x.beginPath();
    x.moveTo(a - r, b - r);
    x.bezierCurveTo(a - r * 0.9, b - r * 2.15, a + r * 0.9, b - r * 2.15, a + r, b - r);
    x.quadraticCurveTo(a, b - r * 0.82, a - r, b - r);
    x.fill();
    for (let i = 0; i < 8; i++)
      oval(a + (h(i, r | 0) - 0.5) * r * 1.2, b - r * 1.25 - h(i, 89) * r * 0.4, r * 0.09, r * 0.06, 0, '#fff9');
  };
  const fairy = (a: number, b: number, r: number, rot: number) =>
    at(a, b, rot, () => {
      soft(0, 0, r * 2.4, '#fff1c966');
      for (const m of [1, -1]) {
        for (const [u, v, w, e, g] of [
          [0.7, -0.45, 0.8, 0.46, -0.6],
          [0.52, 0.42, 0.52, 0.34, 0.65],
        ]) {
          x.fillStyle = lin(0, 0, m * r * u * 2, r * v * 2, ['#ffffffee', '#c9f1ffaa', '#f3b6ff88']);
          x.beginPath();
          x.ellipse(m * r * u, r * v, r * w, r * e, m * g, 0, TAU);
          x.fill();
          x.strokeStyle = '#fff';
          x.lineWidth = 0.8;
          x.stroke();
        }
      }
      oval(0, 0, r * 0.09, r * 0.6, 0, '#6d4a8c');
    });
  const pond = (y: number, cv: HTMLCanvasElement) => {
    x.fillStyle = '#4d5f9c';
    x.fillRect(0, y, W, H - y);
    for (let i = 0; i < H - y; i += 3) {
      const sy = y - i - 3;
      x.globalAlpha = Math.max(0.15, 0.75 - (i / (H - y)) * 0.6);
      if (sy > 0) x.drawImage(cv, 0, sy * dpr, cv.width, 3 * dpr, Math.sin(i * 0.3) * (1 + i / 40), y + i, W, 3);
    }
    x.globalAlpha = 1;
  };
  const leaf = (a: number, b: number, len: number, w: number, rot: number, c1: string, c2: string, vein = '#ffffff66') =>
    at(a, b, rot, () => {
      x.fillStyle = lin(0, -w, 0, w, [c1, c2]);
      x.beginPath();
      x.moveTo(0, 0);
      x.quadraticCurveTo(len * 0.4, -w * 1.4, len, 0);
      x.quadraticCurveTo(len * 0.4, w * 1.4, 0, 0);
      x.fill();
      x.strokeStyle = vein;
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(len * 0.92, 0);
      x.stroke();
    });
  const stem = (pts: number[][], w: number, c: string) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(pts[0][0], pts[0][1]);
    x.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    x.stroke();
  };
  const qp = (p: number[][], t: number) => [0, 1].map((i) => (1 - t) ** 2 * p[0][i] + 2 * t * (1 - t) * p[1][i] + t * t * p[2][i]);
  const branch = (p: number[][], n: number, len: number, c1: string, c2: string, bloom?: string | null) => {
    stem(p, 2, c2);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const [a, b] = qp(p, t);
      const [c, d] = qp(p, t - 0.04);
      const g = Math.atan2(b - d, a - c);
      for (const m of [-1, 1]) leaf(a, b, len * (1.15 - t * 0.5), len * 0.24, g + m * (0.8 + h(i, len | 0) * 0.4), c1, c2);
      if (bloom && i % 2) flower(a + (h(i, 110) - 0.5) * len, b + (h(i, 111) - 0.5) * len, len * 0.28, bloom);
    }
  };
  const fern = (a: number, b: number, l: number, g: number, c1: string, c2: string) => {
    const p = [
      [a, b],
      [a + Math.cos(g) * l * 0.6, b + Math.sin(g) * l * 0.8],
      [a + Math.cos(g) * l * 1.1, b + Math.sin(g) * l * 0.55],
    ];
    branch(p, 14, l * 0.17, c1, c2);
  };
  const vines = (c1: string, c2: string, bloom: string | null, n = 7) => {
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * W;
      const l = H * (0.1 + h(i, 114) * 0.2) * (Math.abs(i - (n - 1) / 2) / (n / 2) + 0.35);
      branch(
        [
          [a, -10],
          [a + (h(i, 115) - 0.5) * 80, l * 0.6],
          [a + (h(i, 116) - 0.5) * 50, l],
        ],
        10,
        17,
        c1,
        c2,
        bloom
      );
    }
  };
  const grass = (_y0: number, c1: string, c2: string) => {
    for (let a = 0; a < W; a += 7) {
      const t = 18 + h(a, 117) * 34;
      stem(
        [
          [a, H],
          [a, H - t * 0.6],
          [a + (h(a, 118) - 0.5) * 30, H - t],
        ],
        2,
        a % 2 ? c1 : c2
      );
    }
  };
  const finish = (tone: string) => {
    const q = x.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.75);
    q.addColorStop(0, '#0000');
    q.addColorStop(1, tone);
    x.fillStyle = q;
    x.fillRect(0, 0, W, H);
  };
  const pot = (a: number, b: number, w: number, c: string) => {
    oval(a, b + w * 0.85, w * 0.62, w * 0.09, 0, '#0002');
    x.fillStyle = lin(a - w / 2, 0, a + w / 2, 0, [c, '#f0c9a8', c, '#8a4f38']);
    x.beginPath();
    x.moveTo(a - w / 2, b);
    x.lineTo(a + w / 2, b);
    x.lineTo(a + w * 0.36, b + w * 0.85);
    x.lineTo(a - w * 0.36, b + w * 0.85);
    x.fill();
    x.fillRect(a - w * 0.56, b - w * 0.12, w * 1.12, w * 0.16);
  };
  const wall = (c1: string, c2: string) => {
    sky(c1, c2);
    x.fillStyle = lin(0, 0, W, H * 0.6, ['#fff6', '#fff0']);
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(W * 0.4, 0);
    x.lineTo(W, H * 0.75);
    x.lineTo(W, H);
    x.lineTo(W * 0.75, H);
    x.lineTo(0, H * 0.2);
    x.fill();
  };
  const monstera = (a: number, b: number, r: number, rot: number) =>
    at(a, b, rot, () => {
      x.fillStyle = lin(-r, -r, r, r, ['#7fa874', '#2f5a41', '#1f4030']);
      x.beginPath();
      x.moveTo(0, 0);
      for (const m of [1, -1]) {
        const pts: number[][] = [];
        for (let i = 0; i <= 40; i++) {
          const t = (i / 40) * Math.PI;
          const k = i % 8 === 4 && i > 6 && i < 36 ? 0.45 : 1;
          pts.push([Math.sin(t) * r * k * m, -r * 0.95 + Math.cos(t) * r * 1.05 * (k < 1 ? 0.9 : 1)]);
        }
        (m > 0 ? pts.reverse() : pts).forEach((p) => x.lineTo(p[0], p[1]));
      }
      x.fill();
      x.strokeStyle = '#cfe3b888';
      x.lineWidth = 1.4;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, -r * 1.85);
      x.stroke();
    });
  const puff = (a: number, b: number, w: number, c = '#ffffff') => {
    if (!puffs[c]) {
      const m = document.createElement('canvas');
      m.width = 480;
      m.height = 280;
      const q = m.getContext('2d')!;
      for (let i = 0; i < 28; i++) {
        const u = 110 + h(i, 160) * 260;
        const v = 180 - Math.sin(((u - 110) / 260) * Math.PI) * h(i, 161) * 90;
        const r = 32 + h(i, 162) * 44;
        const g = q.createRadialGradient(u, v - r * 0.3, 0, u, v, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.6, c + 'ee');
        g.addColorStop(1, c + '00');
        q.fillStyle = g;
        q.beginPath();
        q.arc(u, v, r, 0, TAU);
        q.fill();
      }
      puffs[c] = m;
    }
    x.drawImage(puffs[c], a - w / 2, b - w * 0.3, w, w * 0.6);
  };
  const drift = (i: number, t: number, sp: number, w: number) =>
    ((h(i, 163) * (W + w * 2) + t * sp * (0.5 + h(i, 164))) % (W + w * 2)) - w;

  return {
    lin,
    sky,
    dot,
    spark,
    heart,
    at,
    up,
    put,
    flow,
    glow,
    poly,
    seg,
    stars,
    moon,
    water,
    ridge,
    palm,
    sign,
    soft,
    oval,
    motes,
    rays,
    cloud,
    hill,
    flower,
    meadow,
    shroom,
    fairy,
    pond,
    leaf,
    stem,
    branch,
    fern,
    vines,
    grass,
    finish,
    pot,
    wall,
    monstera,
    puff,
    drift,
  };
}

const NEON_COLS = ['#ff2bd6', '#14f1d9', '#4d7cff', '#ffd23c', '#b45cff'];
const PASTEL_COLS = ['#ffc8dd', '#cdb4f6', '#bde0fe', '#fff1b8', '#c4f0d4', '#ffd6bb'];
const G_COLS: [string, string] = ['#8fae82', '#3f6247'];
const S_COLS: [string, string] = ['#b9c9b0', '#6d8a72'];

export const COLLECTION_SPECS: CubeEntrySpec[] = [
  // Category 0: Cube Duniya (25 themes)
  {
    rawLabel: '🦋 Titli',
    cols: '#2f9bff #66c2ff',
    mode: 'fly',
    size: 52,
    count: 16,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, L, both } = makeDrawPrimitives(g, base, tm);
      const k = 1 - 0.5 * Math.abs(s);
      both((m) => {
        E(0.34, m * 0.53 * k, 0.3, 0.43 * k, m * 0.55);
        E(-0.37, m * 0.44 * k, 0.27, 0.34 * k, -m * 0.6);
        E(0.4, m * 0.6 * k, 0.13, 0.2 * k, m * 0.55, '#a8dcff');
      });
      E(0, 0, 0.52, 0.09, 0, '#1c5fb8');
      L([[0.45, 0], [0.85, 0.2]], 0.08);
      L([[0.45, 0], [0.85, -0.2]], 0.08);
    },
  },
  {
    rawLabel: '🪼 Jellyfish',
    cols: '#e055d0 #a46bff #ff7ab8',
    mode: 'rise',
    size: 56,
    count: 12,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, L } = makeDrawPrimitives(g, base, tm);
      const w = 0.5 + s * 0.09;
      g.fillStyle = base;
      g.beginPath();
      g.moveTo(-w, 0);
      g.bezierCurveTo(-w, -0.95, w, -0.95, w, 0);
      g.quadraticCurveTo(0, 0.2, -w, 0);
      g.fill();
      E(-0.15, -0.4, 0.14, 0.1, -0.5, '#ffd6fa');
      const a = g.globalAlpha;
      g.globalAlpha = a * 0.55;
      for (let i = -2; i < 3; i++)
        L([[i * 0.18, 0.08], [i * 0.18 + s * 0.14, 0.6], [i * 0.18 - s * 0.14, 1.15], [i * 0.2, 1.7]], 0.1);
      g.globalAlpha = a;
    },
  },
  {
    rawLabel: '🎏 Koi',
    cols: '#ff7a30 #f5f0e8 #e83c4c #ffc83c',
    mode: 'fly',
    size: 56,
    count: 18,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, P, both } = makeDrawPrimitives(g, base, tm);
      const y = (a: number) => Math.sin(a * 3.2 + Math.asin(s)) * 0.13 * (1 - a);
      [
        [-0.55, 0.1],
        [-0.3, 0.17],
        [-0.05, 0.23],
        [0.22, 0.26],
        [0.48, 0.22],
        [0.68, 0.17],
      ].forEach(([a, r], i) => E(a, y(a), 0.21, r, 0, i === 2 ? '#f5f0e8' : i === 4 ? '#e83c4c' : null));
      P([[-0.65, y(-0.65)], [-1.05, y(-1) + 0.32], [-0.88, y(-0.9)], [-1.05, y(-1) - 0.32]]);
      both((m) => E(0.2, y(0.2) + m * 0.32, 0.09, 0.2, -m * 0.9, '#d9cfc2'));
      both((m) => E(0.72, y(0.72) + m * 0.1, 0.06, 0.06, 0, '#222'));
    },
  },
  {
    rawLabel: '🦀 Kekda',
    cols: '#ef4b55 #ff7060',
    mode: 'fly',
    size: 38,
    count: 20,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, P, L, legs, both, whiteSwap } = makeDrawPrimitives(g, base, tm);
      legs(s, 3, 0.9);
      E(-0.05, 0, 0.42, 0.56);
      both((m) => {
        L([[0.2, m * 0.35], [0.55, m * 0.7]], 0.2);
        E(0.72, m * 0.58, 0.28, 0.23, -m * 0.4);
        g.globalCompositeOperation = 'destination-out';
        P([[0.7, m * 0.56], [1.1, m * (0.36 + s * 0.08)], [1.1, m * (0.66 - s * 0.08)]]);
        g.globalCompositeOperation = 'source-over';
        E(0.45, m * 0.16, 0.09, 0.09, 0, whiteSwap);
      });
    },
  },
  {
    rawLabel: '🐸 Mendak',
    cols: '#45d63f #8ee35a',
    mode: 'fly',
    size: 44,
    count: 18,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, L, both } = makeDrawPrimitives(g, base, tm);
      E(-0.05, 0, 0.48, 0.36);
      E(0.4, 0, 0.3, 0.34);
      both((m) => {
        E(0.55, m * 0.27, 0.15, 0.15);
        E(0.58, m * 0.28, 0.07, 0.07, 0, '#f4ffd0');
        E(-0.3, m * 0.43, 0.34, 0.17, -m * 0.5, '#2f9a2c');
        L([[-0.35, m * 0.45], [-0.8 - s * 0.15, m * 0.7], [-0.95 - s * 0.2, m * 0.4]], 0.17);
        L([[0.2, m * 0.28], [0.3, m * 0.62], [0.55, m * 0.7]], 0.14);
      });
    },
  },
  {
    rawLabel: '🦢 Saaras',
    cols: '#f1f3f8 #c5ccda',
    mode: 'fly',
    size: 60,
    count: 13,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, P, L, both } = makeDrawPrimitives(g, base, tm);
      L([[-0.85, 0], [1, 0]], 0.11);
      E(0, 0, 0.3, 0.14);
      both((m) =>
        P([
          [0.2, 0],
          [-0.15 - s * 0.2, m * (0.95 - Math.abs(s) * 0.2)],
          [-0.35 - s * 0.2, m * (0.9 - Math.abs(s) * 0.2)],
          [-0.18, 0],
        ])
      );
      E(1, 0, 0.08, 0.08, 0, '#ff5a5a');
    },
  },
  {
    rawLabel: '✈️ Jahaaz',
    cols: '#e8ecf2 #a8b2c4',
    mode: 'fly',
    size: 58,
    count: 13,
    category: 'cubes',
    draw: (g, _s, base, tm) => {
      const { E, P, both } = makeDrawPrimitives(g, base, tm);
      E(0, 0, 0.9, 0.11);
      both((m) => {
        P([[0.2, 0], [-0.25, m * 0.9], [-0.42, m * 0.9], [-0.15, 0]]);
        P([[-0.6, 0], [-0.9, m * 0.35], [-0.95, 0]]);
      });
    },
  },
  {
    rawLabel: '🐦 Hummingbird',
    cols: '#2fe39a #22c7c7',
    mode: 'fly',
    size: 46,
    count: 16,
    category: 'cubes',
    draw: (g, s, base, tm) => makeDrawPrimitives(g, base, tm).bird(s, 0.98),
  },
  {
    rawLabel: '🕊️ Kabootar',
    cols: '#cfd6e6 #8d9ab5',
    mode: 'fly',
    size: 48,
    count: 16,
    category: 'cubes',
    draw: (g, s, base, tm) => makeDrawPrimitives(g, base, tm).bird(s * 0.7, 0.75),
  },
  {
    rawLabel: '🦇 Chamgadad',
    cols: '#9a6bff #6d55c9',
    mode: 'fly',
    size: 52,
    count: 16,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, P, both } = makeDrawPrimitives(g, base, tm);
      E(0, 0, 0.25, 0.14);
      both((m) =>
        P([
          [0.15, 0],
          [0.3, m * (0.6 - s * 0.2)],
          [-0.1, m * (1 - s * 0.3)],
          [-0.2, m * 0.55],
          [-0.4, m * 0.65],
          [-0.35, m * 0.25],
          [-0.55, m * 0.2],
          [-0.15, 0],
        ])
      );
      both((m) => P([[0.2, m * 0.12], [0.5, m * 0.15], [0.25, 0]]));
    },
  },
  {
    rawLabel: '🐉 Dragonfly',
    cols: '#5ef0ff #7dffb0',
    mode: 'fly',
    size: 46,
    count: 18,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, L, both } = makeDrawPrimitives(g, base, tm);
      L([[-1, 0], [0.4, 0]], 0.15);
      E(0.55, 0, 0.2, 0.2);
      E(0.3, 0, 0.2, 0.14);
      both((m) => {
        E(0.25, m * 0.52, 0.13, 0.52, m * (-0.15 + s * 0.18), '#d5fff0');
        E(-0.05, m * 0.47, 0.12, 0.46, m * (0.25 + s * 0.18));
      });
    },
  },
  {
    rawLabel: '🐢 Kachhua',
    cols: '#6fbf5a #b8a24a',
    mode: 'fly',
    size: 52,
    count: 12,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, both } = makeDrawPrimitives(g, base, tm);
      E(0, 0, 0.55, 0.45);
      E(0.7, 0, 0.2, 0.17);
      both((m) => {
        E(0.35, m * 0.52, 0.14, 0.32, -m * (0.7 + s * 0.4));
        E(-0.4, m * 0.45, 0.12, 0.25, m * (0.7 + s * 0.4));
      });
      E(0, 0, 0.34, 0.27, 0, '#3f7a3a');
    },
  },
  {
    rawLabel: '🐙 Octopus',
    cols: '#ff6f91 #ff9a5c',
    mode: 'rise',
    size: 60,
    count: 10,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, L, both, whiteSwap } = makeDrawPrimitives(g, base, tm);
      E(0, -0.35, 0.45, 0.5);
      for (let i = -3; i < 4; i++)
        L([[i * 0.1, 0], [i * 0.24, 0.4 + s * 0.1], [i * 0.3 + s * 0.15 * (i % 2 || 1), 0.85]], 0.11);
      both((m) => E(m * 0.18, -0.2, 0.09, 0.11, 0, whiteSwap));
    },
  },
  {
    rawLabel: '🦈 Shark',
    cols: '#8fb3cc #5f7f99',
    mode: 'fly',
    size: 72,
    count: 9,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { P, fish } = makeDrawPrimitives(g, base, tm);
      fish(s, 0.23);
      P([[0.5, -0.1], [0.98, 0], [0.5, 0.1]]);
    },
  },
  {
    rawLabel: '🐋 Whale',
    cols: '#4a7dff #6aa8e8',
    mode: 'fly',
    size: 100,
    count: 6,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, P, L, both } = makeDrawPrimitives(g, base, tm);
      E(0.15, 0, 0.7, 0.36);
      L([[-0.4, 0], [-0.75, s * 0.1]], 0.2);
      P([[-0.65, s * 0.1], [-0.98, 0.4 + s * 0.15], [-0.85, s * 0.1], [-0.98, -0.4 + s * 0.15]]);
      both((m) => E(0.15, m * 0.45, 0.12, 0.28, m * 0.8));
    },
  },
  {
    rawLabel: '🐝 Madhumakkhi',
    cols: '#ffd23c',
    mode: 'fly',
    size: 34,
    count: 24,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, L, both } = makeDrawPrimitives(g, base, tm);
      E(0, 0, 0.55, 0.35);
      E(0.6, 0, 0.22, 0.22);
      [-0.25, 0.12].forEach((a) => L([[a, -0.3], [a, 0.3]], 0.14, '#7a5a10'));
      both((m) => E(0.05, m * 0.55, 0.22, 0.4 - Math.abs(s) * 0.15, m * 0.5, '#dff4ff'));
    },
  },
  {
    rawLabel: '✨ Jugnu',
    cols: '#e9ff6a #ffe27a',
    mode: 'fly',
    size: 24,
    count: 40,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, both } = makeDrawPrimitives(g, base, tm);
      E(0, 0, 0.4 + Math.abs(s) * 0.3, 0.4 + Math.abs(s) * 0.3);
      both((m) => E(0.4, m * 0.6, 0.4, 0.18, m * 0.6, '#8a8f60'));
    },
  },
  {
    rawLabel: '🐞 Ladybug',
    cols: '#ff3b3b',
    mode: 'fly',
    size: 34,
    count: 22,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, L, legs } = makeDrawPrimitives(g, base, tm);
      legs(s, 3, 0.8);
      E(0, 0, 0.58, 0.5);
      E(0.6, 0, 0.22, 0.26, 0, '#777');
      [
        [-0.2, 0.22],
        [-0.2, -0.22],
        [0.2, 0.25],
        [0.2, -0.25],
      ].forEach((p) => E(p[0], p[1], 0.12, 0.12, 0, '#555'));
      L([[-0.5, 0], [0.5, 0]], 0.07, '#555');
    },
  },
  {
    rawLabel: '💖 Dil',
    cols: '#ff4f81 #ff8fb1',
    mode: 'rise',
    size: 34,
    count: 26,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E, P, both } = makeDrawPrimitives(g, base, tm);
      const k = 1 + s * 0.12;
      both((m) => E(m * 0.3 * k, -0.2, 0.36 * k, 0.36 * k));
      P([[-0.63 * k, -0.05], [0, 0.8 * k], [0.63 * k, -0.05], [0, -0.2]]);
    },
  },
  {
    rawLabel: '🌸 Sakura',
    cols: '#ffb7d0 #ffd9e6',
    mode: 'fall',
    size: 28,
    count: 36,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { E } = makeDrawPrimitives(g, base, tm);
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5 + s * 0.3;
        E(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.4, 0.24, a);
      }
      E(0, 0, 0.17, 0.17, 0, '#ffd23c');
    },
  },
  {
    rawLabel: '🍁 Patjhad',
    cols: '#ff8a2a #d9432f #d9a520',
    mode: 'fall',
    size: 34,
    count: 28,
    category: 'cubes',
    draw: (g, _s, base, tm) => {
      const { P } = makeDrawPrimitives(g, base, tm);
      P([[0, -0.9], [0.25, -0.3], [0.85, -0.45], [0.55, 0.15], [0.8, 0.4], [0.15, 0.4], [0, 0.95], [-0.15, 0.4], [-0.8, 0.4], [-0.55, 0.15], [-0.85, -0.45], [-0.25, -0.3]]);
    },
  },
  {
    rawLabel: '❄️ Barf',
    cols: '#e6f4ff #a9d4ff',
    mode: 'fall',
    size: 26,
    count: 34,
    category: 'cubes',
    draw: (g, s, base, tm) => {
      const { L } = makeDrawPrimitives(g, base, tm);
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + s * 0.2;
        L([[0, 0], [Math.cos(a) * 0.9, Math.sin(a) * 0.9]], 0.14);
      }
    },
  },
  { rawLabel: '🟩 Matrix', cols: '#37ff6b', mode: 'matrix', size: 0, count: 0, category: 'cubes' },
  { rawLabel: '🌌 Warp', cols: '#ffffff', mode: 'warp', size: 0, count: 0, category: 'cubes' },
  { rawLabel: '🌈 Aurora', cols: '#44ffcc', mode: 'aurora', size: 0, count: 0, category: 'cubes' },

  // Category 1: Y2K (9 themes)
  {
    rawLabel: '🪩 Liquid Chrome',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, flow, put } = makeSceneHelpers(x, W, H, dpr);
      sky('#0b0d1c', '#3b3f6b', '#b9a7d9');
      const blob = (k: number) => (q: CanvasRenderingContext2D) => {
        q.beginPath();
        for (let i = 0; i <= 50; i++) {
          const a = (i * TAU) / 50;
          const r = 0.74 + Math.sin(a * 2 + k) * 0.13 + Math.sin(a * 3 + k * 2) * 0.11;
          q.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
      };
      for (let i = 0; i < 9; i++) {
        const r = 34 + h(i) * Math.min(W, H) * 0.12;
        flow(i, t, r, () => {
          const w = 1 + Math.sin(t / 60 + i) * 0.07;
          x.scale(w, 2 - w);
          put(getChromeSprite('b' + (i % 4), blob((i % 4) * 1.7)), r);
        });
      }
    },
  },
  {
    rawLabel: '⭐ Chrome Stars',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, flow, put } = makeSceneHelpers(x, W, H, dpr);
      sky('#05061a', '#27307a', '#c7a6ff');
      for (let i = 0; i < 12; i++) {
        const r = 22 + h(i) * 44;
        flow(i, t, r, () =>
          put(
            i % 3
              ? getChromeSprite('s4', pStar, undefined, dStar(4))
              : getChromeSprite('s5', pStar5, [255, 215, 245], dStar(5)),
            r
          )
        );
      }
    },
  },
  {
    rawLabel: '🌐 Cyber Grid',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, dot, lin } = makeSceneHelpers(x, W, H, dpr);
      const m = H * 0.58;
      sky('#12003d', '#7b1fa2', '#ff7ac8');
      const r = Math.min(W, H) * 0.2;
      dot(W / 2, m - r * 0.7, r, lin(0, m - r * 1.7, 0, m + r * 0.3, ['#fff', '#8ff3ff', '#6a4dff', '#ffd1f3']));
      x.strokeStyle = '#ffffffaa';
      x.lineWidth = 1;
      for (let i = 0; i < 7; i++) {
        x.beginPath();
        x.ellipse(W / 2, m - r * 0.7, Math.abs(Math.cos(t / 90 + (i * TAU) / 14)) * r, r, 0, 0, TAU);
        x.stroke();
      }
      x.fillStyle = lin(0, m, 0, H, ['#2a0066', '#05001a']);
      x.fillRect(0, m, W, H - m);
      x.fillStyle = lin(0, m - 30, 0, m + 50, ['#ff7ac800', '#ffd1f3cc', '#ff7ac800']);
      x.fillRect(0, m - 30, W, 80);
      x.strokeStyle = '#4ff6ff';
      for (let i = -14; i <= 14; i++) {
        x.beginPath();
        x.moveTo(W / 2 + i * 12, m);
        x.lineTo(W / 2 + (i * W) / 5, H);
        x.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const k = ((i + t / 40) % 12) / 12;
        const y = m + k * k * (H - m);
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(W, y);
        x.stroke();
      }
    },
  },
  {
    rawLabel: '🫧 Aqua Bubbles',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, dot, up } = makeSceneHelpers(x, W, H, dpr);
      sky('#0a7cff', '#6fd8ff', '#e9fff6');
      for (let i = 0; i < 20; i++) {
        const r = 12 + h(i) ** 2 * 56;
        const a = h(i, 4) * W + Math.sin(t / 50 + i) * 20;
        const b = up(i, t, 0.6);
        const q = x.createRadialGradient(a - r * 0.3, b - r * 0.3, 0, a, b, r);
        q.addColorStop(0, '#ffffff22');
        q.addColorStop(0.75, '#7fe3ff33');
        q.addColorStop(1, '#ffffffdd');
        dot(a, b, r, q);
        x.strokeStyle = '#ffffffaa';
        x.lineWidth = Math.max(1.5, r * 0.06);
        x.beginPath();
        x.arc(a, b, r * 0.76, 0.35, 1.35);
        x.stroke();
        dot(a + r * 0.4, b + r * 0.38, r * 0.07, '#fff');
        x.fillStyle = '#ffffffcc';
        x.beginPath();
        x.ellipse(a - r * 0.35, b - r * 0.45, r * 0.34, r * 0.18, -0.6, 0, TAU);
        x.fill();
      }
    },
  },
  {
    rawLabel: '🌈 Holo Waves',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, lin } = makeSceneHelpers(x, W, H, dpr);
      sky('#ffd6f6', '#c9f4ff');
      for (let j = 0; j < 9; j++) {
        const y = (j * H) / 8;
        x.beginPath();
        x.moveTo(0, H);
        for (let a = 0; a <= W + 8; a += 8)
          x.lineTo(a, y + Math.sin(a / 140 + t / 50 + j) * 44 + Math.sin(a / 60 - t / 70 + j * 2) * 18);
        x.lineTo(W, H);
        const c = j * 47 + t / 3;
        x.fillStyle = lin(0, y - 60, W, y + 160, [
          `hsl(${c} 100% 80%)`,
          '#ffffff',
          `hsl(${c + 90} 100% 76%)`,
          `hsl(${c + 180} 90% 82%)`,
        ]);
        x.fill();
        x.strokeStyle = '#ffffffdd';
        x.lineWidth = 2;
        x.stroke();
      }
    },
  },
  {
    rawLabel: '💗 Pink Checker',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { at, put } = makeSceneHelpers(x, W, H, dpr);
      const k = 56;
      const o = (t * 0.4) % (k * 2);
      x.fillStyle = '#ffd3ec';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#ff77c3';
      for (let a = -2; a < W / k + 2; a++)
        for (let b = -2; b < H / k + 2; b++) if ((a + b) & 1) x.fillRect(a * k + o - k * 2, b * k + o - k * 2, k, k);
      for (let i = 0; i < 10; i++) {
        const r = 24 + h(i) * 28;
        at(h(i, 4) * W, h(i, 8) * H + Math.sin(t / 60 + i) * 14, Math.sin(t / 80 + i) * 0.3, () =>
          put(
            i % 3
              ? getChromeSprite('hp', pHeart, [255, 130, 205], dHeart)
              : getChromeSprite('hs', pHeart, undefined, dHeart),
            r
          )
        );
      }
    },
  },
  {
    rawLabel: '🦋 Butterfly Dream',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, flow, put } = makeSceneHelpers(x, W, H, dpr);
      sky('#1c0746', '#7c4bd6', '#f6b7e6');
      for (let i = 0; i < 8; i++) {
        const r = 34 + h(i) * 38;
        flow(i, t, r, () => {
          const f = 0.64 + 0.36 * Math.sin(t / 13 + i * 2.3);
          const sp =
            i % 2
              ? getChromeSprite('f1', pFly, undefined, dWing(190))
              : getChromeSprite('f2', pFly, [225, 205, 255], dWing(285));
          const Rw = r * 1.45;
          const w = sp.width;
          for (const m of [-1, 1]) {
            x.save();
            x.transform(f, -m * 0.4 * (1 - f), 0, 1, 0, 0);
            x.drawImage(sp, m < 0 ? 0 : w / 2, 0, w / 2, w, m < 0 ? -Rw : 0, -Rw, Rw, Rw * 2);
            x.restore();
          }
          put(getChromeSprite('bd', pBody, [205, 200, 235], dBody), r);
        });
      }
    },
  },
  {
    rawLabel: '💿 CD Holo',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, at, up, dot } = makeSceneHelpers(x, W, H, dpr);
      sky('#c9d2e6', '#f7f9ff', '#8d98b8');
      for (let i = 0; i < 9; i++) {
        const r = 36 + h(i) * 50;
        at(h(i, 4) * W, up(i, t, 0.35, 110), 0, () => {
          x.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(t / 70 + i)));
          let q: string | CanvasGradient = '#cfd6ea';
          if (typeof x.createConicGradient === 'function') {
            q = x.createConicGradient(t / 40 + i, 0, 0);
            ['#e8ecf8', '#ff8ad8', '#fff59a', '#7af0ff', '#e8ecf8', '#a98bff', '#8dffb0', '#e8ecf8'].forEach(
              (c, j) => (q as CanvasGradient).addColorStop(j / 7, c)
            );
          }
          dot(0, 0, r, q);
          x.lineWidth = 0.6;
          x.strokeStyle = '#ffffff77';
          for (let k = 0.36; k < 0.97; k += 0.08) {
            x.beginPath();
            x.arc(0, 0, r * k, 0, TAU);
            x.stroke();
          }
          x.lineWidth = 2;
          x.strokeStyle = '#fff';
          x.beginPath();
          x.arc(0, 0, r - 1, 0, TAU);
          x.stroke();
          dot(0, 0, r * 0.28, '#ffffffaa');
          dot(0, 0, r * 0.13, '#8d98b8');
        });
      }
    },
  },
  {
    rawLabel: '🖥️ Retro Popups',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'y2k',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, lin, at, heart } = makeSceneHelpers(x, W, H, dpr);
      sky('#007f86', '#35c3c0');
      const names = ['love.exe', 'new message ♡', 'dreams.jpg', 'mixtape.mp3', 'loading...', 'you_got_mail'];
      const w = Math.min(200, W * 0.52);
      names.forEach((s, i) => {
        const a = h(i, 4) * Math.max(20, W - w);
        const b = Math.max(12, 30 + (i * Math.max(80, H - 150)) / 6 + Math.sin(t / 45 + i) * 8);
        x.fillStyle = '#0005';
        x.fillRect(a + 5, b + 5, w, 92);
        x.fillStyle = '#d6d3ce';
        x.fillRect(a, b, w, 92);
        x.fillStyle = lin(a, 0, a + w, 0, ['#10108a', '#ff5fc4']);
        x.fillRect(a + 3, b + 3, w - 6, 20);
        x.fillStyle = '#fff';
        x.font = 'bold 11px Tahoma,sans-serif';
        x.fillText(s, a + 8, b + 17);
        x.fillRect(a + 8, b + 30, w - 16, 54);
        if (i % 2) {
          x.fillStyle = '#10108a';
          for (let k = 0; k < ((t / 12 + i) % 10); k++)
            x.fillRect(a + 14 + (k * (w - 32)) / 10, b + 50, (w - 32) / 10 - 2, 14);
        } else {
          at(a + w / 2, b + 57, 0, () => {
            heart(15 + Math.sin(t / 10) * 2);
            x.fillStyle = '#ff3fa4';
            x.fill();
          });
        }
      });
    },
  },

  // Category 2: Neon (6 still scenery themes)
  {
    rawLabel: '🌃 Neon City',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'neon',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, stars, moon, seg, water } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.7;
      sky('#060318', '#2a0b57', '#a5237f');
      stars(120, H * 0.4);
      moon(W * 0.76, H * 0.17, Math.min(W, H) * 0.08, '#ff8ae0');
      for (let L = 0; L < 2; L++) {
        for (let a = -10, i = 0; a < W; i++) {
          const w = 34 + h(i, 20 + L) * 46;
          const topY = y - (L ? 0.08 : 0.2) * H - h(i, 22 + L) * H * (L ? 0.28 : 0.3);
          x.fillStyle = L ? '#0b0724' : '#1c1150';
          x.fillRect(a, topY, w, y - topY);
          for (let u = a + 6; u < a + w - 8; u += 9)
            for (let v = topY + 8; v < y - 6; v += 12)
              if (h(u, v) > (L ? 0.68 : 0.8)) {
                x.fillStyle = NEON_COLS[(i + L) % 5] + (L ? '' : '88');
                x.fillRect(u, v, 4, 6);
              }
          if (L) {
            seg(NEON_COLS[i % 5], 1.5, [a, y], [a, topY], [a + w, topY], [a + w, y]);
            if (i % 3 === 0) seg(NEON_COLS[i % 5], 1, [a + w / 2, topY], [a + w / 2, topY - 24]);
          }
          a += w + 4;
        }
      }
      water(y, x.canvas);
    },
  },
  {
    rawLabel: '🌅 Synthwave',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'neon',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, stars, dot, lin, ridge, seg, palm } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.62;
      const r = Math.min(W * 0.34, H * 0.2);
      sky('#0d0230', '#4b0f73', '#ff4f8b');
      stars(80, H * 0.3);
      x.save();
      x.shadowColor = '#ff7a30';
      x.shadowBlur = 50;
      dot(W / 2, y - r * 0.7, r, lin(0, y - r * 1.7, 0, y + r * 0.3, ['#fff36b', '#ff7a30', '#ff2bd6']));
      x.restore();
      for (let i = 0; i < 7; i++) {
        x.fillStyle = '#5a1272';
        x.fillRect(W / 2 - r, y - r * 0.75 + i * r * 0.13, r * 2, 1 + i);
      }
      ridge(y, H * 0.13, '#b45cff', 31, '#12052ecc');
      x.fillStyle = '#0a0220';
      x.fillRect(0, y, W, H - y);
      for (let i = -12; i <= 12; i++) seg('#ff2bd6', 1, [W / 2 + i * 18, y], [W / 2 + (i * W) / 4, H]);
      for (let i = 0; i < 11; i++) {
        const k = (i / 11) ** 2;
        seg('#14f1d9', 1, [0, y + k * (H - y)], [W, y + k * (H - y)]);
      }
      palm(W * 0.1, H * 0.84, H * 0.32, 1);
      palm(W * 0.9, H * 0.84, H * 0.26, -1);
    },
  },
  {
    rawLabel: '🏮 Rain Alley',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'neon',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, seg, sign, glow, water } = makeSceneHelpers(x, W, H, dpr);
      const cx = W / 2;
      const cy = H * 0.48;
      sky('#05020f', '#1b0b3a', '#05020f');
      for (let i = 7; i >= 0; i--) {
        const k = 0.12 + ((7 - i) / 7) ** 1.6 * 0.88;
        const l = cx - W * 0.55 * k;
        const r = cx + W * 0.55 * k;
        const top = cy - H * 0.55 * k;
        const b = cy + H * 0.34 * k;
        for (const [a, m] of [
          [l, -1],
          [r, 1],
        ]) {
          x.fillStyle = i % 2 ? '#120a2c' : '#1a0f3d';
          x.fillRect(m < 0 ? a - W * 0.14 * k : a, top, W * 0.14 * k, b - top);
          seg(NEON_COLS[(i + (m > 0 ? 2 : 0)) % 5], 1 + 2 * k, [a, top], [a, b]);
          for (let j = 0; j < 4; j++)
            seg(
              NEON_COLS[(i + j) % 5],
              1,
              [a, top + (b - top) * (0.2 + j * 0.18)],
              [a + m * W * 0.1 * k, top + (b - top) * (0.18 + j * 0.18)]
            );
        }
      }
      sign('RAMEN', W * 0.17, H * 0.2, '#ff2bd6', Math.min(26, W * 0.065));
      sign('CHAI', W * 0.83, H * 0.26, '#14f1d9', Math.min(26, W * 0.065));
      glow('#ffd23c', 2, () => x.rect(cx - 24, cy - 18, 48, H * 0.34 * 0.12 + 18), '#ffd23c44');
      water(cy + H * 0.2, x.canvas);
      for (let i = 0; i < 180; i++) {
        const a = h(i, 41) * W;
        const b = h(i, 42) * H;
        x.strokeStyle = '#bfe4ff3a';
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(a, b);
        x.lineTo(a - 4, b + 16);
        x.stroke();
      }
    },
  },
  {
    rawLabel: '🏔️ Moon Lake',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'neon',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, stars, moon, ridge, seg, water } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.62;
      sky('#030a24', '#0c2f63', '#3a1d6e');
      stars(180, y);
      moon(W * 0.5, H * 0.2, Math.min(W, H) * 0.12, '#7fe9ff');
      ridge(y, H * 0.3, '#4d7cff', 51, '#0a1440');
      ridge(y, H * 0.19, '#14f1d9', 55, '#071030');
      for (let i = 0; i < 30; i++) {
        const a = i % 2 ? h(i, 57) * W * 0.3 : W - h(i, 57) * W * 0.3;
        const tp = 20 + h(i, 58) * 40;
        for (let j = 0; j < 3; j++)
          seg('#2dffa0', 1, [a - tp * 0.28 + j * 3, y - j * tp * 0.26], [a, y - tp * 0.5 - j * tp * 0.25], [a + tp * 0.28 - j * 3, y - j * tp * 0.26]);
      }
      water(y, x.canvas);
    },
  },
  {
    rawLabel: '⛩️ Torii Gate',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'neon',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, stars, moon, ridge, glow, seg, water } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.66;
      const c = W / 2;
      const s = Math.min(W * 0.36, H * 0.24);
      sky('#12021f', '#4a0a45', '#d83a6b');
      stars(80, H * 0.3);
      moon(c, y - s * 1.15, s * 0.75, '#ffb0c8');
      ridge(y, H * 0.1, '#b45cff', 61, '#1a0428');
      for (const [w, tp] of [
        [1.25, 1.55],
        [1.02, 1.22],
      ])
        glow('#ff3b5c', 7, () => {
          x.moveTo(c - s * w, y - s * tp - s * 0.08);
          x.quadraticCurveTo(c, y - s * tp + s * 0.07, c + s * w, y - s * tp - s * 0.08);
        });
      for (const m of [-1, 1]) seg('#ff3b5c', 8, [c + m * s * 0.68, y], [c + m * s * 0.6, y - s * 1.5]);
      for (const m of [-1, 1]) {
        seg('#ffd23c', 2, [c + m * s * 1.05, y - s * 1.2], [c + m * s * 1.05, y - s]);
        glow('#ffd23c', 2, () => x.ellipse(c + m * s * 1.05, y - s * 0.85, s * 0.1, s * 0.15, 0, 0, TAU), '#ff7a3088');
      }
      water(y, x.canvas);
      for (let i = 0; i < 80; i++) {
        x.fillStyle = '#ff9ecb';
        x.beginPath();
        x.ellipse(h(i, 63) * W, h(i, 64) * H, 4, 2, h(i, 65) * 6, 0, TAU);
        x.fill();
      }
    },
  },
  {
    rawLabel: '🛣️ Night Drive',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'neon',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, stars, ridge, glow, seg } = makeSceneHelpers(x, W, H, dpr);
      const c = W / 2;
      const y = H * 0.52;
      sky('#02030f', '#101a4d', '#6a2a8c');
      stars(130, y);
      ridge(y, H * 0.12, '#4d7cff', 71, '#080b26');
      x.fillStyle = '#060616';
      x.fillRect(0, y, W, H - y);
      (
        [
          ['#ffffff', -0.62],
          ['#ffffff', -0.38],
          ['#ff2b4f', 0.38],
          ['#ff2b4f', 0.62],
          ['#14f1d9', -1.05],
          ['#ff2bd6', 1.05],
        ] as [string, number][]
      ).forEach(([col, k]) =>
        glow(col, 3, () => {
          x.moveTo(c + k * 8, y);
          x.bezierCurveTo(c + W * 0.28, y + H * 0.1, c - W * 0.3 + k * W * 0.3, y + H * 0.25, c + k * W * 0.8, H);
        })
      );
      for (let i = 1; i < 7; i++) {
        const k = (i / 7) ** 2;
        const b = y + k * (H - y);
        for (const m of [-1, 1]) {
          const a = c + m * (30 + k * W * 0.75);
          seg('#ffd23c', 1 + k * 3, [a, b], [a, b - 20 - k * H * 0.28], [a - m * (8 + k * 40), b - 20 - k * H * 0.28]);
        }
      }
    },
  },

  // Category 3: Fairycore (6 themes)
  {
    rawLabel: '🍄 Mushroom Glade',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'fairycore',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, rays, cloud, hill, shroom, meadow, motes, vines, fern, soft, stem, oval, finish } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.72;
      sky('#1d2149', '#4d5b8f', '#b9a8d6');
      rays(W * 0.7, -20);
      for (let i = 0; i < 12; i++) {
        x.fillStyle = i % 2 ? '#2a2a55aa' : '#3d3f6e88';
        x.fillRect(h(i, 90) * W, 0, 6 + h(i, 91) * 16, y);
      }
      cloud(W / 2, y - 30, W * 0.5, '#d9ccff22');
      hill(y, 30, '#5d8a7c', '#1c3340', 1);
      shroom(W * 0.2, H * 0.86, Math.min(W * 0.16, 84), '#ff7fae');
      shroom(W * 0.4, H * 0.89, Math.min(W * 0.08, 40), '#c58bff');
      shroom(W * 0.82, H * 0.83, Math.min(W * 0.13, 68), '#9fa8ff');
      meadow(H * 0.84, 55);
      vines('#a9d9b4', '#3d6b5c', '#ffd1ea');
      for (const m of [0, 1]) for (let i = 0; i < 4; i++) fern(m * W, H - i * 26, W * 0.26, m ? -2.2 - i * 0.25 : -0.95 + i * 0.25, '#8fd0a8', '#2c5a4c');
      for (let i = 0; i < 12; i++) {
        const a = h(i, 119) * W;
        const b = H * 0.9 + h(i, 120) * H * 0.09;
        const r = 5 + h(i, 121) * 7;
        soft(a, b - r, r * 3, '#9ff6ff77');
        stem([[a, b], [a, b - r * 0.5], [a, b - r]], r * 0.35, '#e8fbff');
        oval(a, b - r, r, r * 0.6, 0, '#b8f3ff');
      }
      motes(55, H * 0.2);
      finish('#1a0c3a66');
    },
  },
  {
    rawLabel: '🌙 Moon Swing',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'fairycore',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, spark, soft, flower, cloud, vines, motes, finish } = makeSceneHelpers(x, W, H, dpr);
      const c = W * 0.52;
      const y = H * 0.4;
      const r = Math.min(W * 0.32, H * 0.2);
      sky('#171447', '#6a55a8', '#f4b8d4');
      for (let i = 0; i < 95; i++) spark(h(i, 92) * W, h(i, 93) * H * 0.7, h(i, 94) * 3.8, '#fff');
      soft(c, y, r * 2.4, '#fff0c877');
      const m = document.createElement('canvas');
      m.width = m.height = Math.max(40, Math.round(r * 2.2 * dpr));
      const q = m.getContext('2d')!;
      q.scale(dpr, dpr);
      const k = q.createLinearGradient(0, 0, r * 2, r * 2);
      k.addColorStop(0, '#fffdf0');
      k.addColorStop(1, '#ffd5a8');
      q.fillStyle = k;
      q.beginPath();
      q.arc(r * 1.1, r * 1.1, r, 0, TAU);
      q.fill();
      q.globalCompositeOperation = 'destination-out';
      q.beginPath();
      q.arc(r * 1.55, r * 0.8, r * 0.9, 0, TAU);
      q.fill();
      x.drawImage(m, c - r * 1.1, y - r * 1.1, r * 2.2, r * 2.2);
      x.strokeStyle = '#fff9';
      x.lineWidth = 1;
      for (const a of [0, r * 0.5]) {
        x.beginPath();
        x.moveTo(c + a, y - r * 0.6 + a * 0.3);
        x.lineTo(c + a, y + r * 1.35);
        x.stroke();
        for (let i = 0; i < 6; i++) flower(c + a, y + i * r * 0.22, 4, '#ffc4e1');
      }
      x.fillStyle = '#fff';
      x.fillRect(c - 6, y + r * 1.35, r * 0.5 + 12, 5);
      cloud(W * 0.2, H * 0.75, W * 0.3, '#ffd9ee55');
      cloud(W * 0.8, H * 0.82, W * 0.35, '#e5d2ff66');
      vines('#d9c8ff', '#6f5a99', '#ffc4e1', 6);
      motes(30);
      finish('#1a0c3a55');
    },
  },
  {
    rawLabel: '🪷 Lotus Pond',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'fairycore',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, soft, cloud, hill, pond, oval, vines, grass, motes, finish } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.55;
      sky('#8fa6e0', '#e9c4ec', '#ffe3cf');
      soft(W * 0.5, y - H * 0.2, H * 0.22, '#fff7d8ff');
      cloud(W * 0.2, H * 0.2, W * 0.25, '#ffffff55');
      hill(y - 50, 45, '#a9a6d8', '#8894c4', 2);
      hill(y - 18, 28, '#7fae9f', '#5c8c8c', 4);
      pond(y, x.canvas);
      for (let i = 0; i < 9; i++) {
        const a = h(i, 95) * W;
        const b = y + 40 + (i / 9) * (H - y - 60);
        const k = 0.5 + i / 9;
        oval(a, b, 32 * k, 9 * k, 0, '#4f9a7a');
        oval(a, b - 2 * k, 26 * k, 7 * k, 0, '#78bd91');
        if (i % 2 === 0) {
          soft(a, b - 14 * k, 36 * k, '#ffc4e177');
          for (const g of [-1.2, 1.2, -0.65, 0.65, 0])
            oval(a + Math.sin(g) * 14 * k, b - 5 * k - Math.cos(g) * 11 * k, 6 * k, 16 * k, g, g ? '#ff9fcb' : '#ffd6ea');
        }
      }
      vines('#cfe8b8', '#6e9a78', null, 8);
      grass(H, '#4c8a70', '#7fb593');
      motes(40, H * 0.3);
      finish('#1a0c3a44');
    },
  },
  {
    rawLabel: '🏰 Cloud Castle',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'fairycore',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, soft, lin, spark, oval, cloud, motes, finish } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.58;
      const u = Math.min(W, H * 0.6) / 10;
      sky('#7d8fe0', '#cbb3ee', '#ffd9d0');
      for (let i = 0; i < 7; i++) {
        x.strokeStyle = ['#ff9fb2', '#ffc48f', '#fff09a', '#b6efb0', '#a6dcff', '#b9b6ff', '#e0b0ff'][i] + '99';
        x.lineWidth = 7;
        x.beginPath();
        x.arc(W / 2, y, Math.min(W * 0.46, H * 0.34) - i * 7, Math.PI, TAU);
        x.stroke();
      }
      soft(W / 2, y - u * 3, u * 5, '#fff6e0aa');
      for (const [a, tp, w] of [
        [-2.2, 3, 1],
        [2.2, 3.4, 1],
        [-1.1, 4.2, 1.1],
        [1.1, 3.8, 1],
        [0, 5.4, 1.4],
      ]) {
        const c = W / 2 + a * u;
        const ww = w * u * 0.9;
        const top = y - tp * u;
        x.fillStyle = lin(c - ww / 2, 0, c + ww / 2, 0, ['#fff9f4', '#e9d3ee', '#b9a0d0']);
        x.fillRect(c - ww / 2, top, ww, y - top);
        x.fillStyle = lin(c - ww, 0, c + ww, 0, ['#ffc4dc', '#e272ae']);
        x.beginPath();
        x.moveTo(c - ww * 0.7, top);
        x.quadraticCurveTo(c, top - u * 0.5, c, top - u * 1.7);
        x.quadraticCurveTo(c, top - u * 0.5, c + ww * 0.7, top);
        x.fill();
        spark(c, top - u * 1.75, 7, '#fff2a8');
        for (let j = 0; j < 2; j++) oval(c, top + u * (0.6 + j * 0.9), u * 0.12, u * 0.22, 0, '#8a5a9e');
      }
      cloud(W / 2, y + u * 0.5, W * 0.4, '#ffffffaa');
      cloud(W * 0.1, H * 0.76, W * 0.32, '#ffe1f0aa');
      cloud(W * 0.9, H * 0.82, W * 0.38, '#e6dcffbb');
      motes(25);
      finish('#1a0c3a44');
    },
  },
  {
    rawLabel: '🦋 Butterfly Meadow',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'fairycore',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, rays, soft, hill, meadow, fairy, vines, flower, grass, motes, finish } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.6;
      sky('#a9c6f5', '#f1d3ef', '#fff0d6');
      rays(W * 0.2, -20);
      for (let i = 0; i < 25; i++) soft(h(i, 96) * W, h(i, 97) * y, 12 + h(i, 98) * 32, '#ffffff44');
      hill(y, 40, '#b7d8ae', '#6ea27f', 3);
      hill(y + H * 0.1, 30, '#93c494', '#3f7461', 5);
      meadow(y + 30, 140);
      (
        [
          [0.25, 0.3, 28, -0.3],
          [0.74, 0.22, 20, 0.35],
          [0.62, 0.48, 34, 0.15],
          [0.18, 0.55, 16, 0.4],
          [0.86, 0.6, 22, -0.2],
        ] as [number, number, number, number][]
      ).forEach(([a, b, r, g]) => fairy(W * a, H * b, r, g));
      vines('#cfe8b8', '#5d8f6c', '#ffd9ee');
      for (let i = 0; i < 40; i++)
        flower(h(i, 133) * W, H * 0.84 + h(i, 134) * H * 0.16, 5 + h(i, 135) * 8, ['#ffc4e1', '#d9c2ff', '#fff', '#ffd6a8'][i % 4]);
      grass(H, '#3f7461', '#79ad80');
      motes(40);
      finish('#1a0c3a33');
    },
  },
  {
    rawLabel: '🔮 Crystal Portal',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'fairycore',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, dot, soft, lin, hill, flower, at, meadow, rays, vines, oval, fern, motes, finish } = makeSceneHelpers(x, W, H, dpr);
      const c = W / 2;
      const y = H * 0.68;
      const r = Math.min(W * 0.34, H * 0.24);
      sky('#120f38', '#3a2f75', '#8a6fb8');
      for (let i = 0; i < 100; i++) dot(h(i, 99) * W, h(i, 100) * y, h(i, 101) * 1.4, '#fff');
      soft(c, y - r * 1.1, r * 2, '#bff6ffaa');
      x.fillStyle = lin(0, y - r * 2, 0, y, ['#fff', '#c9f1ff', '#e7c4ff']);
      x.beginPath();
      x.moveTo(c - r * 0.72, y);
      x.lineTo(c - r * 0.72, y - r * 1.1);
      x.arc(c, y - r * 1.1, r * 0.72, Math.PI, TAU);
      x.lineTo(c + r * 0.72, y);
      x.fill();
      hill(y, 22, '#4a4585', '#171338', 2);
      for (let i = 0; i < 42; i++) {
        const g = Math.PI * (i / 41);
        const a = c - Math.cos(g) * r * 0.82;
        const b = y - r * 1.1 - Math.sin(g) * r * 0.82;
        flower(a + (h(i, 102) - 0.5) * 14, b + (h(i, 103) - 0.5) * 14, 5 + h(i, 104) * 5, i % 3 ? '#d9c2ff' : '#ffc4e1');
      }
      for (const m of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const a = c + m * (r * 0.8 + i * r * 0.14);
          const tp = r * (0.75 - i * 0.11);
          const w = tp * 0.2;
          soft(a, y - tp / 2, tp * 0.7, '#a8e8ff55');
          at(a, y + i * 8, m * i * 0.12, () => {
            x.fillStyle = lin(-w, 0, w, 0, ['#f4fdff', '#9fdcff', '#a779e0']);
            x.beginPath();
            [[-w, 0], [-w, -tp * 0.75], [0, -tp], [w, -tp * 0.75], [w, 0]].forEach((p) => x.lineTo(p[0], p[1]));
            x.fill();
          });
        }
      rays(W / 2, H * 0.2);
      vines('#b7a8ff', '#43397e', '#d9b8ff', 8);
      for (let i = 0; i < 7; i++) {
        const k = i / 6;
        oval(W / 2 + Math.sin(i * 1.4) * 24 * k, H * 0.71 + k * k * H * 0.26, 16 + k * 36, 5 + k * 10, 0, '#b9aee0');
      }
      for (const m of [0, 1]) for (let i = 0; i < 3; i++) fern(m * W, H - i * 30, W * 0.25, m ? -2.3 - i * 0.25 : -0.85 + i * 0.25, '#8f86d8', '#2a2358');
      meadow(y + 30, 45);
      motes(50);
      finish('#1a0c3a66');
    },
  },

  // Category 4: Botanical (6 themes)
  {
    rawLabel: '🌿 Monstera Wall',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'botanical',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { wall, stem, monstera, pot, finish } = makeSceneHelpers(x, W, H, dpr);
      wall('#efe6d6', '#d9c7ad');
      const y = H * 0.8;
      const w = Math.min(W * 0.34, 150);
      const c = W / 2;
      x.fillStyle = '#a8815f';
      x.fillRect(0, y + w * 0.85, W, H);
      for (const [u, v, r, g] of [
        [-0.9, 0.5, 0.55, -1],
        [0.9, 0.55, 0.55, 1],
        [-0.55, 1.35, 0.65, -0.45],
        [0.6, 1.25, 0.62, 0.5],
        [0, 1.7, 0.7, 0.05],
        [-0.2, 0.7, 0.45, -0.15],
      ]) {
        const a = c + u * w;
        const b = y - v * w;
        stem([[c, y], [c, b + r * w * 0.5], [a, b]], 4, '#4f7a52');
        monstera(a, b, r * w, g);
      }
      pot(c, y, w, '#c9774f');
      finish('#2a1a0a44');
    },
  },
  {
    rawLabel: '🌸 Pressed Flowers',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'botanical',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, branch, flower, at, finish } = makeSceneHelpers(x, W, H, dpr);
      sky('#f7f0e1', '#ecdfc6');
      for (let i = 0; i < 12; i++) {
        const a = W * (0.17 + (i % 3) * 0.33) + (h(i, 140) - 0.5) * 30;
        const b = H * (0.2 + ((i / 3) | 0) * 0.22);
        const tp = Math.min(H * 0.17, 130);
        const p = [[a, b + tp * 0.6], [a + (h(i, 141) - 0.5) * 50, b], [a + (h(i, 142) - 0.5) * 30, b - tp * 0.4]];
        const cols = i % 2 ? G_COLS : S_COLS;
        branch(p, 5, tp * 0.17, cols[0], cols[1]);
        const [u, v] = p[2];
        flower(u, v, tp * 0.15, ['#d98a8a', '#c8a2c8', '#e8b45c', '#8fa6c8'][i % 4]);
        at(a, b + tp * 0.5, h(i, 143) - 0.5, () => {
          x.fillStyle = '#e6d3a8cc';
          x.fillRect(-16, -5, 32, 10);
        });
      }
      finish('#2a1a0a33');
    },
  },
  {
    rawLabel: '🪴 Plant Shelf',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'botanical',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { wall, leaf, branch, stem, pot, lin, finish } = makeSceneHelpers(x, W, H, dpr);
      wall('#dfe5d8', '#c3cfbd');
      const w = Math.min(W * 0.2, 80);
      for (let j = 0; j < 3; j++) {
        const y = H * (0.3 + j * 0.27);
        for (let i = 0; i < 3; i++) {
          const a = W * (0.2 + i * 0.3);
          const k = (i + j) % 3;
          if (k === 0)
            for (let l = 0; l < 9; l++) leaf(a, y - w * 0.8, w * (1 + h(l, i) * 0.6), w * 0.1, -Math.PI / 2 + (l - 4) * 0.22, '#9dbb7a', '#3f6b45', '#e8e2a0aa');
          else if (k === 1)
            for (let l = 0; l < 5; l++) branch([[a, y - w * 0.7], [a + (l - 2) * w * 0.6, y - w * 1.5], [a + (l - 2) * w * 0.45, y + w * (h(l, j) * 0.6 - 0.2)]], 7, w * 0.2, G_COLS[0], G_COLS[1]);
          else
            for (let l = 0; l < 7; l++) {
              const g = -Math.PI / 2 + (l - 3) * 0.42;
              stem([[a, y - w * 0.7], [a, y - w], [a + Math.cos(g) * w * 0.6, y - w * 0.8 + Math.sin(g) * w * 0.8]], 2, '#4f7a52');
              leaf(a + Math.cos(g) * w * 0.6, y - w * 0.8 + Math.sin(g) * w * 0.8, w * 0.6, w * 0.24, g, S_COLS[0], S_COLS[1]);
            }
          pot(a, y - w * 0.77, w, ['#c9774f', '#e9dcc3', '#7d8f86'][(i + j * 2) % 3]);
        }
        x.fillStyle = lin(0, y, 0, y + 16, ['#c59a6d', '#7d5a3c']);
        x.fillRect(W * 0.03, y, W * 0.94, 14);
      }
      finish('#2a1a0a33');
    },
  },
  {
    rawLabel: '🕊️ Eucalyptus Arch',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'botanical',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, lin, branch, finish } = makeSceneHelpers(x, W, H, dpr);
      sky('#f6e9df', '#e7cfc0');
      const c = W / 2;
      const r = Math.min(W * 0.4, H * 0.3);
      const y = H * 0.5;
      x.fillStyle = lin(0, y - r, 0, H, ['#fbf5ec', '#e9d5c4']);
      x.beginPath();
      x.moveTo(c - r, H * 0.86);
      x.lineTo(c - r, y);
      x.arc(c, y, r, Math.PI, TAU);
      x.lineTo(c + r, H * 0.86);
      x.fill();
      x.fillStyle = '#cfae95';
      x.fillRect(0, H * 0.86, W, H);
      for (const m of [-1, 1]) {
        branch([[c + m * r * 1.05, H * 0.88], [c + m * r * 1.25, y], [c + m * r * 0.75, y - r * 0.7]], 16, 24, S_COLS[0], S_COLS[1], '#fff4e8');
        branch([[c + m * r * 0.75, y - r * 0.7], [c + m * r * 0.45, y - r * 1.1], [c, y - r * 1.02]], 10, 22, S_COLS[0], S_COLS[1], '#f2b8a8');
        for (let i = 0; i < 4; i++)
          branch([[c + m * r * 1.1, H * 0.88], [c + m * r * (0.9 + i * 0.1), H * 0.8], [c + m * r * (0.4 + i * 0.25), H * (0.74 + i * 0.05)]], 8, 18, G_COLS[0], G_COLS[1], i % 2 ? '#f2b8a8' : null);
      }
      finish('#2a1a0a33');
    },
  },
  {
    rawLabel: '💜 Lavender Dusk',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'botanical',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, soft, hill, stem, oval, finish } = makeSceneHelpers(x, W, H, dpr);
      const y = H * 0.52;
      sky('#8d86b8', '#e7b7c0', '#fbe3bd');
      soft(W * 0.7, y - 20, H * 0.2, '#fff3c8ff');
      hill(y, 35, '#9a8fb5', '#6d6492', 2);
      hill(y + 30, 22, '#7d8f78', '#3d5040', 4);
      for (let i = 0; i < 200; i++) {
        const k = (i / 200) ** 1.5;
        const a = h(i, 144) * W;
        const b = y + 60 + k * (H - y - 40);
        const tp = 20 + k * 65;
        const e = a + (h(i, 145) - 0.5) * 20;
        stem([[a, b + tp], [a, b + tp * 0.5], [e, b]], 1 + k, '#5f7a52');
        for (let j = 0; j < 8; j++)
          for (const m of [-1, 1]) oval(e + m * (2 + k * 3), b + j * (2 + k * 4), 2 + k * 3, 1.5 + k * 2, m * 0.7, j % 2 ? '#8a6cc0' : '#b79ae0');
      }
      finish('#2a1a0a33');
    },
  },
  {
    rawLabel: '🌙 Night Jasmine',
    cols: '#fff',
    mode: 'neon',
    size: 0,
    count: 0,
    category: 'botanical',
    sceneDraw: (x, W, H, _t, dpr) => {
      const { sky, soft, branch, flower, finish } = makeSceneHelpers(x, W, H, dpr);
      sky('#0c1a17', '#17342b', '#0b1512');
      soft(W * 0.5, H * 0.4, H * 0.35, '#dfeccf33');
      for (const m of [0, 1])
        for (let i = 0; i < 6; i++) {
          const y = H * (0.05 + i * 0.18);
          branch([[m * W, y], [W * (m ? 0.65 : 0.35), y + (i % 2 ? 90 : -50)], [W * (m ? 0.55 : 0.45) + (h(i, 146 + m) - 0.5) * W * 0.5, y + H * 0.12]], 12, 26, '#5f8f6a', '#1f4a36', '#fffaf0');
        }
      for (let i = 0; i < 60; i++) flower(h(i, 148) * W, h(i, 149) * H, 3 + h(i, 150) * 6, '#fffaf0');
      finish('#0b151255');
    },
  },

  // Category 5: Cotton Pastel (6 live slow scenes)
  {
    rawLabel: '☁️ Cotton Clouds',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'pastel',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, puff, drift } = makeSceneHelpers(x, W, H, dpr);
      sky('#a9d4ff', '#d9c8ff', '#ffd9e8');
      for (let i = 0; i < 12; i++) {
        const w = 130 + h(i, 165) * 200;
        puff(drift(i, t, 0.25, w), (H * (i + 0.5)) / 12 + Math.sin(t / 110 + i) * 9, w, ['#ffffff', '#ffd6e8', '#e6dbff'][i % 3]);
      }
    },
  },
  {
    rawLabel: '🎈 Pastel Balloons',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'pastel',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, puff, drift, up, oval } = makeSceneHelpers(x, W, H, dpr);
      sky('#ffe3ee', '#e5dcff', '#cfeeff');
      for (let i = 0; i < 5; i++) puff(drift(i, t, 0.15, 200), H * (0.12 + i * 0.2), 200);
      for (let i = 0; i < 12; i++) {
        const r = 20 + h(i, 166) * 22;
        const a = h(i, 167) * W + Math.sin(t / 80 + i) * 18;
        const b = up(i, t, 0.45, 110);
        const c = PASTEL_COLS[i % 6];
        x.strokeStyle = '#8a7a9a88';
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(a, b + r * 1.2);
        x.quadraticCurveTo(a + Math.sin(t / 35 + i) * 14, b + r * 2.2, a, b + r * 3.2);
        x.stroke();
        oval(a, b, r, r * 1.22, 0, c);
        oval(a, b + r * 1.25, r * 0.14, r * 0.1, 0, c);
        oval(a - r * 0.38, b - r * 0.45, r * 0.2, r * 0.36, 0.6, '#ffffffaa');
      }
    },
  },
  {
    rawLabel: '🍭 Candy Hills',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'pastel',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, soft, puff, drift, hill } = makeSceneHelpers(x, W, H, dpr);
      sky('#bfe3ff', '#ffe0ef', '#fff3cf');
      soft(W * 0.78, H * 0.18, 90 + Math.sin(t / 90) * 6, '#fff6c8ff');
      for (let i = 0; i < 5; i++) puff(drift(i, t, 0.2, 180), H * (0.1 + h(i, 168) * 0.25), 180);
      hill(H * 0.62, 40, '#d8c8fa', '#c3b0ee', 1);
      hill(H * 0.72, 32, '#bfeccf', '#9fd8bb', 3);
      for (let i = 0; i < 6; i++) {
        const a = (W * (i + 0.5)) / 6;
        const b = H * (0.73 + h(i, 169) * 0.08);
        const w = 55 + h(i, 170) * 35;
        const sw = Math.sin(t / 60 + i) * 4;
        x.fillStyle = '#fff7ee';
        x.fillRect(a - 3, b - w * 0.7, 6, w * 0.75);
        puff(a + sw, b - w * 0.85, w * 1.5, i % 2 ? '#ffc1dc' : '#cdb4f6');
      }
      hill(H * 0.86, 26, '#ffcfe0', '#f5a9c8', 5);
    },
  },
  {
    rawLabel: '💗 Soft Hearts',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'pastel',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, flow, heart, lin, oval } = makeSceneHelpers(x, W, H, dpr);
      sky('#ffd6e7', '#f3d9ff', '#fff0e0');
      for (let i = 0; i < 18; i++) {
        const r = 14 + h(i, 171) * 30;
        flow(i, t, r, () => {
          const k = 1 + Math.sin(t / 30 + i) * 0.05;
          x.scale(k, k);
          heart(r);
          x.fillStyle = lin(-r, -r, r, r, ['#ffffff', PASTEL_COLS[i % 2], i % 2 ? '#b79ae8' : '#ff9fc2']);
          x.fill();
          oval(-r * 0.45, -r * 0.45, r * 0.22, r * 0.12, -0.6, '#ffffffcc');
        });
      }
    },
  },
  {
    rawLabel: '🌼 Daisy Breeze',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'pastel',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, puff, drift, hill, flower, at, oval } = makeSceneHelpers(x, W, H, dpr);
      sky('#cfeaff', '#fdf1d6');
      for (let i = 0; i < 4; i++) puff(drift(i, t, 0.2, 180), H * (0.08 + i * 0.09), 180);
      hill(H * 0.7, 30, '#cdeecb', '#8fcaa0', 2);
      for (let i = 0; i < 45; i++) {
        const k = i / 45;
        const a = h(i, 172) * W;
        const b = H * (0.68 + k * 0.34);
        const r = 7 + k * 12;
        const sw = Math.sin(t / 45 + a / 70) * (5 + k * 8);
        x.strokeStyle = '#6fae7f';
        x.lineWidth = 1 + k * 2;
        x.beginPath();
        x.moveTo(a, b + r * 4);
        x.quadraticCurveTo(a, b + r * 2, a + sw, b);
        x.stroke();
        flower(a + sw, b, r, i % 4 ? '#ffffff' : PASTEL_COLS[i % 3]);
      }
      for (let i = 0; i < 12; i++)
        at(drift(i, t, 0.9, 30), h(i, 173) * H * 0.8 + Math.sin(t / 40 + i) * 30, t / 50 + i, () => oval(0, 0, 8, 4, 0, '#ffffffdd'));
    },
  },
  {
    rawLabel: '🌊 Marshmallow Waves',
    cols: '#fff',
    mode: 'y2k',
    size: 0,
    count: 0,
    category: 'pastel',
    sceneDraw: (x, W, H, t, dpr) => {
      const { sky, soft, puff, drift, lin } = makeSceneHelpers(x, W, H, dpr);
      sky('#fff0f6', '#e9e0ff');
      soft(W / 2, H * 0.22, H * 0.2, '#ffe7c2ff');
      for (let i = 0; i < 3; i++) puff(drift(i, t, 0.15, 190), H * (0.14 + i * 0.1), 190);
      ['#ffd0e1', '#f3c1ee', '#d6c2fa', '#bcd2ff', '#bfeaf5', '#c8f2df'].forEach((c, j) => {
        const y = H * (0.38 + j * 0.105);
        x.fillStyle = lin(0, y - 30, 0, y + H * 0.2, ['#ffffff', c, c]);
        x.beginPath();
        x.moveTo(0, H);
        for (let a = 0; a <= W + 8; a += 8)
          x.lineTo(a, y + Math.sin(a / 90 + t / (70 + j * 8) + j * 2) * 20 + Math.sin(a / 41 - t / 95) * 6);
        x.lineTo(W, H);
        x.fill();
      });
    },
  },
];

function splitEmojiLabel(raw: string): { emoji: string; name: string } {
  const parts = raw.trim().split(' ');
  if (parts.length >= 2) {
    return { emoji: parts[0], name: parts.slice(1).join(' ') };
  }
  return { emoji: '🎨', name: raw };
}

export const ALL_CHAT_THEMES: ChatThemeDefinition[] = [
  ...DEFAULT_CHAT_THEMES,
  ...COLLECTION_SPECS.map((spec, idx) => {
    const { emoji, name } = splitEmojiLabel(spec.rawLabel);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return {
      id: `${spec.category}-${slug}`,
      name,
      emoji,
      category: spec.category,
      isAnimated: spec.mode !== 'neon',
      engineKind: 'collection' as const,
      collectionIndex: idx,
    };
  }),
];

export function getChatThemeById(themeId: string | null | undefined): ChatThemeDefinition {
  if (!themeId) return ALL_CHAT_THEMES[0];
  return ALL_CHAT_THEMES.find((t) => t.id === themeId) || ALL_CHAT_THEMES[0];
}

export function loadSavedChatThemeId(): string {
  try {
    const saved = localStorage.getItem(CHAT_THEME_STORAGE_KEY);
    if (saved && ALL_CHAT_THEMES.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return ALL_CHAT_THEMES[0].id;
}

export function saveChatThemeId(themeId: string): void {
  try {
    localStorage.setItem(CHAT_THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage errors
  }
}

// Adjust overly bright/pale colors when rendering Cube Duniya on Light Mode
function adaptColorForLightMode(hex: string): string {
  const map: Record<string, string> = {
    '#f1f3f8': '#475569',
    '#c5ccda': '#64748b',
    '#e8ecf2': '#334155',
    '#a8b2c4': '#475569',
    '#e6f4ff': '#0284c7',
    '#a9d4ff': '#0369a1',
    '#ffffff': '#3730a3',
    '#e9ff6a': '#65a30d',
    '#ffe27a': '#d97706',
    '#ffd23c': '#b45309',
    '#37ff6b': '#15803d',
    '#44ffcc': '#0f766e',
    '#5ef0ff': '#0284c7',
    '#7dffb0': '#059669',
    '#ffb7d0': '#db2777',
    '#ffd9e6': '#be185d',
  };
  return map[hex.toLowerCase()] || hex;
}

export interface CanvasRunner {
  updateSize: (w: number, h: number) => void;
  step: () => void;
  scatter: (cx: number, cy: number) => void;
}

export function createCollectionRunner(
  canvas: HTMLCanvasElement,
  specIndex: number,
  themeMode: 'dark' | 'light',
  options?: { isThumbnail?: boolean }
): CanvasRunner {
  const ctx = canvas.getContext('2d')!;
  const buf = document.createElement('canvas');
  const bg = buf.getContext('2d', { willReadFrequently: true })!;
  const spec = COLLECTION_SPECS[specIndex] || COLLECTION_SPECS[0];
  const isThumb = Boolean(options?.isThumbnail);

  let W = Math.max(100, canvas.width);
  let H = Math.max(100, canvas.height);
  let dpr = isThumb ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  let C = isThumb ? 4 : W < 600 ? 4.5 : 6;
  let t = isThumb ? 120 : 0;
  let painted = false;

  interface Creature {
    x: number;
    y: number;
    a: number;
    v: number;
    c: number;
    p: number;
    z: number;
    b: number;
  }
  interface WarpStar {
    a: number;
    r: number;
    v: number;
  }

  let creatures: Creature[] = [];
  let warpStars: WarpStar[] = [];
  let drops: number[] = [];
  let food: Array<{ x: number; y: number; l: number }> = [];

  const initEntities = () => {
    buf.width = Math.max(16, Math.ceil(W / C));
    buf.height = Math.max(16, Math.ceil(H / C));
    const colList = spec.cols.split(' ');
    const k = isThumb ? 0.55 : W < 600 ? 0.55 : 0.85;
    if (spec.mode === 'warp') {
      warpStars = Array.from({ length: isThumb ? 120 : 280 }, () => ({
        a: R(TAU),
        r: R(Math.max(W, H) * 0.55),
        v: R(1, 0.25),
      }));
    } else if (spec.count > 0) {
      const cnt = Math.max(3, Math.round(spec.count * k));
      creatures = Array.from({ length: cnt }, (_, idx) => ({
        x: isThumb ? ((idx + 0.5) / cnt) * W : R(W),
        y: isThumb ? (0.25 + (idx % 3) * 0.25) * H : R(H),
        a: R(TAU),
        v: R(1.2, 0.55),
        c: Math.floor(Math.random() * colList.length),
        p: R(6),
        z: R(1.15, 0.68),
        b: 0,
      }));
    }
    drops = Array.from({ length: Math.ceil(W / 14) }, (_, idx) =>
      isThumb ? (idx * 7) % Math.max(4, Math.floor(H / 16)) : R(H / 16, -20)
    );
    painted = false;
  };

  const updateSize = (nextW: number, nextH: number) => {
    W = Math.max(60, nextW);
    H = Math.max(60, nextH);
    dpr = isThumb ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    C = isThumb ? 4 : W < 600 ? 4.5 : 6;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    initEntities();
  };

  const renderCubes = () => {
    const w = buf.width;
    const d = bg.getImageData(0, 0, w, buf.height).data;
    ctx.font = `bold ${C}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const charInk = themeMode === 'light' ? '#ffffffaa' : '#0007';
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 70) continue;
      const a = (i / 4) % w;
      const y = (i / 4 / w) | 0;
      const hashVal = (a * 7 + y * 13) % 11;
      const k = 0.72 + hashVal * 0.035;
      ctx.globalAlpha = d[i + 3] / 255;
      ctx.fillStyle = `rgb(${(d[i] * k) | 0},${(d[i + 1] * k) | 0},${(d[i + 2] * k) | 0})`;
      ctx.fillRect(a * C, y * C, C - 1, C - 1);
      ctx.fillStyle = charInk;
      ctx.fillText(CH[(a * 5 + y * 3) % CH.length], a * C + C / 2, y * C + C / 2);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  };

  const applyThemeToneScrim = () => {
    // Harmonize Y2K / Neon / Fairycore / Botanical / Pastel with user's Light/Dark mode choice
    if (spec.mode === 'neon') {
      if (themeMode === 'dark' && (spec.category === 'botanical' || spec.rawLabel.includes('Meadow') || spec.rawLabel.includes('Castle') || spec.rawLabel.includes('Pond'))) {
        ctx.fillStyle = 'rgba(13, 8, 28, 0.34)';
        ctx.fillRect(0, 0, W, H);
      } else if (themeMode === 'light' && (spec.category === 'neon' || spec.rawLabel.includes('Jasmine') || spec.rawLabel.includes('Glade') || spec.rawLabel.includes('Swing') || spec.rawLabel.includes('Portal'))) {
        ctx.fillStyle = 'rgba(245, 240, 255, 0.24)';
        ctx.fillRect(0, 0, W, H);
      }
    } else if (spec.mode === 'y2k') {
      if (themeMode === 'dark' && (spec.category === 'pastel' || spec.rawLabel.includes('Checker') || spec.rawLabel.includes('CD Holo') || spec.rawLabel.includes('Holo Waves') || spec.rawLabel.includes('Bubbles'))) {
        ctx.fillStyle = 'rgba(14, 9, 32, 0.42)';
        ctx.fillRect(0, 0, W, H);
      } else if (themeMode === 'light' && (spec.rawLabel.includes('Liquid Chrome') || spec.rawLabel.includes('Chrome Stars') || spec.rawLabel.includes('Cyber Grid') || spec.rawLabel.includes('Butterfly Dream'))) {
        ctx.fillStyle = 'rgba(248, 245, 255, 0.28)';
        ctx.fillRect(0, 0, W, H);
      }
    }
  };

  const step = () => {
    t++;
    const rawCols = spec.cols.split(' ');
    const cols = themeMode === 'light' ? rawCols.map(adaptColorForLightMode) : rawCols;

    if (spec.mode === 'matrix') {
      if (isThumb) {
        ctx.fillStyle = themeMode === 'light' ? '#eefcf2' : '#07080b';
        ctx.fillRect(0, 0, W, H);
        ctx.font = '12px monospace';
        for (let i = 0; i < drops.length; i++) {
          for (let r = 0; r < 6; r++) {
            const yy = ((drops[i] + r * 2) % Math.max(4, Math.floor(H / 12))) * 12;
            ctx.fillStyle = r === 5 ? (themeMode === 'light' ? '#14532d' : '#dfffe5') : cols[0];
            ctx.fillText(CH[(i * 3 + r) % CH.length], i * 14, yy);
          }
        }
        return;
      }
      ctx.fillStyle = themeMode === 'light' ? 'rgba(243, 251, 245, 0.18)' : 'rgba(7, 8, 11, 0.14)';
      ctx.fillRect(0, 0, W, H);
      ctx.font = '14px monospace';
      drops.forEach((y, i) => {
        if (t % 2) return;
        ctx.fillStyle =
          Math.random() < 0.1
            ? themeMode === 'light'
              ? '#14532d'
              : '#dfffe5'
            : cols[0];
        ctx.fillText(CH[(Math.random() * CH.length) | 0], i * 14, y * 16);
        drops[i] = y * 16 > H && Math.random() < 0.03 ? 0 : y + 1;
      });
      return;
    }

    if (spec.mode === 'neon') {
      if (!painted && spec.sceneDraw) {
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        spec.sceneDraw(ctx, W, H, t, dpr, themeMode);
        ctx.restore();
        applyThemeToneScrim();
        painted = true;
      }
      return;
    }

    if (spec.mode === 'y2k') {
      if (spec.sceneDraw) {
        ctx.save();
        spec.sceneDraw(ctx, W, H, isThumb ? 120 : performance.now() / 16.67, dpr, themeMode);
        ctx.restore();
        applyThemeToneScrim();
      }
      return;
    }

    // Cube Duniya background base (Dark vs Light)
    if (themeMode === 'light') {
      ctx.fillStyle = '#f2ecfc';
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = '#07080b';
      ctx.fillRect(0, 0, W, H);
    }

    if (spec.mode === 'warp') {
      ctx.fillStyle = cols[0];
      warpStars.forEach((s) => {
        s.r += s.v * (1 + s.r / 60);
        if (s.r > Math.hypot(W, H) / 2) s.r = R(30);
        ctx.font = `${6 + s.r / 40}px monospace`;
        ctx.fillText(
          s.r > 260 ? '*' : s.r > 110 ? '+' : '.',
          W / 2 + Math.cos(s.a) * s.r,
          H / 2 + Math.sin(s.a) * s.r
        );
      });
      return;
    }

    if (spec.mode === 'aurora') {
      ctx.font = isThumb ? '11px monospace' : '15px monospace';
      const stepX = isThumb ? 10 : 13;
      for (let b = 0; b < 3; b++) {
        for (let a = 0; a < W; a += stepX) {
          const y =
            H * (0.25 + b * 0.22) +
            Math.sin(a / 150 + t / 70 + b * 2) * (isThumb ? 22 : 60) +
            Math.sin(a / 67 - t / 45) * (isThumb ? 10 : 25);
          for (let j = 0; j < (isThumb ? 6 : 10); j++) {
            const lightness = themeMode === 'light' ? '40%' : '60%';
            ctx.fillStyle = `hsl(${150 + b * 60 + a / 12} 88% ${lightness} / ${0.85 - j * 0.085})`;
            ctx.fillText('|:!'[(j + b) % 3], a, y + j * (isThumb ? 10 : 14));
          }
        }
      }
      return;
    }

    // Standard animated creatures (Cube Duniya)
    food.forEach((f) => {
      f.y += 0.25;
      f.l--;
      ctx.fillStyle = '#e0a860';
      ctx.font = '16px monospace';
      ctx.fillText('•', f.x, f.y);
    });
    food = food.filter((f) => f.l > 0);

    bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.clearRect(0, 0, buf.width, buf.height);

    const drawFn = spec.draw;
    if (drawFn) {
      creatures.forEach((o) => {
        o.p += 0.025;
        o.b *= 0.95;
        let rot = 0;
        const sp = o.v + o.b;
        if (spec.mode === 'fly') {
          o.a += Math.sin(o.p * 2 + o.z * 9) * 0.015;
          o.x += Math.cos(o.a) * sp;
          o.y += Math.sin(o.a) * sp;
          rot = o.a;
        } else {
          const dir = spec.mode === 'rise' ? -1 : spec.mode === 'fall' ? 1 : 0;
          o.x += Math.sin(o.p * 2) * 0.5 + Math.cos(o.a) * (o.b + (dir ? 0 : o.v));
          o.y += dir * o.v * 0.7 + Math.sin(o.a) * o.b + (dir ? 0 : Math.sin(o.p * 3) * 0.6);
          rot = spec.mode === 'fall' ? o.p : Math.sin(o.p) * 0.12;
          if (spec.rawLabel.includes('Jelly')) {
            rot += 0.5;
            o.x += o.v * 0.38;
          }
        }
        const m = spec.size * o.z * (isThumb ? 0.62 : 1);
        o.x = ((o.x + m + W + 2 * m) % (W + 2 * m)) - m;
        o.y = ((o.y + m + H + 2 * m) % (H + 2 * m)) - m;
        const r = (m * (W < 600 ? 0.95 : 1.25)) / C;
        bg.save();
        bg.translate(o.x / C, o.y / C);
        bg.rotate(rot);
        bg.scale(r, r);
        bg.globalAlpha = Math.min(1, 0.25 + o.z * 0.75);
        const col = cols[o.c % cols.length];
        drawFn(bg, Math.sin(o.p * 6 + o.z * 9), col, themeMode);
        bg.restore();
      });
      renderCubes();
    }
  };

  const scatter = (cx: number, cy: number) => {
    if (spec.mode === 'y2k' || spec.mode === 'neon') return;
    if (spec.rawLabel.includes('Koi')) {
      for (let i = 0; i < 5; i++) food.push({ x: cx + R(30, -30), y: cy + R(30, -30), l: 500 });
      return;
    }
    creatures.forEach((o) => {
      const d = Math.hypot(o.x - cx, o.y - cy);
      if (d < 240) {
        o.a = Math.atan2(o.y - cy, o.x - cx);
        o.b = 9 * (1 - d / 280);
      }
    });
  };

  updateSize(canvas.width || 300, canvas.height || 200);

  return { updateSize, step, scatter };
}

const thumbnailCache = new Map<string, string>();

export function getCachedThemeThumbnailDataUrl(
  theme: ChatThemeDefinition,
  mode: 'dark' | 'light'
): string | undefined {
  return thumbnailCache.get(`${theme.id}:${mode}`);
}

export function getThemePreviewGradientCss(
  theme: ChatThemeDefinition,
  mode: 'dark' | 'light'
): string {
  if (theme.engineKind === 'silk') {
    return mode === 'dark'
      ? 'linear-gradient(135deg, #22153d 0%, #2b1b4f 52%, #140b26 100%)'
      : 'linear-gradient(135deg, #ede6fc 0%, #e4daf9 52%, #d7c7f5 100%)';
  }
  if (theme.engineKind === 'preset' && theme.presetConfig) {
    const cols =
      mode === 'dark'
        ? theme.presetConfig.darkGradient
        : theme.presetConfig.lightGradient;
    return `linear-gradient(135deg, ${cols[0]} 0%, ${cols[1]} 52%, ${cols[2]} 100%)`;
  }
  const spec =
    typeof theme.collectionIndex === 'number'
      ? COLLECTION_SPECS[theme.collectionIndex]
      : undefined;
  const firstCol = spec?.cols?.split(/\s+/)[0] || '#7C3AED';
  const secondCol = spec?.cols?.split(/\s+/)[1] || firstCol;
  if (mode === 'dark') {
    return `linear-gradient(135deg, #170d2e 0%, ${firstCol}55 60%, ${secondCol}33 100%)`;
  }
  return `linear-gradient(135deg, #f3ecff 0%, ${firstCol}33 58%, ${secondCol}26 100%)`;
}

export function renderThemeThumbnailDataUrl(
  theme: ChatThemeDefinition,
  mode: 'dark' | 'light'
): string {
  const key = `${theme.id}:${mode}`;
  const existing = thumbnailCache.get(key);
  if (existing) return existing;

  const width = 208;
  const height = 130;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  if (theme.engineKind === 'silk') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    if (mode === 'dark') {
      grad.addColorStop(0, '#22153d');
      grad.addColorStop(0.5, '#2b1b4f');
      grad.addColorStop(1, '#140b26');
    } else {
      grad.addColorStop(0, '#ede6fc');
      grad.addColorStop(0.5, '#e4daf9');
      grad.addColorStop(1, '#d7c7f5');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = mode === 'dark' ? 'rgba(168,85,247,0.18)' : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(60, 44, 104, 38, -0.35, 0, TAU);
    ctx.fill();
  } else if (theme.engineKind === 'preset' && theme.presetConfig) {
    const cols = mode === 'dark' ? theme.presetConfig.darkGradient : theme.presetConfig.lightGradient;
    const accent = mode === 'dark' ? theme.presetConfig.accentDark : theme.presetConfig.accentLight;
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, cols[0]);
    grad.addColorStop(0.5, cols[1]);
    grad.addColorStop(1, cols[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    const rad = ctx.createRadialGradient(148, 40, 5, 148, 40, 96);
    rad.addColorStop(0, accent + '55');
    rad.addColorStop(1, accent + '00');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
    if (theme.presetConfig.stars) {
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = mode === 'dark' ? '#ffffffbb' : accent + '88';
        ctx.beginPath();
        ctx.arc(h(i, 1) * width, h(i, 2) * height, 0.7 + h(i, 3) * 1.3, 0, TAU);
        ctx.fill();
      }
    }
  } else if (theme.engineKind === 'collection' && typeof theme.collectionIndex === 'number') {
    const runner = createCollectionRunner(canvas, theme.collectionIndex, mode, {
      isThumbnail: true,
    });
    runner.updateSize(width, height);
    runner.step();
    if (COLLECTION_SPECS[theme.collectionIndex]?.mode !== 'neon') {
      runner.step();
    }
  }

  let dataUrl = canvas.toDataURL('image/webp', 0.86);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/png');
  }
  thumbnailCache.set(key, dataUrl);
  return dataUrl;
}

export interface ChatThemeComposerPalette {
  isDarkSurface: boolean;
  accentHex: string;
  accentStrongHex: string;
  surfaceBg: string;
  surfaceDragBg: string;
  surfaceBorder: string;
  subStripBg: string;
  subStripBorder: string;
  primaryText: string;
  secondaryText: string;
  placeholderColor: string;
  iconColor: string;
  iconHoverBg: string;
  accentBg: string;
  accentBgHover: string;
  accentSoftBg: string;
  accentText: string;
  buttonOnAccentText: string;
  mentionTextColor: string;
  mentionBg: string;
  pinAccentHex: string;
  headerGlassBg: string;
  headerBorderColor: string;
  composerShadow: string;
  // Liquid-glass bubble & chat element tokens
  ownBubbleBg: string;
  ownBubbleBorder: string;
  ownBubbleText: string;
  ownBubbleShadow: string;
  peerBubbleBg: string;
  peerBubbleBorder: string;
  peerBubbleText: string;
  peerBubbleShadow: string;
  replyQuoteBg: string;
  replyQuoteBorder: string;
  replyQuoteHoverBg: string;
  replyQuoteTitle: string;
  replyQuoteSnippet: string;
  metaNameText: string;
  metaMutedText: string;
  actionButtonText: string;
  actionButtonHoverBg: string;
  actionButtonActiveBg: string;
  reactionCountText: string;
  reactionActiveText: string;
  glassMenuBg: string;
  glassMenuBorder: string;
  dayDividerLine: string;
  dayDividerText: string;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function parseHexColor(hex: string): RgbColor | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : { r, g, b };
  }
  return null;
}

function rgbaStr(c: RgbColor, alpha: number): string {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${alpha})`;
}

function mixRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

function relativeLuminance(c: RgbColor): number {
  const toLin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(c.r) + 0.7152 * toLin(c.g) + 0.0722 * toLin(c.b);
}

function darkenForLightContrast(c: RgbColor): RgbColor {
  // Ensure text/icon accent is rich and legible on frosted light surfaces
  return relativeLuminance(c) > 0.34 ? mixRgb(c, { r: 22, g: 12, b: 44 }, 0.42) : c;
}

function brightenForDarkContrast(c: RgbColor): RgbColor {
  // Ensure accent text/highlight pops cleanly on dark glass surfaces
  return relativeLuminance(c) < 0.22 ? mixRgb(c, { r: 255, g: 255, b: 255 }, 0.48) : c;
}

const COLLECTION_THEME_ACCENTS: Record<
  string,
  { darkAccent: string; lightAccent: string; sceneBrightness?: 'dark' | 'light'; tintBase?: string }
> = {
  // Cube Duniya
  'cubes-warp': { darkAccent: '#a78bfa', lightAccent: '#6d28d9' },
  'cubes-aurora': { darkAccent: '#44ffcc', lightAccent: '#0d9488' },
  'cubes-matrix': { darkAccent: '#37ff6b', lightAccent: '#15803d' },
  // Y2K
  'y2k-liquid-chrome': { darkAccent: '#b9a7d9', lightAccent: '#6366f1', sceneBrightness: 'dark', tintBase: '#1b1d3a' },
  'y2k-chrome-stars': { darkAccent: '#c7a6ff', lightAccent: '#6366f1', sceneBrightness: 'dark', tintBase: '#141942' },
  'y2k-cyber-grid': { darkAccent: '#4ff6ff', lightAccent: '#db2777', sceneBrightness: 'dark', tintBase: '#27054f' },
  'y2k-aqua-bubbles': { darkAccent: '#38bdf8', lightAccent: '#0284c7', sceneBrightness: 'light', tintBase: '#0a7cff' },
  'y2k-holo-waves': { darkAccent: '#f472b6', lightAccent: '#a855f7', sceneBrightness: 'light', tintBase: '#e879f9' },
  'y2k-pink-checker': { darkAccent: '#ff77c3', lightAccent: '#db2777', sceneBrightness: 'light', tintBase: '#ff77c3' },
  'y2k-butterfly-dream': { darkAccent: '#f6b7e6', lightAccent: '#9333ea', sceneBrightness: 'dark', tintBase: '#311063' },
  'y2k-cd-holo': { darkAccent: '#a98bff', lightAccent: '#4f46e5', sceneBrightness: 'light', tintBase: '#93c5fd' },
  'y2k-retro-popups': { darkAccent: '#35c3c0', lightAccent: '#0f766e', sceneBrightness: 'light', tintBase: '#007f86' },
  // Neon
  'neon-neon-city': { darkAccent: '#ff2bd6', lightAccent: '#db2777', sceneBrightness: 'dark', tintBase: '#1c1150' },
  'neon-synthwave': { darkAccent: '#14f1d9', lightAccent: '#e11d48', sceneBrightness: 'dark', tintBase: '#320952' },
  'neon-rain-alley': { darkAccent: '#14f1d9', lightAccent: '#0891b2', sceneBrightness: 'dark', tintBase: '#120a2c' },
  'neon-moon-lake': { darkAccent: '#7fe9ff', lightAccent: '#0284c7', sceneBrightness: 'dark', tintBase: '#0c2f63' },
  'neon-torii-gate': { darkAccent: '#ff4f7a', lightAccent: '#e11d48', sceneBrightness: 'dark', tintBase: '#360733' },
  'neon-night-drive': { darkAccent: '#4d7cff', lightAccent: '#2563eb', sceneBrightness: 'dark', tintBase: '#101a4d' },
  // Fairycore
  'fairycore-mushroom-glade': { darkAccent: '#ff9fcb', lightAccent: '#9333ea', sceneBrightness: 'dark', tintBase: '#292e5e' },
  'fairycore-moon-swing': { darkAccent: '#f4b8d4', lightAccent: '#7c3aed', sceneBrightness: 'dark', tintBase: '#2d2266' },
  'fairycore-lotus-pond': { darkAccent: '#ff9fcb', lightAccent: '#db2777', sceneBrightness: 'light', tintBase: '#c084fc' },
  'fairycore-cloud-castle': { darkAccent: '#e0b0ff', lightAccent: '#9333ea', sceneBrightness: 'light', tintBase: '#cbb3ee' },
  'fairycore-butterfly-meadow': { darkAccent: '#93c494', lightAccent: '#15803d', sceneBrightness: 'light', tintBase: '#6ea27f' },
  'fairycore-crystal-portal': { darkAccent: '#9fdcff', lightAccent: '#6366f1', sceneBrightness: 'dark', tintBase: '#231c54' },
  // Botanical
  'botanical-monstera-wall': { darkAccent: '#78b87d', lightAccent: '#2f6b38', sceneBrightness: 'light', tintBase: '#4f7a52' },
  'botanical-pressed-flowers': { darkAccent: '#d98a8a', lightAccent: '#9a5b3b', sceneBrightness: 'light', tintBase: '#c9a679' },
  'botanical-plant-shelf': { darkAccent: '#8fae82', lightAccent: '#3f6247', sceneBrightness: 'light', tintBase: '#6d8a72' },
  'botanical-eucalyptus-arch': { darkAccent: '#9dbb9a', lightAccent: '#4f7a52', sceneBrightness: 'light', tintBase: '#b98b6c' },
  'botanical-lavender-dusk': { darkAccent: '#b79ae0', lightAccent: '#6d28d9', sceneBrightness: 'light', tintBase: '#8d86b8' },
  'botanical-night-jasmine': { darkAccent: '#7dd39d', lightAccent: '#15803d', sceneBrightness: 'dark', tintBase: '#122b23' },
  // Cotton Pastel
  'pastel-cotton-clouds': { darkAccent: '#a9d4ff', lightAccent: '#4f46e5', sceneBrightness: 'light', tintBase: '#a9d4ff' },
  'pastel-pastel-balloons': { darkAccent: '#f49fc6', lightAccent: '#db2777', sceneBrightness: 'light', tintBase: '#cdb4f6' },
  'pastel-candy-hills': { darkAccent: '#ff9ec8', lightAccent: '#db2777', sceneBrightness: 'light', tintBase: '#cdb4f6' },
  'pastel-soft-hearts': { darkAccent: '#ff9fc2', lightAccent: '#e11d48', sceneBrightness: 'light', tintBase: '#f3b7d8' },
  'pastel-daisy-breeze': { darkAccent: '#6fae7f', lightAccent: '#15803d', sceneBrightness: 'light', tintBase: '#8fcaa0' },
  'pastel-marshmallow-waves': { darkAccent: '#c09ef5', lightAccent: '#7c3aed', sceneBrightness: 'light', tintBase: '#d6c2fa' },
};

export function getChatThemeComposerPalette(
  themeId: string | null | undefined,
  themeMode: 'dark' | 'light'
): ChatThemeComposerPalette {
  const themeDef = getChatThemeById(themeId);

  let accentHex = themeMode === 'dark' ? '#a855f7' : '#7c3aed';
  let tintBaseHex = themeMode === 'dark' ? '#231542' : '#ffffff';
  let effectiveDarkSurface = themeMode === 'dark';

  if (themeDef.engineKind === 'preset' && themeDef.presetConfig) {
    accentHex =
      themeMode === 'dark'
        ? themeDef.presetConfig.accentDark
        : themeDef.presetConfig.accentLight;
    tintBaseHex =
      themeMode === 'dark'
        ? themeDef.presetConfig.darkGradient[1]
        : themeDef.presetConfig.lightGradient[1];
  } else if (themeDef.engineKind === 'collection' && typeof themeDef.collectionIndex === 'number') {
    const curated = COLLECTION_THEME_ACCENTS[themeDef.id];
    const spec = COLLECTION_SPECS[themeDef.collectionIndex];
    if (curated) {
      accentHex = themeMode === 'dark' ? curated.darkAccent : curated.lightAccent;
      if (curated.sceneBrightness === 'dark') {
        effectiveDarkSurface = true;
        tintBaseHex = curated.tintBase || '#191032';
      } else if (curated.sceneBrightness === 'light') {
        effectiveDarkSurface = themeMode === 'dark';
        tintBaseHex = themeMode === 'dark' ? '#170f2b' : curated.tintBase || '#ffffff';
      }
    } else if (spec) {
      const firstCol = spec.cols.split(' ').find((c) => c.startsWith('#')) || '#a855f7';
      const adapted = themeMode === 'light' ? adaptColorForLightMode(firstCol) : firstCol;
      accentHex = adapted;
      tintBaseHex = themeMode === 'dark' ? firstCol : '#ffffff';
    }
  }

  const rawAccentRgb = parseHexColor(accentHex) || { r: 124, g: 58, b: 237 };
  const tintRgb = parseHexColor(tintBaseHex) || (effectiveDarkSurface ? { r: 30, g: 20, b: 54 } : { r: 255, g: 255, b: 255 });

  const accentRgb = effectiveDarkSurface
    ? brightenForDarkContrast(rawAccentRgb)
    : darkenForLightContrast(rawAccentRgb);

  // Solid CTA button color (balanced saturation + contrast)
  const buttonRgb = effectiveDarkSurface
    ? mixRgb(rawAccentRgb, { r: 255, g: 255, b: 255 }, 0.08)
    : darkenForLightContrast(rawAccentRgb);
  const buttonText = relativeLuminance(buttonRgb) > 0.44 ? '#160B29' : '#FFFFFF';
  const buttonHex = `rgb(${Math.round(buttonRgb.r)}, ${Math.round(buttonRgb.g)}, ${Math.round(buttonRgb.b)})`;
  const buttonHoverRgb = mixRgb(
    buttonRgb,
    effectiveDarkSurface ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 },
    0.14
  );

  // Truly transparent glass surface tinted smoothly toward the active theme
  const glassBaseRgb = effectiveDarkSurface
    ? mixRgb({ r: 16, g: 12, b: 30 }, tintRgb, 0.36)
    : mixRgb({ r: 255, g: 255, b: 255 }, tintRgb, 0.18);

  const surfaceBg = effectiveDarkSurface ? rgbaStr(glassBaseRgb, 0.24) : rgbaStr(glassBaseRgb, 0.22);
  const surfaceDragBg = effectiveDarkSurface ? rgbaStr(accentRgb, 0.28) : rgbaStr(glassBaseRgb, 0.42);
  const surfaceBorder = effectiveDarkSurface
    ? rgbaStr(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.35), 0.32)
    : rgbaStr(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.52), 0.56);

  const subStripBg = effectiveDarkSurface ? rgbaStr(glassBaseRgb, 0.36) : rgbaStr({ r: 255, g: 255, b: 255 }, 0.34);
  const subStripBorder = effectiveDarkSurface ? rgbaStr(accentRgb, 0.26) : rgbaStr(accentRgb, 0.25);

  const primaryText = effectiveDarkSurface ? '#F8F5FF' : '#1B0E35';
  const secondaryText = effectiveDarkSurface
    ? rgbaStr(mixRgb(accentRgb, { r: 245, g: 240, b: 255 }, 0.68), 0.86)
    : rgbaStr(mixRgb(accentRgb, { r: 28, g: 14, b: 56 }, 0.72), 0.82);
  const placeholderColor = effectiveDarkSurface
    ? rgbaStr(mixRgb(accentRgb, { r: 240, g: 235, b: 255 }, 0.65), 0.62)
    : rgbaStr(mixRgb(accentRgb, { r: 30, g: 16, b: 60 }, 0.7), 0.62);

  const iconColor = effectiveDarkSurface
    ? rgbaStr(mixRgb(accentRgb, { r: 245, g: 240, b: 255 }, 0.55), 0.94)
    : rgbaStr(mixRgb(accentRgb, { r: 30, g: 14, b: 62 }, 0.68), 0.92);
  const iconHoverBg = effectiveDarkSurface ? rgbaStr(accentRgb, 0.22) : rgbaStr(accentRgb, 0.16);
  const accentSoftBg = rgbaStr(accentRgb, effectiveDarkSurface ? 0.24 : 0.18);
  const accentText = `rgb(${Math.round(accentRgb.r)}, ${Math.round(accentRgb.g)}, ${Math.round(accentRgb.b)})`;

  // Liquid-glass bubble surfaces tinted smoothly to match the active theme
  const ownBubbleRgb = effectiveDarkSurface
    ? mixRgb(mixRgb(tintRgb, rawAccentRgb, 0.58), { r: 20, g: 14, b: 38 }, 0.32)
    : mixRgb(mixRgb({ r: 255, g: 255, b: 255 }, rawAccentRgb, 0.34), tintRgb, 0.16);
  const peerBubbleRgb = effectiveDarkSurface
    ? mixRgb({ r: 16, g: 12, b: 30 }, tintRgb, 0.42)
    : mixRgb({ r: 255, g: 255, b: 255 }, tintRgb, 0.2);

  const ownBubbleBg = effectiveDarkSurface
    ? rgbaStr(ownBubbleRgb, 0.48)
    : rgbaStr(ownBubbleRgb, 0.52);
  const ownBubbleBorder = effectiveDarkSurface
    ? rgbaStr(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.4), 0.38)
    : rgbaStr(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.45), 0.58);
  const ownBubbleText = effectiveDarkSurface ? '#FAF7FF' : '#180B2E';
  const ownBubbleShadow = effectiveDarkSurface
    ? `0 10px 28px -10px ${rgbaStr(rawAccentRgb, 0.34)}, inset 0 1px 0 rgba(255, 255, 255, 0.22)`
    : `0 10px 26px -12px ${rgbaStr(rawAccentRgb, 0.24)}, inset 0 1px 0 rgba(255, 255, 255, 0.65)`;

  const peerBubbleBg = effectiveDarkSurface
    ? rgbaStr(peerBubbleRgb, 0.4)
    : rgbaStr(peerBubbleRgb, 0.44);
  const peerBubbleBorder = effectiveDarkSurface
    ? rgbaStr(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.25), 0.28)
    : rgbaStr(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.6), 0.56);
  const peerBubbleText = effectiveDarkSurface ? '#F6F2FF' : '#1B0E35';
  const peerBubbleShadow = effectiveDarkSurface
    ? `0 10px 26px -12px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.16)`
    : `0 8px 24px -12px ${rgbaStr(rawAccentRgb, 0.18)}, inset 0 1px 0 rgba(255, 255, 255, 0.62)`;

  const replyQuoteBg = effectiveDarkSurface
    ? rgbaStr(glassBaseRgb, 0.42)
    : rgbaStr({ r: 255, g: 255, b: 255 }, 0.42);
  const replyQuoteHoverBg = effectiveDarkSurface
    ? rgbaStr(accentRgb, 0.2)
    : rgbaStr({ r: 255, g: 255, b: 255 }, 0.58);
  const replyQuoteBorder = effectiveDarkSurface
    ? rgbaStr(accentRgb, 0.34)
    : rgbaStr(accentRgb, 0.32);

  const glassMenuBg = effectiveDarkSurface
    ? rgbaStr(mixRgb({ r: 18, g: 12, b: 34 }, tintRgb, 0.34), 0.84)
    : rgbaStr(mixRgb({ r: 255, g: 255, b: 255 }, tintRgb, 0.12), 0.86);
  const glassMenuBorder = effectiveDarkSurface
    ? rgbaStr(mixRgb(accentRgb, { r: 255, g: 255, b: 255 }, 0.25), 0.32)
    : rgbaStr(accentRgb, 0.3);

  return {
    isDarkSurface: effectiveDarkSurface,
    accentHex: accentText,
    accentStrongHex: buttonHex,
    surfaceBg,
    surfaceDragBg,
    surfaceBorder,
    subStripBg,
    subStripBorder,
    primaryText,
    secondaryText,
    placeholderColor,
    iconColor,
    iconHoverBg,
    accentBg: buttonHex,
    accentBgHover: `rgb(${Math.round(buttonHoverRgb.r)}, ${Math.round(buttonHoverRgb.g)}, ${Math.round(buttonHoverRgb.b)})`,
    accentSoftBg,
    accentText,
    buttonOnAccentText: buttonText,
    mentionTextColor: accentText,
    mentionBg: rgbaStr(accentRgb, effectiveDarkSurface ? 0.28 : 0.2),
    pinAccentHex: effectiveDarkSurface ? '#FBBF24' : '#B45309',
    headerGlassBg: effectiveDarkSurface ? rgbaStr(glassBaseRgb, 0.26) : rgbaStr(glassBaseRgb, 0.24),
    headerBorderColor: effectiveDarkSurface ? rgbaStr(accentRgb, 0.22) : rgbaStr({ r: 255, g: 255, b: 255 }, 0.45),
    composerShadow: effectiveDarkSurface
      ? `0 10px 32px -10px ${rgbaStr(rawAccentRgb, 0.34)}`
      : `0 10px 30px -10px ${rgbaStr(rawAccentRgb, 0.22)}`,
    ownBubbleBg,
    ownBubbleBorder,
    ownBubbleText,
    ownBubbleShadow,
    peerBubbleBg,
    peerBubbleBorder,
    peerBubbleText,
    peerBubbleShadow,
    replyQuoteBg,
    replyQuoteBorder,
    replyQuoteHoverBg,
    replyQuoteTitle: accentText,
    replyQuoteSnippet: secondaryText,
    metaNameText: primaryText,
    metaMutedText: secondaryText,
    actionButtonText: iconColor,
    actionButtonHoverBg: iconHoverBg,
    actionButtonActiveBg: accentSoftBg,
    reactionCountText: secondaryText,
    reactionActiveText: accentText,
    glassMenuBg,
    glassMenuBorder,
    dayDividerLine: effectiveDarkSurface ? rgbaStr(accentRgb, 0.24) : rgbaStr(accentRgb, 0.22),
    dayDividerText: secondaryText,
  };
}

