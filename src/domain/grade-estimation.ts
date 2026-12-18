export interface MasteryDatum {
  conceptId: string;
  weight: number;
  masteryScore: number;
  attempts: number;
  lastReviewedAt: string | null;
  errorCount: number;
}

export interface GradeEstimation {
  estimate: number;
  intervalLow: number;
  intervalHigh: number;
  confidence: 'low' | 'medium' | 'high';
  fragileConcepts: string[];
  factors: string[];
}

export function estimateGrade(concepts: MasteryDatum[]): GradeEstimation {
  if (concepts.length === 0) {
    return {
      estimate: 0,
      intervalLow: 0,
      intervalHigh: 0,
      confidence: 'low',
      fragileConcepts: [],
      factors: ['Aucune donnée : passez des activités pour affiner l\'estimation.'],
    };
  }
  const totalWeight = concepts.reduce((a, c) => a + c.weight, 0) || 1;
  const weighted = concepts.reduce((a, c) => a + c.masteryScore * c.weight, 0) / totalWeight;

  const attempted = concepts.filter((c) => c.attempts >= 3).length / concepts.length;
  const stale = concepts.filter(
    (c) => c.lastReviewedAt && Date.now() - new Date(c.lastReviewedAt).getTime() > 7 * 86_400_000,
  ).length;
  const errorRate = concepts.reduce((a, c) => a + c.errorCount, 0) / Math.max(1, concepts.length);

  const uncertainty =
    (1 - attempted) * 6 + Math.min(3, stale * 0.4) + Math.min(2, errorRate * 0.5);

  const estimate = (weighted / 100) * 20;
  const intervalLow = Math.max(0, estimate - uncertainty);
  const intervalHigh = Math.min(20, estimate + uncertainty * 0.7);

  const confidence: GradeEstimation['confidence'] =
    attempted >= 0.8 && errorRate <= 0.3 ? 'high' : attempted >= 0.4 ? 'medium' : 'low';

  const fragileConcepts = concepts.filter((c) => c.masteryScore < 50).map((c) => c.conceptId);
  const factors: string[] = [];
  if (attempted < 0.5) factors.push("Peu de notions évaluées : l'estimation est peu fiable.");
  if (stale > 0) factors.push(`${stale} notion(s) non revue(s) depuis plus de 7 jours.`);
  if (errorRate > 0.5) factors.push("Taux d'erreurs élevé : travaillez vos erreurs récurrentes.");
  if (fragileConcepts.length > 0) {
    factors.push(`${fragileConcepts.length} notion(s) fragiles identifiée(s).`);
  }
  if (factors.length === 0) factors.push('Niveau homogène : estimation stable.');

  return {
    estimate: Math.round(estimate * 2) / 2,
    intervalLow: Math.round(intervalLow * 2) / 2,
    intervalHigh: Math.round(intervalHigh * 2) / 2,
    confidence,
    fragileConcepts,
    factors,
  };
}
