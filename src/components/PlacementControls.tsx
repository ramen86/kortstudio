import React from 'react';
import { AlignCenterHorizontal, AlignCenterVertical, Crosshair } from 'lucide-react';

export type PlacementMode = 'horizontal' | 'vertical' | 'both';

/** "Placering" row: center horizontally, vertically, or both. */
export const PlacementControls: React.FC<{ onPlace: (mode: PlacementMode) => void }> = ({ onPlace }) => {
  const items: { mode: PlacementMode; label: string; Icon: React.ElementType }[] = [
    { mode: 'horizontal', label: 'Centrera i sidled', Icon: AlignCenterHorizontal },
    { mode: 'vertical', label: 'Centrera på höjden', Icon: AlignCenterVertical },
    { mode: 'both', label: 'Centrera helt', Icon: Crosshair },
  ];
  return (
    <div className="space-y-1.5 rounded-xl border border-[#E5DFD5] bg-white p-3">
      <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A756B]">Placering</span>
      <div className="grid grid-cols-3 gap-1.5">
        {items.map(({ mode, label, Icon }) => (
          <button
            key={mode}
            type="button"
            onClick={() => onPlace(mode)}
            title={label}
            className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] px-1 py-2 text-center text-[10px] font-medium leading-tight text-[#2A302C] hover:border-[#234333]/60 hover:bg-[#F2EDE3]"
          >
            <Icon className="h-4 w-4 text-[#234333]" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
