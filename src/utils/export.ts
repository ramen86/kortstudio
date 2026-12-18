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

  // 2. Front background illustration or subtle interior frame
  if (page === 'front' && project.backgroundImage) {
    try {
      const bgImg = await loadImage(project.backgroundImage);
      drawCoverImage(ctx, bgImg, 0, 0, widthPx, heightPx);
    } catch {
      // Fallback to paper color
    }
  } else if (page !== 'front' && project.showInsideFrame) {
    const inset = Math.round(widthPx * 0.045);
    const innerInset = Math.round(widthPx * 0.056);
    ctx.save();
    ctx.strokeStyle = project.palette.accent || '#C49A45';
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(1.5, 1.4 * scale);
    ctx.strokeRect(inset, inset, widthPx - inset * 2, heightPx - inset * 2);
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = Math.max(1, 0.8 * scale);
    ctx.strokeRect(
      innerInset,
      innerInset,
      widthPx - innerInset * 2,
      heightPx - innerInset * 2
    );
    ctx.restore();
  }

  // 3. Photo slots
  const slots = project.photoSlots.filter((s) => s.page === page);
  for (const slot of slots) {
    const sx = (slot.x / 100) * widthPx;
    const sy = (slot.y / 100) * heightPx;
    const sw = (slot.w / 100) * widthPx;
    const sh = (slot.h / 100) * heightPx;

    if (slot.photo?.src) {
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

    // Slot border (only draw border if photo exists or slot explicitly has borderWidth > 0)
    const bw = (slot.borderWidth ?? 0) * scale;
    if (bw > 0 && slot.photo?.src) {
      ctx.save();
      traceSlotPath(ctx, slot.shape, sx, sy, sw, sh);
      ctx.strokeStyle = slot.borderColor || project.palette.accent || '#C49A45';
      ctx.lineWidth = bw;
      ctx.stroke();
      ctx.restore();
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

    const lines = tb.text.split('\n');
    const lineHeight = fontSizePx * 1.28;
    const totalHeight = lineHeight * (lines.length - 1);
    const startY = ty - totalHeight / 2;

    lines.forEach((line, idx) => {
      drawTextWithLetterSpacing(
        ctx,
        line,
        tx,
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
  fileName: string
): Promise<void> {
  const canvas = await renderPageToCanvas(project, page, 300);
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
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
  onProgress?: (msg: string) => void
): Promise<void> {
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
    drawFoldMarks(pdf, widthMm, sheetH);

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
    drawFoldMarks(pdf, widthMm, sheetH);

    onProgress?.('Skapar PDF...');
    pdf.save(`${safeName || 'julkort'}-vikt-utskrift.pdf`);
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
  pdf.save(`${safeName || 'kort'}-utskrift.pdf`);
}
