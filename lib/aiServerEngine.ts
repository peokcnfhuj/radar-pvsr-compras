import { GoogleGenAI } from "@google/genai";
import crypto from "node:crypto";

/**
 * Motor de IA do servidor — Radar de compras e revendas PVSR
 *
 * Ordem de modelos e fila de reserva (todas as chaves SOMENTE via variáveis de ambiente no servidor):
 * 1. GEMINI_API_KEY (principal):
 *    - "gemini-3.5-flash-lite" (Flash-Lite primeiro — menor latência)
 *    - "gemini-helium" (Gemini Flash reserva caso Flash-Lite falhe)
 * 2. GROQ_API_KEY (reserva opcional — usada SOMENTE se existir no servidor):
 *    - "llama-3.3-70b-versatile" via API compatível OpenAI da Groq
 * 3. OPENROUTER_API_KEY (reserva opcional — usada SOMENTE se existir no servidor):
 *    - "google/gemini-2.0-flash-lite-001" / "meta-llama/llama-3.3-70b-instruct:free"
 *
 * Se nenhuma chave estiver cadastrada no servidor, retorna erro 503 claro avisando que falta
 * cadastrar GEMINI_API_KEY — sem inventar resultados falsos.
 */

export type AiTaskKind =
  | "free-search"
  | "analyze-listing"
  | "resale-ideas"
  | "listing-qa"
  | "compare";

interface CachedEntry {
  expiresAt: number;
  value: AiExecutionResult;
}

export interface AiCitation {
  url: string;
  title: string;
}

export interface AiExecutionResult {
  data: Record<string, unknown>;
  sources: AiCitation[];
  provider: string;
  model: string;
  cached: boolean;
  elapsedMs: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 120;
const responseCache = new Map<string, CachedEntry>();

export class AiServerError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = "AI_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getCacheKey(task: AiTaskKind, payload: unknown): string {
  const raw = JSON.stringify({ task, payload });
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function getFromCache(key: string): AiExecutionResult | null {
  const hit = responseCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return { ...hit.value, cached: true, elapsedMs: 1 };
}

function saveToCache(key: string, value: AiExecutionResult): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value: { ...value, cached: false },
  });
}

export function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  const slice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  return JSON.parse(slice) as Record<string, unknown>;
}

function extractUrlCitations(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): AiCitation[] {
  const seen = new Set<string>();
  const sources: AiCitation[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type !== "model_output") continue;
    for (const part of step.content ?? []) {
      for (const ann of part.annotations ?? []) {
        if (ann.type === "url_citation" && ann.url && !seen.has(ann.url)) {
          seen.add(ann.url);
          sources.push({ url: ann.url, title: ann.title || ann.url });
        }
      }
    }
  }
  return sources.slice(0, 6);
}

export function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      host.endsWith(".local") ||
      host.includes(":")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new AiServerError(
              "Tempo limite da IA excedido no servidor. Tente novamente ou refine o pedido.",
              504,
              "AI_TIMEOUT",
            ),
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callGeminiModel(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  useGoogleSearch: boolean;
  useUrlContext?: boolean;
  timeoutMs: number;
}): Promise<{ text: string; sources: AiCitation[] }> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });

  const tools: Array<{ type: "google_search" } | { type: "url_context" }> = [];
  if (params.useGoogleSearch) tools.push({ type: "google_search" });
  if (params.useUrlContext) tools.push({ type: "url_context" });

  const interaction = await runWithTimeout(
    ai.interactions.create({
      model: params.model,
      input: params.prompt,
      system_instruction: params.systemInstruction,
      ...(tools.length > 0 ? { tools } : {}),
      generation_config: {
        thinking_level: params.model === "gemini-3.5-flash-lite" ? "minimal" : "low",
      },
      store: false,
    }),
    params.timeoutMs,
  );

  const text = (interaction.output_text || "").trim();
  if (!text) {
    throw new Error(`Resposta vazia do modelo ${params.model}.`);
  }

  return {
    text,
    sources: extractUrlCitations(interaction as never),
  };
}

async function callOpenAiCompatibleProvider(params: {
  endpoint: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  timeoutMs: number;
  extraHeaders?: Record<string, string>;
}): Promise<{ text: string; sources: AiCitation[] }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);
  try {
    const res = await fetch(params.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
        ...(params.extraHeaders || {}),
      },
      body: JSON.stringify({
        model: params.model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: params.systemInstruction },
          { role: "user", content: params.prompt },
        ],
      }),
      signal: controller.signal,
    });

    const json = (await res.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      throw new Error(json?.error?.message || `Erro HTTP ${res.status}`);
    }

    const text = (json?.choices?.[0]?.message?.content || "").trim();
    if (!text) throw new Error("Resposta vazia do provedor reserva.");
    return { text, sources: [] };
  } finally {
    clearTimeout(timer);
  }
}

