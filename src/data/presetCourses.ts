/**
 * Parcours de la région de Québec, préchargés au premier lancement (voir Repository.seedPresetCourses).
 * Normales des tertres habituels ; les notes signalent les différences connues (en « tu »).
 */
export interface PresetCourse {
  /** Identifiant stable : un ensemencement répété ne peut jamais créer de doublon. */
  id: string
  name: string
  holeCount: 18
  pars: number[]
  notes?: string
}

const p = (id: string, name: string, pars: number[], notes?: string): PresetCourse => ({
  id: `preset-${id}`,
  name,
  holeCount: 18,
  pars,
  ...(notes ? { notes } : {}),
})

const plusOne = (par: number) =>
  `Des tertres femmes, la normale est de ${par} : un trou passe à normale +1. Vérifie ta carte.`

export const PRESET_COURSES: PresetCourse[] = [
  p('cap-rouge', 'Golf Cap-Rouge', [4, 5, 3, 4, 4, 4, 3, 5, 4, 4, 5, 4, 3, 4, 4, 4, 3, 5]),
  p('albatros', "Golf Albatros (L'Ancienne-Lorette)", [4, 5, 4, 3, 5, 4, 3, 4, 3, 5, 3, 3, 4, 3, 3, 3, 4, 4]),
  p('lorette', 'Club de golf de Lorette', [5, 4, 4, 3, 5, 4, 3, 4, 4, 5, 3, 4, 4, 5, 3, 4, 3, 5]),
  p('portneuf-blanc-bleu', 'Le Grand Portneuf – Blanc-Bleu', [3, 4, 5, 3, 5, 3, 4, 4, 5, 5, 3, 4, 4, 4, 5, 3, 4, 4], '9 trous côté Blanc ? Choisis ce parcours et « aller ».'),
  p('portneuf-bleu-vert', 'Le Grand Portneuf – Bleu-Vert', [5, 3, 4, 4, 4, 5, 3, 4, 4, 4, 4, 3, 4, 5, 5, 4, 3, 4], '9 trous côté Bleu ? Choisis ce parcours et « aller ».'),
  p('portneuf-vert-blanc', 'Le Grand Portneuf – Vert-Blanc', [4, 4, 3, 4, 5, 5, 4, 3, 4, 3, 4, 5, 3, 5, 3, 4, 4, 5], '9 trous côté Vert ? Choisis ce parcours et « aller ».'),
  p('montmorency', 'Golf Le Montmorency', [4, 4, 3, 5, 5, 3, 4, 4, 3, 4, 3, 5, 4, 5, 3, 4, 4, 4], plusOne(72)),
  p('sainte-marie', 'Golf Sainte-Marie', [4, 4, 3, 5, 4, 5, 4, 3, 4, 4, 3, 5, 4, 4, 3, 4, 4, 5]),
  p('st-georges', 'Golf St-Georges', [4, 3, 4, 5, 4, 3, 4, 4, 5, 5, 4, 5, 3, 4, 3, 5, 3, 4]),
  p('levis', 'Golf de Lévis', [4, 3, 4, 5, 3, 5, 4, 3, 5, 5, 3, 4, 4, 5, 4, 4, 3, 4], 'Des tertres femmes (jaunes, rouges), la normale est de 73 : un trou passe à normale +1. Vérifie ta carte.'),
  p('la-faune', 'Golf de la Faune', [4, 5, 4, 4, 3, 4, 3, 5, 4, 4, 3, 5, 5, 3, 4, 5, 3, 4], "Parcours modifié en 2026 : vérifie l'ordre des trous sur ta carte."),
  p('stoneham-ouest', 'Golf Stoneham – Ouest', [4, 3, 5, 3, 4, 4, 4, 4, 5, 3, 4, 4, 3, 4, 4, 5, 5, 4]),
  p('stoneham-est', 'Golf Stoneham – Est', [4, 4, 5, 3, 4, 4, 4, 4, 3, 4, 4, 4, 4, 3, 4, 3, 4, 5], plusOne(71)),
  p('mont-tourbillon', 'Golf Mont-Tourbillon', [4, 4, 3, 5, 4, 3, 5, 4, 3, 3, 5, 3, 5, 4, 3, 4, 4, 4]),
  p('lac-st-joseph', 'Golf Lac St-Joseph', [4, 4, 5, 4, 3, 4, 4, 3, 5, 4, 4, 4, 4, 3, 5, 3, 4, 5]),
  p('auberiviere', "Golf de l'Auberivière", [4, 4, 5, 3, 5, 4, 5, 3, 4, 4, 4, 4, 3, 4, 3, 4, 4, 5]),
]
