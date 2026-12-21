import { jsPDF } from 'jspdf';
import {
  CardProject,
  PageKey,
  PhotoSlot,
  SlotShape,
  TextBlock,
} from '../types/card';
import { getPageDimensionsMm } from '../data/formats';
import { resolveFontFamily } from '../data/fonts';
import { computePhotoSizePct, getSlotFitMode } from './photoFit';
import { companionDataUrl, getPageBackground } from './pageDesign';
import { drawFadeMask, getFadeStrength } from './photoFade';
import { drawFrameOnCanvas, getFrameStyle, frameThickness } from './frames';

const REFERENCE_PAGE_WIDTH_PX = 560;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function buildFilterString(slot: PhotoSlot): string {
  const f = slot.photo?.filter;
  if (!f) return 'none';
  const parts: string[] = [];
  if (f.brightness !== 100) parts.push(`brightness(${f.brightness}%)`);
  if (f.contrast !== 100) parts.push(`contrast(${f.contrast}%)`);
  if (f.saturation !== 100) parts.push(`saturate(${f.saturation}%)`);
  if (f.warmth > 0) parts.push(`sepia(${Math.round(f.warmth * 0.65)}%)`);
  if (f.grayscale) parts.push('grayscale(100%)');
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function traceSlotPath(
  ctx: CanvasRenderingContext2D,
  shape: SlotShape,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.beginPath();
  if (shape === 'circle') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  if (shape === 'arch') {
    const rx = w / 2;
    const ry = Math.min(w / 2, h * 0.45);
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + ry);
    ctx.ellipse(x + rx, y + ry, rx, ry, 0, Math.PI, 0, false);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    return;
  }
  if (shape === 'rounded') {
    const r = Math.min(w, h) * 0.06;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    return;
  }
  ctx.rect(x, y, w, h);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawTextWithLetterSpacing(
  ctx: CanvasRenderingContext2D,
  line: string,
  x: number,
  y: number,
  align: 'left' | 'center' | 'right',
  letterSpacingPx: number
): void {
  if (!letterSpacingPx || Math.abs(letterSpacingPx) < 0.05) {
    ctx.textAlign = align;
    ctx.fillText(line, x, y);
    return;
  }

  const chars = Array.from(line);
  const widths = chars.map((c) => ctx.measureText(c).width);
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) +
    letterSpacingPx * Math.max(0, chars.length - 1);

  let cursorX = x;
  if (align === 'center') cursorX = x - totalWidth / 2;
  else if (align === 'right') cursorX = x - totalWidth;

  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + letterSpacingPx;
  }
}

