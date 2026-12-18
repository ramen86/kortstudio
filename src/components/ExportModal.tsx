import React from 'react';
import {
  X,
  FileText,
  Image as ImageIcon,
  Printer,
  Save,
  FolderOpen,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { CardProject, PageKey } from '../types/card';
import {
  getFormatDefinition,
  getPageDimensionsMm,
  PAGE_LABELS,
} from '../data/formats';
import {
  exportAllPagesAsJpg,
  exportFoldedSheetsAsJpg,
  exportFoldedSheetAsJpg,
  exportFoldedSheetsAsPng,
  exportFoldedSheetAsPng,
  FoldedSheet,
  exportPageAsJpg,
  exportPageAsPng,
  defaultExportBaseName,
  sanitizeFileName,
  ExportNameOptions,
  exportProjectAsPdf,
  getPrintPixelSize,
} from '../utils/export';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: CardProject;
  onSaveJson: (fileName?: string) => void;
  onLoadJson: (file: File) => void;
  activePage?: PageKey;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  project,
  onSaveJson,
  onLoadJson,
  activePage = 'front',
}) => {
  const [busy, setBusy] = React.useState(false);
  const [jpgFoldMarks, setJpgFoldMarks] = React.useState(true);
  const [progressText, setProgressText] = React.useState<string>('');
  const [doneText, setDoneText] = React.useState<string>('');
  const [errorText, setErrorText] = React.useState<string>('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const defaultName = defaultExportBaseName(project);
  const [fileName, setFileName] = React.useState(defaultName);
  const [nameEdited, setNameEdited] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setFileName(defaultExportBaseName(project));
      setNameEdited(false);
      setDoneText('');
      setErrorText('');
      setProgressText('');
    }
  }, [open]);

  if (!open) return null;

  const nameOpts: ExportNameOptions = { customFileName: fileName, custom: nameEdited };
  const cleanName = nameEdited ? sanitizeFileName(fileName, defaultName) : defaultName;
  const multiPage = project.format !== 'single';
  const previewNames = nameEdited
    ? [
        cleanName + '.pdf',
        project.format === 'folded-4' ? cleanName + '-ark1-utsida.jpg' : multiPage ? cleanName + '-framsida.jpg' : cleanName + '.jpg',
        project.format === 'folded-4' ? cleanName + '-ark2-insida.png' : multiPage ? cleanName + '-baksida.png' : cleanName + '.png',
        cleanName + '.json',
      ]
    : [cleanName + '-utskrift-….pdf', cleanName + '-framsida-300dpi-….jpg'];

  const formatDef = getFormatDefinition(project.format);
  const dims = getPageDimensionsMm(
    project.paperSize,
    project.customWidthMm,
    project.customHeightMm
  );

  const handleExportPdf = async () => {
    setBusy(true);
    setDoneText('');
    setErrorText('');
    try {
      await exportProjectAsPdf(project, (msg) => setProgressText(msg), jpgFoldMarks, nameOpts);
      setDoneText('PDF skapad och nedladdad (300 DPI)!');
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Kunde inte skapa PDF.'
      );
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleExportPng = async (page: PageKey) => {
    setBusy(true);
    setDoneText('');
    setErrorText('');
    setProgressText(`Renderar ${PAGE_LABELS[page].label.toLowerCase()} (300 DPI)...`);
    try {
      const safeName = (project.templateName || 'kortstudio')
        .toLowerCase()
        .replace(/[^a-z0-9åäö-]+/gi, '-')
        .replace(/^-+|-+$/g, '');
      await exportPageAsPng(
        project,
        page,
        `${safeName || 'kort'}-${page}.png`,
        nameOpts
      );
      setDoneText(`${PAGE_LABELS[page].label} nedladdad som PNG!`);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Kunde inte exportera PNG.'
      );
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };


  const runJpg = async (label: string, fn: () => Promise<string>) => {
    setBusy(true);
    setDoneText('');
    setErrorText('');
    setProgressText(label);
    try {
      const done = await fn();
      setDoneText(done);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Kunde inte exportera JPG.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const jpgPage: PageKey = formatDef.pages.includes(activePage) ? activePage : 'front';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs max-lg:p-2">
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl max-lg:max-h-[92dvh] max-lg:flex max-lg:flex-col border border-[#E2DBD0] bg-[#FAF8F4] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E7E1D6] bg-white px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#1E2A23]">
              Skriv ut &amp; Exportera
            </h2>
            <p className="text-xs text-[#6E6960]">
              {formatDef.name} · {dims.widthMm} × {dims.heightMm} mm per sida
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6E6960] hover:bg-[#F3EFE7] hover:text-[#1E2A23] max-lg:p-2.5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 max-h-[80vh] overflow-y-auto max-lg:max-h-none max-lg:min-h-0 max-lg:flex-1 max-lg:p-3">
          {/* File name */}
          <div className="rounded-xl border border-[#D8D0C2] bg-white p-4">
            <label htmlFor="ks-export-filename" className="block text-xs font-semibold text-[#1E2A23]">
              Filnamn
            </label>
            <input
              id="ks-export-filename"
              type="text"
              value={fileName}
              onChange={(e) => {
                setFileName(e.target.value);
                setNameEdited(true);
              }}
              onFocus={(e) => e.target.select()}
              placeholder={defaultName}
              autoComplete="off"
              spellCheck={false}
              className="mt-1.5 w-full rounded-lg border border-[#DDD6C9] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1E2A23] outline-none focus:border-[#234333] focus:ring-2 focus:ring-[#234333]/15"
            />
            <p className="mt-1.5 text-[11px] text-[#6E6960]" data-testid="filename-preview">
              Sparas som:{' '}
              {previewNames.map((n, i) => (
                <span key={n}>
                  {i > 0 && ', '}
                  <span className="font-mono text-[#234333]">{n}</span>
                </span>
              ))}
              {!nameEdited && ' (ändra namnet ovan för att välja eget filnamn)'}
            </p>
          </div>
          {project.format === 'folded-4' && (
            <div className="rounded-xl border-2 border-[#234333] bg-white p-4 shadow-sm">
              <div className="text-sm font-bold text-[#1E2A23]">
                Vik-ark för dubbelsidig utskrift (2 sidor: Utsida + Insida)
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] p-2">
                  <div className="font-semibold text-[#234333]">Ark 1 – Utsida</div>
                  <div className="text-[#5D5850]">Baksida till vänster | Framsida till höger</div>
                </div>
                <div className="rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] p-2">
                  <div className="font-semibold text-[#234333]">Ark 2 – Insida</div>
                  <div className="text-[#5D5850]">Insida vänster | Insida höger</div>
                </div>
              </div>
              <p className="mt-1.5 text-[10px] text-[#7A756B]">
                {(() => {
                  const sh = getPrintPixelSize(project, true);
                  return (
                    'Vikt på mitten, full liggande utskriftsbredd: ' +
                    sh.widthMm + ' × ' + sh.heightMm + ' mm = ' + sh.widthPx + ' × ' + sh.heightPx + ' px (300 DPI).'
                  );
                })()}
              </p>

              <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] text-[#4C514D]">
                <input
                  type="checkbox"
                  checked={jpgFoldMarks}
                  onChange={(e) => setJpgFoldMarks(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#234333]"
                />
                Vikmarkeringar på vik-arken (PDF, JPG och PNG)
              </label>

              <button
                type="button"
                disabled={busy}
                onClick={handleExportPdf}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#234333] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3528] disabled:opacity-60"
              >
                <FileText className="h-4 w-4" />
                <span>Ladda ner PDF (2 vik-ark: Utsida + Insida)</span>
              </button>

              {(['jpg', 'png'] as const).map((fmt) => (
                <div key={fmt} className="mt-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runJpg('Renderar båda vik-arken som ' + fmt.toUpperCase() + ' (300 DPI)...', async () => {
                        if (fmt === 'jpg') {
                          await exportFoldedSheetsAsJpg(project, jpgFoldMarks, (m) => setProgressText(m), nameOpts);
                        } else {
                          await exportFoldedSheetsAsPng(project, jpgFoldMarks, (m) => setProgressText(m), nameOpts);
                        }
                        return 'Båda vik-arken (Utsida + Insida) nedladdade som ' + fmt.toUpperCase() + ' (300 DPI)!';
                      })
                    }
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#8A6A2F] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#755A27] disabled:opacity-60"
                  >
                    <ImageIcon className="h-4 w-4" />
                    <span>{'Båda vik-arken som ' + fmt.toUpperCase() + ' (Utsida + Insida)'}</span>
                  </button>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {(['outside', 'inside'] as FoldedSheet[]).map((sheet) => (
                      <button
                        key={sheet}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runJpg('Renderar ' + (sheet === 'outside' ? 'Ark 1 – Utsida' : 'Ark 2 – Insida') + '...', async () => {
                            if (fmt === 'jpg') await exportFoldedSheetAsJpg(project, sheet, jpgFoldMarks, nameOpts);
                            else await exportFoldedSheetAsPng(project, sheet, jpgFoldMarks, nameOpts);
                            return (sheet === 'outside' ? 'Ark 1 – Utsida' : 'Ark 2 – Insida') + ' nedladdad som ' + fmt.toUpperCase() + ' (300 DPI)!';
                          })
                        }
                        className="rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] px-2 py-1.5 text-[11px] font-medium text-[#2A302C] hover:border-[#8A6A2F]/60 hover:bg-[#F2EDE3] disabled:opacity-50"
                      >
                        {(sheet === 'outside' ? 'Ark 1: Utsida (' : 'Ark 2: Insida (') + fmt.toUpperCase() + ')'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#F5F1E8] px-3 py-2 text-[11px] text-[#3B423D]">
                <Printer className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#234333]" />
                <span>
                  <strong>Utskriftstips:</strong> Skriv ut Ark 1 (Utsida) på papprets framsida och Ark 2 (Insida) på baksidan (dubbelsidigt, vänd längs kortsidan) i 100 % skala — vik sedan på mitten!
                </span>
              </div>
            </div>
          )}

          {/* Primary PDF card */}
          <div className="rounded-xl border border-[#D8D0C2] bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#234333] text-[#F7E7C4]">
                <FileText className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-[#1E2A23]">
                  Utskriftsklar PDF (300 DPI)
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#615C53]">
                  {project.format === 'folded-4'
                    ? `Skapar 2 liggande uppslag (${dims.widthMm * 2} × ${dims.heightMm} mm) med diskreta vikmarkeringar: Ark 1 = Baksida + Framsida, Ark 2 = Insida vänster + Insida höger.`
                    : project.format === 'double'
                    ? `Skapar en 2-sidig PDF (${dims.widthMm} × ${dims.heightMm} mm) med framsida och baksida, utan veck.`
                    : `Skapar en 1-sidig PDF (${dims.widthMm} × ${dims.heightMm} mm) i hög upplösning.`}
                </p>

                {(
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-[#F5F1E8] px-3 py-2 text-[11px] text-[#3B423D]">
                    <Printer className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#234333]" />
                    <span>
                      <strong>Utskriftstips:</strong>{' '}
                      {project.format === 'folded-4'
                        ? 'Skriv ut dubbelsidigt, vänd längs kortsidan, 100 % skala. Vik sedan längs de små vikmarkeringarna i över- och nederkant.'
                        : project.format === 'double'
                        ? 'Skriv ut dubbelsidigt i 100 % skala – kortet är tvåsidigt utan veck.'
                        : 'Skriv ut enkelsidigt i 100 % skala på kraftigt papper/cardstock.'}
                    </span>
                  </div>
                )}


                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExportPdf}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#234333] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3528] disabled:opacity-60 transition-colors"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  <span>
                    {project.format === 'folded-4'
                      ? 'Ladda ner PDF (2 vik-ark: Utsida + Insida)'
                      : 'Ladda ner utskriftsklar PDF'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Individual PNGs */}
          <div className="rounded-xl border border-[#E4DDD1] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E2A23]">
              <ImageIcon className="h-4 w-4 text-[#234333]" />
              <span>{project.format === 'folded-4' ? 'Enskilda sidor som PNG (300 DPI)' : 'Exportera enskilda sidor som PNG (300 DPI)'}</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {formatDef.pages.map((page) => (
                <button
                  key={page}
                  type="button"
                  disabled={busy}
                  onClick={() => handleExportPng(page)}
                  className="flex items-center justify-between rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#2A302C] hover:border-[#234333]/50 hover:bg-[#F2EDE3] disabled:opacity-50 transition-colors"
                >
                  <span>{PAGE_LABELS[page].label}</span>
                  <span className="text-[10px] font-semibold uppercase text-[#7A756B]">
                    PNG
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* JPG for print */}
          <div className="rounded-xl border border-[#D8D0C2] bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#8A6A2F] text-white">
                <ImageIcon className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-[#1E2A23]">JPG för utskrift (300 DPI)</div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#615C53]">
                  Högupplösta JPG-filer i 300 DPI med inbäddad utskriftsupplösning 300 × 300 DPI, så att
                  fotolabb och skrivardialoger skriver ut i exakt kortstorlek.{' '}
                  {(() => {
                    const px = getPrintPixelSize(project);
                    return (
                      'En sida: ' + px.widthMm + ' × ' + px.heightMm + ' mm = ' + px.widthPx + ' × ' + px.heightPx + ' px.'
                    );
                  })()}
                  {project.format === 'folded-4' &&
                    (() => {
                      const sh = getPrintPixelSize(project, true);
                      return (
                        ' Ett utskriftsark: ' + sh.widthMm + ' × ' + sh.heightMm + ' mm = ' + sh.widthPx + ' × ' + sh.heightPx + ' px.'
                      );
                    })()}
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runJpg('Renderar ' + PAGE_LABELS[jpgPage].label.toLowerCase() + ' som JPG (300 DPI)...', async () => {
                        await exportPageAsJpg(project, jpgPage, nameOpts);
                        return PAGE_LABELS[jpgPage].label + ' nedladdad som JPG (300 DPI)!';
                      })
                    }
                    className="rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] px-3 py-2 text-left text-xs font-medium text-[#2A302C] hover:border-[#8A6A2F]/60 hover:bg-[#F2EDE3] disabled:opacity-50"
                  >
                    <span className="block font-semibold">Aktuell sida som JPG (300 DPI)</span>
                    <span className="block text-[10px] text-[#7A756B]">{PAGE_LABELS[jpgPage].label}</span>
                  </button>

                  {project.format === 'folded-4' ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runJpg('Renderar utskriftsark som JPG (300 DPI)...', async () => {
                            await exportFoldedSheetsAsJpg(project, jpgFoldMarks, (m) => setProgressText(m), nameOpts);
                            return '2 utskriftsark nedladdade som JPG (300 DPI): Utsida & Insida!';
                          })
                        }
                        className="rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] px-3 py-2 text-left text-xs font-medium text-[#2A302C] hover:border-[#8A6A2F]/60 hover:bg-[#F2EDE3] disabled:opacity-50"
                      >
                        <span className="block font-semibold">Utskriftsark som JPG</span>
                        <span className="block text-[10px] text-[#7A756B]">2 st 300 DPI — Utsida &amp; Insida</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runJpg('Renderar alla sidor som JPG (300 DPI)...', async () => {
                            const n = await exportAllPagesAsJpg(project, (m) => setProgressText(m), nameOpts);
                            return 'Alla ' + n + ' sidor nedladdade separat som JPG (300 DPI)!';
                          })
                        }
                        className="rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] px-3 py-2 text-left text-xs font-medium text-[#2A302C] hover:border-[#8A6A2F]/60 hover:bg-[#F2EDE3] disabled:opacity-50 sm:col-span-2"
                      >
                        <span className="block font-semibold">Alla 4 sidor separat som JPG (300 DPI)</span>
                        <span className="block text-[10px] text-[#7A756B]">Framsida, insida vänster, insida höger, baksida</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runJpg('Renderar alla sidor som JPG (300 DPI)...', async () => {
                          const n = await exportAllPagesAsJpg(project, (m) => setProgressText(m), nameOpts);
                          return n === 1
                            ? 'Framsidan nedladdad som JPG (300 DPI)!'
                            : 'Alla ' + n + ' sidor nedladdade som JPG (300 DPI)!';
                        })
                      }
                      className="rounded-lg border border-[#E2DBD0] bg-[#FAF8F4] px-3 py-2 text-left text-xs font-medium text-[#2A302C] hover:border-[#8A6A2F]/60 hover:bg-[#F2EDE3] disabled:opacity-50"
                    >
                      <span className="block font-semibold">Alla sidor som JPG (300 DPI)</span>
                      <span className="block text-[10px] text-[#7A756B]">
                        {project.format === 'double' ? 'Framsida + Baksida (2 filer)' : 'Framsida (1 fil)'}
                      </span>
                    </button>
                  )}
                </div>

                {project.format === 'folded-4' && (
                  <>
                    <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] text-[#4C514D]">
                      <input
                        type="checkbox"
                        checked={jpgFoldMarks}
                        onChange={(e) => setJpgFoldMarks(e.target.checked)}
                        className="h-3.5 w-3.5 rounded accent-[#234333]"
                      />
                      Vikmarkeringar på utskriftsarken
                    </label>
                    <p className="mt-1.5 text-[11px] text-[#615C53]">
                      <strong>Utskriftstips:</strong> Skriv ut dubbelsidigt, vänd längs kortsidan, 100 % skala.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Project JSON save/load */}
          <div className="rounded-xl border border-[#E4DDD1] bg-white p-4">
            <div className="text-xs font-semibold text-[#1E2A23]">
              Projektfil (.json)
            </div>
            <p className="mt-0.5 text-[11px] text-[#6E6960]">
              Spara hela kortet med dina foton och texter för att fortsätta senare
              eller på en annan dator.
            </p>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => onSaveJson(nameEdited ? cleanName : undefined)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DDD6C9] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#2A302C] hover:bg-[#EFEAE0]"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Spara projekt (.json)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    onLoadJson(f);
                    e.target.value = '';
                    onClose();
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DDD6C9] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#2A302C] hover:bg-[#EFEAE0]"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Ladda projekt</span>
              </button>
            </div>
          </div>

          {/* Status messages */}
          {progressText && (
            <div className="flex items-center gap-2 rounded-lg bg-[#234333]/10 px-3 py-2 text-xs font-medium text-[#234333]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{progressText}</span>
            </div>
          )}
          {doneText && (
            <div className="flex items-center gap-2 rounded-lg bg-[#E6F4EC] px-3 py-2 text-xs font-medium text-[#1D5C3B]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{doneText}</span>
            </div>
          )}
          {errorText && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {errorText}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
