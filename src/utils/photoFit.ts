import { PhotoData, PhotoSlot } from '../types/card';

export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 3;

/**
 * Computes the image size as a percentage of the slot box, using the
 * uncropped base size:
 *   baseScale = contain ? min(slotW/natW, slotH/natH) : max(slotW/natW, slotH/natH)
 * Using slot aspect ratio keeps the result independent of absolute pixels,
 * so the on-screen preview and the 300 DPI export match exactly.
 */
export function computePhotoSizePct(
  slotAspect: number, // slot width / slot height
  natW: number,
  natH: number,
  fitMode: 'cover' | 'contain'
): { widthPct: number; heightPct: number } {
  if (!(natW > 0) || !(natH > 0) || !(slotAspect > 0)) {
    return { widthPct: 100, heightPct: 100 };
  }
  const imgAspect = natW / natH;
  // ratio of image aspect to slot aspect
  const r = imgAspect / slotAspect;
  if (fitMode === 'contain') {
    if (r >= 1) return { widthPct: 100, heightPct: 100 / r };
    return { widthPct: 100 * r, heightPct: 100 };
  }
  // cover
  if (r >= 1) return { widthPct: 100 * r, heightPct: 100 };
  return { widthPct: 100, heightPct: 100 / r };
}

export function getSlotFitMode(slot: PhotoSlot): 'cover' | 'contain' {
  return slot.fitMode === 'contain' ? 'contain' : 'cover';
}

export function getPhotoNatural(photo: PhotoData, fallback?: { w: number; h: number }): { w: number; h: number } {
  if (photo.naturalWidth && photo.naturalHeight) {
    return { w: photo.naturalWidth, h: photo.naturalHeight };
  }
  if (fallback && fallback.w > 0 && fallback.h > 0) return fallback;
  return { w: 0, h: 0 };
}

export function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
}
