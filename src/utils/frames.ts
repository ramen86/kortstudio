import { PhotoSlot, SlotShape } from '../types/card';

export type FrameStyle = 'classic' | 'gold' | 'passepartout' | 'polaroid' | 'minimal' | 'filigree';

export const FRAME_STYLES: { id: FrameStyle; label: string }[] = [
  { id: 'classic', label: 'Klassisk' },
  { id: 'gold', label: 'Guld / folie' },
  { id: 'passepartout', label: 'Passepartout' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'filigree', label: 'Ornament' },
];

export const GOLD_STOPS: [number, string][] = [
  [0, '#f7e7b4'],
  [0.25, '#d6aa4e'],
  [0.5, '#9e7322'],
  [0.72, '#edd284'],
  [1, '#b68831'],
];

export function getFrameStyle(slot: PhotoSlot): FrameStyle {
  return (slot.frameStyle as FrameStyle) || 'classic';
}

const round = (n: number) => Math.round(n * 100) / 100;

/** SVG path for a slot shape inset by `i` px inside a w×h box. */
export function shapePath(shape: SlotShape, w: number, h: number, i: number): string {
  const x = i;
  const y = i;
  const W = Math.max(0.5, w - 2 * i);
  const H = Math.max(0.5, h - 2 * i);
  if (shape === 'circle') {
    const cx = w / 2;
    const cy = h / 2;
    const rx = W / 2;
    const ry = H / 2;
    return `M${round(cx - rx)} ${round(cy)} A${round(rx)} ${round(ry)} 0 1 0 ${round(cx + rx)} ${round(cy)} A${round(rx)} ${round(ry)} 0 1 0 ${round(cx - rx)} ${round(cy)} Z`;
  }
  if (shape === 'arch') {
    // Match canvas traceSlotPath: ry = min(w/2, h*0.45) of the OUTER box, reduced by inset.
    const rx = Math.max(0.5, W / 2);
    const ry = Math.max(0.5, Math.min(w / 2, h * 0.45) - i);
    return `M${round(x)} ${round(y + H)} L${round(x)} ${round(y + ry)} A${round(rx)} ${round(ry)} 0 0 1 ${round(x + W)} ${round(y + ry)} L${round(x + W)} ${round(y + H)} Z`;
  }
  if (shape === 'rounded') {
    const r = Math.max(0, Math.min(w, h) * 0.06 - i * 0.5);
    return (
      `M${round(x + r)} ${round(y)} H${round(x + W - r)} A${round(r)} ${round(r)} 0 0 1 ${round(x + W)} ${round(y + r)} ` +
      `V${round(y + H - r)} A${round(r)} ${round(r)} 0 0 1 ${round(x + W - r)} ${round(y + H)} ` +
      `H${round(x + r)} A${round(r)} ${round(r)} 0 0 1 ${round(x)} ${round(y + H - r)} ` +
      `V${round(y + r)} A${round(r)} ${round(r)} 0 0 1 ${round(x + r)} ${round(y)} Z`
    );
  }
  return `M${round(x)} ${round(y)} H${round(x + W)} V${round(y + H)} H${round(x)} Z`;
}

export interface FrameGeom {
  w: number; // slot width px
  h: number;
  unit: number; // px per reference px (preview scale or export scale)
  shape: SlotShape;
  color: string;
  borderWidth: number; // reference px
  style: FrameStyle;
}

