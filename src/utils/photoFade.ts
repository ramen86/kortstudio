import type React from 'react';
import { PhotoSlot, SlotShape } from '../types/card';

export const DEFAULT_FADE_STRENGTH = 35;

export function getFadeStrength(slot: PhotoSlot): number {
  const v = Number(slot.fadeStrength ?? DEFAULT_FADE_STRENGTH);
  return Math.max(10, Math.min(80, Number.isFinite(v) ? v : DEFAULT_FADE_STRENGTH));
}

/** Feather geometry in slot-relative units where slot height = 100. */
export function fadeGeometry(slotAspect: number, strength: number) {
  const W = 100 * slotAspect;
  const H = 100;
  const minDim = Math.min(W, H);
  // Feather depth grows with strength but is capped so the solid core stays
  // wide enough (>= ~48% of minDim) that its centre remains fully opaque after blur.
  const t = (Math.max(10, Math.min(80, strength)) - 10) / 70; // 0..1
  const inset = minDim * (0.08 + 0.18 * t);
  const sigma = inset / 2.6;
  return { W, H, sigma, inset };
}

export function insetShapePath(shape: SlotShape, W: number, H: number, inset: number): string {
  const x = inset;
  const y = inset;
  const w = Math.max(1, W - inset * 2);
  const h = Math.max(1, H - inset * 2);
  if (shape === 'circle') {
    const cx = W / 2;
    const cy = H / 2;
    const rx = w / 2;
    const ry = h / 2;
    return (
      'M' + (cx - rx) + ' ' + cy +
      ' A' + rx + ' ' + ry + ' 0 1 0 ' + (cx + rx) + ' ' + cy +
      ' A' + rx + ' ' + ry + ' 0 1 0 ' + (cx - rx) + ' ' + cy + ' Z'
    );
  }
  if (shape === 'arch') {
    const rx = w / 2;
    const ry = Math.min(w / 2, h * 0.45);
    return (
      'M' + x + ' ' + (y + h) +
      ' L' + x + ' ' + (y + ry) +
      ' A' + rx + ' ' + ry + ' 0 0 1 ' + (x + w) + ' ' + (y + ry) +
      ' L' + (x + w) + ' ' + (y + h) + ' Z'
    );
  }
  if (shape === 'rounded') {
    const r = Math.min(w, h) * 0.06;
    return (
      'M' + (x + r) + ' ' + y +
      ' H' + (x + w - r) + ' A' + r + ' ' + r + ' 0 0 1 ' + (x + w) + ' ' + (y + r) +
      ' V' + (y + h - r) + ' A' + r + ' ' + r + ' 0 0 1 ' + (x + w - r) + ' ' + (y + h) +
      ' H' + (x + r) + ' A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + h - r) +
      ' V' + (y + r) + ' A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + ' Z'
    );
  }
  return 'M' + x + ' ' + y + ' H' + (x + w) + ' V' + (y + h) + ' H' + x + ' Z';
}

export function fadeMaskDataUrl(shape: SlotShape, slotAspect: number, strength: number): string {
  const { W, H, sigma, inset } = fadeGeometry(slotAspect, strength);
  const d = insetShapePath(shape, W, H, inset);
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" width="' + W + '" height="' + H + '">' +
    '<filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="' + sigma.toFixed(3) + '"/></filter>' +
    '<path d="' + d + '" fill="#fff" filter="url(#f)"/>' +
    '</svg>';
  return 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
}

export function fadeMaskStyle(slot: PhotoSlot, slotAspect: number): React.CSSProperties | undefined {
  if (!slot.fadeEdge || !slot.photo?.src) return undefined;
  const url = fadeMaskDataUrl(slot.shape, slotAspect, getFadeStrength(slot));
  return {
    maskImage: url,
    WebkitMaskImage: url,
    maskSize: '100% 100%',
    WebkitMaskSize: '100% 100%',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
    maskMode: 'alpha',
  } as React.CSSProperties;
}

/** Draws the feathered alpha mask (white, blurred) onto a slot-sized canvas. */
export function drawFadeMask(
  mctx: CanvasRenderingContext2D,
  shape: SlotShape,
  sw: number,
  sh: number,
  strength: number
): void {
  const slotAspect = sw / sh;
  const { H, sigma, inset } = fadeGeometry(slotAspect, strength);
  const k = sh / H; // units -> pixels
  const path = new Path2D(insetShapePath(shape, 100 * slotAspect, H, inset));
  mctx.save();
  mctx.scale(k, k);
  // Canvas filter blur radius is in device pixels, independent of the transform.
  mctx.filter = 'blur(' + (sigma * k).toFixed(3) + 'px)';
  mctx.fillStyle = '#fff';
  mctx.fill(path);
  mctx.restore();
}