export async function renderPageToCanvas(
  project: CardProject,
  page: PageKey,
  dpi = 300
): Promise<HTMLCanvasElement> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const { widthMm, heightMm } = getPageDimensionsMm(
    project.paperSize,
    project.customWidthMm,
    project.customHeightMm
  );

  let widthPx = Math.round((widthMm / 25.4) * dpi);
  let heightPx = Math.round((heightMm / 25.4) * dpi);

  const MAX_DIM = 4200;
  if (widthPx > MAX_DIM || heightPx > MAX_DIM) {
    const ratio = Math.min(MAX_DIM / widthPx, MAX_DIM / heightPx);
    widthPx = Math.round(widthPx * ratio);
    heightPx = Math.round(heightPx * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kunde inte skapa canvas-kontext.');

  const scale = widthPx / REFERENCE_PAGE_WIDTH_PX;

  // 1. Paper background
  ctx.fillStyle = project.palette.paper || '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);

  // 2. Page background artwork: dedicated page art, front background, or companion design
  const pageBg = getPageBackground(project, page);
  if (pageBg) {
    try {
      const bgImg = await loadImage(pageBg);
      drawCoverImage(ctx, bgImg, 0, 0, widthPx, heightPx);
    } catch {
      // Fallback to paper color
    }
  } else if (page !== 'front' && project.showInsideFrame) {
    try {
      const companion = await loadImage(companionDataUrl(page, project.palette));
      ctx.drawImage(companion, 0, 0, widthPx, heightPx);
    } catch {
      // Ignore
    }
  }

  // 3. Photo slots
  const slots = project.photoSlots.filter((s) => s.page === page);
  for (const slot of slots) {
    const sx = (slot.x / 100) * widthPx;
    const sy = (slot.y / 100) * heightPx;
    const sw = (slot.w / 100) * widthPx;
    const sh = (slot.h / 100) * heightPx;

    const fade = Boolean(slot.fadeEdge && slot.photo?.src);

    if (slot.photo?.src && fade) {
      try {
        const photoImg = await loadImage(slot.photo.src);
        const W = Math.max(1, Math.ceil(sw));
        const H = Math.max(1, Math.ceil(sh));
        const off = document.createElement('canvas');
        off.width = W;
        off.height = H;
        const octx = off.getContext('2d')!;
        const kx = W / sw;
        const ky = H / sh;

        const sizePct = computePhotoSizePct(
          sw / sh,
          photoImg.naturalWidth,
          photoImg.naturalHeight,
          getSlotFitMode(slot)
        );
        const baseW = (sizePct.widthPct / 100) * sw;
        const baseH = (sizePct.heightPct / 100) * sh;
        const cx = sw / 2 + (slot.photo.offsetX / 100) * sw;
        const cy = sh / 2 + (slot.photo.offsetY / 100) * sh;

        octx.save();
        octx.scale(kx, ky);
        octx.translate(cx, cy);
        octx.rotate((slot.photo.rotation * Math.PI) / 180);
        octx.scale(slot.photo.zoom, slot.photo.zoom);
        octx.filter = buildFilterString(slot);
        octx.drawImage(photoImg, -baseW / 2, -baseH / 2, baseW, baseH);
        octx.restore();

        const mask = document.createElement('canvas');
        mask.width = W;
        mask.height = H;
        const mctx = mask.getContext('2d')!;
        drawFadeMask(mctx, slot.shape, W, H, getFadeStrength(slot));

        octx.save();
        octx.globalCompositeOperation = 'destination-in';
        octx.drawImage(mask, 0, 0);
        octx.restore();

        ctx.drawImage(off, sx, sy, sw, sh);
      } catch {
        // Ignore broken image
      }
    } else if (slot.photo?.src) {
      try {
        const photoImg = await loadImage(slot.photo.src);
        ctx.save();
        traceSlotPath(ctx, slot.shape, sx, sy, sw, sh);
        ctx.clip();

        ctx.fillStyle = '#EAE4DA';
        ctx.fillRect(sx, sy, sw, sh);

        // Same math as FittedPhoto in CardCanvas: uncropped base size, offsets in % of slot.
        const sizePct = computePhotoSizePct(
          sw / sh,
          photoImg.naturalWidth,
          photoImg.naturalHeight,
          getSlotFitMode(slot)
        );
        const baseW = (sizePct.widthPct / 100) * sw;
        const baseH = (sizePct.heightPct / 100) * sh;

        const cx = sx + sw / 2 + (slot.photo.offsetX / 100) * sw;
        const cy = sy + sh / 2 + (slot.photo.offsetY / 100) * sh;

        ctx.translate(cx, cy);
        ctx.rotate((slot.photo.rotation * Math.PI) / 180);
        ctx.scale(slot.photo.zoom, slot.photo.zoom);
        ctx.filter = buildFilterString(slot);
        ctx.drawImage(photoImg, -baseW / 2, -baseH / 2, baseW, baseH);
        ctx.restore();
      } catch {
        // Ignore broken image
      }
    }

    // Slot frame: same vector markup as the live preview (SlotFrame), rasterized at export resolution.
    if (slot.photo?.src && !fade) {
      const fStyle = getFrameStyle(slot);
      const geom = {
        w: sw,
        h: sh,
        unit: scale,
        shape: slot.shape,
        color: slot.borderColor || project.palette.accent || '#C49A45',
        borderWidth: slot.borderWidth ?? 0,
        style: fStyle,
      };
      if (frameThickness(geom) > 0) {
        // soft elevation shadow behind the frame (matches preview box-shadow approximately)
        ctx.save();
        traceSlotPath(ctx, slot.shape, sx, sy, sw, sh);
        ctx.shadowColor = fStyle === 'gold' ? 'rgba(90,61,12,0.28)' : 'rgba(35,30,22,0.20)';
        ctx.shadowBlur = (fStyle === 'polaroid' ? 14 : 6) * scale;
        ctx.shadowOffsetY = (fStyle === 'polaroid' ? 5 : 1.5) * scale;
        ctx.fillStyle = 'rgba(0,0,0,0.01)';
        ctx.fill();
        ctx.restore();
        await drawFrameOnCanvas(ctx, geom, sx, sy);
      }
    }
  }

  // 4. Text blocks
  const texts: TextBlock[] = project.textBlocks.filter((t) => t.page === page);
  for (const tb of texts) {
    if (!tb.text) continue;
    const tx = (tb.x / 100) * widthPx;
    const ty = (tb.y / 100) * heightPx;
    const fontSizePx = Math.max(8, tb.fontSize * scale);
    const fontStyle = tb.italic ? 'italic' : 'normal';
    const fontWeight = tb.fontWeight || 400;
    const fontFamily = resolveFontFamily(tb.fontFamily);
    const letterSpacingPx = (tb.letterSpacing || 0) * fontSizePx;

    ctx.save();
    ctx.font = `${fontStyle} ${fontWeight} ${fontSizePx}px ${fontFamily}`;
    ctx.fillStyle = tb.color || project.palette.text || '#1F2421';
    ctx.textBaseline = 'middle';

    const boxWidthPx = ((tb.maxWidth ?? 90) / 100) * widthPx - 16 * scale;
    const measure = (str: string) =>
      ctx.measureText(str).width + letterSpacingPx * Math.max(0, Array.from(str).length - 1);
    const lines: string[] = [];
    for (const para of tb.text.split('\n')) {
      const words = para.split(/(\s+)/);
      let cur = '';
      for (const w of words) {
        const cand = cur + w;
        if (cur.trim() && measure(cand.trimEnd()) > boxWidthPx) {
          lines.push(cur.trimEnd());
          cur = w.trimStart();
        } else cur = cand;
        while (cur && Array.from(cur).length > 1 && measure(cur.trimEnd()) > boxWidthPx) {
          const ch = Array.from(cur);
          let n = ch.length - 1;
          while (n > 1 && measure(ch.slice(0, n).join('')) > boxWidthPx) n--;
          lines.push(ch.slice(0, n).join(''));
          cur = ch.slice(n).join('');
        }
      }
      lines.push(cur.trimEnd());
    }
    const padPx = 8 * scale;
    const anchorX = tb.align === 'left' ? tx + padPx : tb.align === 'right' ? tx - padPx : tx;
    const lineHeight = fontSizePx * 1.28;
    const totalHeight = lineHeight * (lines.length - 1);
    const startY = ty - totalHeight / 2;

    lines.forEach((line, idx) => {
      drawTextWithLetterSpacing(
        ctx,
        line,
        anchorX,
        startY + idx * lineHeight,
        tb.align || 'center',
        letterSpacingPx
      );
    });
    ctx.restore();
  }

  return canvas;
}

export async function exportPageAsPng(
  project: CardProject,
  page: PageKey,
  fileName: string,
  opts?: ExportNameOptions
): Promise<void> {
  const canvas = await renderPageToCanvas(project, page, 300);
  if (opts?.custom) {
    const n = resolveName(project, opts);
    const multi = project.format !== 'single';
    fileName = n.base + (multi ? '-' + PAGE_FILE_NAMES[page] : '') + '.png';
  }
  downloadBlob(await canvasToPrintPng(canvas), fileName);
}

function drawFoldMarks(pdf: jsPDF, centerX: number, pageHeightMm: number): void {
  pdf.setDrawColor(160, 160, 160);
  pdf.setLineWidth(0.2);
  // Top tick
  pdf.line(centerX, 0, centerX, 4.5);
  // Bottom tick
  pdf.line(centerX, pageHeightMm - 4.5, centerX, pageHeightMm);
}

export async function exportProjectAsPdf(
  project: CardProject,
  onProgress?: (msg: string) => void,
  foldMarks = true,
  opts?: ExportNameOptions
): Promise<void> {
  const nameOpts = resolveName(project, opts);
  const { widthMm, heightMm } = getPageDimensionsMm(
    project.paperSize,
    project.customWidthMm,
    project.customHeightMm
  );

  const safeName = (project.templateName || 'kortstudio')
    .toLowerCase()
    .replace(/[^a-z0-9åäö-]+/gi, '-')
    .replace(/^-+|-+$/g, '');

  if (project.format === 'folded-4') {
    const sheetW = widthMm * 2;
    const sheetH = heightMm;
    const orientation = sheetW >= sheetH ? 'landscape' : 'portrait';
    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: [sheetW, sheetH],
      compress: true,
    });

    onProgress?.('Renderar baksida och framsida (300 DPI)...');
    const [backCanvas, frontCanvas] = await Promise.all([
      renderPageToCanvas(project, 'back', 300),
      renderPageToCanvas(project, 'front', 300),
    ]);

    pdf.addImage(
      backCanvas.toDataURL('image/jpeg', 0.94),
      'JPEG',
      0,
      0,
      widthMm,
      heightMm,
      undefined,
      'FAST'
    );
    pdf.addImage(
      frontCanvas.toDataURL('image/jpeg', 0.94),
      'JPEG',
      widthMm,
      0,
      widthMm,
      heightMm,
      undefined,
      'FAST'
    );
    if (foldMarks) drawFoldMarks(pdf, widthMm, sheetH);

    onProgress?.('Renderar insidor (300 DPI)...');
    const [insideLeftCanvas, insideRightCanvas] = await Promise.all([
      renderPageToCanvas(project, 'insideLeft', 300),
      renderPageToCanvas(project, 'insideRight', 300),
    ]);

    pdf.addPage([sheetW, sheetH], orientation);
    pdf.addImage(
      insideLeftCanvas.toDataURL('image/jpeg', 0.94),
      'JPEG',
      0,
      0,
      widthMm,
      heightMm,
      undefined,
      'FAST'
    );
    pdf.addImage(
      insideRightCanvas.toDataURL('image/jpeg', 0.94),
      'JPEG',
      widthMm,
      0,
      widthMm,
      heightMm,
      undefined,
      'FAST'
    );
    if (foldMarks) drawFoldMarks(pdf, widthMm, sheetH);

    onProgress?.('Skapar PDF...');
    pdf.save(buildName({ ...nameOpts, base: nameOpts.custom ? nameOpts.base : safeName || 'julkort' }, '', 'pdf', '-vikt-utskrift'));
    return;
  }

  const orientation = widthMm >= heightMm ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [widthMm, heightMm],
    compress: true,
  });

  onProgress?.('Renderar framsida (300 DPI)...');
  const frontCanvas = await renderPageToCanvas(project, 'front', 300);
  pdf.addImage(
    frontCanvas.toDataURL('image/jpeg', 0.94),
    'JPEG',
    0,
    0,
    widthMm,
    heightMm,
    undefined,
    'FAST'
  );

  if (project.format === 'double') {
    onProgress?.('Renderar baksida (300 DPI)...');
    const backCanvas = await renderPageToCanvas(project, 'back', 300);
    pdf.addPage([widthMm, heightMm], orientation);
    pdf.addImage(
      backCanvas.toDataURL('image/jpeg', 0.94),
      'JPEG',
      0,
      0,
      widthMm,
      heightMm,
      undefined,
      'FAST'
    );
  }

  onProgress?.('Skapar PDF...');
  pdf.save(buildName({ ...nameOpts, base: nameOpts.custom ? nameOpts.base : safeName || 'kort' }, '', 'pdf', '-utskrift'));
}

