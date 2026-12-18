import {
  scoreExactMatch,
  scoreKeywords,
  scoreCloze,
  scoreMcqMultiple,
  scoreOrdering,
  scoreMatching,
} from '@/domain/correction';
import type { CorrectionResult, ExerciseType } from '@/domain/types';

export interface EvaluationContext {
  type: ExerciseType;
  payload: Record<string, unknown>;
  answer: unknown;
  aided: boolean;
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export function evaluate(context: EvaluationContext): CorrectionResult {
  const { type, payload, answer } = context;
  switch (type) {
    case 'mcq_single': {
      const options = strArray(payload.options);
      const correct = Number(payload.correct ?? -1);
      const given = Number(answer ?? -1);
      const isCorrect = given === correct && given >= 0;
      return {
        score: isCorrect ? 1 : 0,
        verdict: isCorrect ? 'correct' : 'incorrect',
        matched: isCorrect ? [options[correct] ?? ''] : [],
        missing: isCorrect ? [] : [options[correct] ?? 'réponse attendue'],
        explanation: isCorrect ? 'Bonne réponse.' : `Bonne réponse : ${options[correct] ?? '—'}`,
        conceptId: null,
      };
    }
    case 'mcq_multiple': {
      const options = strArray(payload.options);
      const correct = Array.isArray(payload.correct) ? (payload.correct as number[]) : [];
      const given = Array.isArray(answer) ? (answer as number[]) : [];
      const result = scoreMcqMultiple(correct, given);
      return {
        score: result.score,
        verdict: result.verdict,
        matched: result.verdict !== 'incorrect' ? correct.map((i) => options[i] ?? '') : [],
        missing: result.verdict === 'correct' ? [] : correct.filter((i) => !given.includes(i)).map((i) => options[i] ?? ''),
        explanation: result.verdict === 'correct' ? 'Toutes les bonnes réponses, sans erreur.' : `Bonne(s) réponse(s) : ${correct.map((i) => options[i] ?? '').join(', ')}`,
        conceptId: null,
      };
    }
    case 'short_answer': {
      return scoreExactMatch(strArray(payload.accepted), String(answer ?? ''));
    }
    case 'cloze': {
      const blanks = Array.isArray(payload.blanks) ? (payload.blanks as Array<{ accepted?: string[] }>) : [];
      const given = Array.isArray(answer) ? (answer as string[]) : [];
      const result = scoreCloze(blanks.map((b) => ({ accepted: strArray(b.accepted) })), given);
      return {
        score: result.score,
        verdict: result.score >= 0.999 ? 'correct' : result.score > 0 ? 'partial' : 'incorrect',
        matched: [],
        missing: [],
        explanation: `${result.perBlank.filter((b) => b === 1).length}/${blanks.length} blanc(s) correct(s).`,
        conceptId: null,
      };
    }
    case 'matching': {
      const pairs = Array.isArray(payload.pairs) ? (payload.pairs as Array<{ left: string; right: string }>) : [];
      const given = (answer ?? {}) as Record<string, string>;
      const result = scoreMatching(pairs, given);
      return {
        score: result.score,
        verdict: result.verdict,
        matched: [],
        missing: [],
        explanation: `${pairs.filter((p) => given[p.left] === p.right).length}/${pairs.length} association(s) correcte(s).`,
        conceptId: null,
      };
    }
    case 'chronological_order':
    case 'logical_order': {
      const correctOrder = strArray(payload.correctOrder);
      const given = Array.isArray(answer) ? (answer as string[]) : [];
      const result = scoreOrdering(correctOrder, given);
      return {
        score: result.score,
        verdict: result.verdict,
        matched: [],
        missing: [],
        explanation:
          result.verdict === 'correct' ? 'Ordre parfaitement respecté.' : 'Ordre partiellement correct — comparez avec la solution.',
        conceptId: null,
      };
    }
    case 'true_false_justified': {
      const isTrue = payload.isTrue === true;
      const expectedJustification = String(payload.expectedJustification ?? '');
      const given = (answer ?? {}) as { isTrue?: boolean; justification?: string };
      const statementOk = given.isTrue === isTrue;
      const justification = scoreKeywords(
        expectedJustification
          .split(/[,;.]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 3),
        given.justification ?? '',
        0.6,
      );
      const score = statementOk ? (given.justification ? 0.5 + justification.score * 0.5 : 0.5) : justification.score > 0.5 ? 0.3 : 0;
      return {
        score,
        verdict: score >= 0.9 ? 'correct' : score > 0 ? 'partial' : 'incorrect',
        matched: justification.matched,
        missing: justification.missing,
        explanation: statementOk
          ? given.justification
            ? `Vrai/Faux correct. Justification : ${justification.verdict === 'correct' ? 'validée' : 'à compléter'}. Réponse attendue : ${expectedJustification}`
            : `Vrai/Faux correct, mais justifiez : ${expectedJustification}`
          : `Affirmation ${isTrue ? 'vraie' : 'fausse'}. ${expectedJustification}`,
        conceptId: null,
      };
    }
    case 'flashcard': {
      return {
        score: 1,
        verdict: 'correct',
        matched: [],
        missing: [],
        explanation: String(payload.back ?? ''),
        conceptId: null,
      };
    }
    default: {
      const keywords = strArray(payload.keywords);
      return scoreKeywords(keywords, String(answer ?? ''), 0.6);
    }
  }
}

export const ENGINE_SUPPORTED_TYPES: ExerciseType[] = [
  'mcq_single',
  'mcq_multiple',
  'open_question',
  'short_answer',
  'cloze',
  'matching',
  'chronological_order',
  'logical_order',
  'flashcard',
  'reformulation',
  'free_recall',
  'true_false_justified',
  'problem_solving',
  'document_analysis',
  'math_demonstration',
  'diagram_identification',
  'oral_explanation',
  'progressive_exercise',
];
