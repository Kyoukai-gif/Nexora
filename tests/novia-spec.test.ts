import { describe, expect, it } from 'vitest';
import { darkColors, lightColors, radius, space } from '@/theme/tokens';
import { buildModules, phaseTitle } from '@/domain/path-assembly';

describe('spécification Novia', () => {
  it('utilise la palette officielle en modes clair et sombre', () => {
    expect(lightColors.background).toBe('#F7F8FC');
    expect(lightColors.primary).toBe('#526DE5');
    expect(lightColors.success).toBe('#45BFA4');
    expect(darkColors.background).toBe('#151A27');
    expect(darkColors.primary).toBe('#7188F5');
    expect(darkColors.textPrimary).toBe('#F3F5FA');
  });

  it('conserve la grille 4 px et les rayons principaux', () => {
    expect(space.lg).toBe(16);
    expect(space.xxxl).toBe(32);
    expect(radius.button).toBe(14);
    expect(radius.card).toBe(18);
    expect(radius.modal).toBe(24);
  });

  it('nomme les six niveaux pédagogiques', () => {
    const modules = buildModules(10, true);
    expect(modules.map((module) => phaseTitle(module.phase))).toEqual([
      'Comprendre',
      'Apprentissage',
      "S'exercer",
      'Approfondissement',
      'Bilan de connaissances',
      'Contrôle blanc',
    ]);
  });
});
