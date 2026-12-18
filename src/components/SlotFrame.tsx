import React from 'react';
import { PhotoSlot } from '../types/card';
import { frameSvgInner, getFrameStyle } from '../utils/frames';

let counter = 0;

/** Crisp vector frame overlay drawn inside the slot bounds (shared markup with export). */
export const SlotFrame: React.FC<{
  slot: PhotoSlot;
  slotWpx: number;
  slotHpx: number;
  unit: number;
  accent: string;
}> = ({ slot, slotWpx, slotHpx, unit, accent }) => {
  const idRef = React.useRef<string>('');
  if (!idRef.current) idRef.current = 'pf' + ++counter;
  if (slotWpx <= 0 || slotHpx <= 0) return null;
  const inner = frameSvgInner(
    {
      w: slotWpx,
      h: slotHpx,
      unit,
      shape: slot.shape,
      color: slot.borderColor || accent || '#C49A45',
      borderWidth: slot.borderWidth ?? 0,
      style: getFrameStyle(slot),
    },
    idRef.current
  );
  if (!inner) return null;
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5] h-full w-full overflow-visible"
      viewBox={`0 0 ${slotWpx} ${slotHpx}`}
      preserveAspectRatio="none"
      dangerouslySetInnerHTML={{ __html: inner }}
    />
  );
};