async function executeWithFallbackQueue(params: {
  task: AiTaskKind;
  cachePayload: unknown;
  systemInstruction: string;
  prompt: string;
  useGoogleSearch?: boolean;
  useUrlContext?: boolean;
  timeoutMs?: number;
}): Promise<AiExecutionResult> {
  const cacheKey = getCacheKey(params.task, params.cachePayload);
  const cached = getFromCache(cacheKey);
  if (cached) return cached;

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();

  if (!geminiKey && !groqKey && !openRouterKey) {
    throw new AiServerError(
      "Falta cadastrar GEMINI_API_KEY nas variáveis de ambiente do servidor (ex.: Vercel > Settings > Environment Variables). O site continua funcionando inteiro com busca real, links filtrados, auditoria local e compra assistida.",
      503,
      "MISSING_API_KEY",
    );
  }

  const startedAt = Date.now();
  const timeoutMs = params.timeoutMs ?? 16_000;
  const attempts: string[] = [];

  // 1. Fila principal: Gemini Flash-Lite primeiro, depois Gemini Flash
  if (geminiKey) {
    const geminiModels = ["gemini-3.5-flash-lite", "gemini-helium"];
    for (const model of geminiModels) {
      try {
        const res = await callGeminiModel({
          apiKey: geminiKey,
          model,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          useGoogleSearch: Boolean(params.useGoogleSearch),
          useUrlContext: Boolean(params.useUrlContext),
          timeoutMs,
        });
        const parsed = extractJsonObject(res.text);
        const result: AiExecutionResult = {
          data: parsed,
          sources: res.sources,
          provider: "Gemini",
          model,
          cached: false,
          elapsedMs: Date.now() - startedAt,
        };
        saveToCache(cacheKey, result);
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        attempts.push(`Gemini/${model}: ${msg.slice(0, 140)}`);
      }
    }
  }

  // 2. Fila de reserva opcional: Groq (somente se GROQ_API_KEY estiver configurada no servidor)
  if (groqKey) {
    const groqModel = "llama-3.3-70b-versatile";
    try {
      const res = await callOpenAiCompatibleProvider({
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: groqKey,
        model: groqModel,
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
        timeoutMs,
      });
      const parsed = extractJsonObject(res.text);
      const result: AiExecutionResult = {
        data: parsed,
        sources: [],
        provider: "Groq (reserva)",
        model: groqModel,
        cached: false,
        elapsedMs: Date.now() - startedAt,
      };
      saveToCache(cacheKey, result);
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      attempts.push(`Groq/${groqModel}: ${msg.slice(0, 140)}`);
    }
  }

  // 3. Fila de reserva opcional: OpenRouter (somente se OPENROUTER_API_KEY estiver configurada no servidor)
  if (openRouterKey) {
    const openRouterModel = "google/gemini-2.0-flash-lite-001";
    try {
      const res = await callOpenAiCompatibleProvider({
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: openRouterKey,
        model: openRouterModel,
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
        timeoutMs,
        extraHeaders: {
          "HTTP-Referer": process.env.APP_URL || "https://radar-pvsr.vercel.app",
          "X-Title": "Radar de compras e revendas PVSR",
        },
      });
      const parsed = extractJsonObject(res.text);
      const result: AiExecutionResult = {
        data: parsed,
        sources: [],
        provider: "OpenRouter (reserva)",
        model: openRouterModel,
        cached: false,
        elapsedMs: Date.now() - startedAt,
      };
      saveToCache(cacheKey, result);
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      attempts.push(`OpenRouter/${openRouterModel}: ${msg.slice(0, 140)}`);
    }
  }

  const combinedDetail = attempts.join(" | ");
  const isQuota = /429|RESOURCE_EXHAUSTED|quota|rate/i.test(combinedDetail);
  const isAuth = /401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(combinedDetail);

  throw new AiServerError(
    isAuth
      ? `Chave de IA rejeitada pelo provedor. Verifique GEMINI_API_KEY no servidor. Detalhe: ${combinedDetail}`
      : isQuota
        ? `Limite de cota da IA atingido no momento. Tente novamente em instantes. Detalhe: ${combinedDetail}`
        : `Não foi possível concluir a chamada de IA agora. Detalhe: ${combinedDetail}`,
    isAuth ? 401 : isQuota ? 429 : 502,
    isAuth ? "INVALID_KEY" : isQuota ? "QUOTA_EXCEEDED" : "UPSTREAM_FAILED",
  );
}