// ---------------------------------------------------------------------------
// Print-ready JPG export (300 DPI, JFIF density metadata set to 300 x 300 DPI)
// ---------------------------------------------------------------------------

export const JPG_QUALITY = 0.95;
export const PRINT_DPI = 300;

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    // JPEG has no transparency: composite onto white first.
    const flat = document.createElement('canvas');
    flat.width = canvas.width;
    flat.height = canvas.height;
    const ctx = flat.getContext('2d');
    if (!ctx) {
      reject(new Error('Kunde inte skapa canvas-kontext.'));
      return;
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, flat.width, flat.height);
    ctx.drawImage(canvas, 0, 0);
    flat.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Kunde inte skapa JPG.'))),
      'image/jpeg',
      quality
    );
  });
}

/**
 * Sets JFIF APP0 density to 300 x 300 DPI. If no JFIF APP0 segment exists at
 * offset 2, inserts one right after SOI. Returns the original bytes if the
 * file is not a JPEG.
 */
export function setJpegDpi(buffer: ArrayBuffer, dpi = PRINT_DPI): ArrayBuffer {
  const src = new Uint8Array(buffer);
  if (src.length < 4 || src[0] !== 0xff || src[1] !== 0xd8) return buffer;

  const hi = (dpi >> 8) & 0xff;
  const lo = dpi & 0xff;

  // APP0 at offset 2 with "JFIF\0" identifier
  if (
    src[2] === 0xff &&
    src[3] === 0xe0 &&
    src.length >= 18 &&
    src[6] === 0x4a &&
    src[7] === 0x46 &&
    src[8] === 0x49 &&
    src[9] === 0x46 &&
    src[10] === 0x00
  ) {
    const out = new Uint8Array(src);
    out[13] = 0x01; // units: dots per inch
    out[14] = hi;
    out[15] = lo;
    out[16] = hi;
    out[17] = lo;
    return out.buffer;
  }

  // Fallback: insert a JFIF APP0 segment after SOI
  const app0 = new Uint8Array([
    0xff, 0xe0, 0x00, 0x10,
    0x4a, 0x46, 0x49, 0x46, 0x00,
    0x01, 0x01,
    0x01,
    hi, lo,
    hi, lo,
    0x00, 0x00,
  ]);
  const out = new Uint8Array(src.length + app0.length);
  out.set(src.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(src.subarray(2), 2 + app0.length);
  return out.buffer;
}

export async function canvasToPrintJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await canvasToJpegBlob(canvas, JPG_QUALITY);
  const patched = setJpegDpi(await blob.arrayBuffer(), PRINT_DPI);
  return new Blob([patched], { type: 'image/jpeg' });
}

