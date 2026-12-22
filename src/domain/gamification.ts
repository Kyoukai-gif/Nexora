export interface RankInfo {
  level: number;
  name: string;
  minimumXp: number;
  nextMinimumXp: number | null;
  progress: number;
}

export const RANK_NAMES = [
  'Novice',
  'Apprenti',
  'Explorateur',
  'Disciple',
  'Collègue',
  'Analyste',
  'Stratège',
  'Adepte',
  'Expert',
  'Maître',
  'Savant',
  'Erudit',
  'Pionnier',
  'Visionnaire',
  'Architecte',
  'Stratège supreme',
  'Guide',
  'Mentor',
  'Champion',
  'Vainqueur',
  'Lauréat',
  'Résolu',
  'Infatigable',
  'Perspicace',
  'Illustre',
  'Exceptionnel',
  'Remarquable',
  'Éminent',
  'Légendaire',
  'Novia',
] as const;

export const RANK_XP_STEP = 250;

export function rankFromXp(totalXp: number): RankInfo {
  const xp = Math.max(0, Math.floor(totalXp));
  const index = Math.min(RANK_NAMES.length - 1, Math.floor(xp / RANK_XP_STEP));
  const minimumXp = index * RANK_XP_STEP;
  const nextMinimumXp = index < RANK_NAMES.length - 1 ? (index + 1) * RANK_XP_STEP : null;
  const progress = nextMinimumXp === null
    ? 1
    : Math.min(1, (xp - minimumXp) / (nextMinimumXp - minimumXp));
  return {
    level: index + 1,
    name: RANK_NAMES[index] ?? RANK_NAMES[0],
    minimumXp,
    nextMinimumXp,
    progress,
  };
}

export interface BadgeDefinition {
  key: string;
  name: string;
  description: string;
  condition: string;
  icon: string;
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  { key: 'first_lesson', name: 'Premier pas', description: 'Ton premier cours est importé.', condition: 'Importer une première leçon', icon: 'book-open' },
  { key: 'first_path', name: 'En route', description: 'Ton premier parcours est créé.', condition: 'Générer un premier parcours', icon: 'map' },
  { key: 'streak_3', name: 'Régulier', description: 'Trois jours de révision consécutifs.', condition: 'Atteindre une série de 3 jours', icon: 'flame' },
  { key: 'streak_7', name: 'Endurance', description: 'Sept jours de révision consécutifs.', condition: 'Atteindre une série de 7 jours', icon: 'flame' },
  { key: 'first_mock_exam', name: 'Simulation', description: 'Ton premier contrôle blanc est terminé.', condition: 'Terminer un contrôle blanc', icon: 'clipboard-check' },
  { key: 'errors_10', name: 'Apprenti rigoureux', description: 'Dix erreurs ont été retravaillées.', condition: 'Corriger 10 erreurs', icon: 'wrench' },
  { key: 'mastered_25', name: 'Quart de finale', description: 'Vingt-cinq notions sont maîtrisées.', condition: 'Maîtriser 25 notions', icon: 'graduation-cap' },
  { key: 'mastered_100', name: 'Cent notions', description: 'Cent notions sont maîtrisées.', condition: 'Maîtriser 100 notions', icon: 'trophy' },
];
