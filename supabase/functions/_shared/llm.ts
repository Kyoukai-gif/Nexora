// Passerelle LLM provider-agnostic. Les clés restent côté serveur (env Supabase).
export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmRequest {
  messages: LlmMessage[];
  jsonMode: boolean;
  maxTokens?: number;
  temperature?: number;
}

export interface LlmResponse {
  text: string;
  provider: string;
}

interface ProviderConfig {
  name: string;
  url: string;
  model: string;
  key: string;
  buildBody: (req: LlmRequest) => unknown;
  extractText: (data: unknown) => string;
}

function firstText(data: unknown, paths: string[][]): string {
  for (const path of paths) {
    let cur: unknown = data;
    for (const key of path) {
      if (cur && typeof cur === 'object' && key in (cur as Record<string, unknown>)) {
        cur = (cur as Record<string, unknown>)[key];
      } else {
        cur = undefined;
        break;
      }
    }
    if (typeof cur === 'string') return cur;
  }
  return '';
}

function openaiLike(
  name: string,
  url: string,
  model: string,
  key: string,
): ProviderConfig {
  return {
    name,
    url,
    model,
    key,
    buildBody: (req) => ({
      model,
      messages: req.messages,
      temperature: req.temperature ?? 0.3,
      max_tokens: req.maxTokens ?? 4000,
      ...(req.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
    extractText: (data) => firstText(data, [['choices', '0', 'message', 'content']]),
  };
}

export function providerChain(): ProviderConfig[] {
  const chain: ProviderConfig[] = [];
  const mistralKey = Deno.env.get('MISTRAL_API_KEY');
  const openaiKey = Deno.env.get('OPENAI_API_KEY');
  const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY');
  const primary = Deno.env.get('AI_PROVIDER_PRIMARY') ?? 'mistral';
  const fallback = Deno.env.get('AI_PROVIDER_FALLBACK') ?? 'openai';

  const byName: Record<string, () => ProviderConfig | null> = {
    mistral: () =>
      mistralKey
        ? openaiLike('mistral', 'https://api.mistral.ai/v1/chat/completions', 'mistral-large-latest', mistralKey)
        : null,
    openai: () =>
      openaiKey
        ? openaiLike('openai', 'https://api.openai.com/v1/chat/completions', 'gpt-4o-mini', openaiKey)
        : null,
    anthropic: () =>
      anthropicKey
        ? {
            name: 'anthropic',
            url: 'https://api.anthropic.com/v1/messages',
            model: 'claude-3-5-sonnet-latest',
            key: anthropicKey,
            buildBody: (req) => ({
              model: 'claude-3-5-sonnet-latest',
              max_tokens: req.maxTokens ?? 4000,
              system: req.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n'),
              messages: req.messages.filter((m) => m.role !== 'system').map((m) => ({
                role: m.role,
                content: m.content,
              })),
            }),
            extractText: (data) => firstText(data, [['content', '0', 'text']]),
          }
        : null,
  };

  for (const name of [primary, fallback]) {
    const provider = byName[name]?.();
    if (provider) chain.push(provider);
  }
  return chain;
}

export async function callLlm(req: LlmRequest): Promise<LlmResponse> {
  const chain = providerChain();
  if (chain.length === 0) {
    throw new Error('Aucun fournisseur IA configuré (MISTRAL_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY)');
  }
  let lastError: unknown = null;
  for (const provider of chain) {
    try {
      const res = await fetch(provider.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${provider.key}`,
          'x-api-key': provider.name === 'anthropic' ? provider.key : undefined as never,
          'anthropic-version': provider.name === 'anthropic' ? '2023-06-01' : undefined as never,
        },
        body: JSON.stringify(provider.buildBody(req)),
      });
      if (!res.ok) {
        throw new Error(`${provider.name} HTTP ${res.status}: ${await res.text()}`);
      }
      const data = await res.json();
      const text = provider.extractText(data);
      if (!text) throw new Error(`${provider.name}: réponse vide`);
      return { text, provider: provider.name };
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(`Tous les fournisseurs IA ont échoué: ${String(lastError)}`);
}

export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1]! : text;
  const start = candidate.search(/[[{]/);
  if (start === -1) throw new Error('Aucun JSON trouvé dans la réponse');
  return JSON.parse(candidate.slice(start));
}
