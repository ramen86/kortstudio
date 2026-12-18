import React from 'react';
import { BookOpen, Eye, ImagePlus, Layers, LayoutTemplate, Pencil, Sparkles, Type } from 'lucide-react';
import {
  CardFormat,
  CardProject,
  CardTemplate,
  CategoryId,
  DEFAULT_PHOTO_FILTER,
  PageKey,
  PaperSizeId,
  PhotoSlot,
  SlotShape,
  TextBlock,
} from './types/card';
import { getFormatDefinition, getPageDimensionsMm, PAGE_LABELS, paperSizeForFormatChange } from './data/formats';
import { applyLayoutVariant, LayoutVariantId, restoreTemplateLayout } from './data/layouts';
import { createBlankTemplate } from './data/fallbackTemplates';
import { FALLBACK_TEMPLATES } from './data/fallbackTemplates';
import { loadRuntimeTemplates } from './utils/templates';
import {
  downloadProjectJson,
  loadProjectFromLocalStorage,
  readProjectJsonFile,
  saveProjectToLocalStorage,
} from './utils/storage';
import { defaultExportBaseName } from './utils/export';
import { Header } from './components/Header';
import { TemplateGallery } from './components/TemplateGallery';
import { CardCanvas, SelectionState } from './components/CardCanvas';
import { SpreadPreview } from './components/SpreadPreview';
import { InspectorPanel, InspectorTab } from './components/InspectorPanel';
import { ExportModal } from './components/ExportModal';
import { SlotShapePicker } from './components/SlotShapePicker';

function createProjectFromTemplate(
  tpl: CardTemplate,
  existing?: CardProject | null,
  keepContent = false
): CardProject {
  // Dedicated suites always switch the project to their own format.
  const isSuite = tpl.suiteType === 'folded-4' || tpl.suiteType === 'double';
  const format = isSuite
    ? (tpl.suiteType as CardFormat)
    : existing && keepContent
    ? existing.format
    : tpl.defaultFormat || 'folded-4';
  const paperSize = isSuite
    ? tpl.suiteType === 'folded-4'
      ? 'a4-folded-a5'
      : 'a5'
    : existing && keepContent
    ? existing.paperSize
    : tpl.defaultPaperSize || 'a4-folded-a5';

  // Preserve uploaded photos by page & index when switching templates
  const nextSlots: PhotoSlot[] = tpl.photoSlots.map((slot) => ({
    ...slot,
    photo: undefined,
  }));

  if (existing && keepContent) {
    const existingWithPhotos = existing.photoSlots.filter((s) => s.photo?.src);
    const usedIds = new Set<string>();

    // First pass: match same page
    for (const target of nextSlots) {
      const match = existingWithPhotos.find(
        (s) => s.page === target.page && !usedIds.has(s.id)
      );
      if (match?.photo) {
        target.photo = { ...match.photo };
        usedIds.add(match.id);
      }
    }
    // Second pass: place any remaining photos into empty slots
    for (const target of nextSlots) {
      if (target.photo) continue;
      const match = existingWithPhotos.find((s) => !usedIds.has(s.id));
      if (match?.photo) {
        target.photo = { ...match.photo };
        usedIds.add(match.id);
      }
    }
  }

  // Preserve custom text content when switching templates
  const nextTexts: TextBlock[] = tpl.textBlocks.map((tb) => ({ ...tb }));
  if (existing && keepContent) {
    const usedTextIds = new Set<string>();
    for (const target of nextTexts) {
      const match = existing.textBlocks.find(
        (t) => t.page === target.page && !usedTextIds.has(t.id)
      );
      if (match) {
        target.text = match.text;
        usedTextIds.add(match.id);
      }
    }
  }

  const formatPaper = paperSizeForFormatChange(format, paperSize);

  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    category: (tpl.category as CategoryId) || 'julkort',
    templateId: tpl.id,
    templateName: tpl.name,
    backgroundImage: tpl.backgroundImage,
    pageBackgrounds: tpl.pageBackgrounds ? { ...tpl.pageBackgrounds } : undefined,
    suiteType: tpl.suiteType,
    showInsideFrame: !tpl.isBlank,
    palette: { ...tpl.palette },
    format,
    paperSize: formatPaper,
    customWidthMm: existing?.customWidthMm ?? 148.5,
    customHeightMm: existing?.customHeightMm ?? 210,
    photoSlots: nextSlots,
    textBlocks: nextTexts,
    stashedPhotos: existing && keepContent ? existing.stashedPhotos : undefined,
    pageLayouts: undefined,
  };
}

