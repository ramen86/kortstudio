import { CardTemplate, CategoryId, SlotShape } from '../types/card';

type Motif = 'confetti' | 'balloons' | 'stars' | 'leaves' | 'hearts' | 'sprigs' | 'rings' | 'florals' | 'bunting' | 'dots';

interface ThemeSpec {
  category: CategoryId;
  slug: string;
  name: string;
  style: string;
  description: string;
  primary: string;
  accent: string;
  paper: string;
  text: string;
  motif: Motif;
  frontShape: SlotShape;
  title: string;
  subtitle: string;
  insideLeft: string;
  insideRight: string;
  back: string;
  titleFont: string;
  scriptFont: string;
}

function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function motifElements(motif: Motif, t: ThemeSpec, rnd: () => number): string {
  const out: string[] = [];
  const W = 1000;
  const H = 1414;
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const colors = [t.primary, t.accent, t.text];

  const nearEdge = () => {
    const side = Math.floor(rnd() * 4);
    if (side === 0) return { x: rnd() * W, y: rnd() * H * 0.14 };
    if (side === 1) return { x: rnd() * W, y: H - rnd() * H * 0.14 };
    if (side === 2) return { x: rnd() * W * 0.13, y: rnd() * H };
    return { x: W - rnd() * W * 0.13, y: rnd() * H };
  };

  const count = motif === 'dots' ? 90 : 46;
  for (let i = 0; i < count; i++) {
    const { x, y } = nearEdge();
    const c = pick(colors);
    const o = (0.35 + rnd() * 0.5).toFixed(2);
    const r = 6 + rnd() * 16;
    const rot = Math.round(rnd() * 360);
    switch (motif) {
      case 'confetti':
        if (i % 3 === 0) out.push('<circle cx="' + x + '" cy="' + y + '" r="' + r * 0.55 + '" fill="' + c + '" opacity="' + o + '"/>');
        else if (i % 3 === 1) out.push('<rect x="' + x + '" y="' + y + '" width="' + r * 1.6 + '" height="' + r * 0.55 + '" rx="3" fill="' + c + '" opacity="' + o + '" transform="rotate(' + rot + ' ' + x + ' ' + y + ')"/>');
        else out.push('<path d="M' + x + ' ' + y + ' q ' + r + ' -' + r * 1.4 + ' ' + r * 2 + ' 0 t ' + r * 2 + ' 0" stroke="' + c + '" stroke-width="4" fill="none" opacity="' + o + '"/>');
        break;
      case 'balloons': {
        const br = 26 + rnd() * 26;
        out.push('<ellipse cx="' + x + '" cy="' + y + '" rx="' + br * 0.8 + '" ry="' + br + '" fill="' + c + '" opacity="' + o + '"/>');
        out.push('<path d="M' + x + ' ' + (y + br) + ' q 8 40 -6 90" stroke="' + t.text + '" stroke-width="2" fill="none" opacity="0.35"/>');
        break;
      }
      case 'stars': {
        const pts: string[] = [];
        const R = r * 1.2;
        for (let k = 0; k < 10; k++) {
          const rr = k % 2 === 0 ? R : R * 0.45;
          const a = (Math.PI / 5) * k - Math.PI / 2;
          pts.push((x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1));
        }
        out.push('<polygon points="' + pts.join(' ') + '" fill="' + c + '" opacity="' + o + '"/>');
        break;
      }
      case 'leaves':
        out.push('<ellipse cx="' + x + '" cy="' + y + '" rx="' + r * 1.5 + '" ry="' + r * 0.55 + '" fill="' + c + '" opacity="' + o + '" transform="rotate(' + rot + ' ' + x + ' ' + y + ')"/>');
        break;
      case 'hearts': {
        const s = r * 0.12;
        out.push('<path d="M0 6 C -10 -6 -24 4 -12 16 L 0 28 L 12 16 C 24 4 10 -6 0 6 Z" fill="' + c + '" opacity="' + o + '" transform="translate(' + x + ' ' + y + ') scale(' + s.toFixed(2) + ') rotate(' + (rot % 40 - 20) + ')"/>');
        break;
      }
      case 'sprigs':
        out.push('<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')" opacity="' + o + '"><path d="M0 0 q 30 -10 60 0" stroke="' + t.primary + '" stroke-width="2.5" fill="none"/>' +
          [10, 22, 34, 46].map((d) => '<ellipse cx="' + d + '" cy="-7" rx="9" ry="4" fill="' + c + '" transform="rotate(-35 ' + d + ' -7)"/><ellipse cx="' + (d + 5) + '" cy="6" rx="9" ry="4" fill="' + t.accent + '" transform="rotate(35 ' + (d + 5) + ' 6)"/>').join('') + '</g>');
        break;
      case 'rings':
        out.push('<circle cx="' + x + '" cy="' + y + '" r="' + r * 1.3 + '" fill="none" stroke="' + c + '" stroke-width="3" opacity="' + o + '"/>');
        if (i % 4 === 0) out.push('<circle cx="' + (x + r) + '" cy="' + (y + r * 0.6) + '" r="' + r * 1.3 + '" fill="none" stroke="' + t.accent + '" stroke-width="3" opacity="' + o + '"/>');
        break;
      case 'florals':
        out.push('<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')" opacity="' + o + '">' +
          [0, 72, 144, 216, 288].map((a) => '<ellipse cx="0" cy="' + (-r * 0.9).toFixed(1) + '" rx="' + (r * 0.55).toFixed(1) + '" ry="' + (r * 0.95).toFixed(1) + '" fill="' + c + '" transform="rotate(' + a + ')"/>').join('') +
          '<circle cx="0" cy="0" r="' + (r * 0.35).toFixed(1) + '" fill="' + t.accent + '"/></g>');
        break;
      case 'bunting':
        break;
      case 'dots':
      default:
        out.push('<circle cx="' + x + '" cy="' + y + '" r="' + (2 + rnd() * 6).toFixed(1) + '" fill="' + c + '" opacity="' + o + '"/>');
        break;
    }
  }

  if (motif === 'bunting') {
    for (const baseY of [40, H - 150]) {
      out.push('<path d="M0 ' + baseY + ' Q 500 ' + (baseY + 90) + ' 1000 ' + baseY + '" stroke="' + t.primary + '" stroke-width="3" fill="none" opacity="0.6"/>');
      for (let k = 0; k < 10; k++) {
        const x = 20 + k * 98;
        const sag = 70 * Math.sin((Math.PI * (x + 40)) / 1000);
        const top = baseY + sag * 0.9;
        const c = colors[k % colors.length];
        out.push('<polygon points="' + x + ',' + top + ' ' + (x + 80) + ',' + top + ' ' + (x + 40) + ',' + (top + 80) + '" fill="' + c + '" opacity="0.75"/>');
      }
    }
  }
  return out.join('');
}

