import type { Era, Lang } from '../../lib/types'

/* The national theme of the 20th Nuit de l'Info: a museum of humanity's achievements, 2006 → 2046.
   Every product page is exhibited in one "room" — a decade of web & product design.
   2036 and 2046 are predictions ("souvenirs du futur"), clearly labelled as such. */

type T = Record<Lang, string>
export interface EraMeta {
  id: Era
  room: T          // room name
  style: T         // one-line design language
  design: T        // what made the decade's interfaces recognisable
  world: T         // what happened (or will happen) in the world
  sport: T         // sport & Decathlon side
  future: boolean  // a prediction, not history
  swatch: [string, string, string]
}

export const ERA_META: Record<Era, EraMeta> = {
  '2006': {
    id: '2006', future: false, swatch: ['#3b8fd9', '#8cc63f', '#e8eef3'],
    room: { fr: 'Salle 2006 · Le Web 2.0', en: 'Room 2006 · Web 2.0' },
    style: { fr: 'L’ère du brillant', en: 'The glossy age' },
    design: {
      fr: 'Boutons « gel », reflets sur sol mouillé, dégradés aqua, badges « Bêta ! », nuages de tags, Lightbox et pages de 960 px.',
      en: 'Gel buttons, wet-floor reflections, aqua gradients, “Beta!” badges, tag clouds, Lightbox and 960 px pages.',
    },
    world: {
      fr: 'YouTube a un an, Twitter vient de naître, la Wii sort et Pluton perd son titre de planète. L’iPhone arrive l’année suivante.',
      en: 'YouTube is one year old, Twitter is born, the Wii ships and Pluto loses its planet status. The iPhone arrives the next year.',
    },
    sport: {
      fr: 'La tente Quechua « 2 Seconds » (2005) se déplie toute seule dans les campings d’Europe.',
      en: 'The Quechua “2 Seconds” tent (2005) pops itself open in campsites all over Europe.',
    },
  },
  '2016': {
    id: '2016', future: false, swatch: ['#2196f3', '#ff4081', '#fafafa'],
    room: { fr: 'Salle 2016 · Le design plat', en: 'Room 2016 · Flat & Material' },
    style: { fr: 'L’ère des cartes et des Stories', en: 'The age of cards and Stories' },
    design: {
      fr: 'Material Design : aplats, cartes en élévation, bouton d’action flottant, ondes au toucher, photos bicolores et Stories plein écran.',
      en: 'Material Design: flat colour, elevated cards, floating action button, touch ripples, duotone photos and full-screen Stories.',
    },
    world: {
      fr: 'Instagram lance les Stories, Pokémon GO envahit les rues, AlphaGo bat Lee Sedol, l’Accord de Paris entre en vigueur.',
      en: 'Instagram launches Stories, Pokémon GO floods the streets, AlphaGo beats Lee Sedol, the Paris Agreement enters into force.',
    },
    sport: {
      fr: 'Le masque de snorkeling Easybreath, pensé chez Decathlon, devient un phénomène mondial.',
      en: 'The Easybreath snorkelling mask, designed at Decathlon, becomes a worldwide hit.',
    },
  },
  '2026': {
    id: '2026', future: false, swatch: ['#c6ff3d', '#4f5bff', '#07080a'],
    room: { fr: 'Salle 2026 · Le web en relief', en: 'Room 2026 · The deep web page' },
    style: { fr: 'L’ère du verre, de la 3D et de l’IA', en: 'The age of glass, 3D and AI' },
    design: {
      fr: 'Verre dépoli, 3D temps réel dans le navigateur, typographies variables, mode sombre et pages qui se recomposent avec l’IA.',
      en: 'Frosted glass, real-time 3D in the browser, variable type, dark mode and pages that recompose themselves with AI.',
    },
    world: {
      fr: 'La Nuit de l’Info fête sa 20ᵉ édition. Les IA génératives écrivent, codent et dessinent ; la question devient : pour quoi faire ?',
      en: 'The Nuit de l’Info turns 20. Generative AI writes, codes and draws; the question becomes: what for?',
    },
    sport: {
      fr: 'Location, seconde vie et ateliers de réparation entrent dans les rayons à côté du neuf.',
      en: 'Rental, second-hand and repair workshops sit on the shelves next to new products.',
    },
  },
  '2036': {
    id: '2036', future: true, swatch: ['#5ef2ff', '#b56bff', '#050812'],
    room: { fr: 'Salle 2036 · L’informatique spatiale', en: 'Room 2036 · Spatial computing' },
    style: { fr: 'L’ère du passeport produit', en: 'The product-passport age' },
    design: {
      fr: 'Les interfaces quittent l’écran : des panneaux flottent en profondeur, les objets s’annotent eux-mêmes et chaque produit a son passeport numérique.',
      en: 'Interfaces leave the screen: panes float in depth, objects annotate themselves and every product carries a digital passport.',
    },
    world: {
      fr: 'Souvenir du futur : les lunettes de réalité mixte ont remplacé le smartphone, et le passeport numérique des produits est la règle en Europe.',
      en: 'Memory of the future: mixed-reality glasses have replaced the phone, and digital product passports are the rule in Europe.',
    },
    sport: {
      fr: 'On répare avant de racheter : le produit indique lui-même à l’atelier la pièce à changer.',
      en: 'Repair comes before re-buying: the product tells the workshop which part to change.',
    },
  },
  '2046': {
    id: '2046', future: true, swatch: ['#7cf5c8', '#ffb86b', '#05070a'],
    room: { fr: 'Salle 2046 · Souvenirs du futur', en: 'Room 2046 · Memories of the future' },
    style: { fr: 'L’ère régénérative', en: 'The regenerative age' },
    design: {
      fr: 'Plus d’écrans mais de la lumière. Les objets se racontent par leur vie entière — fabriqués, utilisés, réparés, transmis, régénérés. Des interfaces calmes, presque silencieuses.',
      en: 'No more screens, only light. Objects tell their whole life — made, used, repaired, passed on, regenerated. Calm, almost silent interfaces.',
    },
    world: {
      fr: '« Malgré des évènements parfois terribles, l’Humanité a trouvé un moyen de vivre et de se développer de manière intelligente. » — Sujet 2026',
      en: '“Despite sometimes terrible events, Humanity found a way to live and grow intelligently.” — 2026 brief',
    },
    sport: {
      fr: 'Les matériaux d’un produit renaissent dans le suivant ; on transmet son équipement comme un objet de famille.',
      en: 'A product’s materials are reborn in the next one; gear is handed down like a family heirloom.',
    },
  },
}

export const yearOf = (e: Era) => Number(e)
