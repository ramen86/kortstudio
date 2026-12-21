import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ImagePlus,
  Italic,
  LayoutTemplate,
  RotateCcw,
  RotateCw,
  Sliders,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  CardFormat,
  CardProject,
  DEFAULT_PHOTO_FILTER,
  PageKey,
  PaperSizeId,
  PhotoSlot,
  SlotShape,
  TextBlock,
} from '../types/card';
import { CARD_FORMATS, getPaperSizesForFormat } from '../data/formats';
import { LayoutSwitcher } from './LayoutSwitcher';
import { LayoutVariantId } from '../data/layouts';
import { CARD_FONTS } from '../data/fonts';
import { SelectionState } from './CardCanvas';
import { SlotShapePicker } from './SlotShapePicker';
import { PlacementControls, PlacementMode } from './PlacementControls';
import { FRAME_STYLES, getFrameStyle } from '../utils/frames';

export type InspectorTab = 'format' | 'photo' | 'text';

interface InspectorPanelProps {
  project: CardProject;
  activePage: PageKey;
  selection: SelectionState;
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  onChangeFormat: (format: CardFormat) => void;
  onChangePaperSize: (size: PaperSizeId) => void;
  onChangeCustomSize: (w: number, h: number) => void;
  onChangePaperColor: (color: string) => void;
  onToggleInsideFrame: (show: boolean) => void;
  onAddPhotoSlot: (shape?: SlotShape) => void;
  onAddTextBlock: () => void;
  onUpdateSlot: (slotId: string, updater: (s: PhotoSlot) => PhotoSlot) => void;
  onDeleteSlot: (slotId: string) => void;
  onUploadPhotoToSlot: (slotId: string, file: File) => void;
  onUpdateText: (textId: string, updater: (t: TextBlock) => TextBlock) => void;
  onDeleteText: (textId: string) => void;
  onApplyLayout: (variant: Exclude<LayoutVariantId, 'template'>) => void;
  onRestoreLayout: () => void;
}

const SHAPE_OPTIONS: { id: SlotShape; label: string }[] = [
  { id: 'rect', label: 'Rektangel' },
  { id: 'rounded', label: 'Rundad' },
  { id: 'arch', label: 'Valv' },
  { id: 'circle', label: 'Cirkel' },
];

/**
 * Centers a text block. Text x is the anchor depending on align (left edge, center,
 * or right edge) and y is always the vertical center of the block, so vertical
 * centering is simply y = 50. Horizontal centering measures the rendered block.
 */