function readImageNaturalSize(src: string): Promise<{ w: number; h: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Kunde inte läsa bildfilen.'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [templates, setTemplates] = React.useState<CardTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = React.useState(true);
  const [activeCategory, setActiveCategory] = React.useState<CategoryId>('julkort');
  const [keepContentOnSwitch, setKeepContentOnSwitch] = React.useState(true);
  const [project, setProject] = React.useState<CardProject>(() => {
    const saved = loadProjectFromLocalStorage();
    if (saved) {
      return { ...saved, paperSize: paperSizeForFormatChange(saved.format, saved.paperSize) };
    }
    return createProjectFromTemplate(FALLBACK_TEMPLATES[0]);
  });

  const [activePage, setActivePage] = React.useState<PageKey>('front');
  const [viewMode, setViewMode] = React.useState<'edit' | 'spread'>('edit');
  const [selection, setSelection] = React.useState<SelectionState>({
    type: null,
    id: null,
  });
  const [inspectorTab, setInspectorTab] = React.useState<InspectorTab>('format');
  const [exportOpen, setExportOpen] = React.useState(false);

  /**
   * Copies the live value of any open text editor (inline on the card or in the
   * inspector) into project state, then blurs it. Guarantees exports use the
   * latest edited text even if the edit has not been committed yet
   * (e.g. IME composition or pending input).
   */
  const flushActiveTextEditors = () => {
    const editors = Array.from(
      document.querySelectorAll<HTMLTextAreaElement>('textarea[data-text-editor]')
    );
    if (editors.length === 0) return;
    const updates = new Map<string, string>();
    for (const el of editors) {
      const id = el.getAttribute('data-text-editor');
      // The focused editor wins if the same text is open both inline and in the inspector.
      if (id && (!updates.has(id) || el === document.activeElement)) updates.set(id, el.value);
    }
    setProject((prev) => {
      let changed = false;
      const textBlocks = prev.textBlocks.map((t) => {
        const v = updates.get(t.id);
        if (v !== undefined && v !== t.text) {
          changed = true;
          return { ...t, text: v };
        }
        return t;
      });
      return changed ? { ...prev, textBlocks } : prev;
    });
  };
  const [savedStatus, setSavedStatus] = React.useState<'saved' | 'saving'>('saved');
  // Flush text editors on pointerdown (capture phase), BEFORE the focused textarea
  // blurs, so DOM text that React has not committed yet is kept.
  const flushRef = React.useRef<() => void>(() => {});
  React.useEffect(() => {
    const onDown = () => flushRef.current();
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, []);
  flushRef.current = flushActiveTextEditors;

  const [toast, setToast] = React.useState<string | null>(null);
  const [showGalleryMobile, setShowGalleryMobile] = React.useState(false);
  // Mobile (< lg) bottom tab navigation: Mallar / Kort / Redigera
  const [mobileTab, setMobileTab] = React.useState<'templates' | 'card' | 'edit'>('card');

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Load runtime templates from batch-1.json + batch-2.json
  React.useEffect(() => {
    let cancelled = false;
    loadRuntimeTemplates().then(({ templates: loaded }) => {
      if (cancelled) return;
      setTemplates(loaded);
      setLoadingTemplates(false);

      // If no saved project exists and we're still on the placeholder fallback, switch to first loaded template
      const hadSaved = Boolean(loadProjectFromLocalStorage());
      if (!hadSaved && loaded.length > 0) {
        setProject(createProjectFromTemplate(loaded[0]));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Autosave to localStorage
  React.useEffect(() => {
    setSavedStatus('saving');
    const timer = window.setTimeout(() => {
      saveProjectToLocalStorage({
        ...project,
        updatedAt: new Date().toISOString(),
      });
      setSavedStatus('saved');
    }, 450);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Ensure activePage is valid for current format
  const formatDef = getFormatDefinition(project.format);
  React.useEffect(() => {
    if (!formatDef.pages.includes(activePage)) {
      setActivePage('front');
    }
  }, [formatDef.pages, activePage]);

  // Upload image helper
  const handleUploadPhotoToSlot = React.useCallback(
    async (slotId: string, file: File) => {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const natural = await readImageNaturalSize(dataUrl);
        setProject((prev) => ({
          ...prev,
          photoSlots: prev.photoSlots.map((s) =>
            s.id === slotId
              ? {
                  ...s,
                  photo: {
                    src: dataUrl,
                    offsetX: 0,
                    offsetY: 0,
                    zoom: 1,
                    rotation: 0,
                    filter: { ...DEFAULT_PHOTO_FILTER },
                    naturalWidth: natural?.w,
                    naturalHeight: natural?.h,
                  },
                }
              : s
          ),
        }));
        setSelection({ type: 'slot', id: slotId });
        setInspectorTab('photo');
        showToast('Bild infogad! Dra för att justera eller skrolla för zoom.');
      } catch {
        showToast('Kunde inte läsa bilden.');
      }
    },
    [showToast]
  );

  // Global Ctrl+V / Cmd+V image paste handler
  React.useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      // Do not hijack paste inside text inputs/textareas unless clipboard contains an image
      const items = e.clipboardData?.items;
      if (!items) return;
      let imageFile: File | null = null;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          imageFile = items[i].getAsFile();
          break;
        }
      }
      if (!imageFile) return;

      e.preventDefault();

      // Target: selected photo slot -> first empty slot on activePage -> first slot on activePage -> first empty slot anywhere
      let targetSlotId: string | null = null;
      if (selection.type === 'slot' && selection.id) {
        targetSlotId = selection.id;
      } else {
        const emptyOnPage = project.photoSlots.find(
          (s) => s.page === activePage && !s.photo
        );
        const anyOnPage = project.photoSlots.find((s) => s.page === activePage);
        const anyEmpty = project.photoSlots.find((s) => !s.photo);
        targetSlotId = emptyOnPage?.id ?? anyOnPage?.id ?? anyEmpty?.id ?? null;
      }

      if (targetSlotId) {
        handleUploadPhotoToSlot(targetSlotId, imageFile);
      } else {
        // Create a new slot on activePage and insert the pasted image
        const newId = `slot-${Date.now()}`;
        setProject((prev) => ({
          ...prev,
          photoSlots: [
            ...prev.photoSlots,
            {
              id: newId,
              page: activePage,
              label: 'Inklistrat foto',
              shape: 'rounded',
              x: 15,
              y: 18,
              w: 70,
              h: 50,
              borderColor: prev.palette.accent,
              borderWidth: 2,
            },
          ],
        }));
        handleUploadPhotoToSlot(newId, imageFile);
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [activePage, handleUploadPhotoToSlot, project.photoSlots, selection]);

  // Global Delete / Backspace handler for removing the photo from the selected slot
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      if (selection.type !== 'slot' || !selection.id) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const slot = project.photoSlots.find((s) => s.id === selection.id);
      if (!slot) return;

      e.preventDefault();
      if (slot.photo?.src) {
        setProject((prev) => ({
          ...prev,
          photoSlots: prev.photoSlots.map((s) =>
            s.id === slot.id ? { ...s, photo: undefined } : s
          ),
        }));
        showToast('Bild borttagen.');
      } else {
        setProject((prev) => ({
          ...prev,
          photoSlots: prev.photoSlots.filter((s) => s.id !== slot.id),
        }));
        setSelection({ type: null, id: null });
        showToast('Bildram borttagen.');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project.photoSlots, selection, showToast]);

  // Global Delete / Backspace handler for removing the photo from the selected slot
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      if (selection.type !== 'slot' || !selection.id) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const slot = project.photoSlots.find((s) => s.id === selection.id);
      if (!slot) return;

      e.preventDefault();
      if (slot.photo?.src) {
        setProject((prev) => ({
          ...prev,
          photoSlots: prev.photoSlots.map((s) =>
            s.id === slot.id ? { ...s, photo: undefined } : s
          ),
        }));
        showToast('Bild borttagen.');
      } else {
        setProject((prev) => ({
          ...prev,
          photoSlots: prev.photoSlots.filter((s) => s.id !== slot.id),
        }));
        setSelection({ type: null, id: null });
        showToast('Bildram borttagen.');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project.photoSlots, selection, showToast]);

  const handleSelect = (sel: SelectionState) => {
    setSelection(sel);
    if (sel.type === 'slot') setInspectorTab('photo');
    else if (sel.type === 'text') setInspectorTab('text');
  };

  const handleSelectTemplate = (tpl: CardTemplate) => {
    setProject((prev) => createProjectFromTemplate(tpl, prev, keepContentOnSwitch));
    setSelection({ type: null, id: null });
    setShowGalleryMobile(false);
    setMobileTab('card');
    showToast(`Mall "${tpl.name}" vald`);
  };

  const handleChangeFormat = (format: CardFormat) => {
    setProject((prev) => ({
      ...prev,
      format,
      paperSize: paperSizeForFormatChange(format, prev.paperSize),
    }));
    setSelection({ type: null, id: null });
  };

  const findCurrentTemplate = (p: CardProject): CardTemplate => {
    const found = templates.find((t) => t.id === p.templateId);
    if (found) return found;
    if (p.templateId.startsWith('blank-')) return createBlankTemplate(p.category);
    return FALLBACK_TEMPLATES.find((t) => t.id === p.templateId) ?? FALLBACK_TEMPLATES[0];
  };

  const handleApplyLayout = (variant: Exclude<LayoutVariantId, 'template'>) => {
    setProject((prev) => {
      const d = getPageDimensionsMm(prev.paperSize, prev.customWidthMm, prev.customHeightMm);
      return applyLayoutVariant(prev, activePage, variant, d.widthMm / d.heightMm);
    });
    setViewMode('edit');
    setSelection({ type: null, id: null });
  };

  const handleRestoreLayout = () => {
    setProject((prev) => {
      const tpl = findCurrentTemplate(prev);
      return restoreTemplateLayout(prev, activePage, tpl.photoSlots, tpl.textBlocks);
    });
    setViewMode('edit');
    setSelection({ type: null, id: null });
  };

  const categoryCounts = React.useMemo(() => {
    const map: Record<string, number> = {};
    templates.forEach((t) => {
      const c = t.category || 'julkort';
      map[c] = (map[c] || 0) + 1;
    });
    return map;
  }, [templates]);

  const handleUpdateSlot = (
    slotId: string,
    updater: (slot: PhotoSlot) => PhotoSlot
  ) => {
    setProject((prev) => ({
      ...prev,
      photoSlots: prev.photoSlots.map((s) => (s.id === slotId ? updater(s) : s)),
    }));
  };

  const handleDeleteSlot = (slotId: string) => {
    setProject((prev) => ({
      ...prev,
      photoSlots: prev.photoSlots.filter((s) => s.id !== slotId),
    }));
    setSelection({ type: null, id: null });
  };

  const handleAddPhotoSlot = (shape: SlotShape = 'rounded') => {
    const id = `slot-${Date.now()}`;
    const pageSlots = project.photoSlots.filter((s) => s.page === activePage);
    const n = pageSlots.length;
    const slotDims = getPageDimensionsMm(project.paperSize, project.customWidthMm, project.customHeightMm);
    const aspect = slotDims.widthMm / slotDims.heightMm;
    let w = 56;
    let h = 40;
    if (shape === 'circle') {
      w = 46;
      h = Math.round(46 * aspect * 10) / 10;
    } else if (shape === 'arch') {
      w = 46;
      h = 52;
    }
    // Stagger so a new slot never hides completely under an existing one.
    const offset = (n % 5) * 5;
    const x = Math.max(2, Math.min(100 - w - 2, (100 - w) / 2 + offset - (n > 0 ? 6 : 0)));
    const y = Math.max(2, Math.min(100 - h - 2, (100 - h) / 2 + offset - (n > 0 ? 6 : 0)));
    const newSlot: PhotoSlot = {
      id,
      page: activePage,
      label: 'Nytt foto',
      shape,
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      w,
      h,
      borderColor: project.palette.accent,
      borderWidth: 2,
    };
    setProject((prev) => ({
      ...prev,
      photoSlots: [...prev.photoSlots, newSlot],
    }));
    setViewMode('edit');
    setSelection({ type: 'slot', id });
    setInspectorTab('photo');
  };

  const handleUpdateText = (
    textId: string,
    updater: (tb: TextBlock) => TextBlock
  ) => {
    setProject((prev) => ({
      ...prev,
      textBlocks: prev.textBlocks.map((t) => (t.id === textId ? updater(t) : t)),
    }));
  };

  const handleDeleteText = (textId: string) => {
    setProject((prev) => ({
      ...prev,
      textBlocks: prev.textBlocks.filter((t) => t.id !== textId),
    }));
    setSelection({ type: null, id: null });
  };

  const handleAddTextBlock = () => {
    const id = `txt-${Date.now()}`;
    const newText: TextBlock = {
      id,
      page: activePage,
      text: 'Ny hälsning',
      x: 50,
      y: 82,
      fontFamily: 'Playfair Display',
      fontSize: 26,
      color: project.palette.text || '#1E2A23',
      align: 'center',
      fontWeight: 500,
    };
    setProject((prev) => ({
      ...prev,
      textBlocks: [...prev.textBlocks, newText],
    }));
    setViewMode('edit');
    setSelection({ type: 'text', id });
    setInspectorTab('text');
  };

  const handleLoadJson = async (file: File) => {
    try {
      const loaded = await readProjectJsonFile(file);
      setProject({ ...loaded, paperSize: paperSizeForFormatChange(loaded.format, loaded.paperSize) });
      setActiveCategory(loaded.category || 'julkort');
      setSelection({ type: null, id: null });
      showToast(`Projekt "${loaded.templateName}" laddat!`);
    } catch {
      showToast('Kunde inte öppna projektfilen.');
    }
  };

  const dims = getPageDimensionsMm(
    project.paperSize,
    project.customWidthMm,
    project.customHeightMm
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F4F0E8] max-lg:h-dvh max-lg:min-h-dvh max-lg:overflow-x-hidden">
      <Header
        activeCategory={activeCategory}
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          setShowGalleryMobile(true);
          setMobileTab('templates');
        }}
        onOpenExport={() => {
            flushActiveTextEditors();
            const active = document.activeElement;
            if (active instanceof HTMLElement) active.blur();
            setExportOpen(true);
          }}
        onSaveJson={() => {
          const entered = window.prompt('Filnamn för projektfilen (.json):', defaultExportBaseName(project));
          if (entered === null) return;
          downloadProjectJson(project, entered);
          showToast('Projektfil (.json) nedladdad!');
        }}
        onLoadJson={handleLoadJson}
        savedStatus={savedStatus}
        showGalleryMobile={showGalleryMobile}
        onToggleGalleryMobile={() => setShowGalleryMobile((v) => !v)}
        format={project.format}
        onChangeFormat={handleChangeFormat}
        categoryCounts={categoryCounts}
      />

      {/* Main 3-column Studio Workspace */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Left: Template Gallery */}
        <div
          className={`${
            mobileTab === 'templates' ? 'flex' : 'hidden'
          } w-full lg:static lg:block lg:w-72 xl:w-80 shrink-0 h-full`}
        >
          <TemplateGallery
            templates={templates}
            activeCategory={activeCategory}
            onSelectCategory={(cat) => setActiveCategory(cat)}
            activeTemplateId={project.templateId}
            keepContentOnSwitch={keepContentOnSwitch}
            onToggleKeepContent={setKeepContentOnSwitch}
            onSelectTemplate={handleSelectTemplate}
            loading={loadingTemplates}
            format={project.format}
            onChangeFormat={handleChangeFormat}
            activePage={activePage}
            currentLayout={project.pageLayouts?.[activePage]}
            onApplyLayout={handleApplyLayout}
            onRestoreLayout={handleRestoreLayout}
          />
        </div>

        {/* Center: Canvas Stage */}
        <main className={`${mobileTab === 'card' ? 'flex' : 'hidden'} flex-1 min-w-0 flex-col overflow-hidden lg:flex`}>
          {/* Page & View mode toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD5] bg-[#FAF8F4]/90 px-4 py-2 max-lg:flex-nowrap max-lg:px-2 max-lg:py-1.5">
            {/* Page tabs */}
            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              {formatDef.pages.map((p) => {
                const isActive = viewMode === 'edit' && activePage === p;
                const photoCount = project.photoSlots.filter(
                  (s) => s.page === p && s.photo
                ).length;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setActivePage(p);
                      setViewMode('edit');
                      setSelection({ type: null, id: null });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                      isActive
                        ? 'bg-[#234333] text-white shadow-xs'
                        : 'text-[#545047] hover:bg-[#EDE8DF]'
                    }`}
                  >
                    <span>{PAGE_LABELS[p].label}</span>
                    {photoCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#E2DBD0] text-[#4C4840]'
                        }`}
                      >
                        {photoCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Add new photo slot (desktop + mobile) */}
            <div className="relative ml-auto shrink-0">
              <details className="group relative">
                <summary
                  className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg border border-[#234333] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#234333] hover:bg-[#F3EFE8] [&::-webkit-details-marker]:hidden"
                  title="Lägg till en ny bildruta"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span className="whitespace-nowrap">+ Ny bildruta</span>
                </summary>
                <div className="absolute right-0 z-30 mt-1 w-64 rounded-xl border border-[#E2DBD0] bg-white p-2 shadow-xl">
                  <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-[#7A756B]">
                    Välj form på ny bildruta
                  </div>
                  <SlotShapePicker
                    compact
                    onPick={(shape) => {
                      handleAddPhotoSlot(shape);
                      const d = document.activeElement as HTMLElement | null;
                      d?.closest('details')?.removeAttribute('open');
                    }}
                  />
                </div>
              </details>
            </div>

            {/* View mode toggle & size readout */}
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-[11px] text-[#7A756B]">
                {dims.widthMm} × {dims.heightMm} mm
              </span>
              <button
                type="button"
                onClick={() =>
                  setViewMode((v) => (v === 'edit' ? 'spread' : 'edit'))
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'spread'
                    ? 'border-[#234333] bg-[#234333] text-white'
                    : 'border-[#DAD2C5] bg-white text-[#2E3430] hover:bg-[#F3EFE8]'
                }`}
              >
                {viewMode === 'spread' ? (
                  <>
                    <Layers className="h-3.5 w-3.5" />
                    <span>Tillbaka till redigering</span>
                  </>
                ) : (
                  <>
                    {project.format === 'folded-4' ? (
                      <BookOpen className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    <span>Uppslagsvy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Stage area */}
          <div className="relative flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6 lg:p-8">
            {viewMode === 'edit' ? (
              <div className="mx-auto flex max-w-2xl flex-col items-center">
                <CardCanvas
                  project={project}
                  page={activePage}
                  selection={selection}
                  onSelect={handleSelect}
                  onUpdateSlot={handleUpdateSlot}
                  onUploadPhotoToSlot={handleUploadPhotoToSlot}
                  onUpdateText={handleUpdateText}
                  onDeleteSlot={handleDeleteSlot}
                />
                <div className="mt-4 hidden flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-[#777167] lg:flex">
                  <span>Klistra in foto direkt med Ctrl+V / Cmd+V</span>
                  <span>·</span>
                  <span>Dra bilden i ramen för att panorera</span>
                  <span>·</span>
                  <span>Dubbelklicka på text för att skriva direkt</span>
                </div>
              </div>
            ) : (
              <SpreadPreview
                project={project}
                onEditPage={(p) => {
                  setActivePage(p);
                  setViewMode('edit');
                }}
              />
            )}
          </div>

          {/* Mobile quick action bar (Kort view) */}
          <div className="flex items-center gap-2 border-t border-[#E5DFD5] bg-[#FAF8F4] px-3 py-2 lg:hidden">
            <button
              type="button"
              onClick={handleAddTextBlock}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#DAD2C5] bg-white px-3 py-2 text-xs font-medium text-[#2E3430]"
            >
              <Type className="h-4 w-4" />
              <span>Lägg till text</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('edit');
                setMobileTab('edit');
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#234333] px-3 py-2 text-xs font-semibold text-white"
            >
              <Pencil className="h-4 w-4" />
              <span>{selection.type === 'slot' ? 'Redigera bild' : selection.type === 'text' ? 'Redigera text' : 'Redigera'}</span>
            </button>
          </div>
        </main>

        {/* Right: Inspector Panel */}
        <div className={`${mobileTab === 'edit' ? 'block mobile-touch-range' : 'hidden'} w-full lg:block lg:w-80 shrink-0 h-full`}>
          <InspectorPanel
            project={project}
            activePage={activePage}
            selection={selection}
            activeTab={inspectorTab}
            onChangeTab={setInspectorTab}
            onChangeFormat={handleChangeFormat}
            onChangePaperSize={(paperSize: PaperSizeId) =>
              setProject((p) => ({ ...p, paperSize }))
            }
            onChangeCustomSize={(customWidthMm, customHeightMm) =>
              setProject((p) => ({ ...p, customWidthMm, customHeightMm }))
            }
            onChangePaperColor={(color) =>
              setProject((p) => ({
                ...p,
                palette: { ...p.palette, paper: color },
              }))
            }
            onToggleInsideFrame={(showInsideFrame) =>
              setProject((p) => ({ ...p, showInsideFrame }))
            }
            onAddPhotoSlot={handleAddPhotoSlot}
            onAddTextBlock={handleAddTextBlock}
            onUpdateSlot={handleUpdateSlot}
            onDeleteSlot={handleDeleteSlot}
            onUploadPhotoToSlot={handleUploadPhotoToSlot}
            onUpdateText={handleUpdateText}
            onDeleteText={handleDeleteText}
            onApplyLayout={handleApplyLayout}
            onRestoreLayout={handleRestoreLayout}
          />
        </div>
      </div>

      {/* Export Modal */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={project}
        activePage={activePage}
        onSaveJson={(fileName) => {
          downloadProjectJson(project, fileName);
          showToast('Projektfil (.json) nedladdad!');
        }}
        onLoadJson={handleLoadJson}
      />

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobilnavigering"
        className="z-40 grid shrink-0 grid-cols-3 border-t border-[#E5DFD5] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {([
          { id: 'templates', label: 'Mallar', Icon: LayoutTemplate },
          { id: 'card', label: 'Kort', Icon: ImagePlus },
          { id: 'edit', label: 'Redigera', Icon: Pencil },
        ] as const).map(({ id, label, Icon }) => {
          const active = mobileTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMobileTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${
                active ? 'text-[#234333]' : 'text-[#7A756B]'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : ''}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 lg:bottom-5 -translate-x-1/2 flex items-center gap-2 rounded-full bg-[#1E2A23] px-4 py-2 text-xs font-medium text-white shadow-lg">
          <Sparkles className="h-3.5 w-3.5 text-[#E8C87E]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
