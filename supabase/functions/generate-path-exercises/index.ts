// Pré-génère les exercices d'un parcours pour chaque activité disponible.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { callLlm, extractJson } from '../_shared/llm.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const { pathId } = await req.json();
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: path } = await supabase
      .from('learning_paths')
      .select('user_id, assessment_id')
      .eq('id', pathId)
      .single();
    if (!path) throw new Error('parcours introuvable');
    const userId = path.user_id as string;

    const { data: lessons } = await supabase
      .from('assessment_lessons')
      .select('lesson_id')
      .eq('assessment_id', path.assessment_id as string);
    const lessonIds = (lessons ?? []).map((l) => l.lesson_id as string);

    const { data: units } = lessonIds.length
      ? await supabase.from('extracted_knowledge').select('id, label, content, unit_type, weight, difficulty, prerequisites').in('lesson_id', lessonIds)
      : { data: [] };

    const { data: activities } = await supabase
      .from('learning_activities')
      .select('id, kind, concept_ids')
      .eq('path_id', pathId);
    if (!activities || activities.length === 0) {
      return new Response(JSON.stringify({ status: 'no-activities' }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    const sourceContent = (units ?? [])
      .map((u) => `[${u.unit_type}] ${u.label}: ${u.content}`)
      .join('\n\n');
    if (!sourceContent) {
      return new Response(JSON.stringify({ status: 'no-content' }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    const conceptIds = (units ?? []).map((u) => u.id as string);
    const questionTypesByKind: Record<string, string[]> = {
      guided_reading: ['flashcard'],
      concept_explanation: ['flashcard', 'short_answer'],
      visual_explanation: ['document_analysis', 'short_answer'],
      narrated_explanation: ['open_question', 'short_answer'],
      synthesis: ['open_question', 'flashcard'],
      comprehension_questions: ['mcq_single', 'short_answer'],
      memorization: ['cloze', 'matching'],
      flashcards: ['flashcard'],
      written_recall: ['open_question'],
      spaced_recall: ['flashcard', 'short_answer'],
      mastery_check: ['mcq_single', 'cloze'],
      open_questions: ['open_question', 'short_answer'],
      application_exercise: ['mcq_multiple', 'problem_solving', 'chronological_order'],
      document_analysis: ['document_analysis'],
      timed_practice: ['problem_solving', 'open_question'],
      targeted_review: ['true_false_justified', 'cloze'],
      delayed_recall: ['short_answer', 'reformulation'],
      mechanism_analysis: ['problem_solving', 'open_question'],
      deepening_exercise: ['problem_solving', 'open_question'],
      reasoning_exercise: ['problem_solving', 'logical_order'],
      intermediate_questions: ['mcq_single', 'short_answer'],
      application_situations: ['problem_solving', 'chronological_order'],
      knowledge_assessment: ['mcq_single', 'open_question', 'problem_solving'],
      mock_exam: ['mcq_single', 'open_question', 'cloze', 'true_false_justified'],
      final_validation: ['mcq_single', 'open_question'],
    };

    let created = 0;
    for (const activity of activities) {
      const types = questionTypesByKind[activity.kind as string] ?? ['mcq_single'];
      const result = await callLlm({
        jsonMode: true,
        maxTokens: 4000,
        temperature: 0.4,
        messages: [
          {
            role: 'system',
            content:
              "Tu génères des exercices à partir du contenu fourni uniquement. Types: " + types.join(', ') +
              '. Payloads: mcq_single {"options": str[4], "correct": int}; short_answer {"accepted": str[]}; cloze {"textWithBlanks": str, "blanks": [{"accepted": str[]}]}; matching {"pairs": [{"left": str, "right": str}]}; true_false_justified {"statement": str, "isTrue": bool, "expectedJustification": str}; flashcard {"front": str, "back": str}; open_question {"keywords": str[], "modelAnswer": str}; chronological_order {"items": [{"id": str, "label": str}], "correctOrder": str[]}. ' +
              'Sortie JSON: {"questions": [{"type": str, "prompt": str, "payload": object, "difficulty": 1-10, "explanation": str}]}. 4 à 6 questions.',
          },
          { role: 'user', content: sourceContent.slice(0, 24_000) },
        ],
      });
      const parsed = extractJson(result.text) as { questions?: Array<Record<string, unknown>> };
      const rows = (parsed.questions ?? [])
        .filter((q) => typeof q.prompt === 'string' && typeof q.type === 'string')
        .map((q) => ({
          activity_id: activity.id as string,
          path_id: pathId,
          user_id: userId,
          concept_id: conceptIds[0] ?? null,
          type: q.type as string,
          prompt: q.prompt as string,
          payload: (q.payload as Record<string, unknown>) ?? {},
          difficulty: Math.min(10, Math.max(1, Math.round((q.difficulty as number) ?? 5))),
          explanation: (q.explanation as string) ?? '',
        }));
      if (rows.length > 0) {
        await supabase.from('exercise_questions').insert(rows);
        created += rows.length;
      }
    }

    return new Response(JSON.stringify({ status: 'done', created }), {
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }
});
