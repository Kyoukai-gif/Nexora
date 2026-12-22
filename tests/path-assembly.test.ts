import { describe, it, expect } from 'vitest';
import { buildModules, unlockNext, pathProgress, activitiesForPhase, type PathActivity } from '@/domain/path-assembly';

function activity(overrides: Partial<PathActivity> = {}): PathActivity {
  return {
    id: 'a1',
    moduleId: 'm1',
    kind: 'guided_reading',
    title: 'Lecture guidée',
    conceptIds: [],
    status: 'available',
    masteryGateScore: 65,
    bestScore: 0,
    orderIndex: 0,
    ...overrides,
  };
}

describe('assemblage de parcours', () => {
  it('construit les 6 niveaux dans l\'ordre pédagogique', () => {
    const modules = buildModules(10, true);
    expect(modules.map((m) => m.phase)).toEqual(['understand', 'learn', 'practice', 'deepen', 'bilan', 'mock_exam']);
    expect(modules[0]!.activities[0]!.status).toBe('available');
    expect(modules.slice(1).every((m) => m.activities.every((a) => a.status === 'locked'))).toBe(true);
    expect(modules.map((module) => module.activities.length)).toEqual([5, 5, 4, 4, 3, 1]);
  });

  it('allège le parcours pour un contenu court et sans document', () => {
    expect(activitiesForPhase('understand', { smallContent: true, hasDocuments: true })).toEqual(['concept_explanation', 'synthesis']);
    expect(activitiesForPhase('practice', { smallContent: false, hasDocuments: false })).not.toContain('document_analysis');
    expect(activitiesForPhase('practice', { smallContent: false, hasDocuments: true })).toContain('document_analysis');
  });

  it('seul le seuil de maîtrise débloque l\'étape suivante', () => {
    const all = [activity({ id: 'a1' }), activity({ id: 'a2', status: 'locked', orderIndex: 1 })];

    const failed = unlockNext({ ...all[0]!, bestScore: 64 }, all);
    expect(failed.find((u) => u.id === 'a1')!.status).toBe('completed');
    expect(failed.find((u) => u.id === 'a2')).toBeUndefined();

    const passed = unlockNext({ ...all[0]!, bestScore: 65 }, all);
    expect(passed.find((u) => u.id === 'a1')!.status).toBe('mastered');
    expect(passed.find((u) => u.id === 'a2')!.status).toBe('available');
  });

  it('calcule la progression et la prochaine activité', () => {
    const all = [
      activity({ id: 'a1', status: 'mastered' }),
      activity({ id: 'a2', status: 'completed', orderIndex: 1 }),
      activity({ id: 'a3', status: 'available', orderIndex: 2 }),
      activity({ id: 'a4', status: 'locked', orderIndex: 3 }),
    ];
    const p = pathProgress(all);
    expect(p.completedRatio).toBe(0.5);
    expect(p.masteredRatio).toBe(0.25);
    expect(p.nextActivityId).toBe('a3');
  });

  it('ne propose pas de prochaine activité quand tout est verrouillé', () => {
    const p = pathProgress([activity({ id: 'a1', status: 'locked' })]);
    expect(p.nextActivityId).toBeNull();
    expect(p.completedRatio).toBe(0);
  });
});
