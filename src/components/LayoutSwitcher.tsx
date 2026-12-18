import React from 'react';
import { RotateCcw } from 'lucide-react';
import { LAYOUT_VARIANTS, LayoutVariantId } from '../data/layouts';
import { PageKey } from '../types/card';
import { PAGE_LABELS } from '../data/formats';

interface LayoutSwitcherProps {
  page: PageKey;
  current?: string;
  onApply: (variant: Exclude<LayoutVariantId, 'template'>) => void;
  onRestoreTemplate: () => void;
  compact?: boolean;
}

function LayoutIcon({ id }: { id: string }) {
  const stroke = 'currentColor';
  switch (id) {
    case 'one-large':
      return <svg viewBox="0 0 24 30" className="h-6 w-5"><rect x="4" y="4" width="16" height="16" rx="1.5" fill={stroke} opacity="0.75" /><rect x="6" y="23" width="12" height="2" rx="1" fill={stroke} opacity="0.4" /></svg>;
    case 'two-photos':
      return <svg viewBox="0 0 24 30" className="h-6 w-5"><rect x="3" y="4" width="8" height="16" rx="1" fill={stroke} opacity="0.75" /><rect x="13" y="4" width="8" height="16" rx="1" fill={stroke} opacity="0.75" /><rect x="6" y="23" width="12" height="2" rx="1" fill={stroke} opacity="0.4" /></svg>;
    case 'three-collage':
      return <svg viewBox="0 0 24 30" className="h-6 w-5"><rect x="3" y="4" width="11" height="16" rx="1" fill={stroke} opacity="0.75" /><rect x="15.5" y="4" width="5.5" height="7.5" rx="1" fill={stroke} opacity="0.6" /><rect x="15.5" y="12.5" width="5.5" height="7.5" rx="1" fill={stroke} opacity="0.6" /><rect x="6" y="23" width="12" height="2" rx="1" fill={stroke} opacity="0.4" /></svg>;
    case 'medallion':
      return <svg viewBox="0 0 24 30" className="h-6 w-5"><circle cx="12" cy="11" r="7.5" fill={stroke} opacity="0.75" /><rect x="6" y="22" width="12" height="2" rx="1" fill={stroke} opacity="0.4" /></svg>;
    case 'arch':
      return <svg viewBox="0 0 24 30" className="h-6 w-5"><path d="M6 20 V10 A6 6 0 0 1 18 10 V20 Z" fill={stroke} opacity="0.75" /><rect x="6" y="23" width="12" height="2" rx="1" fill={stroke} opacity="0.4" /></svg>;
    case 'text-only':
    default:
      return <svg viewBox="0 0 24 30" className="h-6 w-5"><text x="12" y="18" textAnchor="middle" fontSize="12" fontFamily="serif" fill={stroke} opacity="0.8">Aa</text><rect x="6" y="22" width="12" height="2" rx="1" fill={stroke} opacity="0.4" /></svg>;
  }
}

export const LayoutSwitcher: React.FC<LayoutSwitcherProps> = ({
  page,
  current,
  onApply,
  onRestoreTemplate,
  compact = false,
}) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">
        Layout · {PAGE_LABELS[page].label}
      </span>
      <button
        type="button"
        onClick={onRestoreTemplate}
        className={'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ' +
          (!current || current === 'template' ? 'text-[#234333]' : 'text-[#6E6960] hover:text-[#234333]')}
        title="Återställ mallens ursprungliga layout (behåller foton och texter)"
      >
        <RotateCcw className="h-3 w-3" />
        Mallens layout
      </button>
    </div>
    <div className={'grid gap-1.5 ' + (compact ? 'grid-cols-3' : 'grid-cols-6')}>
      {LAYOUT_VARIANTS.map((v) => {
        const active = current === v.id;
        return (
          <button
            key={v.id}
            type="button"
            onClick={() => onApply(v.id)}
            title={v.name + ' – ' + v.description}
            className={'flex flex-col items-center gap-0.5 rounded-lg border px-1 py-1.5 text-center transition-all ' +
              (active
                ? 'border-[#234333] bg-[#234333] text-white shadow-sm'
                : 'border-[#E0D9CD] bg-white text-[#3C423E] hover:border-[#234333]/50 hover:bg-[#F6F2EA]')}
          >
            <LayoutIcon id={v.id} />
            <span className="text-[10px] font-medium leading-tight">{v.shortName}</span>
          </button>
        );
      })}
    </div>
  </div>
);
