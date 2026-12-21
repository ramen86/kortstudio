import React from 'react';
import { ImagePlus, Move, Trash2, Upload } from 'lucide-react';
import {
  CardProject,
  PageKey,
  PhotoSlot,
  SlotShape,
  TextBlock,
} from '../types/card';
import { DEFAULT_TEXT_MAX_WIDTH, TEXT_MAX_WIDTH_MIN, TEXT_MAX_WIDTH_MAX, TEXT_FONT_MIN, TEXT_FONT_MAX } from '../types/card';
import { getPageDimensionsMm } from '../data/formats';
import { resolveFontFamily } from '../data/fonts';
import {
  clampZoom,
  computePhotoSizePct,
  getPhotoNatural,
  getSlotFitMode,
} from '../utils/photoFit';
import { companionDataUrl, getPageBackground } from '../utils/pageDesign';
import { fadeMaskStyle } from '../utils/photoFade';
import { SlotFrame } from './SlotFrame';
import { frameShadowCss, getFrameStyle } from '../utils/frames';

const REFERENCE_PAGE_WIDTH_PX = 560;

export function getShapeBorderRadius(shape: SlotShape, minSidePx?: number): string {
  switch (shape) {
    case 'circle':
      return '50%';
    case 'arch':
      return '50% 50% 0 0 / 45% 45% 0 0';
    case 'rounded':
      // Same as canvas export / vector frame: 6% of the slot's shorter side.
      return minSidePx ? `${Math.round(minSidePx * 0.06 * 100) / 100}px` : '6%';
    case 'rect':
    default:
      return '0px';
  }
}

