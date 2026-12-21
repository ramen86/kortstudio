export type CategoryId =
  | 'julkort'
  | 'fodelsedag'
  | 'tackkort'
  | 'dop'
  | 'brollop'
  | 'inbjudan'
  | 'pask'
  | 'midsommar'
  | 'halloween'
  | 'nyar'
  | 'jul-nyar';

export type CardFormat = 'single' | 'double' | 'folded-4';

export type PaperSizeId =
  | 'a4-folded-a5'
  | 'a5'
  | 'a6'
  | '10x15'
  | 'square-15'
  | '5x7'
  | 'custom';

export type PageKey = 'front' | 'insideLeft' | 'insideRight' | 'back';

export type SlotShape = 'rect' | 'rounded' | 'arch' | 'circle';

export interface TemplatePalette {
  primary: string;
  accent: string;
  paper: string;
  text: string;
}

export interface PhotoFilter {
  brightness: number; // 50 - 150, default 100
  contrast: number;   // 50 - 150, default 100
  saturation: number; // 0 - 200, default 100
  warmth: number;     // 0 - 100 (sepia/warm tone), default 0
  grayscale: boolean; // B&W toggle
}

export interface PhotoData {
  src: string;        // Data URL or Object URL
  offsetX: number;    // % of slot width
  offsetY: number;    // % of slot height
  zoom: number;       // 0.3 to 3.0
  rotation: number;   // degrees (-180 to 180)
  filter: PhotoFilter;
  naturalWidth?: number;
  naturalHeight?: number;
}

export interface PhotoSlot {
  id: string;
  page: PageKey;
  label: string;
  shape: SlotShape;
  x: number; // % of page width (0 - 100)
  y: number; // % of page height (0 - 100)
  w: number; // % of page width (5 - 100)
  h: number; // % of page height (5 - 100)
  borderColor?: string;
  borderWidth?: number; // px at 560px reference width
  /** Decorative frame style (default 'classic'). */
  frameStyle?: 'classic' | 'gold' | 'passepartout' | 'polaroid' | 'minimal' | 'filigree';
  photo?: PhotoData;
  /** Feather the photo edges so it blends into the background (no frame). */
  fadeEdge?: boolean;
  /** Feather strength in % (10-80, default 35). */
  fadeStrength?: number;
  /** 'cover' = Fyll ram (default), 'contain' = Visa hela bilden */
  fitMode?: 'cover' | 'contain';
}

export interface TextBlock {
  id: string;
  page: PageKey;
  text: string;
  x: number; // % of page width (0 - 100)
  y: number; // % of page height (0 - 100)
  fontFamily: string;
  fontSize: number; // px at 560px reference width
  color: string;
  align: 'left' | 'center' | 'right';
  fontWeight: number | string;
  italic?: boolean;
  letterSpacing?: number; // em, e.g. 0.05
  /** Max text box width in % of page width (default 90). */
  maxWidth?: number;
}

export type PageRole = 'front' | 'inside-left' | 'inside-right' | 'back';

export interface CardTemplate {
  id: string;
  name: string;
  category: CategoryId | string;
  style: string;
  description: string;
  backgroundImage?: string;
  /** Dedicated artwork per page (relative paths or resolved URLs). */
  pageBackgrounds?: Partial<Record<PageRole, string>>;
  /** Set on dedicated multi-page suites. */
  suiteType?: 'folded-4' | 'double';
  palette: TemplatePalette;
  defaultFormat?: CardFormat;
  defaultPaperSize?: PaperSizeId;
  photoSlots: Omit<PhotoSlot, 'photo'>[];
  textBlocks: TextBlock[];
  isBlank?: boolean;
}

export interface CategoryDefinition {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  comingSoon?: boolean;
  /** Emoji shown next to the category name. */
  emoji?: string;
  accentColor: string;
  defaultGreeting: string;
  defaultInsideText: string;
}

export interface PaperSizeDefinition {
  id: PaperSizeId;
  name: string;
  description: string;
  widthMm: number;  // Single card page width in mm
  heightMm: number; // Single card page height in mm
  spreadNote?: string;
}

export interface CardProject {
  version: number;
  updatedAt: string;
  category: CategoryId;
  templateId: string;
  templateName: string;
  backgroundImage?: string;
  pageBackgrounds?: Partial<Record<PageRole, string>>;
  suiteType?: 'folded-4' | 'double';
  showInsideFrame: boolean;
  palette: TemplatePalette;
  format: CardFormat;
  paperSize: PaperSizeId;
  customWidthMm: number;
  customHeightMm: number;
  photoSlots: PhotoSlot[];
  textBlocks: TextBlock[];
  /** Photos removed from a page by a layout variant, restored when switching back. */
  stashedPhotos?: Partial<Record<PageKey, PhotoData[]>>;
  /** Currently applied layout variant per page. */
  pageLayouts?: Partial<Record<PageKey, string>>;
}

export const DEFAULT_PHOTO_FILTER: PhotoFilter = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  grayscale: false,
};

export const DEFAULT_TEXT_MAX_WIDTH = 90;
export const TEXT_MAX_WIDTH_MIN = 15;
export const TEXT_MAX_WIDTH_MAX = 96;
export const TEXT_FONT_MIN = 8;
export const TEXT_FONT_MAX = 96;
