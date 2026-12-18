import { sanitizeFileName } from './export';
import { CardProject } from '../types/card';

const STORAGE_KEY = 'kortstudio_autosave_v1';

export function saveProjectToLocalStorage(project: CardProject): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    return true;
  } catch {
    // Quota exceeded (e.g. huge embedded images) — fail silently
    return false;
  }
}

export function loadProjectFromLocalStorage(): CardProject | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CardProject;
    if (!parsed || !Array.isArray(parsed.photoSlots) || !Array.isArray(parsed.textBlocks)) {
      return null;
    }
    // Rename legacy back-page slot label "Familjebild" -> "Foto baksida"
    parsed.photoSlots = parsed.photoSlots.map((slot) =>
      slot.page === 'back' && typeof slot.label === 'string' && /^familjebild/i.test(slot.label.trim())
        ? { ...slot, label: 'Foto baksida' }
        : slot
    );
    return parsed;
  } catch {
    return null;
  }
}

export function downloadProjectJson(project: CardProject, customFileName?: string): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (project.templateName || 'kortstudio')
    .toLowerCase()
    .replace(/[^a-z0-9åäö-]+/gi, '-')
    .replace(/^-+|-+$/g, '');
  a.href = url;
  a.download = customFileName
    ? `${sanitizeFileName(customFileName, safeName || 'kortstudio')}.json`
    : `${safeName || 'kortstudio'}-projekt.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readProjectJsonFile(file: File): Promise<CardProject> {
  const text = await file.text();
  const parsed = JSON.parse(text) as CardProject;
  if (!parsed || !Array.isArray(parsed.photoSlots) || !Array.isArray(parsed.textBlocks)) {
    throw new Error('Ogiltig projektfil.');
  }
  return parsed;
}
