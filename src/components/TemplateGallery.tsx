import React from 'react';
import { Check, FilePlus2, Layers, Search, Sparkles } from 'lucide-react';
import { CardFormat, CardTemplate, CategoryId } from '../types/card';
import { CARD_CATEGORIES, getCategoryById } from '../data/categories';
import { createBlankTemplate } from '../data/fallbackTemplates';
import { FormatSwitcher } from './FormatSwitcher';
import { LayoutSwitcher } from './LayoutSwitcher';
import { LayoutVariantId } from '../data/layouts';
import { companionDataUrl, getPageBackground } from '../utils/pageDesign';
import { PageKey } from '../types/card';

interface TemplateGalleryProps {
  templates: CardTemplate[];
  activeCategory: CategoryId;
  onSelectCategory: (cat: CategoryId) => void;
  activeTemplateId: string;
  keepContentOnSwitch: boolean;
  onToggleKeepContent: (keep: boolean) => void;
  onSelectTemplate: (template: CardTemplate) => void;
  loading: boolean;
  format: CardFormat;
  onChangeFormat: (format: CardFormat) => void;
  activePage: PageKey;
  currentLayout?: string;
  onApplyLayout: (variant: Exclude<LayoutVariantId, 'template'>) => void;
  onRestoreLayout: () => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  templates,
  activeCategory,
  onSelectCategory,
  activeTemplateId,
  keepContentOnSwitch,
  onToggleKeepContent,
  onSelectTemplate,
  loading,
  format,
  onChangeFormat,
  activePage,
  currentLayout,
  onApplyLayout,
  onRestoreLayout,
}) => {
  const [selectedStyle, setSelectedStyle] = React.useState<string>('Alla');
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [suiteFilter, setSuiteFilter] = React.useState<'all' | 'folded-4' | 'double' | 'single'>('all');

  const categoryDef = getCategoryById(activeCategory);

  const counts = React.useMemo(() => {
    const map: Record<string, number> = {};
    templates.forEach((t) => {
      const c = t.category || 'julkort';
      map[c] = (map[c] || 0) + 1;
    });
    return map;
  }, [templates]);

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

  const matchesSuite = React.useCallback(
    (t: CardTemplate) => {
      if (suiteFilter === 'all') return true;
      if (suiteFilter === 'folded-4') return t.suiteType === 'folded-4';
      if (suiteFilter === 'double') return t.suiteType === 'double';
      return !t.suiteType && (t.defaultFormat ?? 'folded-4') === 'single';
    },
    [suiteFilter]
  );

  const suiteCounts = React.useMemo(() => {
    const inCat = categoryTemplates;
    return {
      all: inCat.length,
      folded: inCat.filter((t) => t.suiteType === 'folded-4').length,
      double: inCat.filter((t) => t.suiteType === 'double').length,
      single: inCat.filter((t) => !t.suiteType && (t.defaultFormat ?? 'folded-4') === 'single').length,
    };
  }, [categoryTemplates]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categoryTemplates.filter((t) => {
      if (!matchesSuite(t)) return false;
      if (selectedStyle !== 'Alla' && t.style !== selectedStyle) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.style.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [categoryTemplates, selectedStyle, searchQuery, matchesSuite]);

  const blankTemplate = React.useMemo(
    () => createBlankTemplate(activeCategory),
    [activeCategory]
  );

  return (
    <aside className="flex h-full w-full flex-col border-r border-[#E5DFD5] bg-[#FAF8F4]">
      {/* Header */}
      <div className="border-b border-[#EAE4D9] px-3.5 py-3 space-y-2">
        {/* Category grouping with counts */}
        <div className="flex flex-wrap gap-1 max-lg:hidden" role="tablist" aria-label="Teman">
          {CARD_CATEGORIES.map((cat) => {
            const active = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(cat.id)}
                className={
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ' +
                  (active
                    ? 'border-[#234333] bg-[#234333] text-white'
                    : 'border-[#E2DBD0] bg-white text-[#4F4B43] hover:bg-[#F1ECE3]')
                }
              >
                {cat.emoji && <span aria-hidden="true">{cat.emoji}</span>}
                <span>{cat.shortName}</span>
                <span
                  className={
                    'rounded-full px-1.5 text-[10px] font-semibold ' +
                    (active ? 'bg-white/20 text-white' : 'bg-[#EFEAE0] text-[#5B564D]')
                  }
                >
                  {counts[cat.id] || 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Format switcher */}
        <div className="space-y-1 max-lg:hidden">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A756B]">
            Kortformat
          </div>
          <FormatSwitcher value={format} onChange={onChangeFormat} size="sm" className="w-full" />
        </div>

        {/* Suite / format filter pills */}
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrera på kortserie">
          {(
            [
              { id: 'all', label: 'Alla mallar', count: suiteCounts.all },
              { id: 'folded-4', label: '4-sidiga kortserier', count: suiteCounts.folded },
              { id: 'double', label: '2-sidiga kortserier', count: suiteCounts.double },
              { id: 'single', label: 'Ensidiga', count: suiteCounts.single },
            ] as const
          ).map((f) => {
            const active = suiteFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setSuiteFilter(f.id)}
                aria-pressed={active}
                className={
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ' +
                  (active
                    ? 'border-[#8A6A2F] bg-[#8A6A2F] text-white'
                    : 'border-[#E2DBD0] bg-white text-[#4F4B43] hover:bg-[#F1ECE3]')
                }
              >
                <span>{f.label}</span>
                <span className={'text-[9.5px] ' + (active ? 'text-white/80' : 'text-[#8A847A]')}>{f.count}</span>
              </button>
            );
          })}
        </div>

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

        {/* Search & style filter */}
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

        {/* Style chips for browsable themes (Julkort has many styles) */}
        {styles.length > 4 && (
          <div className="flex max-h-[58px] flex-wrap gap-1 overflow-y-auto">
            {styles.map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setSelectedStyle(style)}
                className={
                  'rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ' +
                  (selectedStyle === style
                    ? 'bg-[#234333] text-white'
                    : 'bg-[#EFEAE0] text-[#5B564D] hover:bg-[#E4DDD0]')
                }
              >
                {style}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Template list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {/* Quick layout option for the current page */}
        <div className="rounded-xl border border-[#E4DDD1] bg-[#F6F2EA] p-2 max-lg:hidden">
          <LayoutSwitcher
            page={activePage}
            current={currentLayout}
            onApply={onApplyLayout}
            onRestoreTemplate={onRestoreLayout}
            compact
          />
        </div>

        {/* Start from blank card */}
        <button
          type="button"
          onClick={() => onSelectTemplate(blankTemplate)}
          className={
            'group flex w-full items-center gap-3 rounded-xl border p-2 text-left transition-all ' +
            (activeTemplateId === blankTemplate.id
              ? 'border-[#234333] bg-[#234333]/5 ring-1 ring-[#234333]'
              : 'border-dashed border-[#CFC7B8] bg-white/70 hover:border-[#234333]/50 hover:bg-white')
          }
        >
          <div className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md border border-[#E2DBD0] bg-[#FFFEFA] text-[#234333]">
            <FilePlus2 className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#1E2A23]">Börja med tomt kort</div>
            <div className="text-[11px] text-[#6E6960] line-clamp-1">
              Egen design för {categoryDef.name.toLowerCase()}
            </div>
          </div>
        </button>

        {!loading && categoryTemplates.length === 0 && (
          <div className="rounded-xl border border-[#E6DFD3] bg-white p-4 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#F3EFE7] text-[#234333]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="text-xs font-semibold text-[#1E2A23]">
              Inga mallar för {categoryDef.name.toLowerCase()} ännu
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6E6960]">
              Börja med ett tomt kort ovan och bygg fritt med egna foton, typsnitt och format.
            </p>
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-2 gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[148.5/210] animate-pulse rounded-xl bg-[#EAE4D9]" />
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
                  className={
                    'group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all ' +
                    (isSelected
                      ? 'border-[#234333] ring-2 ring-[#234333]/80 shadow-sm'
                      : 'border-[#E2DBD0] bg-white hover:border-[#B6AC9A] hover:shadow-sm')
                  }
                >
                  <div
                    className="relative aspect-[148.5/210] w-full overflow-hidden"
                    style={{ backgroundColor: tpl.palette.paper }}
                  >
                    {tpl.backgroundImage ? (
                      <img
                        decoding="async"
                        src={tpl.backgroundImage}
                        alt={tpl.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
                        <div
                          className="h-10 w-10 rounded-full border-2 mb-1.5 opacity-80"
                          style={{ borderColor: tpl.palette.accent, backgroundColor: tpl.palette.primary + '18' }}
                        />
                        <span
                          className="text-[11px] font-semibold leading-tight"
                          style={{ color: tpl.palette.primary, fontFamily: '"Playfair Display", Georgia, serif' }}
                        >
                          {tpl.name}
                        </span>
                      </div>
                    )}
                    {/* Template text preview for built-in vector templates */}
                    {tpl.id.startsWith('builtin-') && tpl.textBlocks[0] && (
                      <span
                        className="pointer-events-none absolute inset-x-1 top-[8%] text-center text-[11px] font-semibold leading-tight"
                        style={{ color: tpl.textBlocks[0].color, fontFamily: '"' + tpl.textBlocks[0].fontFamily + '", serif' }}
                      >
                        {tpl.textBlocks[0].text}
                      </span>
                    )}

                    {tpl.pageBackgrounds && Object.keys(tpl.pageBackgrounds).length > 0 && (
                      <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-[#8A6A2F]/90 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow">
                        {tpl.suiteType === 'double' ? '2 matchande sidor' : '4 matchande sidor'}
                      </span>
                    )}

                    {isSelected && (
                      <div className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#234333] text-white shadow">
                        <Check className="h-3 w-3" />
                      </div>
                    )}
                  </div>

                  {tpl.pageBackgrounds && Object.keys(tpl.pageBackgrounds).length > 0 && (
                    <div className="flex gap-1 border-t border-[#EDE7DC] bg-[#F8F5EF] px-1.5 py-1">
                      {(tpl.suiteType === 'double'
                        ? (['front', 'back'] as PageKey[])
                        : (['front', 'insideLeft', 'insideRight', 'back'] as PageKey[])
                      ).map((pg) => {
                        const bg = getPageBackground(tpl, pg);
                        return (
                          <div
                            key={pg}
                            className="relative aspect-[148.5/210] flex-1 overflow-hidden rounded-[2px] border border-[#E2DBD0]"
                            style={{ backgroundColor: tpl.palette.paper }}
                            title={
                              pg === 'front'
                                ? 'Framsida'
                                : pg === 'back'
                                ? 'Baksida'
                                : pg === 'insideLeft'
                                ? 'Insida vänster'
                                : 'Insida höger'
                            }
                          >
                            <img
                        decoding="async"
                              src={bg ?? companionDataUrl(pg, tpl.palette)}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="bg-white px-2 py-1.5">
                    <div className="truncate text-[11px] font-semibold text-[#1E2A23]">{tpl.name}</div>
                    <div className="mt-0.5 flex items-center justify-between gap-1">
                      <span className="truncate text-[10px] text-[#7A756B]">{tpl.style}</span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: tpl.palette.primary }} />
                        <span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: tpl.palette.accent }} />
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
            {suiteFilter === 'folded-4' || suiteFilter === 'double'
              ? 'Inga kortserier i den här kategorin ännu.'
              : 'Inga mallar matchade sökningen.'}
          </div>
        )}
      </div>
    </aside>
  );
};
