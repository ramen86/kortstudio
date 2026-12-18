import React from 'react';
import { Check, FilePlus2, Layers, Search, Sparkles } from 'lucide-react';
import { CardTemplate, CategoryId } from '../types/card';
import { getCategoryById } from '../data/categories';
import { createBlankTemplate } from '../data/fallbackTemplates';

interface TemplateGalleryProps {
  templates: CardTemplate[];
  activeCategory: CategoryId;
  activeTemplateId: string;
  keepContentOnSwitch: boolean;
  onToggleKeepContent: (keep: boolean) => void;
  onSelectTemplate: (template: CardTemplate) => void;
  loading: boolean;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  templates,
  activeCategory,
  activeTemplateId,
  keepContentOnSwitch,
  onToggleKeepContent,
  onSelectTemplate,
  loading,
}) => {
  const [selectedStyle, setSelectedStyle] = React.useState<string>('Alla');
  const [searchQuery, setSearchQuery] = React.useState<string>('');

  const categoryDef = getCategoryById(activeCategory);

  const categoryTemplates = React.useMemo(
    () => templates.filter((t) => (t.category || 'julkort') === activeCategory),
    [templates, activeCategory]
  );

  const styles = React.useMemo(() => {
    const set = new Set<string>();
    categoryTemplates.forEach((t) => {
      if (t.style) set.add(t.style);
    });
    return ['Alla', ...Array.from(set)];
  }, [categoryTemplates]);

  React.useEffect(() => {
    setSelectedStyle('Alla');
    setSearchQuery('');
  }, [activeCategory]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categoryTemplates.filter((t) => {
      if (selectedStyle !== 'Alla' && t.style !== selectedStyle) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.style.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [categoryTemplates, selectedStyle, searchQuery]);

  const blankTemplate = React.useMemo(
    () => createBlankTemplate(activeCategory),
    [activeCategory]
  );

  return (
    <aside className="flex h-full w-full flex-col border-r border-[#E5DFD5] bg-[#FAF8F4]">
      {/* Header */}
      <div className="border-b border-[#EAE4D9] px-3.5 py-3 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#1E2A23]">
            Mallar · {categoryDef.name}
          </h2>
          <span className="rounded-full bg-[#EFEAE0] px-2 py-0.5 text-[11px] font-medium text-[#5B564D]">
            {categoryTemplates.length} st
          </span>
        </div>

        {/* Keep photos & text toggle */}
        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#E6E0D5] bg-white px-2.5 py-1.5 text-xs text-[#3C3F3B]">
          <span className="flex items-center gap-1.5 font-medium">
            <Layers className="h-3.5 w-3.5 text-[#234333]" />
            Behåll foton &amp; texter
          </span>
          <input
            type="checkbox"
            checked={keepContentOnSwitch}
            onChange={(e) => onToggleKeepContent(e.target.checked)}
            className="h-4 w-4 rounded accent-[#234333]"
          />
        </label>

        {/* Compact search & style filter */}
        {categoryTemplates.length > 0 && (
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C867B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Sök mall..."
                className="w-full rounded-lg border border-[#E2DBD0] bg-white py-1.5 pl-8 pr-2 text-xs text-[#1E2A23] placeholder:text-[#9A948A] focus:border-[#234333] focus:outline-none"
              />
            </div>
            {styles.length > 2 && (
              <select
                value={selectedStyle}
                onChange={(e) => setSelectedStyle(e.target.value)}
                aria-label="Filtrera på stil"
                className="max-w-[115px] rounded-lg border border-[#E2DBD0] bg-white px-2 py-1.5 text-xs text-[#3C423E] focus:border-[#234333] focus:outline-none"
              >
                {styles.map((style) => (
                  <option key={style} value={style}>
                    {style === 'Alla' ? 'Alla stilar' : style}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Template list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {/* Start from blank card */}
        <button
          type="button"
          onClick={() => onSelectTemplate(blankTemplate)}
          className={`group flex w-full items-center gap-3 rounded-xl border p-2 text-left transition-all ${
            activeTemplateId === blankTemplate.id
              ? 'border-[#234333] bg-[#234333]/5 ring-1 ring-[#234333]'
              : 'border-dashed border-[#CFC7B8] bg-white/70 hover:border-[#234333]/50 hover:bg-white'
          }`}
        >
          <div className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md border border-[#E2DBD0] bg-[#FFFEFA] text-[#234333]">
            <FilePlus2 className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#1E2A23]">
              Börja med tomt kort
            </div>
            <div className="text-[11px] text-[#6E6960] line-clamp-1">
              Egen design för {categoryDef.name.toLowerCase()}
            </div>
          </div>
        </button>

        {categoryDef.comingSoon && categoryTemplates.length === 0 && (
          <div className="rounded-xl border border-[#E6DFD3] bg-white p-4 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#F3EFE7] text-[#234333]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="text-xs font-semibold text-[#1E2A23]">
              Fler mallar för {categoryDef.name.toLowerCase()} kommer snart
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6E6960]">
              {categoryDef.description} Redan nu kan du börja med ett tomt kort ovan
              och bygga fritt med egna foton, typsnitt och format!
            </p>
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-2 gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[148.5/210] animate-pulse rounded-xl bg-[#EAE4D9]"
              />
            ))}
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5">
            {filtered.map((tpl) => {
              const isSelected = tpl.id === activeTemplateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onSelectTemplate(tpl)}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'border-[#234333] ring-2 ring-[#234333]/80 shadow-sm'
                      : 'border-[#E2DBD0] bg-white hover:border-[#B6AC9A] hover:shadow-sm'
                  }`}
                >
                  {/* Preview thumbnail */}
                  <div
                    className="relative aspect-[148.5/210] w-full overflow-hidden"
                    style={{ backgroundColor: tpl.palette.paper }}
                  >
                    {tpl.backgroundImage ? (
                      <img
                        src={tpl.backgroundImage}
                        alt={tpl.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
                        <div
                          className="h-10 w-10 rounded-full border-2 mb-1.5 opacity-80"
                          style={{
                            borderColor: tpl.palette.accent,
                            backgroundColor: `${tpl.palette.primary}18`,
                          }}
                        />
                        <span
                          className="text-[11px] font-semibold leading-tight"
                          style={{
                            color: tpl.palette.primary,
                            fontFamily: '"Playfair Display", Georgia, serif',
                          }}
                        >
                          {tpl.name}
                        </span>
                      </div>
                    )}

                    {isSelected && (
                      <div className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#234333] text-white shadow">
                        <Check className="h-3 w-3" />
                      </div>
                    )}
                  </div>

                  {/* Caption */}
                  <div className="bg-white px-2 py-1.5">
                    <div className="truncate text-[11px] font-semibold text-[#1E2A23]">
                      {tpl.name}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-1">
                      <span className="truncate text-[10px] text-[#7A756B]">
                        {tpl.style}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-black/10"
                          style={{ backgroundColor: tpl.palette.primary }}
                        />
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-black/10"
                          style={{ backgroundColor: tpl.palette.accent }}
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {!loading && categoryTemplates.length > 0 && filtered.length === 0 && (
          <div className="rounded-xl border border-[#E6DFD3] bg-white p-4 text-center text-xs text-[#6E6960]">
            Inga mallar matchade sökningen.
          </div>
        )}
      </div>
    </aside>
  );
};
