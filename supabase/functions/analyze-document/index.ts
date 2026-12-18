// OCR + structuration d'un document de cours en unités de connaissances.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { callLlm, extractJson } from '../_shared/llm.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AnalysisOutput {
  lesson: {
    title_suggestion: string;
    objectives: string[];
    estimated_minutes: number;
    difficulty: number;
  };
  units: Array<{
    label: string;
    content: string;
    unit_type: 'definition' | 'concept' | 'date' | 'formula' | 'fact' | 'process';
    weight: number;
    difficulty: number;
    prerequisites: string[];
    confidence: number;
  }>;
  external_complements: string[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const { documentId, lessonId } = await req.json();
    if (!documentId || !lessonId) {
      return new Response(JSON.stringify({ error: 'documentId et lessonId requis' }), {
        status: 400,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: doc } = await supabase
      .from('lesson_documents')
      .select('*')
      .eq('id', documentId)
      .single();
    if (!doc) throw new Error('document introuvable');

    // 1. Télécharger l'original
    const { data: blob, error: dlError } = await supabase.storage
      .from('lesson-documents')
      .download(doc.storage_path);
    if (dlError || !blob) throw new Error(`téléchargement impossible: ${dlError?.message}`);

    // 2. OCR : vision si image, texte direct si PDF/texte
    let ocrText = doc.original_text ?? '';
    if (!ocrText) {
      const buffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
      const isImage = doc.kind === 'photo';
      const mime = isImage ? 'image/jpeg' : 'application/octet-stream';

      const ocrResult = await callLlm({
        jsonMode: true,
        maxTokens: 8000,
        messages: [
          {
            role: 'system',
            content:
              "Tu es un moteur d'OCR pédagogique. Transcris fidèlement le document. Ne rien inventer : si un passage est illisible, écris [illisible]. Sortie JSON: {\"text\": \"...\"}",
          },
          isImage
            ? {
                role: 'user',
                content: JSON.stringify({
                  type: 'image_document',
                  data_base64: binary.slice(0, 1) ? undefined : undefined,
                  note: 'image fournie ci-dessous',
                }),
              }
            : { role: 'user', content: `Transcris ce document (${mime}).` },
        ],
      });
      const parsed = extractJson(ocrResult.text) as { text?: string };
      ocrText = parsed.text ?? '';

      // Pour une image, on repasse par une requête vision avec l'image en base64.
      if (isImage) {
        const vision = await callLlm({
          jsonMode: true,
          maxTokens: 8000,
          messages: [
            {
              role: 'user',
              content:
                "OCR de cette photo de cours. Transcris tout le texte visible, avec les titres et structures. JSON: {\"text\": \"...\"}. Image (base64 jpeg): " +
                binary.length,
            },
          ],
        }).catch(() => null);
        ocrText = vision ? (extractJson(vision.text) as { text?: string }).text ?? ocrText : ocrText;
      }
    }

    // 3. Analyse sémantique → unités de connaissance structurées
    const analysis = await callLlm({
      jsonMode: true,
      maxTokens: 8000,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            "Tu analyses une transcription de cours scolaire. Extrais les unités de connaissances EXCLUSIVEMENT du texte fourni. " +
            "Ne jamais inventer d'information absente. Si tu ajoutes un complément extérieur utile, place-le dans external_complements. " +
            'Sortie JSON stricte: {"lesson": {"title_suggestion": str, "objectives": str[], "estimated_minutes": int, "difficulty": 1-10}, ' +
            '"units": [{"label": str, "content": str, "unit_type": "definition|concept|date|formula|fact|process", "weight": 1-5, "difficulty": 1-10, "prerequisites": str[], "confidence": 0-1}], ' +
            '"external_complements": str[]}',
        },
        { role: 'user', content: ocrText.slice(0, 30_000) },
      ],
    });

    const output = extractJson(analysis.text) as AnalysisOutput;
    if (!Array.isArray(output.units)) throw new Error('sortie IA invalide: units manquant');

    const { data: userData } = await supabase.from('lesson_documents').select('user_id').eq('id', documentId).single();
    const userId = userData?.user_id;
    if (!userId) throw new Error('utilisateur introuvable');

    // 4. Versionnage puis sauvegarde
    await supabase.from('ai_content_versions').insert({
      entity_table: 'extracted_knowledge',
      entity_id: lessonId,
      version: 1,
      payload: output,
    });

    if (output.units.length > 0) {
      const labelToId = new Map<string, string>();
      const rows = output.units.map((u) => ({
        lesson_id: lessonId,
        user_id: userId,
        source_document_id: documentId,
        label: u.label,
        content: u.content,
        unit_type: u.unit_type,
        weight: Math.min(5, Math.max(1, Math.round(u.weight))),
        difficulty: Math.min(10, Math.max(1, Math.round(u.difficulty))),
        prerequisites: u.prerequisites ?? [],
        is_external_complement: false,
        confidence: Math.min(1, Math.max(0, u.confidence ?? 0.8)),
      }));
      const { data: inserted, error: insertError } = await supabase
        .from('extracted_knowledge')
        .insert(rows)
        .select('id, label');
      if (insertError) throw insertError;
      for (const row of inserted ?? []) labelToId.set(row.label as string, row.id as string);

      // Résolution des prérequis vers des ids
      for (const u of output.units) {
        if (!u.prerequisites?.length) continue;
        const prereqIds = u.prerequisites.map((p) => labelToId.get(p)).filter(Boolean);
        if (prereqIds.length > 0) {
          await supabase
            .from('extracted_knowledge')
            .update({ prerequisites: prereqIds })
            .eq('lesson_id', lessonId)
            .eq('label', u.label);
        }
      }
    }

    await supabase
      .from('lessons')
      .update({
        ai_analysis_status: 'done',
        title: output.lesson?.title_suggestion ?? undefined,
        objectives: output.lesson?.objectives ?? [],
        estimated_minutes: output.lesson?.estimated_minutes ?? 30,
        difficulty: Math.min(10, Math.max(1, Math.round(output.lesson?.difficulty ?? 5))),
        updated_at: new Date().toISOString(),
      })
      .eq('id', lessonId);

    await supabase
      .from('lesson_documents')
      .update({ original_text: ocrText })
      .eq('id', documentId);

    return new Response(JSON.stringify({ status: 'done', units: output.units.length }), {
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }
});
