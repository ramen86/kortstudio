import React from 'react';
import { CardFormat } from '../types/card';

export const FORMAT_CHOICES: {
  id: CardFormat;
  label: string;
  shortLabel: string;
  hint: string;
}[] = [
  { id: 'single', label: 'Ensidigt', shortLabel: 'Ensidigt', hint: '1 sida, utan veck' },
  { id: 'double', label: 'Tvåsidigt utan veck', shortLabel: 'Tvåsidigt', hint: '2 sidor: Framsida + Baksida, utan veck' },
  { id: 'folded-4', label: 'Vikt kort', shortLabel: 'Vikt kort', hint: '4 sidor, vikt på mitten' },
];

interface FormatSwitcherProps {
  value: CardFormat;
  onChange: (format: CardFormat) => void;
  size?: 'sm' | 'md';
  showHints?: boolean;
  className?: string;
}

export const FormatSwitcher: React.FC<FormatSwitcherProps> = ({
  value,
  onChange,
  size = 'md',
  showHints = false,
  className = '',
}) => (
  <div
    role="radiogroup"
    aria-label="Kortformat"
    className={'inline-flex items-stretch gap-0.5 rounded-lg border border-[#D9D1C3] bg-[#EFEAE1] p-0.5 ' + className}
  >
    {FORMAT_CHOICES.map((f) => {
      const active = f.id === value;
      return (
        <button
          key={f.id}
          type="button"
          role="radio"
          aria-checked={active}
          onClick={() => onChange(f.id)}
          title={f.label + ' – ' + f.hint}
          className={
            'flex flex-col items-center justify-center rounded-md font-semibold whitespace-nowrap transition-all ' +
            (size === 'sm' ? 'px-2 py-1 text-[11px]' : 'px-3 py-1 text-xs') +
            ' ' +
            (active
              ? 'bg-[#234333] text-white shadow-sm'
              : 'text-[#4F4B43] hover:bg-white')
          }
        >
          <span>
            <span className="hidden xl:inline">{f.label}</span>
            <span className="hidden lg:inline xl:hidden">{f.shortLabel}</span>
            <span className="lg:hidden">{f.id === 'folded-4' ? 'Vikt 4 s.' : f.shortLabel}</span>
          </span>
          {showHints && (
            <span className={'text-[9px] font-normal ' + (active ? 'text-white/80' : 'text-[#7A756B]')}>
              {f.hint}
            </span>
          )}
        </button>
      );
    })}
  </div>
);