function svgBackground(t: ThemeSpec, seed: number): string {
  const rnd = seeded(seed);
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1414" width="1000" height="1414">' +
    '<rect width="1000" height="1414" fill="' + t.paper + '"/>' +
    '<rect width="1000" height="1414" fill="' + t.primary + '" opacity="0.04"/>' +
    motifElements(t.motif, t, rnd) +
    '<rect x="46" y="46" width="908" height="1322" fill="none" stroke="' + t.accent + '" stroke-width="3" opacity="0.55"/>' +
    '<rect x="60" y="60" width="880" height="1294" fill="none" stroke="' + t.primary + '" stroke-width="1.2" opacity="0.35"/>' +
    '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function buildTemplate(t: ThemeSpec, seed: number): CardTemplate {
  const circleW = 54;
  return {
    id: 'builtin-' + t.category + '-' + t.slug,
    name: t.name,
    category: t.category,
    style: t.style,
    description: t.description,
    backgroundImage: svgBackground(t, seed),
    palette: { primary: t.primary, accent: t.accent, paper: t.paper, text: t.text },
    defaultFormat: 'folded-4',
    defaultPaperSize: 'a4-folded-a5',
    photoSlots: [
      { id: 'front-main', page: 'front', label: 'Infoga foto här', shape: t.frontShape, x: 18, y: 25, w: 64, h: 48, borderColor: t.accent, borderWidth: 2 },
      { id: 'inside-left', page: 'insideLeft', label: 'Foto 1', shape: 'rounded', x: 15, y: 15, w: 70, h: 58, borderColor: t.accent, borderWidth: 2 },
      { id: 'inside-right', page: 'insideRight', label: 'Foto 2', shape: 'rounded', x: 15, y: 15, w: 70, h: 58, borderColor: t.accent, borderWidth: 2 },
      { id: 'back-family', page: 'back', label: 'Foto baksida', shape: 'circle', x: (100 - circleW) / 2, y: 20, w: circleW, h: Math.round(circleW * 0.707), borderColor: t.accent, borderWidth: 2 },
    ],
    textBlocks: [
      { id: 'front-title', page: 'front', text: t.title, x: 50, y: 14, fontFamily: t.titleFont, fontSize: 46, color: t.primary, align: 'center', fontWeight: 600 },
      { id: 'front-subtitle', page: 'front', text: t.subtitle, x: 50, y: 85, fontFamily: t.scriptFont, fontSize: 26, color: t.text, align: 'center', fontWeight: 400 },
      { id: 'inside-left-caption', page: 'insideLeft', text: t.insideLeft, x: 50, y: 84, fontFamily: t.scriptFont, fontSize: 26, color: t.text, align: 'center', fontWeight: 400 },
      { id: 'inside-right-text', page: 'insideRight', text: t.insideRight, x: 50, y: 84, fontFamily: 'Lora', fontSize: 18, color: t.text, align: 'center', fontWeight: 400 },
      { id: 'back-sign', page: 'back', text: t.back, x: 50, y: 70, fontFamily: 'Playfair Display', fontSize: 20, color: t.primary, align: 'center', fontWeight: 500, italic: true },
    ],
  };
}

