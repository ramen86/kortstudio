import { CardFormat, PageKey, PaperSizeDefinition, PaperSizeId } from '../types/card';

export interface FormatDefinition {
  id: CardFormat;
  name: string;
  shortName: string;
  description: string;
  pages: PageKey[];
}

export const CARD_FORMATS: FormatDefinition[] = [
  {
    id: 'folded-4',
    name: 'Vikt kort (4 sidor)',
    shortName: 'Vikt kort',
    description: 'Framsida, insida vänster, insida höger och baksida. Perfekt för A4 vikt på mitten.',
    pages: ['front', 'insideLeft', 'insideRight', 'back'],
  },
  {
    id: 'double',
    name: 'Tvåsidigt utan veck (2 sidor)',
    shortName: 'Tvåsidigt utan veck',
    description: '2 sidor: Framsida + Baksida, utan veck.',
    pages: ['front', 'back'],
  },
  {
    id: 'single',
    name: 'Ensidigt kort (1 sida)',
    shortName: 'Ensidigt',
    description: '1 sida, utan veck. Klassiskt fotokort eller vykort.',
    pages: ['front'],
  },
];

export const PAGE_LABELS: Record<PageKey, { label: string; shortLabel: string }> = {
  front: { label: 'Framsida', shortLabel: 'Framsida' },
  insideLeft: { label: 'Insida vänster', shortLabel: 'Insida V' },
  insideRight: { label: 'Insida höger', shortLabel: 'Insida H' },
  back: { label: 'Baksida', shortLabel: 'Baksida' },
};

export const PAPER_SIZES: PaperSizeDefinition[] = [
  {
    id: 'a4-folded-a5',
    name: 'A4 vikt till A5',
    description: '148,5 × 210 mm per sida (297 × 210 mm uppslag)',
    widthMm: 148.5,
    heightMm: 210,
    spreadNote: 'Skriver ut på vanligt liggande A4-papper (297 × 210 mm).',
  },
  {
    id: 'a5',
    name: 'A5',
    description: '148 × 210 mm',
    widthMm: 148,
    heightMm: 210,
  },
  {
    id: 'a6',
    name: 'A6 / Vykort',
    description: '105 × 148 mm',
    widthMm: 105,
    heightMm: 148,
  },
  {
    id: '10x15',
    name: '10 × 15 cm Fotokort',
    description: '100 × 150 mm',
    widthMm: 100,
    heightMm: 150,
  },
  {
    id: 'square-15',
    name: '15 × 15 cm Kvadratiskt',
    description: '150 × 150 mm',
    widthMm: 150,
    heightMm: 150,
  },
  {
    id: '5x7',
    name: '5 × 7 tum',
    description: '127 × 178 mm',
    widthMm: 127,
    heightMm: 178,
  },
  {
    id: 'custom',
    name: 'Anpassad storlek',
    description: 'Valfri bredd och höjd i mm',
    widthMm: 148.5,
    heightMm: 210,
  },
];

export function getFormatDefinition(format: CardFormat): FormatDefinition {
  return CARD_FORMATS.find((f) => f.id === format) ?? CARD_FORMATS[0];
}

export function getPageDimensionsMm(
  paperSize: PaperSizeId,
  customWidthMm: number,
  customHeightMm: number
): { widthMm: number; heightMm: number } {
  if (paperSize === 'custom') {
    return {
      widthMm: Math.max(40, Math.min(420, Number(customWidthMm) || 148.5)),
      heightMm: Math.max(40, Math.min(420, Number(customHeightMm) || 210)),
    };
  }
  const found = PAPER_SIZES.find((p) => p.id === paperSize) ?? PAPER_SIZES[0];
  return { widthMm: found.widthMm, heightMm: found.heightMm };
}

/** Paper sizes offered for a given card format. The folded A4 preset is only for folded cards. */
export function getPaperSizesForFormat(format: CardFormat): PaperSizeDefinition[] {
  if (format === 'folded-4') return PAPER_SIZES;
  return PAPER_SIZES.filter((p) => p.id !== 'a4-folded-a5');
}

/** Smart paper size when switching card format. */
export function paperSizeForFormatChange(
  nextFormat: CardFormat,
  currentPaper: PaperSizeId
): PaperSizeId {
  if ((nextFormat === 'single' || nextFormat === 'double') && currentPaper === 'a4-folded-a5') {
    return 'a5';
  }
  if (nextFormat === 'folded-4' && currentPaper === 'a5') {
    return 'a4-folded-a5';
  }
  return currentPaper;
}