function centerTextBlock(
  tb: TextBlock,
  mode: PlacementMode,
  onUpdateText: (textId: string, updater: (t: TextBlock) => TextBlock) => void
) {
  let x = tb.x;
  if (mode !== 'vertical') {
    let widthPct = 0;
    const el = document.querySelector<HTMLElement>('[data-text-id="' + CSS.escape(tb.id) + '"]');
    const card = el ? (el.offsetParent as HTMLElement | null) : null;
    if (el && card && card.clientWidth > 0) {
      widthPct = (el.offsetWidth / card.clientWidth) * 100;
    }
    if (tb.align === 'left') x = (100 - widthPct) / 2;
    else if (tb.align === 'right') x = (100 + widthPct) / 2;
    else x = 50;
    x = Number(Math.max(0, Math.min(100, x)).toFixed(1));
  }
  const y = mode !== 'horizontal' ? 50 : tb.y;
  onUpdateText(tb.id, (t) => ({ ...t, x, y }));
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  project,
  activePage,
  selection,
  activeTab,
  onChangeTab,
  onChangeFormat,
  onChangePaperSize,
  onChangeCustomSize,
  onChangePaperColor,
  onToggleInsideFrame,
  onAddPhotoSlot,
  onAddTextBlock,
  onUpdateSlot,
  onDeleteSlot,
  onUploadPhotoToSlot,
  onUpdateText,
  onDeleteText,
  onApplyLayout,
  onRestoreLayout,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const selectedSlot =
    selection.type === 'slot'
      ? project.photoSlots.find((s) => s.id === selection.id) ?? null
      : null;
  const selectedText =
    selection.type === 'text'
      ? project.textBlocks.find((t) => t.id === selection.id) ?? null
      : null;

  const paletteSwatches = [
    project.palette.primary,
    project.palette.accent,
    project.palette.text,
    '#FFFFFF',
    '#1F2421',
    '#8B2635',
    '#234333',
    '#C49A45',
  ].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);

  return (
    <aside className="flex h-full w-full flex-col border-l border-[#E5DFD5] bg-[#FAF8F4]">
      {/* Tab strip */}
      <div className="grid grid-cols-3 border-b border-[#EAE4D9] bg-white p-1.5 gap-1">
        {(
          [
            { id: 'format', label: 'Format', icon: LayoutTemplate },
            { id: 'photo', label: 'Foto', icon: Sliders },
            { id: 'text', label: 'Text', icon: Type },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-[#234333] text-white shadow-xs'
                  : 'text-[#5D5850] hover:bg-[#F3EFE8]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Quick Add Bar */}
      <div className="grid grid-cols-2 gap-2 border-b border-[#EAE4D9] bg-[#F5F1EA] px-3 py-2.5">
        <button
          type="button"
          onClick={() => onAddPhotoSlot()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCD4C6] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1E2A23] hover:border-[#234333]/50 hover:bg-[#FAF8F4] transition-colors"
        >
          <ImagePlus className="h-3.5 w-3.5 text-[#234333]" />
          <span>+ Fotoram</span>
        </button>
        <button
          type="button"
          onClick={onAddTextBlock}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCD4C6] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1E2A23] hover:border-[#234333]/50 hover:bg-[#FAF8F4] transition-colors"
        >
          <Type className="h-3.5 w-3.5 text-[#234333]" />
          <span>+ Textblock</span>
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Layout variants for current page */}
        <div className="rounded-xl border border-[#E4DDD1] bg-[#F6F2EA] p-2.5">
          <LayoutSwitcher
            page={activePage}
            current={project.pageLayouts?.[activePage]}
            onApply={onApplyLayout}
            onRestoreTemplate={onRestoreLayout}
            compact
          />
          {(project.stashedPhotos?.[activePage]?.length ?? 0) > 0 && (
            <p className="mt-1.5 text-[10px] text-[#6E6960]">
              {project.stashedPhotos?.[activePage]?.length} foto sparat från denna sida – återkommer när du väljer en layout med fler fotoramar.
            </p>
          )}
        </div>

        {/* FORMAT TAB */}
        {activeTab === 'format' && (
          <>
            <section className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                Kortformat
              </label>
              <div className="space-y-1.5">
                {CARD_FORMATS.map((fmt) => {
                  const active = project.format === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => onChangeFormat(fmt.id)}
                      className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                        active
                          ? 'border-[#234333] bg-white ring-1 ring-[#234333]'
                          : 'border-[#E3DCD0] bg-white/60 hover:bg-white'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#1E2A23]">
                        {fmt.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#6E6960]">
                        {fmt.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                Pappersstorlek
              </label>
              <select
                value={project.paperSize}
                onChange={(e) => onChangePaperSize(e.target.value as PaperSizeId)}
                className="w-full rounded-lg border border-[#DAD2C5] bg-white px-3 py-2 text-xs font-medium text-[#1E2A23] focus:border-[#234333] focus:outline-none"
              >
                {getPaperSizesForFormat(project.format).map((ps) => (
                  <option key={ps.id} value={ps.id}>
                    {ps.id === 'a4-folded-a5' ? '★ ' : ''}{ps.name} ({ps.description})
                    {ps.id === 'a4-folded-a5' ? ' – rekommenderas för vikt kort' : ''}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-[#7A756B]">
                {project.format === 'folded-4'
                  ? 'Vikt kort skrivs ut som dubbla uppslag, t.ex. A4 vikt till A5.'
                  : 'Platta kort utan veck – välj kortets egen storlek, t.ex. A5, A6 eller 10 × 15 cm.'}
              </p>

              {project.paperSize === 'custom' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] text-[#6E6960] mb-1">
                      Bredd (mm)
                    </label>
                    <input
                      type="number"
                      min={40}
                      max={420}
                      value={project.customWidthMm}
                      onChange={(e) =>
                        onChangeCustomSize(
                          Number(e.target.value),
                          project.customHeightMm
                        )
                      }
                      className="w-full rounded-lg border border-[#DAD2C5] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6E6960] mb-1">
                      Höjd (mm)
                    </label>
                    <input
                      type="number"
                      min={40}
                      max={420}
                      value={project.customHeightMm}
                      onChange={(e) =>
                        onChangeCustomSize(
                          project.customWidthMm,
                          Number(e.target.value)
                        )
                      }
                      className="w-full rounded-lg border border-[#DAD2C5] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-2.5 border-t border-[#EAE4D9] pt-4">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                Papper &amp; Insidor
              </label>

              <div className="flex items-center justify-between rounded-lg border border-[#E3DCD0] bg-white px-3 py-2">
                <span className="text-xs font-medium text-[#2A302C]">
                  Pappersfärg
                </span>
                <div className="flex items-center gap-1.5">
                  {['#FBF8F1', '#FFFFFF', '#F5EFE6', '#EFF3EE', '#FAF3F3'].map(
                    (c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => onChangePaperColor(c)}
                        className={`h-5 w-5 rounded-full border ${
                          project.palette.paper === c
                            ? 'ring-2 ring-[#234333] ring-offset-1'
                            : 'border-black/15'
                        }`}
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    )
                  )}
                  <input
                    type="color"
                    value={project.palette.paper}
                    onChange={(e) => onChangePaperColor(e.target.value)}
                    className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E3DCD0] bg-white px-3 py-2 text-xs text-[#2A302C]">
                <span className="font-medium">Dekorativ ram på insida/baksida</span>
                <input
                  type="checkbox"
                  checked={project.showInsideFrame}
                  onChange={(e) => onToggleInsideFrame(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#234333]"
                />
              </label>
            </section>
          </>
        )}

      {/* Add new photo slot with shape choice (always visible) */}
      <div className="border-b border-[#EAE4D9] bg-[#F5F1EA] px-3 pb-2.5">
        <div className="mb-1.5 text-[11px] font-semibold text-[#1E2A23]">+ Lägg till ny bildruta</div>
        <SlotShapePicker onPick={(shape) => onAddPhotoSlot(shape)} compact />
      </div>

        {/* PHOTO TAB */}
        {activeTab === 'photo' && (
          <>
            {!selectedSlot ? (
              <div className="rounded-xl border border-dashed border-[#D3CBBF] bg-white/70 p-5 text-center">
                <ImagePlus className="mx-auto h-7 w-7 text-[#8C857A]" />
                <p className="mt-2 text-xs font-medium text-[#3C423E]">
                  Välj en fotoram på kortet
                </p>
                <p className="mt-1 text-[11px] text-[#7A756B]">
                  Klicka på en fotoram för att klistra in bild (Ctrl+V), zooma,
                  rotera och justera filter — eller lägg till en ny fotoram ovan.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      onUploadPhotoToSlot(selectedSlot.id, f);
                      e.target.value = '';
                    }
                  }}
                />

                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E2A23]">
                    {selectedSlot.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteSlot(selectedSlot.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Ta bort bildruta</span>
                  </button>
                </div>

                {/* Upload / Remove image */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#234333] px-3 py-2 text-xs font-medium text-white hover:bg-[#1B3528]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{selectedSlot.photo ? 'Byt bild' : 'Ladda upp bild'}</span>
                  </button>
                  {selectedSlot.photo && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSlot(selectedSlot.id, (s) => ({
                          ...s,
                          photo: undefined,
                        }))
                      }
                      className="rounded-lg border border-[#DAD2C5] bg-white px-3 py-2 text-xs font-medium text-[#5A554C] hover:bg-[#F3EFE8]"
                    >
                      Ta bort bild
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#7A756B]">
                  Tips: Tryck <kbd className="rounded bg-[#EAE4D9] px-1 py-0.5 font-mono text-[10px]">Ctrl+V</kbd> / <kbd className="rounded bg-[#EAE4D9] px-1 py-0.5 font-mono text-[10px]">Cmd+V</kbd> för att klistra in en bild direkt från urklipp.
                </p>

                {/* Shape selector */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                    Form på fotoram
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {SHAPE_OPTIONS.map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() =>
                          onUpdateSlot(selectedSlot.id, (s) => ({
                            ...s,
                            shape: sh.id,
                          }))
                        }
                        className={`rounded-lg border py-1.5 text-[11px] font-medium transition-colors ${
                          selectedSlot.shape === sh.id
                            ? 'border-[#234333] bg-[#234333] text-white'
                            : 'border-[#DDD6C9] bg-white text-[#4C514D] hover:bg-[#F3EFE8]'
                        }`}
                      >
                        {sh.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fit mode */}
                {selectedSlot.photo && (
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                      Bildpassning
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'cover', label: 'Fyll ram' },
                          { id: 'contain', label: 'Visa hela bilden' },
                        ] as const
                      ).map((m) => {
                        const active = (selectedSlot.fitMode ?? 'cover') === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              onUpdateSlot(selectedSlot.id, (sl) => ({
                                ...sl,
                                fitMode: m.id,
                                photo: sl.photo
                                  ? { ...sl.photo, zoom: 1, offsetX: 0, offsetY: 0 }
                                  : sl.photo,
                              }))
                            }
                            className={
                              'rounded-lg border py-1.5 text-[11px] font-medium transition-colors ' +
                              (active
                                ? 'border-[#234333] bg-[#234333] text-white'
                                : 'border-[#DDD6C9] bg-white text-[#4C514D] hover:bg-[#F3EFE8]')
                            }
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Zoom & Rotate */}
                {selectedSlot.photo && (
                  <div className="space-y-3 rounded-xl border border-[#E5DFD5] bg-white p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                        Zoom &amp; Rotation
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSlot(selectedSlot.id, (s) =>
                            s.photo
                              ? {
                                  ...s,
                                  photo: {
                                    ...s.photo,
                                    zoom: 1,
                                    rotation: 0,
                                    offsetX: 0,
                                    offsetY: 0,
                                  },
                                }
                              : s
                          )
                        }
                        className="text-[11px] font-medium text-[#234333] hover:underline"
                      >
                        Återställ bild
                      </button>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-[#5D5850]">
                        <span>Zoom (eller skrolla på bilden)</span>
                        <span>{Math.round(selectedSlot.photo.zoom * 100)} %</span>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={300}
                        value={Math.round(selectedSlot.photo.zoom * 100)}
                        onChange={(e) => {
                          const val = Number(e.target.value) / 100;
                          onUpdateSlot(selectedSlot.id, (s) =>
                            s.photo ? { ...s, photo: { ...s.photo, zoom: val } } : s
                          );
                        }}
                        className="mt-1 w-full"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-[#5D5850]">
                        <span>Rotera</span>
                        <span>{selectedSlot.photo.rotation}°</span>
                      </div>
                      <input
                        type="range"
                        min={-45}
                        max={45}
                        value={Math.max(-45, Math.min(45, selectedSlot.photo.rotation))}
                        onChange={(e) => {
                          const deg = Number(e.target.value);
                          onUpdateSlot(selectedSlot.id, (s) =>
                            s.photo
                              ? { ...s, photo: { ...s.photo, rotation: deg } }
                              : s
                          );
                        }}
                        className="mt-1 w-full"
                      />
                      <div className="mt-1.5 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSlot(selectedSlot.id, (s) =>
                              s.photo
                                ? {
                                    ...s,
                                    photo: {
                                      ...s.photo,
                                      rotation: ((s.photo.rotation - 90 + 180) % 360) - 180,
                                    },
                                  }
                                : s
                            )
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-[#E0D9CD] bg-[#FAF8F4] py-1 text-[11px] text-[#3C423E] hover:bg-[#EFEAE0]"
                        >
                          <RotateCcw className="h-3 w-3" /> -90°
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSlot(selectedSlot.id, (s) =>
                              s.photo
                                ? {
                                    ...s,
                                    photo: {
                                      ...s.photo,
                                      rotation: ((s.photo.rotation + 90 + 180) % 360) - 180,
                                    },
                                  }
                                : s
                            )
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-[#E0D9CD] bg-[#FAF8F4] py-1 text-[11px] text-[#3C423E] hover:bg-[#EFEAE0]"
                        >
                          <RotateCw className="h-3 w-3" /> +90°
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Photo Filters */}
                {selectedSlot.photo && (
                  <div className="space-y-2.5 rounded-xl border border-[#E5DFD5] bg-white p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                        Fotofilter
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSlot(selectedSlot.id, (s) =>
                            s.photo
                              ? {
                                  ...s,
                                  photo: {
                                    ...s.photo,
                                    filter: { ...DEFAULT_PHOTO_FILTER },
                                  },
                                }
                              : s
                          )
                        }
                        className="text-[11px] font-medium text-[#234333] hover:underline"
                      >
                        Återställ
                      </button>
                    </div>

                    {(
                      [
                        { key: 'brightness', label: 'Ljusstyrka', min: 50, max: 150, suffix: '%' },
                        { key: 'contrast', label: 'Kontrast', min: 50, max: 150, suffix: '%' },
                        { key: 'saturation', label: 'Färgmättnad', min: 0, max: 200, suffix: '%' },
                        { key: 'warmth', label: 'Varm / Vintage', min: 0, max: 100, suffix: '%' },
                      ] as const
                    ).map(({ key, label, min, max, suffix }) => (
                      <div key={key}>
                        <div className="flex justify-between text-[11px] text-[#5D5850]">
                          <span>{label}</span>
                          <span>
                            {selectedSlot.photo!.filter[key]}
                            {suffix}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          value={selectedSlot.photo!.filter[key]}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            onUpdateSlot(selectedSlot.id, (s) =>
                              s.photo
                                ? {
                                    ...s,
                                    photo: {
                                      ...s.photo,
                                      filter: { ...s.photo.filter, [key]: val },
                                    },
                                  }
                                : s
                            );
                          }}
                          className="mt-0.5 w-full"
                        />
                      </div>
                    ))}

                    <label className="flex cursor-pointer items-center justify-between pt-1 text-xs text-[#2A302C]">
                      <span className="font-medium">Svartvitt (S/V)</span>
                      <input
                        type="checkbox"
                        checked={selectedSlot.photo.filter.grayscale}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          onUpdateSlot(selectedSlot.id, (s) =>
                            s.photo
                              ? {
                                  ...s,
                                  photo: {
                                    ...s.photo,
                                    filter: { ...s.photo.filter, grayscale: checked },
                                  },
                                }
                              : s
                          );
                        }}
                        className="h-4 w-4 rounded accent-[#234333]"
                      />
                    </label>
                  </div>
                )}

                {/* Edge feathering */}
                {selectedSlot.photo && (
                  <div className="space-y-2.5 rounded-xl border border-[#E5DFD5] bg-white p-3">
                    <label className="flex cursor-pointer items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1E2A23]">
                        Tona ut kanter (ingen ram)
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedSlot.fadeEdge)}
                        onChange={(e) =>
                          onUpdateSlot(selectedSlot.id, (s) => ({
                            ...s,
                            fadeEdge: e.target.checked,
                            fadeStrength: s.fadeStrength ?? 35,
                          }))
                        }
                        className="h-4 w-4 rounded accent-[#234333]"
                      />
                    </label>
                    {selectedSlot.fadeEdge && (
                      <div>
                        <div className="flex justify-between text-[11px] text-[#5D5850]">
                          <span>Uttoning</span>
                          <span>{selectedSlot.fadeStrength ?? 35} %</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={80}
                          step={1}
                          value={selectedSlot.fadeStrength ?? 35}
                          onChange={(e) =>
                            onUpdateSlot(selectedSlot.id, (s) => ({
                              ...s,
                              fadeStrength: Number(e.target.value),
                            }))
                          }
                          className="mt-0.5 w-full"
                        />
                        <p className="mt-1 text-[10px] leading-snug text-[#8A8377]">
                          Bildens kanter tonas mjukt ut så att fotot smälter ihop med bakgrunden.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <PlacementControls
                  onPlace={(mode: PlacementMode) =>
                    onUpdateSlot(selectedSlot.id, (sl) => ({
                      ...sl,
                      x: mode !== 'vertical' ? Number(((100 - sl.w) / 2).toFixed(1)) : sl.x,
                      y: mode !== 'horizontal' ? Number(((100 - sl.h) / 2).toFixed(1)) : sl.y,
                    }))
                  }
                />

                {/* Frame border & size */}
                <div className="space-y-2.5 rounded-xl border border-[#E5DFD5] bg-white p-3">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                    Ram &amp; Storlek
                  </span>

                  <div className="grid grid-cols-3 gap-1.5">
                    {FRAME_STYLES.map((f) => {
                      const active = getFrameStyle(selectedSlot) === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            onUpdateSlot(selectedSlot.id, (sl) => ({
                              ...sl,
                              frameStyle: f.id,
                              borderWidth: (sl.borderWidth ?? 0) > 0 ? sl.borderWidth : 2,
                            }))
                          }
                          className={
                            'min-h-[40px] rounded-lg border px-1 py-1.5 text-[11px] font-medium transition-colors ' +
                            (active
                              ? 'border-[#234333] bg-[#234333] text-white'
                              : 'border-[#E2DBD0] bg-[#FAF8F4] text-[#3C423E] hover:bg-[#F2EDE3]')
                          }
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-[#5D5850]">
                      <span>Ramtjocklek</span>
                      <span>{selectedSlot.borderWidth ?? 0} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={0.5}
                      value={selectedSlot.borderWidth ?? 0}
                      onChange={(e) =>
                        onUpdateSlot(selectedSlot.id, (s) => ({
                          ...s,
                          borderWidth: Number(e.target.value),
                        }))
                      }
                      className="mt-0.5 w-full"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#5D5850]">Ramfärg</span>
                    <div className="flex items-center gap-1">
                      {paletteSwatches.slice(0, 6).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            onUpdateSlot(selectedSlot.id, (s) => ({
                              ...s,
                              borderColor: c,
                            }))
                          }
                          className="h-4 w-4 rounded-full border border-black/15"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                      <input
                        type="color"
                        value={
                          selectedSlot.borderColor ||
                          project.palette.accent ||
                          '#C49A45'
                        }
                        onChange={(e) =>
                          onUpdateSlot(selectedSlot.id, (s) => ({
                            ...s,
                            borderColor: e.target.value,
                          }))
                        }
                        className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <div className="flex justify-between text-[10px] text-[#6E6960]">
                        <span>Bredd</span>
                        <span>{Math.round(selectedSlot.w)}%</span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={95}
                        value={Math.round(selectedSlot.w)}
                        onChange={(e) => {
                          const w = Number(e.target.value);
                          // Keep the centre fixed (clamped to the card edges).
                          onUpdateSlot(selectedSlot.id, (s) => {
                            const cx = s.x + s.w / 2;
                            const x = Math.max(0, Math.min(100 - w, cx - w / 2));
                            return { ...s, w, x: Number(x.toFixed(1)) };
                          });
                        }}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-[#6E6960]">
                        <span>Höjd</span>
                        <span>{Math.round(selectedSlot.h)}%</span>
                      </div>
                      <input
                        type="range"
                        min={12}
                        max={95}
                        value={Math.round(selectedSlot.h)}
                        onChange={(e) => {
                          const h = Number(e.target.value);
                          // Keep the centre fixed (clamped to the card edges).
                          onUpdateSlot(selectedSlot.id, (s) => {
                            const cy = s.y + s.h / 2;
                            const y = Math.max(0, Math.min(100 - h, cy - h / 2));
                            return { ...s, h, y: Number(y.toFixed(1)) };
                          });
                        }}
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* TEXT TAB */}
        {activeTab === 'text' && (
          <>
            {!selectedText ? (
              <div className="rounded-xl border border-dashed border-[#D3CBBF] bg-white/70 p-5 text-center">
                <Type className="mx-auto h-7 w-7 text-[#8C857A]" />
                <p className="mt-2 text-xs font-medium text-[#3C423E]">
                  Välj ett textblock på kortet
                </p>
                <p className="mt-1 text-[11px] text-[#7A756B]">
                  Klicka på en text för att ändra ord, typsnitt, storlek och
                  färg — eller lägg till ett nytt textblock på {activePage === 'front' ? 'framsidan' : 'den här sidan'}.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E2A23]">
                    Redigera text
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteText(selectedText.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Ta bort</span>
                  </button>
                </div>

                <textarea
                  rows={3}
                  data-text-editor={selectedText.id}
                  value={selectedText.text}
                  onChange={(e) =>
                    onUpdateText(selectedText.id, (t) => ({
                      ...t,
                      text: e.target.value,
                    }))
                  }
                  placeholder="Skriv din hälsning här..."
                  className="w-full rounded-xl border border-[#DAD2C5] bg-white p-2.5 text-sm text-[#1E2A23] focus:border-[#234333] focus:outline-none"
                />

                {/* Font selector */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                    Typsnitt (stöder å ä ö)
                  </label>
                  <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto rounded-xl border border-[#E5DFD5] bg-white p-1.5">
                    {CARD_FONTS.map((font) => {
                      const active =
                        selectedText.fontFamily.toLowerCase() ===
                        font.name.toLowerCase();
                      return (
                        <button
                          key={font.name}
                          type="button"
                          onClick={() =>
                            onUpdateText(selectedText.id, (t) => ({
                              ...t,
                              fontFamily: font.name,
                            }))
                          }
                          className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                            active
                              ? 'bg-[#234333] text-white'
                              : 'text-[#242B27] hover:bg-[#F3EFE8]'
                          }`}
                        >
                          <span
                            className="text-sm"
                            style={{ fontFamily: font.cssFamily }}
                          >
                            {font.label}
                          </span>
                          <span
                            className={`text-[10px] ${
                              active ? 'text-white/75' : 'text-[#8B857B]'
                            }`}
                          >
                            {font.category}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Size & Letter spacing */}
                <div className="space-y-3 rounded-xl border border-[#E5DFD5] bg-white p-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-[#5D5850]">
                      <span>Textstorlek</span>
                      <span>{Math.round(selectedText.fontSize)} px</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={96}
                      value={Math.round(selectedText.fontSize)}
                      onChange={(e) =>
                        onUpdateText(selectedText.id, (t) => ({
                          ...t,
                          fontSize: Number(e.target.value),
                        }))
                      }
                      className="mt-1 w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-[#5D5850]">
                      <span>Textbredd</span>
                      <span>{Math.round(selectedText.maxWidth ?? 90)} %</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={96}
                      value={Math.round(selectedText.maxWidth ?? 90)}
                      onChange={(e) =>
                        onUpdateText(selectedText.id, (t) => ({
                          ...t,
                          maxWidth: Number(e.target.value),
                        }))
                      }
                      className="mt-1 w-full"
                    />
                    <p className="mt-1 text-[10px] text-[#8A8378]">Tips: dra i handtagen på texten för att ändra bredd och storlek direkt på kortet.</p>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-[#5D5850]">
                      <span>Teckenavstånd</span>
                      <span>{((selectedText.letterSpacing || 0) * 100).toFixed(0)} %</span>
                    </div>
                    <input
                      type="range"
                      min={-5}
                      max={35}
                      value={Math.round((selectedText.letterSpacing || 0) * 100)}
                      onChange={(e) =>
                        onUpdateText(selectedText.id, (t) => ({
                          ...t,
                          letterSpacing: Number(e.target.value) / 100,
                        }))
                      }
                      className="mt-1 w-full"
                    />
                  </div>

                  {/* Weight, italic, alignment */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <select
                      value={String(selectedText.fontWeight || 400)}
                      onChange={(e) =>
                        onUpdateText(selectedText.id, (t) => ({
                          ...t,
                          fontWeight: Number(e.target.value),
                        }))
                      }
                      className="flex-1 rounded-lg border border-[#DAD2C5] bg-[#FAF8F4] px-2 py-1.5 text-xs text-[#1E2A23]"
                    >
                      <option value="300">Tunn</option>
                      <option value="400">Normal</option>
                      <option value="500">Medium</option>
                      <option value="600">Halvfet</option>
                      <option value="700">Fet</option>
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateText(selectedText.id, (t) => ({
                          ...t,
                          italic: !t.italic,
                        }))
                      }
                      className={`rounded-lg border p-1.5 ${
                        selectedText.italic
                          ? 'border-[#234333] bg-[#234333] text-white'
                          : 'border-[#DAD2C5] bg-[#FAF8F4] text-[#3C423E]'
                      }`}
                      title="Kursiv"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>

                    <div className="flex rounded-lg border border-[#DAD2C5] bg-[#FAF8F4] p-0.5">
                      {(
                        [
                          { id: 'left', icon: AlignLeft },
                          { id: 'center', icon: AlignCenter },
                          { id: 'right', icon: AlignRight },
                        ] as const
                      ).map(({ id, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            onUpdateText(selectedText.id, (t) => ({
                              ...t,
                              align: id,
                            }))
                          }
                          className={`rounded p-1 ${
                            selectedText.align === id
                              ? 'bg-[#234333] text-white'
                              : 'text-[#5D5850]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Color swatches */}
                <div className="space-y-1.5 rounded-xl border border-[#E5DFD5] bg-white p-3">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
                    Textfärg
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {paletteSwatches.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() =>
                          onUpdateText(selectedText.id, (t) => ({ ...t, color }))
                        }
                        className={`h-6 w-6 rounded-full border transition-transform hover:scale-105 ${
                          selectedText.color.toLowerCase() === color.toLowerCase()
                            ? 'ring-2 ring-[#234333] ring-offset-1'
                            : 'border-black/15'
                        }`}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                    <input
                      type="color"
                      value={selectedText.color}
                      onChange={(e) =>
                        onUpdateText(selectedText.id, (t) => ({
                          ...t,
                          color: e.target.value,
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                </div>

                <PlacementControls onPlace={(mode: PlacementMode) => centerTextBlock(selectedText, mode, onUpdateText)} />
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
