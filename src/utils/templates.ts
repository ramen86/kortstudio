import { CardFormat, CardTemplate, PaperSizeId } from '../types/card';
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

function normalizeTemplate(raw: CardTemplate): CardTemplate {
  return {
    ...raw,
    category: raw.category || 'julkort',
    style: raw.style || 'Julkort',
    description: raw.description || '',
    backgroundImage: resolveAssetUrl(raw.backgroundImage),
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
