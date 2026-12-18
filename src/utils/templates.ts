import { CardFormat, CardTemplate, PageRole, PaperSizeId } from '../types/card';
import { FALLBACK_TEMPLATES } from '../data/fallbackTemplates';
import { getBuiltInThemeTemplates } from '../data/themeTemplates';

export function resolveAssetUrl(relativePath?: string): string | undefined {
  if (!relativePath) return undefined;
  const trimmed = relativePath.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = trimmed.replace(/^\.\//, '').replace(/^\//, '');
  return `${normalizedBase}${cleanRel}`;
}

function normalizeFormat(raw?: string): CardFormat {
  if (raw === 'single' || raw === 'double' || raw === 'folded-4') return raw;
  return 'folded-4';
}

function normalizePaperSize(raw?: string): PaperSizeId {
  const valid: PaperSizeId[] = [
    'a4-folded-a5',
    'a5',
    'a6',
    '10x15',
    'square-15',
    '5x7',
    'custom',
  ];
  if (raw && valid.includes(raw as PaperSizeId)) return raw as PaperSizeId;
  return 'a4-folded-a5';
}

function normalizePageBackgrounds(
  raw: CardTemplate
): Partial<Record<PageRole, string>> | undefined {
  const src = raw.pageBackgrounds as Record<string, string> | undefined;
  if (!src || typeof src !== 'object') return undefined;
  const alias: Record<string, PageRole> = {
    front: 'front',
    'inside-left': 'inside-left',
    insideLeft: 'inside-left',
    inside_left: 'inside-left',
    'inside-right': 'inside-right',
    insideRight: 'inside-right',
    inside_right: 'inside-right',
    back: 'back',
  };
  const out: Partial<Record<PageRole, string>> = {};
  for (const [k, v] of Object.entries(src)) {
    const role = alias[k];
    if (role && typeof v === 'string' && v.trim()) {
      const url = resolveAssetUrl(v);
      if (url) out[role] = url;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeTemplate(raw: CardTemplate): CardTemplate {
  return {
    ...raw,
    category: raw.category || 'julkort',
    style: raw.style || 'Julkort',
    description: raw.description || '',
    backgroundImage: resolveAssetUrl(raw.backgroundImage),
    pageBackgrounds: normalizePageBackgrounds(raw),
    suiteType:
      raw.suiteType === 'folded-4' || raw.suiteType === 'double' ? raw.suiteType : undefined,
    palette: {
      primary: raw.palette?.primary || '#1E3F31',
      accent: raw.palette?.accent || '#C49A45',
      paper: raw.palette?.paper || '#FBF8F1',
      text: raw.palette?.text || '#1F2421',
    },
    defaultFormat: normalizeFormat(raw.defaultFormat),
    defaultPaperSize: normalizePaperSize(raw.defaultPaperSize),
    photoSlots: Array.isArray(raw.photoSlots)
      ? raw.photoSlots.map((s, idx) => ({
          id: s.id || `slot-${idx}`,
          page: s.page || 'front',
          label: s.label || `Foto ${idx + 1}`,
          shape: s.shape || 'rounded',
          x: Number(s.x) || 15,
          y: Number(s.y) || 15,
          w: Number(s.w) || 70,
          h: Number(s.h) || 50,
          borderColor: s.borderColor,
          borderWidth: s.borderWidth ?? 2,
        }))
      : [],
    textBlocks: Array.isArray(raw.textBlocks)
      ? raw.textBlocks.map((t, idx) => ({
          id: t.id || `txt-${idx}`,
          page: t.page || 'front',
          text: t.text ?? '',
          x: Number(t.x) || 50,
          y: Number(t.y) || 80,
          fontFamily: t.fontFamily || 'Playfair Display',
          fontSize: Number(t.fontSize) || 24,
          color: t.color || raw.palette?.text || '#1F2421',
          align: t.align || 'center',
          fontWeight: t.fontWeight ?? 500,
          italic: Boolean(t.italic),
          letterSpacing: t.letterSpacing ?? 0,
        }))
      : [],
  };
}

async function fetchBatch(url: string): Promise<CardTemplate[]> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) return [];
  const data = await res.json();
  if (Array.isArray(data)) return data as CardTemplate[];
  if (data && Array.isArray(data.templates)) return data.templates as CardTemplate[];
  return [];
}

export async function loadRuntimeTemplates(): Promise<{
  templates: CardTemplate[];
  usedFallback: boolean;
}> {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const urls = [
    `${normalizedBase}templates/batch-1.json`,
    `${normalizedBase}templates/batch-2.json`,
    `${normalizedBase}templates/batch-3.json`,
    `${normalizedBase}templates/batch-4-suites.json`,
    `${normalizedBase}templates/batch-5-seasonal.json`,
    `${normalizedBase}templates/batch-6-expansion.json`,
    `${normalizedBase}templates/batch-7-full-catalog.json`,
  ];

  const results = await Promise.allSettled(urls.map((u) => fetchBatch(u)));
  const merged: CardTemplate[] = [];
  const seen = new Set<string>();

  for (const r of results) {
    if (r.status === 'fulfilled') {
      for (const item of r.value) {
        if (item && item.id && !seen.has(item.id)) {
          seen.add(item.id);
          merged.push(normalizeTemplate(item));
        }
      }
    }
  }

  // Built-in templates for every theme guarantee several templates per category.
  for (const item of getBuiltInThemeTemplates()) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }

  if (merged.length > 0) {
    return { templates: merged, usedFallback: false };
  }

  return {
    templates: FALLBACK_TEMPLATES.map(normalizeTemplate),
    usedFallback: true,
  };
}
