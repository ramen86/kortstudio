import React from 'react';
import { Printer } from 'lucide-react';
import { CardProject, PageKey } from '../types/card';
import { getPageDimensionsMm } from '../data/formats';
import { CardPagePreview } from './CardCanvas';

interface SpreadPreviewProps {
  project: CardProject;
  onEditPage: (page: PageKey) => void;
}

export const SpreadPreview: React.FC<SpreadPreviewProps> = ({
  project,
  onEditPage,
}) => {
  const dims = getPageDimensionsMm(
    project.paperSize,
    project.customWidthMm,
    project.customHeightMm
  );
  const sizeText = dims.widthMm + ' × ' + dims.heightMm + ' mm';

  if (project.format === 'folded-4') {
    const sheets: { title: string; left: PageKey; right: PageKey; leftLabel: string; rightLabel: string }[] = [
      { title: 'Ark 1 — Utsida (Baksida + Framsida)', left: 'back', right: 'front', leftLabel: 'Baksida', rightLabel: 'Framsida' },
      { title: 'Ark 2 — Insida (Vänster + Höger)', left: 'insideLeft', right: 'insideRight', leftLabel: 'Insida vänster', rightLabel: 'Insida höger' },
    ];
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3DCCF] bg-white px-4 py-3 text-xs text-[#4C514D]">
          <div className="flex items-center gap-2">
            <Printer className="h-4 w-4 text-[#234333]" />
            <span>
              <strong>Vikt kort (4 sidor):</strong> 2 liggande ark ({dims.widthMm * 2} ×{' '}
              {dims.heightMm} mm). Skriv ut dubbelsidigt, vänd längs kortsidan, 100 % skala.
            </span>
          </div>
          <span className="text-[11px] text-[#7A756B]">Klicka på en sida för att redigera</span>
        </div>

        {sheets.map((sheet) => (
          <div key={sheet.title}>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#3C423E]">
              <span>{sheet.title}</span>
              <span className="font-normal text-[#7A756B]">{dims.widthMm * 2} × {dims.heightMm} mm</span>
            </div>
            <div className="card-paper-shadow relative grid grid-cols-2 overflow-hidden rounded-[2px] bg-white">
              <div className="relative">
                <CardPagePreview project={project} page={sheet.left} onClick={() => onEditPage(sheet.left)} />
                <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                  {sheet.leftLabel}
                </span>
              </div>
              <div className="relative">
                <CardPagePreview project={project} page={sheet.right} onClick={() => onEditPage(sheet.right)} />
                <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                  {sheet.rightLabel}
                </span>
              </div>
              {/* Fold crease */}
              <div className="fold-crease-gradient pointer-events-none absolute inset-y-0 left-1/2 w-5 -translate-x-1/2" />
              <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-black/20" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (project.format === 'double') {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-5 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3DCCF] bg-white px-4 py-3 text-xs text-[#4C514D]">
          <div className="flex items-center gap-2">
            <Printer className="h-4 w-4 text-[#234333]" />
            <span>
              <strong>Tvåsidigt utan veck</strong> ({sizeText} per sida). PDF: Sida 1 = Framsida, Sida 2 = Baksida.
              Skriv ut dubbelsidigt i 100 % skala – kortet är tvåsidigt utan veck.
            </span>
          </div>
          <span className="text-[11px] text-[#7A756B]">Klicka på en sida för att redigera</span>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:gap-12">
          {(['front', 'back'] as PageKey[]).map((page) => (
            <div key={page} className="flex flex-col items-center">
              <div className="mb-2 text-xs font-semibold text-[#3C423E]">
                {page === 'front' ? 'Framsida' : 'Baksida'}
              </div>
              <div className="card-paper-shadow w-full overflow-hidden rounded-[2px]">
                <CardPagePreview project={project} page={page} onClick={() => onEditPage(page)} />
              </div>
              <div className="mt-2 text-[11px] text-[#7A756B]">{sizeText} · utan veck</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-3 pb-8">
      <div className="rounded-xl border border-[#E3DCCF] bg-white px-4 py-3 text-center text-xs text-[#4C514D]">
        <strong>Ensidigt</strong> – 1 sida, utan veck ({sizeText}). Skriv ut enkelsidigt i 100 % skala på
        kraftigt papper/cardstock.
      </div>
      <div className="mb-1 text-center text-xs font-semibold text-[#3C423E]">Framsida</div>
      <div className="card-paper-shadow overflow-hidden rounded-[2px]">
        <CardPagePreview project={project} page="front" onClick={() => onEditPage('front')} />
      </div>
    </div>
  );
};