function shade(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

/** Frame band thickness in px for the style (0 => no frame). */
export function frameThickness(g: FrameGeom): number {
  const bw = Math.max(0, g.borderWidth) * g.unit;
  if (bw <= 0 && g.style !== 'polaroid' && g.style !== 'passepartout') return 0;
  const base = Math.max(bw, 0);
  switch (g.style) {
    case 'polaroid':
      return Math.max(base * 2.2, 8 * g.unit);
    case 'passepartout':
      return Math.max(base * 3, 11 * g.unit);
    case 'gold':
      // Foil needs a little body to show its metallic stops and bevel.
      return Math.max(base * 1.6, 3.2 * g.unit);
    case 'minimal':
      return base > 0 ? Math.max(Math.min(base, 1.1 * g.unit), 0.7 * g.unit) : 0;
    default:
      return base;
  }
}

let uid = 0;

/**
 * SVG markup (inner content of an <svg viewBox="0 0 w h">) drawing the frame on top
 * of the photo, fully inside the slot bounds. Shared by preview (inline SVG) — the
 * export rasterizes the same markup, guaranteeing identical results.
 */
export function frameSvgInner(g: FrameGeom, idPrefix?: string): string {
  const t = frameThickness(g);
  if (t <= 0) return '';
  const { w, h, unit, shape } = g;
  const id = idPrefix || 'fr' + ++uid;
  const P = (inset: number) => shapePath(shape, w, h, inset);
  const u = unit;
  const hair = Math.max(0.6 * u, 0.5);
  let defs = '';
  let body = '';

  const goldGrad = () => {
    defs += `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1">${GOLD_STOPS.map(
      ([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`
    ).join('')}</linearGradient>`;
    return `url(#${id}g)`;
  };

  switch (g.style) {
    case 'gold': {
      const gold = goldGrad();
      const sheen = (() => {
        defs += `<linearGradient id="${id}h" x1="0" y1="0" x2="0.2" y2="1"><stop offset="0" stop-color="#fff8dc" stop-opacity="0.95"/><stop offset="0.45" stop-color="#f3dc96" stop-opacity="0.35"/><stop offset="1" stop-color="#8a6118" stop-opacity="0.15"/></linearGradient>`;
        return `url(#${id}h)`;
      })();
      defs += `<filter id="${id}s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="${round(0.9 * u)}" stdDeviation="${round(1.3 * u)}" flood-color="#5a3d0c" flood-opacity="0.38"/></filter>`;
      // warm ambient shadow, dark outer rim, metallic body, bevel highlight, dark inner rim, contact shadow on photo
      body += `<path d="${P(t / 2)}" fill="none" stroke="${gold}" stroke-width="${round(t)}" filter="url(#${id}s)"/>`;
      body += `<path d="${P(hair * 0.45)}" fill="none" stroke="#6b4a10" stroke-opacity="0.7" stroke-width="${round(hair * 0.9)}"/>`;
      body += `<path d="${P(t * 0.3)}" fill="none" stroke="${sheen}" stroke-width="${round(Math.max(hair * 0.9, t * 0.16))}"/>`;
      body += `<path d="${P(t * 0.72)}" fill="none" stroke="#7d5714" stroke-opacity="0.35" stroke-width="${round(Math.max(hair * 0.7, t * 0.1))}"/>`;
      body += `<path d="${P(t - hair * 0.45)}" fill="none" stroke="#4f370a" stroke-opacity="0.6" stroke-width="${round(hair * 0.9)}"/>`;
      body += `<path d="${P(t + hair * 1.1)}" fill="none" stroke="#2a1c05" stroke-opacity="0.22" stroke-width="${round(hair * 1.8)}"/>`;
      break;
    }
    case 'passepartout': {
      // warm ivory museum mat, precision double hairline near the outer edge,
      // bevel-cut inner edge with a soft shadow falling into the photo opening
      body += `<path d="${P(t / 2)}" fill="none" stroke="#f7f2e7" stroke-width="${round(t)}"/>`;
      body += `<path d="${P(t * 0.55)}" fill="none" stroke="#efe6d3" stroke-opacity="0.55" stroke-width="${round(t * 0.5)}"/>`;
      body += `<path d="${P(hair / 2)}" fill="none" stroke="#b9a77f" stroke-width="${round(hair)}"/>`;
      const rule = Math.max(2.4 * u, t * 0.2);
      body += `<path d="${P(rule)}" fill="none" stroke="#c9b88f" stroke-width="${round(hair * 0.7)}"/>`;
      body += `<path d="${P(rule + 1.3 * u)}" fill="none" stroke="#d8cba9" stroke-width="${round(hair * 0.5)}"/>`;
      // bevel cut: light outer lip then shaded slope
      body += `<path d="${P(t - 1.1 * u)}" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="${round(1.0 * u)}"/>`;
      body += `<path d="${P(t - 0.35 * u)}" fill="none" stroke="#a08c63" stroke-opacity="0.75" stroke-width="${round(0.8 * u)}"/>`;
      body += `<path d="${P(t + 0.9 * u)}" fill="none" stroke="#3a2e18" stroke-opacity="0.14" stroke-width="${round(1.8 * u)}"/>`;
      body += `<path d="${P(t + 2.4 * u)}" fill="none" stroke="#3a2e18" stroke-opacity="0.07" stroke-width="${round(1.6 * u)}"/>`;
      break;
    }
    case 'polaroid': {
      const side = t;
      const bottom = t * 2.8;
      const inner = polaroidInnerPath(shape, w, h, side, bottom);
      defs += `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#fff"/><path d="${inner}" fill="#000"/></mask>`;
      defs += `<linearGradient id="${id}p" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#fffefa"/><stop offset="0.6" stop-color="#faf6ee"/><stop offset="1" stop-color="#efe9dd"/></linearGradient>`;
      body += `<path d="${P(0)}" fill="url(#${id}p)" mask="url(#${id}m)"/>`;
      // subtle paper edge
      body += `<path d="${P(hair / 2)}" fill="none" stroke="#d6cdbd" stroke-width="${round(hair)}"/>`;
      body += `<path d="${P(hair * 1.6)}" fill="none" stroke="#ffffff" stroke-opacity="0.6" stroke-width="${round(hair * 0.6)}"/>`;
      // photo recession: shadow falling into the opening + crisp lip
      body += `<path d="${inner}" fill="none" stroke="#2b2418" stroke-opacity="0.10" stroke-width="${round(3.2 * u)}" mask="url(#${id}m)"/>`;
      body += `<path d="${inner}" fill="none" stroke="#2b2418" stroke-opacity="0.26" stroke-width="${round(1.2 * u)}"/>`;
      break;
    }
    case 'minimal': {
      body += `<path d="${P(t / 2)}" fill="none" stroke="${g.color}" stroke-width="${round(t)}"/>`;
      body += `<path d="${P(t + hair * 0.5)}" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="${round(hair * 0.6)}"/>`;
      break;
    }
    case 'filigree': {
      const gold = goldGrad();
      const outer = Math.max(t * 0.55, 1.3 * u);
      body += `<path d="${P(outer / 2)}" fill="none" stroke="${gold}" stroke-width="${round(outer)}"/>`;
      body += `<path d="${P(hair * 0.4)}" fill="none" stroke="#6b4a10" stroke-opacity="0.5" stroke-width="${round(hair * 0.7)}"/>`;
      const gap = Math.max(t * 1.6, 4 * u);
      body += `<path d="${P(outer + 1.4 * u)}" fill="none" stroke="${gold}" stroke-width="${round(hair * 0.8)}"/>`;
      body += `<path d="${P(gap)}" fill="none" stroke="${gold}" stroke-width="${round(hair * 0.9)}"/>`;
      body += cornerFlourishes(shape, w, h, gap, u, gold);
      break;
    }
    case 'classic':
    default: {
      // gallery double rule: main band with vertical light falloff + fine inner keyline
      defs += `<linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(g.color, 0.38)}"/><stop offset="0.5" stop-color="${g.color}"/><stop offset="1" stop-color="${shade(g.color, -0.28)}"/></linearGradient>`;
      const main = Math.max(t * 0.62, hair);
      body += `<path d="${P(main / 2)}" fill="none" stroke="url(#${id}c)" stroke-width="${round(main)}"/>`;
      body += `<path d="${P(hair * 0.35)}" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="${round(hair * 0.55)}"/>`;
      const key = main + Math.max(1.6 * u, t * 0.55);
      body += `<path d="${P(key)}" fill="none" stroke="${g.color}" stroke-opacity="0.85" stroke-width="${round(Math.max(hair * 0.75, t * 0.18))}"/>`;
      break;
    }
  }
  return `<defs>${defs}</defs>${body}`;
}

