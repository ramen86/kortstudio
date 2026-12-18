import React from 'react';
import {
  Download,
  FolderOpen,
  Save,
  Sparkles,
  Check,
  PanelLeft,
} from 'lucide-react';
import { CardFormat, CategoryId } from '../types/card';
import { FormatSwitcher } from './FormatSwitcher';
import { CARD_CATEGORIES } from '../data/categories';

interface HeaderProps {
  activeCategory: CategoryId;
  onSelectCategory: (cat: CategoryId) => void;
  onOpenExport: () => void;
  onSaveJson: () => void;
  onLoadJson: (file: File) => void;
  savedStatus: 'saved' | 'saving';
  showGalleryMobile: boolean;
  onToggleGalleryMobile: () => void;
  format: CardFormat;
  onChangeFormat: (format: CardFormat) => void;
  categoryCounts: Record<string, number>;
}

export const Header: React.FC<HeaderProps> = ({
  activeCategory,
  onSelectCategory,
  onOpenExport,
  onSaveJson,
  onLoadJson,
  savedStatus,
  showGalleryMobile,
  onToggleGalleryMobile,
  format,
  onChangeFormat,
  categoryCounts,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5DFD5] bg-[#FAF8F4]/95 backdrop-blur-md">
      <div className="flex h-14 items-center justify-between gap-3 px-3 sm:px-5">
        {/* Left: Brand & mobile gallery button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleGalleryMobile}
            className="hidden items-center justify-center rounded-lg border border-[#DDD6C9] bg-white p-2 text-[#2C332E] hover:bg-[#F3EFE8]"
            title={showGalleryMobile ? 'Dölj mallar' : 'Visa mallar'}
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#234333] text-[#F7E7C4] shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div
                className="text-base font-semibold tracking-tight text-[#1E2A23]"
                style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              >
                Kortstudio
              </div>
              <div className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-[#7A756B]">
                Personliga kort
              </div>
            </div>
          </div>
        </div>

        {/* Center: Extensible category navigation */}
        <nav
          aria-label="Kortkategorier"
          className="no-scrollbar hidden min-w-0 md:flex items-center gap-1 overflow-x-auto rounded-full border border-[#E5DFD5] bg-[#F2EEE7] p-1"
        >
          {CARD_CATEGORIES.map((cat) => {
            const isActive = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`flex items-center gap-1.5 shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#1E2A23] shadow-sm ring-1 ring-black/5'
                    : 'text-[#666259] hover:text-[#1E2A23]'
                }`}
              >
                {cat.emoji && <span aria-hidden="true">{cat.emoji}</span>}
                <span>{cat.shortName}</span>
                <span
                  className={`rounded-full px-1.5 text-[10px] font-semibold ${
                    isActive ? 'bg-[#234333]/10 text-[#234333]' : 'bg-[#E4DDD0] text-[#6B665C]'
                  }`}
                >
                  {categoryCounts[cat.id] || 0}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-1 text-xs text-[#736E64] mr-1">
            <Check className="h-3.5 w-3.5 text-[#2E6B4E]" />
            <span>{savedStatus === 'saving' ? 'Sparar...' : 'Autosparat'}</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onLoadJson(file);
                e.target.value = '';
              }
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6C9] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3A3D39] hover:bg-[#F3EFE8] transition-colors"
            title="Öppna sparat projekt (.json)"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Öppna</span>
          </button>

          <button
            type="button"
            onClick={onSaveJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6C9] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3A3D39] hover:bg-[#F3EFE8] transition-colors"
            title="Spara projektfil (.json)"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Spara</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#234333] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3528] transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Skriv ut / PDF</span>
          </button>
        </div>
      </div>

      {/* Mobile category row */}
      <div className="no-scrollbar flex md:hidden items-center gap-1 overflow-x-auto border-t border-[#ECE7DE] px-3 py-1.5 bg-[#F6F3EE]">
        {CARD_CATEGORIES.map((cat) => {
          const isActive = cat.id === activeCategory;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`flex items-center gap-1 shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                isActive
                  ? 'bg-[#234333] text-white'
                  : 'bg-white/80 text-[#5C5951] border border-[#E4DEC9]'
              }`}
            >
              {cat.emoji && <span aria-hidden="true">{cat.emoji}</span>}
              <span>{cat.shortName}</span>
              <span className="opacity-75 text-[10px]">{categoryCounts[cat.id] || 0}</span>
            </button>
          );
        })}
      </div>
      {/* Format switcher row: always visible */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-[#ECE7DE] bg-[#F6F3EE] px-3 py-1 max-lg:justify-center sm:px-5 lg:py-1.5">
        <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-[#6E6960] max-lg:hidden">
          Kortformat
        </span>
        <FormatSwitcher value={format} onChange={onChangeFormat} size="sm" />
        <span className="hidden lg:inline text-[11px] text-[#7A756B]">
          {format === 'single'
            ? '1 sida, utan veck'
            : format === 'double'
            ? '2 sidor: Framsida + Baksida, utan veck'
            : '4 sidor, vikt på mitten'}
        </span>
      </div>
    </header>
  );
};
