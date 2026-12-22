// Génération d'exercices à partir des notions, ou remédiation à partir des erreurs.
// Sorties structurées, validées, mises en cache.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { callLlm, extractJson } from '../_shared/llm.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ALLOWED_TYPES = new Set([
  'mcq_single', 'mcq_multiple', 'open_question', 'short_answer', 'cloze', 'matching',
  'chronological_order', 'logical_order', 'flashcard', 'reformulation', 'free_recall',
  'true_false_justified', 'problem_solving', 'document_analysis',
  'diagram_identification', 'oral_explanation', 'math_demonstration', 'progressive_exercise',
]);

interface GeneratedQuestion {
  type: string;
  prompt: string;
  payload: Record<string, unknown>;
  conceptId: string | null;
  difficulty: number;
  explanation: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json();
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: authData } = await supabase.auth.getUser(
      req.headers.get('Authorization')?.replace('Bearer ', '') ?? '',
    );
    const userId = authData.user?.id;
    if (!userId) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), {
        status: 401,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    const mode: 'concepts' | 'remediation' = body.mode === 'remediation' ? 'remediation' : 'concepts';
    const count = Math.min(30, Math.max(3, Number(body.count) || 8));
    const requestedTypes: string[] = (body.types ?? []).filter((t: string) => ALLOWED_TYPES.has(t));
    const difficulty = Math.min(10, Math.max(1, Number(body.difficulty) || 5));

    // Récupération du contenu source (notions) ou des erreurs
    let sourceContent = '';
    let conceptIds: string[] = [];
    if (mode === 'remediation') {
      const { data: errors } = await supabase
        .from('error_records')
        .select('id, explanation, concept_id')
        .in('id', body.errorIds ?? [])
        .eq('user_id', userId);
      conceptIds = (errors ?? []).map((e) => e.concept_id).filter(Boolean);
      if (conceptIds.length > 0) {
        const { data: units } = await supabase
          .from('extracted_knowledge')
          .select('label, content')
          .in('id', conceptIds);
        sourceContent = (units ?? []).map((u) => `${u.label}: ${u.content}`).join('\n\n');
      }
      sourceContent = ((errors ?? []).map((e) => e.explanation).join('\n')) + '\n' + sourceContent;
    } else {
      conceptIds = body.conceptIds ?? [];
      if (conceptIds.length > 0) {
        const { data: units } = await supabase
          .from('extracted_knowledge')
          .select('label, content, unit_type')
          .in('id', conceptIds);
        sourceContent = (units ?? []).map((u) => `[${u.unit_type}] ${u.label}: ${u.content}`).join('\n\n');
      }
    }
    if (!sourceContent) {
      return new Response(JSON.stringify({ questions: [] }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    // Cache
    const crypto = globalThis.crypto;
    const hashBuffer = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${mode}:${difficulty}:${count}:${requestedTypes.join(',')}:${sourceContent.slice(0, 5000)}`),
    );
    const cacheKey = Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, '0')).join('');

    const { data: cached } = await supabase
      .from('ai_cache')
      .select('response, expires_at')
      .eq('key', cacheKey)
      .maybeSingle();
    if (cached && new Date(cached.expires_at as string) > new Date()) {
      return new Response(JSON.stringify(cached.response), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    const typeList = requestedTypes.length > 0 ? requestedTypes : ['mcq_single', 'cloze', 'short_answer', 'true_false_justified', 'flashcard'];
    const result = await callLlm({
      jsonMode: true,
      maxTokens: 8000,
      temperature: 0.4,
      messages: [
        {
          role: 'system',
          content:
            "Tu génères des exercices pédagogiques EXCLUSIVEMENT à partir du contenu fourni. Aucune invention hors document. " +
            `Types autorisés: ${[...ALLOWED_TYPES].join(', ')}. ` +
            'Règles de payload par type:\n' +
            '- mcq_single: {"options": str[4], "correct": int}\n' +
            '- mcq_multiple: {"options": str[4], "correct": int[]}\n' +
            '- cloze: {"textWithBlanks": str avec ___ , "blanks": [{"accepted": str[]}]}\n' +
            '- matching: {"pairs": [{"left": str, "right": str}]}\n' +
            '- chronological_order / logical_order: {"items": [{"id": str, "label": str}], "correctOrder": str[] (ids)}\n' +
            '- short_answer: {"accepted": str[]}\n' +
            '- true_false_justified: {"statement": str, "isTrue": bool, "expectedJustification": str}\n' +
            '- flashcard: {"front": str, "back": str}\n' +
            '- open_question / reformulation / free_recall / problem_solving / document_analysis / diagram_identification / oral_explanation / math_demonstration / progressive_exercise: {"keywords": str[] (éléments attendus), "modelAnswer": str}\n' +
            'Sortie JSON stricte: {"questions": [{"type": str, "prompt": str, "payload": object, "conceptId": str|null, "difficulty": 1-10, "explanation": str}]}. ' +
            `Génère exactement ${count} questions variées de difficulté globale ${difficulty}/10.`,
        },
        { role: 'user', content: sourceContent.slice(0, 24_000) },
      ],
    });

    const parsed = extractJson(result.text) as { questions?: GeneratedQuestion[] };
    const questions = (parsed.questions ?? [])
      .filter((q) => ALLOWED_TYPES.has(q.type) && typeof q.prompt === 'string')
      .map((q, i) => ({
        type: q.type,
        prompt: q.prompt,
        payload: q.payload ?? {},
        conceptId: q.conceptId && conceptIds.includes(q.conceptId) ? q.conceptId : conceptIds[i % Math.max(1, conceptIds.length)] ?? null,
        difficulty: Math.min(10, Math.max(1, Math.round(q.difficulty ?? difficulty))),
        explanation: q.explanation ?? '',
      }));

    await supabase.from('ai_cache').upsert({
      key: cacheKey,
      response: { questions },
      expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    });

    return new Response(JSON.stringify({ questions }), {
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }
});