// ---------------------------------------------------------------------------
// 5 Specialized Domain Operations (used by BOTH Express server.ts and Vercel api/ai/*.ts)
// ---------------------------------------------------------------------------

export async function runAiFreeSearch(body: {
  query?: string;
  city?: string;
  budget?: number;
  confirmedListings?: Array<{
    title: string;
    marketplace: string;
    price: number;
    city: string;
    riskLevel?: string;
    netProfitEst?: number;
  }>;
}): Promise<AiExecutionResult> {
  const query = String(body?.query || "").trim().slice(0, 400);
  const city = String(body?.city || "São Paulo - SP").trim().slice(0, 80);
  const budget = Number(body?.budget || 0);
  const confirmedListings = Array.isArray(body?.confirmedListings)
    ? body.confirmedListings.slice(0, 8)
    : [];

  if (!query) {
    throw new AiServerError("Digite o que você procura para consultar a IA.", 400, "BAD_REQUEST");
  }

  const systemInstruction = [
    "Você é o analista de compras e revendas do Radar de compras e revendas PVSR no Brasil (pt-BR).",
    "REGRA ABSOLUTA DE HONESTIDADE:",
    "- NUNCA invente anúncios, preços reais específicos, vendedores, notas ou links.",
    "- Separe EXPLICITAMENTE o que é 'confirmado' (somente o que veio no pedido do usuário ou na lista de anúncios confirmados enviada) do que é 'naoConfirmado' (estimativas de mercado, o que precisa checar nos marketplaces).",
    "- Toda faixa de compra, revenda ou lucro é uma ESTIMATIVA sem garantia.",
    "Retorne EXCLUSIVAMENTE um JSON válido (sem markdown) com as chaves:",
    "{",
    '  "entendimentoResumo": string,',
    '  "produtoNormalizado": string,',
    '  "categoriaSugerida": "Veículos" | "Celulares" | "Eletrônicos" | "Games" | "Móveis" | "Moda" | "Ferramentas" | "Casa",',
    '  "cidadeInterpretada": string,',
    '  "tetoCompraSugerido": number,',
    '  "intencao": string,',
    '  "sinonimos": string[],',
    '  "confirmado": string[],',
    '  "naoConfirmado": string[],',
    '  "recomendacaoComDadosConfirmados": string,',
    '  "faixaMercadoEstimada": { "minimo": number, "mediana": number, "maximo": number },',
    '  "faixaRevendaEstimada": { "conservadora": number, "otimista": number },',
    '  "resumoEstrategico": string,',
    '  "alertasDeGolpe": string[],',
    '  "checklistInspecao": string[],',
    '  "termosBuscaOtimizados": string[],',
    '  "avisoHonestidade": string',
    "}",
  ].join("\n");

  const prompt = [
    `Pedido livre do usuário: "${query}"`,
    `Cidade atual no painel: ${city}`,
    budget > 0 ? `Dinheiro disponível no painel: R$ ${budget}` : "Orçamento no painel: não definido",
    confirmedListings.length > 0
      ? `Anúncios REAIS confirmados já carregados no Radar (${confirmedListings.length}):\n${JSON.stringify(confirmedListings)}`
      : "Anúncios REAIS confirmados já carregados no Radar: nenhum ainda (0 anúncios importados/lidos). NÃO invente nenhum anúncio.",
    "Interprete produto, teto, cidade, intenção e sinônimos, separe Confirmado vs Não confirmado, e responda no JSON especificado.",
  ].join("\n\n");

  return executeWithFallbackQueue({
    task: "free-search",
    cachePayload: { query: query.toLowerCase(), city: city.toLowerCase(), budget, confirmedListings },
    systemInstruction,
    prompt,
    useGoogleSearch: false,
  });
}