function polaroidInnerPath(shape: SlotShape, w: number, h: number, side: number, bottom: number): string {
  // Inner opening: inset by `side` on top/left/right and `bottom` at the bottom.
  const x = side;
  const y = side;
  const W = Math.max(1, w - 2 * side);
  const H = Math.max(1, h - side - bottom);
  if (shape === 'circle' || shape === 'arch') {
    // For curved shapes keep uniform inset based on side, shift up slightly for chin.
    return shapePath(shape, w, h, side * 1.2);
  }
  if (shape === 'rounded') {
    const r = Math.min(w, h) * 0.03;
    return `M${x + r} ${y} H${x + W - r} A${r} ${r} 0 0 1 ${x + W} ${y + r} V${y + H - r} A${r} ${r} 0 0 1 ${x + W - r} ${y + H} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + H - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`;
  }
  return `M${x} ${y} H${x + W} V${y + H} H${x} Z`;
}

function cornerFlourishes(shape: SlotShape, w: number, h: number, inset: number, u: number, stroke: string): string {
  if (shape === 'circle' || shape === 'arch') return '';
  const s = Math.min(w, h) * 0.16;
  const sw = Math.max(0.8 * u, 0.5);
  const one = (tx: number, ty: number, sx: number, sy: number) =>
    `<g transform="translate(${round(tx)} ${round(ty)}) scale(${sx} ${sy})" fill="none" stroke="${stroke}" stroke-width="${round(sw)}" stroke-linecap="round">` +
    `<path d="M${round(s)} 0 C${round(s * 0.45)} 0 ${round(s * 0.25)} ${round(s * 0.1)} 0 ${round(s)}"/>` +
    `<path d="M${round(s * 0.62)} ${round(s * 0.12)} C${round(s * 0.4)} ${round(s * 0.2)} ${round(s * 0.28)} ${round(s * 0.36)} ${round(s * 0.22)} ${round(s * 0.6)}" stroke-width="${round(sw * 0.7)}"/>` +
    `<circle cx="${round(s * 0.2)}" cy="${round(s * 0.2)}" r="${round(sw * 1.1)}" fill="${stroke}" stroke="none"/>` +
    `</g>`;
  const o = inset + sw;
  return (
    one(o, o, 1, 1) +
    one(w - o, o, -1, 1) +
    one(o, h - o, 1, -1) +
    one(w - o, h - o, -1, -1)
  );
}