const SPECS: ThemeSpec[] = [
  { category: 'fodelsedag', slug: 'konfetti', name: 'Konfettifest', style: 'Festlig & Färgglad', description: 'Glad konfetti i korall, guld och petrol runt en ljus mittyta.', primary: '#C2513A', accent: '#D9A441', paper: '#FFF9F2', text: '#4A2E27', motif: 'confetti', frontShape: 'rounded', title: 'Grattis!', subtitle: 'på din födelsedag', insideLeft: 'Hipp hipp hurra!', insideRight: 'Vi önskar dig en fantastisk\nfödelsedag fylld av glädje!', back: 'Varma gratulationer från oss', titleFont: 'Playfair Display', scriptFont: 'Dancing Script' },
  { category: 'fodelsedag', slug: 'ballonger', name: 'Ballonger i pastell', style: 'Mjuk Pastell', description: 'Svajande pastellballonger i puderrosa, mint och himmelsblått.', primary: '#C97B8E', accent: '#8FB9A8', paper: '#FFFBF8', text: '#5A4650', motif: 'balloons', frontShape: 'arch', title: 'Hurra!', subtitle: 'Idag fyller du år', insideLeft: 'En dag bara för dig', insideRight: 'Stort grattis på födelsedagen!\nKramar och pussar', back: 'Med kärlek från oss', titleFont: 'Great Vibes', scriptFont: 'Caveat' },
  { category: 'fodelsedag', slug: 'guldstjarnor', name: 'Gyllene stjärnor', style: 'Elegant Guld', description: 'Strålande guldstjärnor på ljus fond – elegant och festligt.', primary: '#1F2E4A', accent: '#C9A24A', paper: '#FBF8F0', text: '#1F2E4A', motif: 'stars', frontShape: 'circle', title: 'Grattis på dagen', subtitle: 'önskar vi dig', insideLeft: 'Fira stort!', insideRight: 'Må ditt nya år bli fyllt av\nskratt, lycka och äventyr.', back: 'Varma hälsningar', titleFont: 'Cinzel', scriptFont: 'Cormorant Garamond' },
  { category: 'fodelsedag', slug: 'vimplar', name: 'Färgglada vimplar', style: 'Kalas & Vimplar', description: 'Glada vimpelgirlanger upptill och nedtill i glada kalasfärger.', primary: '#2F7D8C', accent: '#E0A23A', paper: '#FFFDF6', text: '#2B4A52', motif: 'bunting', frontShape: 'rect', title: 'Kalas!', subtitle: 'Grattis på födelsedagen', insideLeft: 'Dags att fira!', insideRight: 'Tjoho, vad kul att du fyller år!\nHa en underbar dag.', back: 'Stort grattis från oss', titleFont: 'Montserrat', scriptFont: 'Dancing Script' },

  { category: 'tackkort', slug: 'eukalyptus', name: 'Tack med eukalyptus', style: 'Botanisk', description: 'Mjuka eukalyptusblad i salviagrönt och guld längs kanterna.', primary: '#4F6B57', accent: '#B79A5A', paper: '#FAF8F1', text: '#3C4F42', motif: 'leaves', frontShape: 'arch', title: 'Tack', subtitle: 'av hela vårt hjärta', insideLeft: 'Tusen tack', insideRight: 'Tack för omtanken, de fina\norden och gåvorna.', back: 'Med varma hälsningar', titleFont: 'Great Vibes', scriptFont: 'Cormorant Garamond' },
  { category: 'tackkort', slug: 'guldram', name: 'Tack i guld', style: 'Klassisk Elegant', description: 'Tidlös, sparsmakad design med fina gulddetaljer och serif-typografi.', primary: '#3A332B', accent: '#C2A14D', paper: '#FDFBF6', text: '#3A332B', motif: 'dots', frontShape: 'rect', title: 'Varmt tack', subtitle: 'för allt', insideLeft: 'Tack!', insideRight: 'Vi vill rikta ett varmt tack\nför att ni delade dagen med oss.', back: 'Med tacksamhet', titleFont: 'Playfair Display', scriptFont: 'Lora' },
  { category: 'tackkort', slug: 'blomster', name: 'Blommande tack', style: 'Akvarellblommor', description: 'Små blommor i rosa, aprikos och salvia.', primary: '#B5616F', accent: '#D7A25B', paper: '#FFFBF7', text: '#5B3C42', motif: 'florals', frontShape: 'rounded', title: 'Tack så mycket', subtitle: 'ni är underbara', insideLeft: 'Från oss till er', insideRight: 'Tack för att ni gjorde vår dag\nså speciell och minnesvärd.', back: 'Kramar från oss', titleFont: 'Dancing Script', scriptFont: 'Caveat' },
  { category: 'tackkort', slug: 'kvistar', name: 'Olivkvistar', style: 'Medelhav', description: 'Olivkvistar i dovt grönt med varma terrakottatoner.', primary: '#5E6B45', accent: '#B46A45', paper: '#FBF8EF', text: '#454E34', motif: 'sprigs', frontShape: 'arch', title: 'Tack', subtitle: 'för att ni finns', insideLeft: 'Med tacksamhet', insideRight: 'Tack för er värme och generositet.\nDet betyder så mycket för oss.', back: 'Hjärtliga hälsningar', titleFont: 'Cormorant Garamond', scriptFont: 'Lora' },

  { category: 'dop', slug: 'moln', name: 'Små moln & prickar', style: 'Mjuk Pastell', description: 'Luftiga pudriga prickar i himmelsblått och beige.', primary: '#6E8CA8', accent: '#C9B48C', paper: '#FBFCFE', text: '#46596B', motif: 'dots', frontShape: 'circle', title: 'Välkommen', subtitle: 'till världen, lilla vän', insideLeft: 'Vår lilla skatt', insideRight: 'Vi bjuder in till dop\nav vår älskade bebis.', back: 'Varmt välkommen!', titleFont: 'Cormorant Garamond', scriptFont: 'Dancing Script' },
  { category: 'dop', slug: 'bladkrans', name: 'Grön bladkrans', style: 'Botanisk', description: 'Späda blad i salvia och eukalyptus runt en ljus mitt.', primary: '#6C7D67', accent: '#B9A06A', paper: '#FCFBF6', text: '#46543F', motif: 'leaves', frontShape: 'arch', title: 'Dop', subtitle: 'en dag att minnas', insideLeft: 'Välkommen till världen', insideRight: 'Välkommen att fira dopet\ntillsammans med oss.', back: 'Med kärlek från familjen', titleFont: 'Playfair Display', scriptFont: 'Great Vibes' },
  { category: 'dop', slug: 'stjarnstoft', name: 'Stjärnstoft', style: 'Drömsk', description: 'Små gyllene stjärnor som glittrar mot mjuk lavendel.', primary: '#7A6A96', accent: '#C8A95C', paper: '#FCFBFE', text: '#4E4463', motif: 'stars', frontShape: 'rounded', title: 'Namngivning', subtitle: 'vår lilla stjärna', insideLeft: 'Du är älskad', insideRight: 'Vi firar namngivningen av\nvår lilla älskling och hoppas\natt du vill vara med.', back: 'Välkommen!', titleFont: 'Cinzel', scriptFont: 'Cormorant Garamond' },
  { category: 'dop', slug: 'blommor', name: 'Späda blommor', style: 'Romantisk', description: 'Små blommor i puderrosa och creme för livets minsta högtid.', primary: '#B77A86', accent: '#C6A972', paper: '#FFFBF9', text: '#5C444A', motif: 'florals', frontShape: 'arch', title: 'Välkommen', subtitle: 'lilla underbara du', insideLeft: 'Äntligen här', insideRight: 'Hjärtligt välkommen till dop\noch firande av vår bebis.', back: 'Varma hälsningar', titleFont: 'Great Vibes', scriptFont: 'Lora' },

  { category: 'brollop', slug: 'ringar', name: 'Gyllene ringar', style: 'Klassisk Elegant', description: 'Guldringar och fina linjer på elfenbenspapper.', primary: '#6B5436', accent: '#C2A14D', paper: '#FDFBF5', text: '#4A3D2C', motif: 'rings', frontShape: 'arch', title: 'Save the Date', subtitle: 'vi ska gifta oss', insideLeft: 'Vi säger ja!', insideRight: 'Vi har glädjen att bjuda in er\ntill vårt bröllop.', back: 'Vi hoppas att ni kan komma', titleFont: 'Cinzel', scriptFont: 'Cormorant Garamond' },
  { category: 'brollop', slug: 'rosor', name: 'Rosenträdgård', style: 'Romantisk', description: 'Romantiska blommor i dusty rose och champagne.', primary: '#9C5563', accent: '#C6A26A', paper: '#FFFBF8', text: '#553640', motif: 'florals', frontShape: 'arch', title: 'Vi gifter oss', subtitle: 'och vill fira med er', insideLeft: 'Kärlek', insideRight: 'Följ med oss när vi börjar\nvårt gemensamma liv.', back: 'OSA gärna i god tid', titleFont: 'Great Vibes', scriptFont: 'Cormorant Garamond' },
  { category: 'brollop', slug: 'oliv', name: 'Oliv & Linne', style: 'Medelhav', description: 'Olivkvistar och naturliga linnefärger för ett avskalat, elegant bröllop.', primary: '#5C6646', accent: '#A98E5A', paper: '#FAF8F0', text: '#424A33', motif: 'sprigs', frontShape: 'rect', title: 'Bröllop', subtitle: 'inbjudan', insideLeft: 'Tillsammans', insideRight: 'Med stor glädje bjuder vi in\ner att fira vår kärlek.', back: 'Varmt välkomna', titleFont: 'Cormorant Garamond', scriptFont: 'Dancing Script' },
  { category: 'brollop', slug: 'hjartan', name: 'Små hjärtan', style: 'Lekfull Romantik', description: 'Spridda små hjärtan i vinrött och rosé.', primary: '#8A3040', accent: '#C98A8F', paper: '#FFF9F8', text: '#55252E', motif: 'hearts', frontShape: 'circle', title: 'Du & Jag', subtitle: 'för alltid', insideLeft: 'Äntligen!', insideRight: 'Vi gifter oss och vill att du\nfirar tillsammans med oss.', back: 'Med kärlek', titleFont: 'Dancing Script', scriptFont: 'Caveat' },

  { category: 'inbjudan', slug: 'vimplar', name: 'Festliga vimplar', style: 'Kalas', description: 'Färgglada vimplar som sätter feststämningen direkt.', primary: '#B5523A', accent: '#D9A441', paper: '#FFFCF4', text: '#4E332A', motif: 'bunting', frontShape: 'rounded', title: 'Välkommen!', subtitle: 'på fest', insideLeft: 'Du är bjuden!', insideRight: 'Kom och fira med oss!\nVi ser fram emot att träffa dig.', back: 'OSA gärna', titleFont: 'Playfair Display', scriptFont: 'Dancing Script' },
  { category: 'inbjudan', slug: 'konfetti', name: 'Mingel & konfetti', style: 'Modern Fest', description: 'Lekfull konfetti i petrol, korall och guld.', primary: '#2C6E7A', accent: '#D27A55', paper: '#FCFBF7', text: '#2C454B', motif: 'confetti', frontShape: 'rect', title: 'Inbjudan', subtitle: 'save the date', insideLeft: 'Fest!', insideRight: 'Varmt välkommen till en kväll\nmed god mat, dryck och gott sällskap.', back: 'Vi hoppas du kan komma', titleFont: 'Montserrat', scriptFont: 'Caveat' },
  { category: 'inbjudan', slug: 'kvistar', name: 'Gröna kvistar', style: 'Naturlig', description: 'Lugn, naturlig inbjudan med blad och kvistar.', primary: '#4E6A50', accent: '#B59A5E', paper: '#FBF9F2', text: '#3B4A3C', motif: 'sprigs', frontShape: 'arch', title: 'Varmt välkommen', subtitle: 'till oss', insideLeft: 'Vi ses!', insideRight: 'Du är varmt välkommen att\nfira tillsammans med oss.', back: 'Anmäl dig gärna', titleFont: 'Cormorant Garamond', scriptFont: 'Lora' },
  { category: 'inbjudan', slug: 'stjarnor', name: 'Kvällsstjärnor', style: 'Elegant Kväll', description: 'Gyllene stjärnor för middag, glöggmingel eller kvällsfest.', primary: '#2B3354', accent: '#C5A052', paper: '#FBF9F3', text: '#2B3354', motif: 'stars', frontShape: 'circle', title: 'Inbjudan', subtitle: 'en kväll att minnas', insideLeft: 'Välkommen', insideRight: 'Vi bjuder in till middag och\nfirande. Hoppas du vill komma!', back: 'OSA senast …', titleFont: 'Cinzel', scriptFont: 'Cormorant Garamond' },
];

let cache: CardTemplate[] | null = null;

export function getBuiltInThemeTemplates(): CardTemplate[] {
  if (!cache) {
    cache = SPECS.map((t, i) => buildTemplate(t, 101 + i * 37));
  }
  return cache;
}