/**
 * Adds a time stamp before the extension so every export gets a new file name.
 * Otherwise a repeated export reuses the previous name and the browser/OS may keep,
 * re-open or preview the earlier file, which looks like "the same image as before".
 */

// ---------------------------------------------------------------------------
// Custom file names
// ---------------------------------------------------------------------------

export interface ExportNameOptions {
  /** Raw text from the "Filnamn" input. */
  customFileName?: string;
  /** True when the user edited the file name; then no timestamp is appended. */
  custom?: boolean;
}

/** Cleans a user-typed file name: removes illegal characters and extensions, keeps åäö. */
export function sanitizeFileName(input: string | undefined, fallback = 'kort'): string {
  let s = (input ?? '').normalize('NFC');
  s = s.replace(/\.(pdf|jpe?g|png|json)\s*$/i, '');
  s = s.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/^[.\s]+|[.\s]+$/g, '');
  if (s.length > 120) s = s.slice(0, 120).trim();
  return s || fallback;
}

/** Sensible default file name shown in the "Filnamn" input. */
export function defaultExportBaseName(project: CardProject): string {
  return safeProjectName(project);
}

interface ResolvedName {
  base: string;
  custom: boolean;
}

function resolveName(project: CardProject, opts?: ExportNameOptions): ResolvedName {
  const custom = Boolean(opts?.custom);
  return {
    base: custom ? sanitizeFileName(opts?.customFileName, defaultExportBaseName(project)) : safeProjectName(project),
    custom,
  };
}