/** Outer drop shadow (CSS box-shadow list) for a frame style, scaled by unit. */
export function frameShadowCss(style: FrameStyle, unit: number, hasFrame: boolean): string | undefined {
  if (!hasFrame) return undefined;
  const u = unit;
  switch (style) {
    case 'polaroid':
      return `0 ${1 * u}px ${2 * u}px rgba(40,32,20,0.18), 0 ${6 * u}px ${16 * u}px rgba(40,32,20,0.16)`;
    case 'gold':
      return `0 ${1.5 * u}px ${4 * u}px rgba(90,61,12,0.28)`;
    case 'passepartout':
      return `0 ${2 * u}px ${6 * u}px rgba(40,32,20,0.18)`;
    case 'minimal':
      return `0 ${0.5 * u}px ${1 * u}px rgba(30,30,25,0.10), 0 ${3 * u}px ${8 * u}px rgba(30,30,25,0.10)`;
    default:
      return `0 ${1 * u}px ${3 * u}px rgba(30,30,25,0.16)`;
  }
}

const svgCache = new Map<string, Promise<HTMLImageElement>>();

/** Rasterize the frame SVG and draw it onto the export canvas at (x, y). */
export async function drawFrameOnCanvas(
  ctx: CanvasRenderingContext2D,
  g: FrameGeom,
  x: number,
  y: number
): Promise<void> {
  const inner = frameSvgInner(g, 'exp');
  if (!inner) return;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${g.w}" height="${g.h}" viewBox="0 0 ${g.w} ${g.h}">${inner}</svg>`;
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  let p = svgCache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
    svgCache.set(url, p);
  }
  try {
    const img = await p;
    ctx.drawImage(img, x, y, g.w, g.h);
  } catch {
    // ignore frame render failure
  }
}