export function getCssFilterString(slot: PhotoSlot): string {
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

export interface SelectionState {
  type: 'slot' | 'text' | null;
  id: string | null;
}

interface CardCanvasProps {
  project: CardProject;
  page: PageKey;
  selection: SelectionState;
  onSelect: (sel: SelectionState) => void;
  onUpdateSlot: (slotId: string, updater: (slot: PhotoSlot) => PhotoSlot) => void;
  onUploadPhotoToSlot: (slotId: string, file: File) => void;
  onUpdateText: (textId: string, updater: (tb: TextBlock) => TextBlock) => void;
  onDeleteSlot?: (slotId: string) => void;
}

export const CardCanvas: React.FC<CardCanvasProps> = ({
  project,
  page,
  selection,
  onSelect,
  onUpdateSlot,
  onUploadPhotoToSlot,
  onUpdateText,
  onDeleteSlot,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [cardWidthPx, setCardWidthPx] = React.useState<number>(480);
  const [dragOverSlotId, setDragOverSlotId] = React.useState<string | null>(null);
  const [editingTextId, setEditingTextId] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [uploadTargetSlotId, setUploadTargetSlotId] = React.useState<string | null>(
    null
  );

  const dims = getPageDimensionsMm(
    project.paperSize,
    project.customWidthMm,
    project.customHeightMm
  );
  const aspectRatio = dims.widthMm / dims.heightMm;

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setCardWidthPx(entry.contentRect.width);
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Clear inline text edit when page changes
  React.useEffect(() => {
    setEditingTextId(null);
  }, [page]);

  const scale = cardWidthPx / REFERENCE_PAGE_WIDTH_PX;
  const pageSlots = project.photoSlots.filter((s) => s.page === page);
  const pageTexts = project.textBlocks.filter((t) => t.page === page);

  const triggerFilePicker = (slotId: string) => {
    setUploadTargetSlotId(slotId);
    fileInputRef.current?.click();
  };

  // Drag-to-pan photo inside slot
  const startPhotoPan = (e: React.PointerEvent, slot: PhotoSlot) => {
    if (!slot.photo) return;
    e.stopPropagation();
    onSelect({ type: 'slot', id: slot.id });

    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origOffsetX = slot.photo.offsetX;
    const origOffsetY = slot.photo.offsetY;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      onUpdateSlot(slot.id, (s) =>
        s.photo
          ? {
              ...s,
              photo: {
                ...s.photo,
                offsetX: Math.max(-300, Math.min(300, origOffsetX + dxPct)),
                offsetY: Math.max(-300, Math.min(300, origOffsetY + dyPct)),
              },
            }
          : s
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Move slot frame
  const startSlotMove = (e: React.PointerEvent, slot: PhotoSlot) => {
    e.stopPropagation();
    e.preventDefault();
    onSelect({ type: 'slot', id: slot.id });
    const cardEl = containerRef.current;
    if (!cardEl) return;
    const cardRect = cardEl.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = slot.x;
    const origY = slot.y;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / cardRect.width) * 100;
      const dyPct = ((ev.clientY - startY) / cardRect.height) * 100;
      onUpdateSlot(slot.id, (s) => ({
        ...s,
        x: Math.max(0, Math.min(100 - s.w, Number((origX + dxPct).toFixed(1)))),
        y: Math.max(0, Math.min(100 - s.h, Number((origY + dyPct).toFixed(1)))),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Resize slot frame
  const startSlotResize = (e: React.PointerEvent, slot: PhotoSlot) => {
    e.stopPropagation();
    e.preventDefault();
    onSelect({ type: 'slot', id: slot.id });
    const cardEl = containerRef.current;
    if (!cardEl) return;
    const cardRect = cardEl.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = slot.w;
    const origH = slot.h;
    const origX = slot.x;
    const origY = slot.y;
    // Keep the slot centre fixed while resizing from the corner.
    const cx = origX + origW / 2;
    const cy = origY + origH / 2;
    const minW = 12;
    const minH = 10;
    const round1 = (v: number) => Number(v.toFixed(1));

    const onMove = (ev: PointerEvent) => {
      // Bottom-right handle: moving right/down enlarges.
      const signedDx = ((ev.clientX - startX) / cardRect.width) * 100;
      const signedDy = ((ev.clientY - startY) / cardRect.height) * 100;
      const rawW = origW + 2 * signedDx;
      const rawH = origH + 2 * signedDy;
      const maxW = Math.max(minW, Math.min(100, 2 * cx, 2 * (100 - cx)));
      const maxH = Math.max(minH, Math.min(100, 2 * cy, 2 * (100 - cy)));
      const newW = Math.max(minW, Math.min(maxW, rawW));
      const newH = Math.max(minH, Math.min(maxH, rawH));
      onUpdateSlot(slot.id, (s) => ({
        ...s,
        x: round1(cx - newW / 2),
        y: round1(cy - newH / 2),
        w: round1(newW),
        h: round1(newH),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Drag text block
  // Resize text block width (side handle)
  const startTextWidthResize = (e: React.PointerEvent, tb: TextBlock, side: 'left' | 'right') => {
    e.stopPropagation();
    e.preventDefault();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    onSelect({ type: 'text', id: tb.id });
    const cardEl = containerRef.current;
    if (!cardEl) return;
    const cardRect = cardEl.getBoundingClientRect();
    const startX = e.clientX;
    const origW = tb.maxWidth ?? DEFAULT_TEXT_MAX_WIDTH;
    const onMove = (ev: PointerEvent) => {
      let dx = ((ev.clientX - startX) / cardRect.width) * 100;
      if (side === 'left') dx = -dx;
      const factor = tb.align === 'center' ? 2 : 1;
      const w = Math.max(TEXT_MAX_WIDTH_MIN, Math.min(TEXT_MAX_WIDTH_MAX, origW + factor * dx));
      onUpdateText(tb.id, (t) => ({ ...t, maxWidth: Number(w.toFixed(1)) }));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Scale text block (corner handle): font size + width together, anchor fixed
  const startTextScale = (e: React.PointerEvent, tb: TextBlock) => {
    e.stopPropagation();
    e.preventDefault();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    onSelect({ type: 'text', id: tb.id });
    const blockEl = (e.currentTarget as HTMLElement).closest('[data-text-id]') as HTMLElement | null;
    if (!blockEl) return;
    const br = blockEl.getBoundingClientRect();
    const cx = br.left + br.width / 2;
    const cy = br.top + br.height / 2;
    const startDist = Math.max(12, Math.hypot(e.clientX - cx, e.clientY - cy));
    const origFs = tb.fontSize;
    const origW = tb.maxWidth ?? DEFAULT_TEXT_MAX_WIDTH;
    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - cx, ev.clientY - cy);
      const k = dist / startDist;
      const fs = Math.max(TEXT_FONT_MIN, Math.min(TEXT_FONT_MAX, origFs * k));
      const w = Math.max(TEXT_MAX_WIDTH_MIN, Math.min(TEXT_MAX_WIDTH_MAX, origW * k));
      onUpdateText(tb.id, (t) => ({ ...t, fontSize: Number(fs.toFixed(1)), maxWidth: Number(w.toFixed(1)) }));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startTextDrag = (e: React.PointerEvent, tb: TextBlock) => {
    if (editingTextId === tb.id) return;
    e.stopPropagation();
    onSelect({ type: 'text', id: tb.id });
    const cardEl = containerRef.current;
    if (!cardEl) return;
    const cardRect = cardEl.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = tb.x;
    const origY = tb.y;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / cardRect.width) * 100;
      const dyPct = ((ev.clientY - startY) / cardRect.height) * 100;
      onUpdateText(tb.id, (t) => ({
        ...t,
        x: Math.max(4, Math.min(96, Number((origX + dxPct).toFixed(1)))),
        y: Math.max(4, Math.min(96, Number((origY + dyPct).toFixed(1)))),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleWheelZoom = (e: React.WheelEvent, slot: PhotoSlot) => {
    if (!slot.photo) return;
    e.preventDefault();
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    onUpdateSlot(slot.id, (s) =>
      s.photo
        ? {
            ...s,
            photo: {
              ...s.photo,
              zoom: clampZoom(Number((s.photo.zoom + delta).toFixed(3))),
            },
          }
        : s
    );
  };

  return (
    <div className="relative flex w-full flex-col items-center justify-center">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && uploadTargetSlotId) {
            onUploadPhotoToSlot(uploadTargetSlotId, file);
            e.target.value = '';
          }
        }}
      />

      {/* Responsive page container preserving exact mm aspect ratio */}
      <div
        ref={containerRef}
        onClick={() => {
          onSelect({ type: null, id: null });
          setEditingTextId(null);
        }}
        className="card-paper-shadow relative w-full select-none overflow-hidden rounded-[2px] transition-shadow"
        style={{
          maxWidth: aspectRatio >= 1 ? '580px' : '470px',
          aspectRatio: `${dims.widthMm} / ${dims.heightMm}`,
          backgroundColor: project.palette.paper || '#FFFFFF',
          touchAction: 'manipulation',
        }}
      >
        {/* Page background artwork (dedicated per page, or front background) */}
        {getPageBackground(project, page) && (
          <img
            src={getPageBackground(project, page)}
            alt="Kortbakgrund"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}

        {/* Palette-matched companion design for pages without bespoke artwork */}
        {page !== 'front' && !getPageBackground(project, page) && project.showInsideFrame && (
          <img
            src={companionDataUrl(page, project.palette)}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        )}


        {/* Photo slots */}
        {pageSlots.map((slot) => {
          const fade = Boolean(slot.fadeEdge && slot.photo);
          const isSelected =
            selection.type === 'slot' && selection.id === slot.id;
          const isDragOver = dragOverSlotId === slot.id;
          const borderRadius = getShapeBorderRadius(slot.shape, Math.min((slot.w / 100) * cardWidthPx, (slot.h / 100) * (cardWidthPx / aspectRatio)));

          return (
            <div
              key={slot.id}
              style={{
                left: `${slot.x}%`,
                top: `${slot.y}%`,
                width: `${slot.w}%`,
                height: `${slot.h}%`,
              }}
              className="absolute"
              onClick={(e) => {
                e.stopPropagation();
                onSelect({ type: 'slot', id: slot.id });
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOverSlotId(slot.id);
              }}
              onDragLeave={() => setDragOverSlotId(null)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOverSlotId(null);
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith('image/')) {
                  onUploadPhotoToSlot(slot.id, file);
                  onSelect({ type: 'slot', id: slot.id });
                }
              }}
              onWheel={(e) => handleWheelZoom(e, slot)}
            >
              {/* Clipped inner area */}
              <div
                onPointerDown={(e) => startPhotoPan(e, slot)}
                className={`relative h-full w-full overflow-hidden transition-all ${
                  slot.photo ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                }`}
                style={{
                  touchAction: 'none',
                  borderRadius,
                  ...(fade
                    ? { borderRadius: 0, ...fadeMaskStyle(slot, (slot.w / slot.h) * (dims.widthMm / dims.heightMm)) }
                    : {}),
                  boxShadow:
                    [
                      isDragOver
                        ? '0 0 0 3px #234333'
                        : isSelected
                        ? '0 0 0 2px #234333, 0 0 0 4px rgba(255,255,255,0.85)'
                        : undefined,
                      !fade && slot.photo
                        ? frameShadowCss(getFrameStyle(slot), scale, (slot.borderWidth ?? 0) > 0 || ['polaroid', 'passepartout'].includes(getFrameStyle(slot)))
                        : undefined,
                    ]
                      .filter(Boolean)
                      .join(', ') || undefined,
                }}
              >
                {slot.photo ? (
                  <FittedPhoto
                    slot={slot}
                    pageAspect={dims.widthMm / dims.heightMm}
                    onNaturalSize={(w, h) =>
                      onUpdateSlot(slot.id, (sl) =>
                        sl.photo ? { ...sl, photo: { ...sl.photo, naturalWidth: w, naturalHeight: h } } : sl
                      )
                    }
                  />
                ) : (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ type: 'slot', id: slot.id });
                      triggerFilePicker(slot.id);
                    }}
                    className={`flex h-full w-full flex-col items-center justify-center gap-1.5 border-2 border-dashed p-3 text-center transition-colors ${
                      isDragOver
                        ? 'border-[#234333] bg-[#234333]/15 text-[#1E3B2D]'
                        : 'border-[#B8AEA0]/85 bg-[#FAF7F2]/75 text-[#5D574E] hover:bg-[#FAF7F2]/90'
                    }`}
                    style={{ borderRadius }}
                  >
                    <ImagePlus className="h-6 w-6 opacity-75" />
                    <div className="text-[11px] font-semibold leading-tight">
                      {slot.label}
                    </div>
                    <div className="text-[10px] leading-snug opacity-80">
                      Klicka, släpp bild eller klistra in (Ctrl+V)
                    </div>
                  </div>
                )}
              </div>

              {!fade && (
                <SlotFrame
                  slot={slot}
                  slotWpx={(slot.w / 100) * cardWidthPx}
                  slotHpx={(slot.h / 100) * (cardWidthPx / aspectRatio)}
                  unit={scale}
                  accent={project.palette.accent}
                />
              )}

              {/* Selected slot controls: move handle, upload button, resize handle */}
              {isSelected && (
                <>
                  <button
                    type="button"
                    onPointerDown={(e) => startSlotMove(e, slot)}
                    style={{ touchAction: 'none' }}
                    className="absolute -left-2.5 -top-2.5 z-20 flex h-6 w-6 max-lg:h-8 max-lg:w-8 cursor-move items-center justify-center rounded-full bg-[#234333] text-white shadow-md hover:bg-[#1A3326]"
                    title="Flytta fotoram"
                  >
                    <Move className="h-3 w-3" />
                  </button>

                  {onDeleteSlot && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        onDeleteSlot(slot.id);
                      }}
                      className="absolute -right-2.5 -top-2.5 z-30 flex h-6 w-6 max-lg:h-8 max-lg:w-8 items-center justify-center rounded-full bg-[#B3261E] text-white shadow-md ring-2 ring-white hover:bg-[#8F1D17]"
                      title="Ta bort bildruta"
                      aria-label="Ta bort bildruta"
                    >
                      <Trash2 className="h-3 w-3 max-lg:h-4 max-lg:w-4" />
                    </button>
                  )}

                  {slot.photo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerFilePicker(slot.id);
                      }}
                      className="absolute -right-2.5 top-5 max-lg:top-7 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#234333] shadow-md ring-1 ring-[#234333]/25 hover:bg-[#F3EFE8]"
                      title="Byt foto"
                    >
                      <Upload className="h-3 w-3" />
                    </button>
                  )}

                  <div
                    onPointerDown={(e) => startSlotResize(e, slot)}
                    style={{ touchAction: 'none' }}
                    className="absolute bottom-0 right-0 z-20 h-4 w-4 max-lg:h-7 max-lg:w-7 cursor-nwse-resize rounded-sm border-2 border-white bg-[#234333] shadow-md"
                    title="Ändra storlek på fotoram"
                  />
                </>
              )}
            </div>
          );
        })}

        {/* Text blocks */}
        {pageTexts.map((tb) => {
          const isSelected =
            selection.type === 'text' && selection.id === tb.id;
          const isEditing = editingTextId === tb.id;
          const fontSizePx = Math.max(8, tb.fontSize * scale);
          const translateX =
            tb.align === 'left'
              ? '0%'
              : tb.align === 'right'
              ? '-100%'
              : '-50%';

          return (
            <div
              key={tb.id}
              data-text-id={tb.id}
              onPointerDown={(e) => startTextDrag(e, tb)}
              onClick={(e) => {
                e.stopPropagation();
                onSelect({ type: 'text', id: tb.id });
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onSelect({ type: 'text', id: tb.id });
                setEditingTextId(tb.id);
              }}
              style={{
                touchAction: 'none',
                left: `${tb.x}%`,
                top: `${tb.y}%`,
                transform: `translate(${translateX}, -50%)`,
                fontFamily: resolveFontFamily(tb.fontFamily),
                fontSize: `${fontSizePx}px`,
                color: tb.color,
                fontWeight: tb.fontWeight,
                fontStyle: tb.italic ? 'italic' : 'normal',
                letterSpacing: tb.letterSpacing
                  ? `${tb.letterSpacing}em`
                  : undefined,
                textAlign: tb.align,
                lineHeight: 1.28,
                maxWidth: `${tb.maxWidth ?? DEFAULT_TEXT_MAX_WIDTH}%`,
                width: 'max-content',
                paddingLeft: `${8 * scale}px`,
                paddingRight: `${8 * scale}px`,
                boxSizing: 'border-box',
                overflowWrap: 'break-word',
              }}
              className={`absolute z-10 whitespace-pre-wrap rounded py-0.5 transition-shadow ${
                isEditing
                  ? 'cursor-text bg-white/85 ring-2 ring-[#234333]'
                  : isSelected
                  ? 'cursor-move ring-1.5 ring-[#234333] bg-[#234333]/5'
                  : 'cursor-move hover:ring-1 hover:ring-[#234333]/40'
              }`}
            >
              {isEditing ? (
                <textarea
                  autoFocus
                  data-text-editor={tb.id}
                  value={tb.text}
                  onChange={(e) =>
                    onUpdateText(tb.id, (t) => ({ ...t, text: e.target.value }))
                  }
                  onBlur={() => setEditingTextId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setEditingTextId(null);
                  }}
                  rows={Math.max(1, tb.text.split('\n').length)}
                  className="min-w-[140px] resize-none bg-transparent outline-none"
                  style={{
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                    color: 'inherit',
                    fontWeight: 'inherit',
                    fontStyle: 'inherit',
                    letterSpacing: 'inherit',
                    textAlign: tb.align,
                    lineHeight: 1.28,
                  }}
                />
              ) : (
                tb.text || (
                  <span className="opacity-40 italic">Dubbelklicka för text</span>
                )
              )}
              {isSelected && !isEditing && (
                <>
                  <div
                    role="button"
                    aria-label="Ändra textbredd"
                    title="Ändra textbredd"
                    onPointerDown={(e) => startTextWidthResize(e, tb, 'left')}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    style={{ touchAction: 'none' }}
                    className="left-0 -translate-x-1/2 absolute top-1/2 z-20 flex h-8 w-4 max-lg:h-10 max-lg:w-6 -translate-y-1/2 cursor-ew-resize items-center justify-center"
                  ><span className="h-5 w-1.5 max-lg:h-7 max-lg:w-2 rounded-full border border-white bg-[#234333] shadow-md" /></div>
                  <div
                    role="button"
                    aria-label="Ändra textbredd"
                    title="Ändra textbredd"
                    onPointerDown={(e) => startTextWidthResize(e, tb, 'right')}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    style={{ touchAction: 'none' }}
                    className="right-0 translate-x-1/2 absolute top-1/2 z-20 flex h-8 w-4 max-lg:h-10 max-lg:w-6 -translate-y-1/2 cursor-ew-resize items-center justify-center"
                  ><span className="h-5 w-1.5 max-lg:h-7 max-lg:w-2 rounded-full border border-white bg-[#234333] shadow-md" /></div>
                  <div
                    role="button"
                    aria-label="Ändra textstorlek"
                    title="Ändra textstorlek"
                    onPointerDown={(e) => startTextScale(e, tb)}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    style={{ touchAction: 'none' }}
                    className="absolute bottom-0 right-0 z-20 h-4 w-4 max-lg:h-7 max-lg:w-7 translate-x-1/2 translate-y-1/2 cursor-nwse-resize rounded-sm border-2 border-white bg-[#234333] shadow-md"
                  ></div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Photo rendered at its true uncropped base size inside the slot mask. */
export const FittedPhoto: React.FC<{
  slot: PhotoSlot;
  pageAspect: number;
  onNaturalSize?: (w: number, h: number) => void;
}> = ({ slot, pageAspect, onNaturalSize }) => {
  const photo = slot.photo!;
  const [loaded, setLoaded] = React.useState<{ w: number; h: number } | undefined>(undefined);
  const nat = getPhotoNatural(photo, loaded);
  const slotAspect = (slot.w / Math.max(0.01, slot.h)) * pageAspect;
  const size = computePhotoSizePct(slotAspect, nat.w, nat.h, getSlotFitMode(slot));
  return (
    <img
      src={photo.src}
      alt={slot.label}
      draggable={false}
      onLoad={(e) => {
        const w = e.currentTarget.naturalWidth;
        const h = e.currentTarget.naturalHeight;
        if (w > 0 && h > 0) {
          setLoaded({ w, h });
          if ((!photo.naturalWidth || !photo.naturalHeight) && onNaturalSize) {
            onNaturalSize(w, h);
          }
        }
      }}
      className="pointer-events-none absolute"
      style={{
        left: 'calc(50% + ' + photo.offsetX + '%)',
        top: 'calc(50% + ' + photo.offsetY + '%)',
        width: size.widthPct + '%',
        height: size.heightPct + '%',
        maxWidth: 'none',
        maxHeight: 'none',
        transform:
          'translate(-50%, -50%) rotate(' + photo.rotation + 'deg) scale(' + photo.zoom + ')',
        transformOrigin: 'center center',
        filter: getCssFilterString(slot),
      }}
    />
  );
};

/* Lightweight read-only preview used inside SpreadPreview */
export const CardPagePreview: React.FC<{
  project: CardProject;
  page: PageKey;
  onClick?: () => void;
}> = ({ project, page, onClick }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [widthPx, setWidthPx] = React.useState(260);

  const dims = getPageDimensionsMm(
    project.paperSize,
    project.customWidthMm,
    project.customHeightMm
  );

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) setWidthPx(entry.contentRect.width);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = widthPx / REFERENCE_PAGE_WIDTH_PX;
  const slots = project.photoSlots.filter((s) => s.page === page);
  const texts = project.textBlocks.filter((t) => t.page === page);

  return (
    <div
      ref={ref}
      onClick={onClick}
      className="relative w-full overflow-hidden select-none cursor-pointer group"
      style={{
        aspectRatio: `${dims.widthMm} / ${dims.heightMm}`,
        backgroundColor: project.palette.paper || '#FFFFFF',
      }}
    >
      {getPageBackground(project, page) && (
        <img
          src={getPageBackground(project, page)}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}

      {page !== 'front' && !getPageBackground(project, page) && project.showInsideFrame && (
        <img
          src={companionDataUrl(page, project.palette)}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      )}


      {slots.map((slot) => {
        const borderRadius = getShapeBorderRadius(slot.shape, Math.min((slot.w / 100) * widthPx, (slot.h / 100) * (widthPx / (dims.widthMm / dims.heightMm))));
        return (
          <div
            key={slot.id}
            className="absolute overflow-hidden"
            style={{
              left: `${slot.x}%`,
              top: `${slot.y}%`,
              width: `${slot.w}%`,
              height: `${slot.h}%`,
              borderRadius,
              boxShadow:
                slot.photo && !slot.fadeEdge
                  ? frameShadowCss(getFrameStyle(slot), scale, (slot.borderWidth ?? 0) > 0 || ['polaroid', 'passepartout'].includes(getFrameStyle(slot)))
                  : undefined,
              ...(slot.fadeEdge && slot.photo
                ? { borderRadius: 0, ...fadeMaskStyle(slot, (slot.w / slot.h) * (dims.widthMm / dims.heightMm)) }
                : {}),
            }}
          >
            {slot.photo ? (
              <FittedPhoto slot={slot} pageAspect={dims.widthMm / dims.heightMm} />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center border border-dashed border-[#C7BEB0] bg-[#FAF7F2]/60 text-[9px] text-[#8A8377]"
                style={{ borderRadius }}
              >
                {slot.label}
              </div>
            )}
            {slot.photo && !slot.fadeEdge && (
              <SlotFrame
                slot={slot}
                slotWpx={(slot.w / 100) * widthPx}
                slotHpx={(slot.h / 100) * (widthPx / (dims.widthMm / dims.heightMm))}
                unit={scale}
                accent={project.palette.accent}
              />
            )}
          </div>
        );
      })}

      {texts.map((tb) => {
        const translateX =
          tb.align === 'left' ? '0%' : tb.align === 'right' ? '-100%' : '-50%';
        return (
          <div
            key={tb.id}
            className="pointer-events-none absolute whitespace-pre-wrap"
            style={{
              left: `${tb.x}%`,
              top: `${tb.y}%`,
              transform: `translate(${translateX}, -50%)`,
              fontFamily: resolveFontFamily(tb.fontFamily),
              fontSize: `${Math.max(5, tb.fontSize * scale)}px`,
              color: tb.color,
              fontWeight: tb.fontWeight,
              fontStyle: tb.italic ? 'italic' : 'normal',
              letterSpacing: tb.letterSpacing ? `${tb.letterSpacing}em` : undefined,
              textAlign: tb.align,
              lineHeight: 1.28,
              maxWidth: `${tb.maxWidth ?? DEFAULT_TEXT_MAX_WIDTH}%`,
              width: 'max-content',
              paddingLeft: `${8 * scale}px`,
              paddingRight: `${8 * scale}px`,
              boxSizing: 'border-box',
              overflowWrap: 'break-word',
            }}
          >
            {tb.text}
          </div>
        );
      })}

      <div className="pointer-events-none absolute inset-0 bg-[#234333]/0 transition-colors group-hover:bg-[#234333]/5" />
    </div>
  );
};
