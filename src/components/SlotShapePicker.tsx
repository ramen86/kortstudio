import React from 'react';
import { SlotShape } from '../types/card';

export const NEW_SLOT_SHAPES: { id: SlotShape; label: string }[] = [
  { id: 'rect', label: 'Rektangel' },
  { id: 'rounded', label: 'Rundad' },
  { id: 'arch', label: 'Båge' },
  { id: 'circle', label: 'Cirkel' },
];

export const ShapeGlyph: React.FC<{ shape: SlotShape; className?: string }> = ({ shape, className = 'h-6 w-5' }) => {
  const base = 'border-2 border-current ' + className;
  if (shape === 'circle') return <span className={base + ' !w-5 rounded-full'} />;
  if (shape === 'arch') return <span className={base + ' rounded-t-full'} />;
  if (shape === 'rounded') return <span className={base + ' rounded-md'} />;
  return <span className={base} />;
};

/** Four shape buttons for adding a new photo slot. */
export const SlotShapePicker: React.FC<{
  onPick: (shape: SlotShape) => void;
  compact?: boolean;
}> = ({ onPick, compact = false }) => (
  <div className="grid grid-cols-4 gap-1.5">
    {NEW_SLOT_SHAPES.map((s) => (
      <button
        key={s.id}
        type="button"
        onClick={() => onPick(s.id)}
        title={'Lägg till bildruta: ' + s.label}
        className={
          'flex flex-col items-center justify-center gap-1 rounded-lg border border-[#E2DBD0] bg-white text-[#3C423E] transition-colors hover:border-[#234333]/60 hover:bg-[#F2EDE3] ' +
          (compact ? 'px-1.5 py-1.5 text-[10px]' : 'px-1 py-2 text-[11px]')
        }
      >
        <ShapeGlyph shape={s.id} className={compact ? 'h-5 w-4' : 'h-6 w-5'} />
        <span className="font-medium">{s.label}</span>
      </button>
    ))}
  </div>
);
