import { PageKey, TemplatePalette } from '../types/card';

export type PageRole = 'front' | 'inside-left' | 'inside-right' | 'back';

export function pageKeyToRole(page: PageKey): PageRole {
  switch (page) {
    case 'insideLeft':
      return 'inside-left';
    case 'insideRight':
      return 'inside-right';
    case 'back':
      return 'back';
    case 'front':
    default:
      return 'front';
  }
}

/**
 * Returns the dedicated background artwork for a page, if the project has one.
 * Front falls back to the template's main backgroundImage.
 */
export function getPageBackground(
  project: { backgroundImage?: string; pageBackgrounds?: Partial<Record<PageRole, string>> },
  page: PageKey
): string | undefined {
  const role = pageKeyToRole(page);
  const dedicated = project.pageBackgrounds?.[role];
  if (dedicated) return dedicated;
  if (page === 'front') return project.backgroundImage;
  return undefined;
}

/**
 * Palette-matched companion design for inside/back pages without bespoke art.
 * SVG in a 1000 x 1414 coordinate space (stretched to the page), so DOM rendering
 * (<img>) and canvas export draw exactly the same artwork.
 */
export function companionSvg(page: PageKey, palette: TemplatePalette): string {
  const accent = palette.accent || '#C49A45';
  const primary = palette.primary || '#1E3F31';
  const W = 1000;
  const H = 1414;
  const parts: string[] = [];

  // Metallic sheen for the outer stationery frame (top-lit foil).
  parts.push(
    '<defs><linearGradient id="ksOuterFoil" x1="0" y1="0" x2="0.6" y2="1">' +
      '<stop offset="0" stop-color="' + accent + '" stop-opacity="0.95"/>' +
      '<stop offset="0.35" stop-color="#ffffff" stop-opacity="0.55"/>' +
      '<stop offset="0.55" stop-color="' + accent + '" stop-opacity="0.9"/>' +
      '<stop offset="1" stop-color="' + accent + '" stop-opacity="0.7"/>' +
      '</linearGradient></defs>'
  );
  parts.push('<rect x="40" y="40" width="920" height="1334" fill="none" stroke="' + accent + '" stroke-width="0.8" opacity="0.35"/>');
  parts.push('<rect x="45" y="45" width="910" height="1324" fill="none" stroke="url(#ksOuterFoil)" stroke-width="2.6" opacity="0.8"/>');
  parts.push('<rect x="46.6" y="46.6" width="906.8" height="1320.8" fill="none" stroke="#ffffff" stroke-width="0.6" opacity="0.35"/>');
  parts.push('<rect x="54" y="54" width="892" height="1306" fill="none" stroke="' + accent + '" stroke-width="0.9" opacity="0.45"/>');
  parts.push('<rect x="58" y="58" width="884" height="1298" fill="none" stroke="' + accent + '" stroke-width="0.5" opacity="0.25"/>');

  const corner = (cx: number, cy: number, sx: number, sy: number, mirror: boolean) => {
    const flip = mirror ? -1 : 1;
    return (
      '<g transform="translate(' + cx + ' ' + cy + ') scale(' + sx * flip + ' ' + sy + ')" fill="none" stroke="' + accent + '" stroke-width="1.8" stroke-linecap="round" opacity="0.8">' +
      '<path d="M0 70 C 0 25 25 0 70 0"/>' +
      '<path d="M14 78 C 14 40 40 14 78 14" opacity="0.6"/>' +
      '<path d="M26 40 C 34 26 46 22 58 26 C 50 38 38 44 26 40 Z" fill="' + primary + '" stroke="none" opacity="0.45"/>' +
      '<circle cx="84" cy="8" r="3.5" fill="' + accent + '" stroke="none"/>' +
      '<circle cx="8" cy="84" r="3.5" fill="' + accent + '" stroke="none"/>' +
      '</g>'
    );
  };

  if (page === 'back') {
    parts.push(corner(70, 70, 1, 1, false));
    parts.push(corner(W - 70, 70, 1, 1, true));
    parts.push(corner(70, H - 70, 1, -1, false));
    parts.push(corner(W - 70, H - 70, 1, -1, true));
    const ex = W / 2;
    const ey = H - 150;
    parts.push(
      '<g transform="translate(' + ex + ' ' + ey + ')" opacity="0.8">' +
        '<path d="M-150 0 L-40 0" stroke="' + accent + '" stroke-width="1.6"/>' +
        '<path d="M150 0 L40 0" stroke="' + accent + '" stroke-width="1.6"/>' +
        '<path d="M0 -22 L14 0 L0 22 L-14 0 Z" fill="none" stroke="' + accent + '" stroke-width="2"/>' +
        '<circle cx="0" cy="0" r="4" fill="' + primary + '" opacity="0.7"/>' +
        '<circle cx="-28" cy="0" r="2.5" fill="' + accent + '"/>' +
        '<circle cx="28" cy="0" r="2.5" fill="' + accent + '"/>' +
        '<path d="M-120 -8 C -100 -20 -80 -18 -64 -6" fill="none" stroke="' + primary + '" stroke-width="1.4" opacity="0.45"/>' +
        '<path d="M120 -8 C 100 -20 80 -18 64 -6" fill="none" stroke="' + primary + '" stroke-width="1.4" opacity="0.45"/>' +
      '</g>'
    );
  } else {
    const mirror = page === 'insideRight';
    parts.push(corner(72, 72, 1, 1, mirror));
    parts.push(corner(W - 72, 72, 1, 1, !mirror));
    parts.push(corner(72, H - 72, 1, -1, mirror));
    parts.push(corner(W - 72, H - 72, 1, -1, !mirror));
    parts.push(
      '<g transform="translate(' + W / 2 + ' 78)" opacity="0.65">' +
        '<path d="M-60 0 L-12 0 M60 0 L12 0" stroke="' + accent + '" stroke-width="1.4"/>' +
        '<path d="M0 -7 L7 0 L0 7 L-7 0 Z" fill="' + accent + '"/>' +
      '</g>'
    );
  }

  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" width="' + W + '" height="' + H + '">' +
    parts.join('') +
    '</svg>'
  );
}

const cache = new Map<string, string>();

export function companionDataUrl(page: PageKey, palette: TemplatePalette): string {
  const key = page + '|' + palette.accent + '|' + palette.primary;
  let url = cache.get(key);
  if (!url) {
    url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(companionSvg(page, palette));
    cache.set(key, url);
  }
  return url;
}
