import { CategoryDefinition } from '../types/card';

export const CARD_CATEGORIES: CategoryDefinition[] = [
  {
    id: 'julkort',
    name: 'Julkort',
    shortName: 'Julkort',
    description: 'Stämningsfulla julkort med plats för familjebilder, bebisfoton och varma hälsningar.',
    comingSoon: false,
    accentColor: '#234333',
    defaultGreeting: 'God Jul & Gott Nytt År',
    defaultInsideText: 'Vi önskar er en riktigt fridfull jul\noch ett underbart nytt år!\n\nVarma kramar från oss',
  },
  {
    id: 'fodelsedag',
    name: 'Födelsedag',
    shortName: 'Födelsedag',
    description: 'Fira stora och små dagar med personliga fotokort.',
    comingSoon: false,
    accentColor: '#B85D3B',
    defaultGreeting: 'Stort Grattis på Födelsedagen!',
    defaultInsideText: 'Hipp hipp hurra på din stora dag!\nÖnskar dig all lycka framöver.',
  },
  {
    id: 'tackkort',
    name: 'Tackkort',
    shortName: 'Tackkort',
    description: 'Tidlösa tackkort efter fest, student, dop eller högtid.',
    comingSoon: false,
    accentColor: '#4A5D6E',
    defaultGreeting: 'Varmt Tack',
    defaultInsideText: 'Tusen tack för omtanken,\nuppvaktningen och de fina gåvorna.',
  },
  {
    id: 'dop',
    name: 'Dop & Namngivning',
    shortName: 'Dop',
    description: 'Mjuka och ljusa kort för livets minsta högtider.',
    comingSoon: false,
    accentColor: '#6C7D67',
    defaultGreeting: 'Välkommen till världen',
    defaultInsideText: 'Vi bjuder in till dop och firande\nav vår lilla älskling.',
  },
  {
    id: 'brollop',
    name: 'Bröllop',
    shortName: 'Bröllop',
    description: 'Eleganta inbjudningar, save-the-date och tackkort.',
    comingSoon: false,
    accentColor: '#8C6E4E',
    defaultGreeting: 'Save the Date',
    defaultInsideText: 'Vi säger ja till varandra och vill\nfira kärleken tillsammans med er.',
  },
  {
    id: 'inbjudan',
    name: 'Inbjudan',
    shortName: 'Inbjudan',
    description: 'Bjud in till middag, glöggmingel, kalas eller fest.',
    comingSoon: false,
    accentColor: '#6D3B47',
    defaultGreeting: 'Varmt Välkommen',
    defaultInsideText: 'Du är varmt välkommen att fira\ntillsammans med oss!',
  },
];

export function getCategoryById(id: string): CategoryDefinition {
  return CARD_CATEGORIES.find((c) => c.id === id) ?? CARD_CATEGORIES[0];
}