export async function runAiAnalyzeListing(body: {
  text?: string;
  url?: string;
  city?: string;
  category?: string;
}): Promise<AiExecutionResult> {
  const rawText = String(body?.text || "").trim().slice(0, 4500);
  const rawUrl = String(body?.url || "").trim().slice(0, 800);
  const city = String(body?.city || "").trim().slice(0, 80);

  if (!rawText && !rawUrl) {
    throw new AiServerError(
      "Cole o texto do anúncio ou informe um link válido.",
      400,
      "BAD_REQUEST",
    );
  }
  if (rawUrl && !isSafePublicUrl(rawUrl)) {
    throw new AiServerError(
      "Informe um link público válido começando com https:// ou http://.",
      400,
      "BAD_REQUEST",
    );
  }

  const systemInstruction = [
    "Você é o auditor antifraude e analista de revenda do Radar de compras e revendas PVSR (pt-BR).",
    "REGRA ABSOLUTA DE HONESTIDADE:",
    "- Nunca invente dados que não estejam no texto colado ou na página efetivamente lida.",
    "- Se o link pertencer a um marketplace protegido por login/bloqueio e não for possível ler o conteúdo, informe leituraUrlStatus = 'bloqueada_ou_indisponivel' e peça para colar o texto.",
    "- Toda estimativa de reparo, mercado ou revenda deve ser tratada como ESTIMATIVA, sem garantia.",
    "Retorne EXCLUSIVAMENTE um JSON válido com:",
    "{",
    '  "leituraUrlStatus": "lida" | "bloqueada_ou_indisponivel" | "sem_url",',
    '  "tituloIdentificado": string,',
    '  "categoria": "Veículos" | "Celulares" | "Eletrônicos" | "Games" | "Móveis" | "Moda" | "Ferramentas" | "Casa",',
    '  "precoIdentificado": number | null,',
    '  "precoMercadoEstimado": number | null,',
    '  "nivelRisco": "Baixo" | "Moderado" | "Alto" | "Crítico",',
    '  "motivosRisco": string[],',
    '  "sinaisDefeito": string[],',
    '  "custoReparoEstimado": number,',
    '  "sinaisFinanciamentoOuParcelas": string[],',
    '  "precoRevendaEstimado": number | null,',
    '  "perguntasParaVendedor": string[],',
    '  "vereditoHonesto": string',
    "}",
  ].join("\n");

  const prompt = [
    rawUrl ? `Link informado: ${rawUrl}` : "Link: não informado",
    rawText ? `Texto colado do anúncio:\n"""\n${rawText}\n"""` : "Texto colado: não informado",
    city ? `Cidade de referência: ${city}` : "",
    "Audite sinais de golpe, defeitos ocultos, financiamento/parcelas e devolva o JSON.",
  ]
    .filter(Boolean)
    .join("\n\n");

  return executeWithFallbackQueue({
    task: "analyze-listing",
    cachePayload: { rawText, rawUrl, city },
    systemInstruction,
    prompt,
    useGoogleSearch: false,
    useUrlContext: Boolean(rawUrl),
  });
}

export async function runAiResaleIdeas(body: {
  budget?: number;
  city?: string;
  category?: string;
}): Promise<AiExecutionResult> {
  const budget = Number(body?.budget || 0);
  const city = String(body?.city || "São Paulo - SP").trim().slice(0, 80);
  const category = String(body?.category || "Todas").trim().slice(0, 60);

  if (!Number.isFinite(budget) || budget < 50) {
    throw new AiServerError(
      "Informe um orçamento disponível de pelo menos R$ 50.",
      400,
      "BAD_REQUEST",
    );
  }

  const systemInstruction = [
    "Você é consultor prático de compra e revenda local do Radar de compras e revendas PVSR no Brasil (pt-BR).",
    "REGRA DE HONESTIDADE: Nunca prometa lucro. Todas as faixas são ESTIMATIVAS dependentes de negociação e demanda local. Nunca invente anúncios específicos.",
    "Retorne EXCLUSIVAMENTE um JSON válido com:",
    "{",
    '  "resumo": string,',
    '  "ideias": [',
    "    {",
    '      "produto": string,',
    '      "categoria": "Veículos" | "Celulares" | "Eletrônicos" | "Games" | "Móveis" | "Moda" | "Ferramentas" | "Casa",',
    '      "compraEstimadaMin": number,',
    '      "compraEstimadaMax": number,',
    '      "revendaEstimadaMin": number,',
    '      "revendaEstimadaMax": number,',
    '      "liquidezEstimada": "Alta" | "Média" | "Moderada",',
    '      "ondeProcurar": string[],',
    '      "oqueChecar": string,',
    '      "principalRisco": string',
    "    }",
    "  ],",
    '  "avisoHonestidade": string',
    "}",
  ].join("\n");

  const prompt = `Orçamento disponível: R$ ${budget}. Cidade: ${city}. Categoria foco: ${category}. Gere 4 ideias realistas para compra de oportunidade e revenda no Brasil.`;

  return executeWithFallbackQueue({
    task: "resale-ideas",
    cachePayload: { budget, city: city.toLowerCase(), category },
    systemInstruction,
    prompt,
    useGoogleSearch: false,
  });
}

