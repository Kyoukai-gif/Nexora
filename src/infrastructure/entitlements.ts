export type Plan = 'free' | 'plus' | 'premium';

export interface PlanLimits {
  maxActivePaths: number;
  historyDays: number;
  detailedStats: boolean;
  advancedErrorReview: boolean;
  adaptivePaths: boolean;
  mockExamSimulation: boolean;
  aiGenerationPerDay: number;
  extraExerciseTypes: boolean;
}

const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: {
    maxActivePaths: 1,
    historyDays: 30,
    detailedStats: false,
    advancedErrorReview: false,
    adaptivePaths: false,
    mockExamSimulation: false,
    aiGenerationPerDay: 5,
    extraExerciseTypes: false,
  },
  plus: {
    maxActivePaths: 5,
    historyDays: 180,
    detailedStats: true,
    advancedErrorReview: true,
    adaptivePaths: true,
    mockExamSimulation: false,
    aiGenerationPerDay: 40,
    extraExerciseTypes: true,
  },
  premium: {
    maxActivePaths: 20,
    historyDays: 3650,
    detailedStats: true,
    advancedErrorReview: true,
    adaptivePaths: true,
    mockExamSimulation: true,
    aiGenerationPerDay: 200,
    extraExerciseTypes: true,
  },
};

export const PLAN_PRICING: Array<{ plan: Plan; priceEur: number; label: string; features: string[] }> = [
  {
    plan: 'free',
    priceEur: 0,
    label: 'Free',
    features: [
      'Création de matières',
      'Import de cours illimité',
      '1 parcours actif',
      'Exercices essentiels',
      'Statistiques fondamentales',
    ],
  },
  {
    plan: 'plus',
    priceEur: 2.99,
    label: 'Plus',
    features: [
      '5 parcours actifs',
      'Génération IA améliorée',
      'Statistiques détaillées',
      'Révision des erreurs avancée',
      'Historique étendu (6 mois)',
    ],
  },
  {
    plan: 'premium',
    priceEur: 7.99,
    label: 'Premium',
    features: [
      '20 parcours actifs',
      'Parcours hautement personnalisés',
      'Analytics avancés & simulations',
      'Types d\'exercices supplémentaires',
      'Historique complet',
    ],
  },
];

export function limitsFor(plan: Plan): PlanLimits {
  return PLAN_LIMITS[plan];
}

export function canCreatePath(currentActivePaths: number, plan: Plan): boolean {
  return currentActivePaths < limitsFor(plan).maxActivePaths;
}

export const REQUIRED_PARENTAL_CONSENT_AGE = 15;