/** Builds the download name. suffix e.g. "-framsida"; legacySuffix is used when no custom name was typed. */
function buildName(n: ResolvedName, suffix: string, ext: string, legacySuffix = suffix + '-300dpi'): string {
  const name = n.custom ? n.base + suffix + '.' + ext : n.base + legacySuffix + '.' + ext;
  return n.custom ? name : uniqueDownloadName(name);
}

let downloadCounter = 0;
export function uniqueDownloadName(fileName: string): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  downloadCounter = (downloadCounter + 1) % 100;
  const stamp =
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}` +
    '-' + String(downloadCounter).padStart(2, '0');
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? `${fileName}-${stamp}` : `${fileName.slice(0, dot)}-${stamp}${fileName.slice(dot)}`;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function safeProjectName(project: CardProject): string {
  return (
    (project.templateName || 'kortstudio')
      .toLowerCase()
      .replace(/[^a-z0-9åäö-]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'kort'
  );
}

const PAGE_FILE_NAMES: Record<PageKey, string> = {
  front: 'framsida',
  insideLeft: 'insida-vanster',
  insideRight: 'insida-hoger',
  back: 'baksida',
};

function drawFoldMarksOnCanvas(canvas: HTMLCanvasElement, centerX: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const tick = Math.round((4.5 / 25.4) * PRINT_DPI);
  ctx.save();
  ctx.strokeStyle = '#A0A0A0';
  ctx.lineWidth = Math.max(1, Math.round((0.2 / 25.4) * PRINT_DPI));
  ctx.beginPath();
  ctx.moveTo(centerX, 0);
  ctx.lineTo(centerX, tick);
  ctx.moveTo(centerX, canvas.height - tick);
  ctx.lineTo(centerX, canvas.height);
  ctx.stroke();
  ctx.restore();
}

/** Renders two pages side by side as one double-width print sheet. */
export async function renderSheetToCanvas(
  project: CardProject,
  left: PageKey,
  right: PageKey,
  foldMarks = true
): Promise<HTMLCanvasElement> {
  const [l, r] = await Promise.all([
    renderPageToCanvas(project, left, PRINT_DPI),
    renderPageToCanvas(project, right, PRINT_DPI),
  ]);
  const sheet = document.createElement('canvas');
  sheet.width = l.width + r.width;
  sheet.height = Math.max(l.height, r.height);
  const ctx = sheet.getContext('2d');
  if (!ctx) throw new Error('Kunde inte skapa canvas-kontext.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.drawImage(l, 0, 0);
  ctx.drawImage(r, l.width, 0);
  if (foldMarks) drawFoldMarksOnCanvas(sheet, l.width);
  return sheet;
}

export async function exportPageAsJpg(
  project: CardProject,
  page: PageKey,
  opts?: ExportNameOptions,
  forceSuffix = false
): Promise<void> {
  const canvas = await renderPageToCanvas(project, page, PRINT_DPI);
  const blob = await canvasToPrintJpeg(canvas);
  const n = resolveName(project, opts);
  // Single-page cards: plain <namn>.jpg; multi-page cards keep the page name so files never overwrite.
  const suffix = n.custom && project.format === 'single' && !forceSuffix ? '' : '-' + PAGE_FILE_NAMES[page];
  downloadBlob(blob, buildName(n, suffix, 'jpg', '-' + PAGE_FILE_NAMES[page] + '-300dpi'));
}

/** All pages separately as JPG, one download per page with a small delay between. */
export async function exportAllPagesAsJpg(
  project: CardProject,
  onProgress?: (msg: string) => void,
  opts?: ExportNameOptions
): Promise<number> {
  const pages: PageKey[] =
    project.format === 'folded-4'
      ? ['front', 'insideLeft', 'insideRight', 'back']
      : project.format === 'double'
      ? ['front', 'back']
      : ['front'];
  for (let i = 0; i < pages.length; i++) {
    onProgress?.('Renderar ' + PAGE_FILE_NAMES[pages[i]] + ' som JPG (300 DPI)...');
    await exportPageAsJpg(project, pages[i], opts, pages.length > 1);
    if (i < pages.length - 1) await delay(450);
  }
  return pages.length;
}

/** Folded card: two double-width print sheets (outside + inside) as JPG. */
export async function exportFoldedSheetsAsJpg(
  project: CardProject,
  foldMarks = true,
  onProgress?: (msg: string) => void,
  opts?: ExportNameOptions
): Promise<void> {
  const n = resolveName(project, opts);
  onProgress?.('Renderar utsidan (Baksida + Framsida) som JPG...');
  const outside = await renderSheetToCanvas(project, 'back', 'front', foldMarks);
  downloadBlob(await canvasToPrintJpeg(outside), buildName(n, '-ark1-utsida', 'jpg'));
  await delay(450);
  onProgress?.('Renderar insidan (Vänster + Höger) som JPG...');
  const inside = await renderSheetToCanvas(project, 'insideLeft', 'insideRight', foldMarks);
  downloadBlob(await canvasToPrintJpeg(inside), buildName(n, '-ark2-insida', 'jpg'));
}

/** Pixel dimensions at 300 DPI for UI display. */
export function getPrintPixelSize(
  project: CardProject,
  sheet = false
): { widthPx: number; heightPx: number; widthMm: number; heightMm: number } {
  const { widthMm, heightMm } = getPageDimensionsMm(
    project.paperSize,
    project.customWidthMm,
    project.customHeightMm
  );
  const w = sheet ? widthMm * 2 : widthMm;
  return {
    widthPx: Math.round((w / 25.4) * PRINT_DPI),
    heightPx: Math.round((heightMm / 25.4) * PRINT_DPI),
    widthMm: w,
    heightMm,
  };
}



// ---------------------------------------------------------------------------
// Folded 4-page cards: 2 print sheets (Ark 1 Utsida = Baksida | Framsida,
// Ark 2 Insida = Insida vänster | Insida höger) as 300 DPI JPG / PNG.
// ---------------------------------------------------------------------------

export type FoldedSheet = 'outside' | 'inside';

const SHEET_FILE_NAMES: Record<FoldedSheet, string> = {
  outside: 'ark1-utsida',
  inside: 'ark2-insida',
};

export async function renderFoldedSheet(
  project: CardProject,
  sheet: FoldedSheet,
  foldMarks = true
): Promise<HTMLCanvasElement> {
  return sheet === 'outside'
    ? renderSheetToCanvas(project, 'back', 'front', foldMarks)
    : renderSheetToCanvas(project, 'insideLeft', 'insideRight', foldMarks);
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Inserts/replaces a pHYs chunk so the PNG carries the given DPI (pixels per metre). */
export function setPngDpi(buffer: ArrayBuffer, dpi = PRINT_DPI): ArrayBuffer {
  const src = new Uint8Array(buffer);
  const view = new DataView(buffer);
  // signature (8) + IHDR length(4)+type(4)+data(13)+crc(4) = 33
  if (src.length < 33) return buffer;
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(4 + 4 + 9 + 4);
  const cv = new DataView(chunk.buffer);
  cv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // 'pHYs'
  cv.setUint32(8, ppm);
  cv.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  cv.setUint32(17, crc32(chunk.subarray(4, 17)));

  // Walk chunks; drop existing pHYs, insert ours right after IHDR.
  const parts: Uint8Array[] = [src.subarray(0, 8)];
  let off = 8;
  let inserted = false;
  while (off + 8 <= src.length) {
    const len = view.getUint32(off);
    const type = String.fromCharCode(src[off + 4], src[off + 5], src[off + 6], src[off + 7]);
    const end = off + 12 + len;
    if (end > src.length) break;
    if (type !== 'pHYs') parts.push(src.subarray(off, end));
    if (type === 'IHDR' && !inserted) {
      parts.push(chunk);
      inserted = true;
    }
    off = end;
  }
  if (off < src.length) parts.push(src.subarray(off));
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out.buffer;
}

export async function canvasToPrintPng(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Kunde inte skapa PNG-filen.');
  return new Blob([setPngDpi(await blob.arrayBuffer(), PRINT_DPI)], { type: 'image/png' });
}

/** One folded print sheet as 300 DPI JPG (JFIF 300 DPI metadata). */
export async function exportFoldedSheetAsJpg(
  project: CardProject,
  sheet: FoldedSheet,
  foldMarks = true,
  opts?: ExportNameOptions
): Promise<void> {
  const canvas = await renderFoldedSheet(project, sheet, foldMarks);
  downloadBlob(
    await canvasToPrintJpeg(canvas),
    buildName(resolveName(project, opts), '-' + SHEET_FILE_NAMES[sheet], 'jpg')
  );
}

/** One folded print sheet as 300 DPI PNG (pHYs 300 DPI metadata). */
export async function exportFoldedSheetAsPng(
  project: CardProject,
  sheet: FoldedSheet,
  foldMarks = true,
  opts?: ExportNameOptions
): Promise<void> {
  const canvas = await renderFoldedSheet(project, sheet, foldMarks);
  downloadBlob(
    await canvasToPrintPng(canvas),
    buildName(resolveName(project, opts), '-' + SHEET_FILE_NAMES[sheet], 'png')
  );
}

/** Both folded print sheets as 2 PNGs (300 DPI). */
export async function exportFoldedSheetsAsPng(
  project: CardProject,
  foldMarks = true,
  onProgress?: (msg: string) => void,
  opts?: ExportNameOptions
): Promise<void> {
  onProgress?.('Renderar Ark 1 – Utsida (Baksida + Framsida) som PNG...');
  await exportFoldedSheetAsPng(project, 'outside', foldMarks, opts);
  await delay(600);
  onProgress?.('Renderar Ark 2 – Insida (Vänster + Höger) som PNG...');
  await exportFoldedSheetAsPng(project, 'inside', foldMarks, opts);
}