export async function runAiListingQa(body: {
  question?: string;
  listing?: {
    title: string;
    marketplace: string;
    city: string;
    distanceKm?: number;
    price: number;
    description: string;
    isExample?: boolean;
    sourceLabel?: string;
    discountVsMedianPct?: number;
    scamLevel?: string;
    scamReasons?: string[];
    defects?: string[];
    financingFlags?: string[];
    estimatedRepairCost?: number;
    estimatedTotalCost?: number;
    estimatedNetProfit?: number;
    suggestedResalePrice?: number;
  };
}): Promise<AiExecutionResult> {
  const question = String(body?.question || "").trim().slice(0, 320);
  const listing = body?.listing;

  if (!question || !listing?.title) {
    throw new AiServerError(
      "Envie uma pergunta e os dados do anúncio para a IA responder.",
      400,
      "BAD_REQUEST",
    );
  }

  const systemInstruction = [
    "Você é o assistente especialista de compras e revendas do Radar de compras e revendas PVSR (pt-BR).",
    "REGRA ABSOLUTA DE HONESTIDADE:",
    "- Separe RIGOROSAMENTE o que usa DADO CONFIRMADO DO ANÚNCIO ('usandoDadosConfirmados') do que é IDEIA GERAL / ESTRATÉGIA ('ideiasGerais') e do que FALTA CONFIRMAR ('faltaConfirmar').",
    "- Nunca invente características, acessórios, nota fiscal, garantia ou histórico do vendedor que não estejam no JSON do anúncio.",
    "- Seja direto, prático e curto (máximo 4 itens por lista).",
    "Retorne EXCLUSIVAMENTE um JSON válido com:",
    "{",
    '  "respostaCurta": string,',
    '  "usandoDadosConfirmados": string[],',
    '  "ideiasGerais": string[],',
    '  "faltaConfirmar": string[]',
    "}",
  ].join("\n");

  const prompt = [
    `Pergunta do usuário sobre este anúncio: "${question}"`,
    `Dados divulgados do anúncio:\n${JSON.stringify(listing)}`,
    "Responda separando claramente o que se baseia nos dados confirmados do anúncio vs ideias gerais de revenda/inspeção.",
  ].join("\n\n");

  return executeWithFallbackQueue({
    task: "listing-qa",
    cachePayload: {
      question: question.toLowerCase(),
      title: listing.title,
      price: listing.price,
      marketplace: listing.marketplace,
      description: listing.description.slice(0, 220),
    },
    systemInstruction,
    prompt,
    useGoogleSearch: false,
  });
}

export async function runAiCompareListings(body: {
  left?: Record<string, unknown>;
  right?: Record<string, unknown>;
}): Promise<AiExecutionResult> {
  if (!body?.left || !body?.right) {
    throw new AiServerError(
      "Selecione 2 anúncios para a IA comparar lado a lado.",
      400,
      "BAD_REQUEST",
    );
  }

  const systemInstruction = [
    "Você é o comparador técnico do Radar de compras e revendas PVSR (pt-BR).",
    "REGRA ABSOLUTA DE HONESTIDADE:",
    "- Compare os 2 anúncios SOMENTE usando os dados divulgados no JSON fornecido (preço, desconto vs preço comum, risco de golpe, frete/taxas/reparos, lucro estimado, cidade/distância).",
    "- NUNCA invente atributos que não estão no JSON.",
    "- Liste explicitamente o que FALTA confirmar nos dois anúncios antes de fechar compra.",
    "- Nunca garanta lucro.",
    "Retorne EXCLUSIVAMENTE um JSON válido com:",
    "{",
    '  "vencedor": "A" | "B" | "Empate" | "Evitar ambos",',
    '  "vereditoDireto": string,',
    '  "motivosComDadosDivulgados": string[],',
    '  "oQueFaltaConfirmar": string[]',
    "}",
  ].join("\n");

  const prompt = [
    `Anúncio A:\n${JSON.stringify(body.left)}`,
    `Anúncio B:\n${JSON.stringify(body.right)}`,
    "Dê um veredito honesto usando exclusivamente os dados divulgados e liste o que falta confirmar.",
  ].join("\n\n");

  return executeWithFallbackQueue({
    task: "compare",
    cachePayload: { left: body.left, right: body.right },
    systemInstruction,
    prompt,
    useGoogleSearch: false,
  });
}
