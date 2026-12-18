import {
  CardProject,
  PageKey,
  PhotoData,
  PhotoSlot,
  SlotShape,
  TextBlock,
} from '../types/card';

export type LayoutVariantId =
  | 'one-large'
  | 'two-photos'
  | 'three-collage'
  | 'medallion'
  | 'arch'
  | 'text-only'
  | 'template';

export interface LayoutVariantDefinition {
  id: Exclude<LayoutVariantId, 'template'>;
  name: string;
  shortName: string;
  description: string;
}

export const LAYOUT_VARIANTS: LayoutVariantDefinition[] = [
  { id: 'one-large', name: '1 stort foto', shortName: '1 foto', description: 'Klassisk centrerad fotoram' },
  { id: 'two-photos', name: '2 foton (stående/par)', shortName: '2 foton', description: 'Två balanserade fotoramar bredvid varandra' },
  { id: 'three-collage', name: '3-foto kollage', shortName: '3 kollage', description: '1 större foto + 2 mindre foton' },
  { id: 'medallion', name: 'Rund medaljong', shortName: 'Medaljong', description: 'Centrerad rund ram – perfekt för porträtt' },
  { id: 'arch', name: 'Båge (Arch)', shortName: 'Båge', description: 'Hög välvd fotoram' },
  { id: 'text-only', name: 'Bara text / hälsning', shortName: 'Bara text', description: 'Ingen fotoram – centrerad typografi' },
];

interface SlotSpec {
  shape: SlotShape;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

interface LayoutGeometry {
  slots: SlotSpec[];
  textBand: { top: number; bottom: number };
}

function getGeometry(variant: Exclude<LayoutVariantId, 'template'>, aspect: number): LayoutGeometry {
  // aspect = page width / page height. Circle slots use % — compensate so they look round.
  const roundH = (w: number) => Math.min(60, w * aspect);
  switch (variant) {
    case 'one-large':
      return {
        slots: [{ shape: 'rounded', x: 13, y: 13, w: 74, h: 60, label: 'Stort foto' }],
        textBand: { top: 78, bottom: 91 },
      };
    case 'two-photos':
      return {
        slots: [
          { shape: 'rounded', x: 9, y: 15, w: 39, h: 57, label: 'Foto 1' },
          { shape: 'rounded', x: 52, y: 15, w: 39, h: 57, label: 'Foto 2' },
        ],
        textBand: { top: 78, bottom: 91 },
      };
    case 'three-collage':
      return {
        slots: [
          { shape: 'rounded', x: 9, y: 12, w: 50, h: 62, label: 'Stort foto' },
          { shape: 'rounded', x: 62, y: 12, w: 29, h: 29.5, label: 'Foto 2' },
          { shape: 'rounded', x: 62, y: 44.5, w: 29, h: 29.5, label: 'Foto 3' },
        ],
        textBand: { top: 79, bottom: 91 },
      };
    case 'medallion': {
      const w = 56;
      const h = roundH(w);
      return {
        slots: [{ shape: 'circle', x: (100 - w) / 2, y: 12, w, h, label: 'Medaljongfoto' }],
        textBand: { top: 12 + h + 5, bottom: 91 },
      };
    }
    case 'arch':
      return {
        slots: [{ shape: 'arch', x: 20, y: 10, w: 60, h: 64, label: 'Bågfoto' }],
        textBand: { top: 79, bottom: 91 },
      };
    case 'text-only':
    default:
      return { slots: [], textBand: { top: 30, bottom: 74 } };
  }
}

function collectPagePhotos(project: CardProject, page: PageKey): PhotoData[] {
  const onPage = project.photoSlots
    .filter((s) => s.page === page && s.photo?.src)
    .map((s) => s.photo as PhotoData);
  return [...onPage, ...(project.stashedPhotos?.[page] ?? [])];
}

/**
 * Applies a layout variant to one page, preserving uploaded photos
 * (stashing overflow photos per page) and all text contents.
 */
export function applyLayoutVariant(
  project: CardProject,
  page: PageKey,
  variant: Exclude<LayoutVariantId, 'template'>,
  aspect: number
): CardProject {
  const geometry = getGeometry(variant, aspect);
  const pageSlots = project.photoSlots.filter((s) => s.page === page);
  const otherSlots = project.photoSlots.filter((s) => s.page !== page);
  const pool = collectPagePhotos(project, page);

  const stamp = Date.now().toString(36);
  const borderSource = pageSlots[0];
  const newSlots: PhotoSlot[] = geometry.slots.map((spec, idx) => ({
    id: 'layout-' + page + '-' + stamp + '-' + idx,
    page,
    label: spec.label,
    shape: spec.shape,
    x: spec.x,
    y: spec.y,
    w: spec.w,
    h: spec.h,
    borderColor: borderSource?.borderColor || project.palette.accent,
    borderWidth: borderSource?.borderWidth ?? 2,
    photo: pool[idx] ? { ...pool[idx] } : undefined,
  }));
  const leftover = pool.slice(geometry.slots.length);

  const pageTexts = project.textBlocks.filter((t) => t.page === page);
  const n = pageTexts.length;
  const { top, bottom } = geometry.textBand;
  const repositioned = new Map<string, TextBlock>();
  pageTexts.forEach((t, idx) => {
    const y = n === 1 ? (top + bottom) / 2 : top + ((bottom - top) * idx) / (n - 1);
    repositioned.set(t.id, { ...t, y: Number(y.toFixed(1)) });
  });

  return {
    ...project,
    photoSlots: [...otherSlots, ...newSlots],
    textBlocks: project.textBlocks.map((t) => repositioned.get(t.id) ?? t),
    stashedPhotos: { ...(project.stashedPhotos ?? {}), [page]: leftover },
    pageLayouts: { ...(project.pageLayouts ?? {}), [page]: variant },
  };
}

/** Restores the template's original layout for a page (keeps photos & texts). */
export function restoreTemplateLayout(
  project: CardProject,
  page: PageKey,
  templateSlots: Omit<PhotoSlot, 'photo'>[],
  templateTexts: TextBlock[]
): CardProject {
  const otherSlots = project.photoSlots.filter((s) => s.page !== page);
  const pool = collectPagePhotos(project, page);

  let originals = templateSlots.filter((s) => s.page === page);
  if (originals.length === 0 && pool.length > 0) {
    originals = [
      {
        id: 'restored-' + page,
        page,
        label: 'Foto',
        shape: 'rounded',
        x: 15,
        y: 16,
        w: 70,
        h: 56,
        borderColor: project.palette.accent,
        borderWidth: 2,
      },
    ];
  }
  const stamp = Date.now().toString(36);
  const restored: PhotoSlot[] = originals.map((s, idx) => ({
    ...s,
    id: s.id + '-r' + stamp,
    photo: pool[idx] ? { ...pool[idx] } : undefined,
  }));
  const leftover = pool.slice(originals.length);

  const originalTexts = templateTexts.filter((t) => t.page === page);
  const pageTexts = project.textBlocks.filter((t) => t.page === page);
  const repositioned = new Map<string, TextBlock>();
  pageTexts.forEach((t, idx) => {
    const orig = originalTexts[idx];
    if (orig) repositioned.set(t.id, { ...t, x: orig.x, y: orig.y });
  });

  return {
    ...project,
    photoSlots: [...otherSlots, ...restored],
    textBlocks: project.textBlocks.map((t) => repositioned.get(t.id) ?? t),
    stashedPhotos: { ...(project.stashedPhotos ?? {}), [page]: leftover },
    pageLayouts: { ...(project.pageLayouts ?? {}), [page]: 'template' },
  };
}
