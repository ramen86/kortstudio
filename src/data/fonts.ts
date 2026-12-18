export interface FontOption {
  name: string;
  label: string;
  category: 'Serif' | 'Kalligrafi' | 'Sans-serif' | 'Handstil';
  cssFamily: string;
}

export const CARD_FONTS: FontOption[] = [
  { name: 'Playfair Display', label: 'Playfair Display', category: 'Serif', cssFamily: '"Playfair Display", Georgia, serif' },
  { name: 'Cormorant Garamond', label: 'Cormorant Garamond', category: 'Serif', cssFamily: '"Cormorant Garamond", Georgia, serif' },
  { name: 'Cinzel', label: 'Cinzel', category: 'Serif', cssFamily: '"Cinzel", Georgia, serif' },
  { name: 'Lora', label: 'Lora', category: 'Serif', cssFamily: '"Lora", Georgia, serif' },
  { name: 'Libre Baskerville', label: 'Libre Baskerville', category: 'Serif', cssFamily: '"Libre Baskerville", Georgia, serif' },
  { name: 'Great Vibes', label: 'Great Vibes', category: 'Kalligrafi', cssFamily: '"Great Vibes", cursive' },
  { name: 'Dancing Script', label: 'Dancing Script', category: 'Kalligrafi', cssFamily: '"Dancing Script", cursive' },
  { name: 'Caveat', label: 'Caveat', category: 'Handstil', cssFamily: '"Caveat", cursive' },
  { name: 'Montserrat', label: 'Montserrat', category: 'Sans-serif', cssFamily: '"Montserrat", sans-serif' },
  { name: 'Inter', label: 'Inter', category: 'Sans-serif', cssFamily: '"Inter", sans-serif' },
];

export function resolveFontFamily(fontName: string): string {
  const match = CARD_FONTS.find(
    (f) => f.name.toLowerCase() === fontName.trim().toLowerCase()
  );
  if (match) return match.cssFamily;
  return `"${fontName}", Georgia, serif`;
}
