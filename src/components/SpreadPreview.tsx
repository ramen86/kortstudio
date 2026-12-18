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

  if (project.format === 'folded-4') {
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
          <span className="text-[11px] text-[#7A756B]">
            Klicka på en sida för att redigera
          </span>
        </div>

        {/* Sheet 1: Outside (Back + Front) */}
        <div>
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#3C423E]">
            <span>Ark 1 — Utsida (Baksida + Framsida)</span>
            <span className="font-normal text-[#7A756B]">
              {dims.widthMm * 2} × {dims.heightMm} mm
            </span>
          </div>
          <div className="card-paper-shadow relative grid grid-cols-2 overflow-hidden rounded-[2px] bg-white">
            <div className="relative">
              <CardPagePreview
                project={project}
                page="back"
                onClick={() => onEditPage('back')}
              />
              <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                Baksida
              </span>
            </div>
            <div className="relative">
              <CardPagePreview
                project={project}
                page="front"
                onClick={() => onEditPage('front')}
              />
              <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                Framsida
              </span>
            </div>
            {/* Fold crease */}
            <div className="fold-crease-gradient pointer-events-none absolute inset-y-0 left-1/2 w-5 -translate-x-1/2" />
            <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-black/20" />
          </div>
        </div>

        {/* Sheet 2: Inside (Inside Left + Inside Right) */}
        <div>
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#3C423E]">
            <span>Ark 2 — Insida (Vänster + Höger)</span>
            <span className="font-normal text-[#7A756B]">
              {dims.widthMm * 2} × {dims.heightMm} mm
            </span>
          </div>
          <div className="card-paper-shadow relative grid grid-cols-2 overflow-hidden rounded-[2px] bg-white">
            <div className="relative">
              <CardPagePreview
                project={project}
                page="insideLeft"
                onClick={() => onEditPage('insideLeft')}
              />
              <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                Insida vänster
              </span>
            </div>
            <div className="relative">
              <CardPagePreview
                project={project}
                page="insideRight"
                onClick={() => onEditPage('insideRight')}
              />
              <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                Insida höger
              </span>
            </div>
            {/* Fold crease */}
            <div className="fold-crease-gradient pointer-events-none absolute inset-y-0 left-1/2 w-5 -translate-x-1/2" />
            <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-black/20" />
          </div>
        </div>
      </div>
    );
  }

  if (project.format === 'double') {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 pb-8">
        <div className="text-center text-xs text-[#6E6960]">
          Dubbelsidigt kort ({dims.widthMm} × {dims.heightMm} mm per sida). Klicka
          på en sida för att redigera.
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-[#3C423E]">
              Framsida
            </div>
            <div className="card-paper-shadow overflow-hidden rounded-[2px]">
              <CardPagePreview
                project={project}
                page="front"
                onClick={() => onEditPage('front')}
              />
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-xs font-semibold text-[#3C423E]">
              Baksida
            </div>
            <div className="card-paper-shadow overflow-hidden rounded-[2px]">
              <CardPagePreview
                project={project}
                page="back"
                onClick={() => onEditPage('back')}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-3 pb-8">
      <div className="text-center text-xs text-[#6E6960]">
        Ensidigt kort ({dims.widthMm} × {dims.heightMm} mm). Klicka för att
        redigera.
      </div>
      <div className="card-paper-shadow overflow-hidden rounded-[2px]">
        <CardPagePreview
          project={project}
          page="front"
          onClick={() => onEditPage('front')}
        />
      </div>
    </div>
  );
};
