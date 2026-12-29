export const AI_PIPELINE_STAGES = [
  "Entendendo o pedido",
  "Varrendo marketplaces",
  "Conferindo anúncios",
  "Comparando preço",
  "Montando recomendação",
] as const;

export type AiJobStatus = "idle" | "working" | "done" | "cancelled" | "error";

export interface AiJobBannerState {
  status: AiJobStatus;
  taskLabel: string;
  startedAt: number | null;
  elapsedSec: number;
  detailMessage?: string;
  providerLabel?: string;
  fromCache?: boolean;
}

export interface AiProgressSnapshot {
  stageIndex: number;
  stageLabel: string;
  progressPct: number;
  slowNotice: string | null;
}

export function computeAiProgressStage(
  elapsedSec: number,
  stages: readonly string[] = AI_PIPELINE_STAGES,
): AiProgressSnapshot {
  const safeSec = Math.max(0, elapsedSec);

  let stageIndex = 0;
  if (safeSec >= 10) {
    stageIndex = Math.min(4, stages.length - 1);
  } else if (safeSec >= 6.5) {
    stageIndex = Math.min(3, stages.length - 1);
  } else if (safeSec >= 3.5) {
    stageIndex = Math.min(2, stages.length - 1);
  } else if (safeSec >= 1.4) {
    stageIndex = Math.min(1, stages.length - 1);
  }

  // Smooth asymptotic curve approaching 94% while waiting
  const progressPct = Math.min(94, Math.max(10, Math.round(12 + 82 * (1 - Math.exp(-safeSec / 7.5)))));

  let slowNotice: string | null = null;
  if (safeSec >= 20) {
    slowNotice = "Ainda trabalhando, não travou";
  } else if (safeSec >= 8) {
    slowNotice = "Ainda trabalhando...";
  }

  return {
    stageIndex,
    stageLabel: stages[stageIndex] || stages[stages.length - 1] || "Processando",
    progressPct,
    slowNotice,
  };
}

export const CLIENT_AI_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export class AiResponseCache {
  private readonly store = new Map<string, { expiresAt: number; value: unknown }>();
  private readonly ttlMs: number;

  constructor(ttlMs = CLIENT_AI_CACHE_TTL_MS) {
    this.ttlMs = ttlMs;
  }

  buildKey(endpoint: string, payload: unknown): string {
    return `${endpoint}::${JSON.stringify(payload)}`;
  }

  get<T>(key: string, now = Date.now()): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (now > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set(key: string, value: unknown, now = Date.now()): void {
    if (this.store.size >= 80) {
      const oldest = this.store.keys().next().value;
      if (oldest) this.store.delete(oldest);
    }
    this.store.set(key, { expiresAt: now + this.ttlMs, value });
  }
}

export const clientAiCache = new AiResponseCache(CLIENT_AI_CACHE_TTL_MS);

export function extractQuickSearchIntent(
  rawPrompt: string,
  fallbackCity: string,
  fallbackBudget: number,
): {
  productQuery: string;
  maxPrice: number;
  city: string;
} {
  const clean = rawPrompt.trim();

  // Extract budget like "até R$ 2.000", "ate 2500", "max 1800"
  let maxPrice = fallbackBudget;
  const priceMatch = clean.match(/(?:at[eé]|max(?:imo)?|por)\s*(?:r\$\s*)?([\d.]+)/i);
  if (priceMatch?.[1]) {
    const parsed = Number(priceMatch[1].replace(/\./g, ""));
    if (Number.isFinite(parsed) && parsed >= 50) {
      maxPrice = parsed;
    }
  } else {
    const brlMatch = clean.match(/r\$\s*([\d.]+)/i);
    if (brlMatch?.[1]) {
      const parsed = Number(brlMatch[1].replace(/\./g, ""));
      if (Number.isFinite(parsed) && parsed >= 50) {
        maxPrice = parsed;
      }
    }
  }

  // Extract explicit city mentions like "em Curitiba", "em Belo Horizonte - MG"
  let city = fallbackCity;
  const cityMatch = clean.match(
    /\bem\s+([A-ZÀ-Úa-zà-ú]+(?:\s+[A-ZÀ-Úa-zà-ú]+){0,2}(?:\s*-\s*[A-Za-z]{2})?)(?=\s+(?:at[eé]|barato|sem|pra|para)|$)/i,
  );
  if (cityMatch?.[1] && cityMatch[1].length >= 3 && !/^m[aã]os$/i.test(cityMatch[1].trim())) {
    city = cityMatch[1].trim();
  }

  // Strip helper phrases so marketplaces receive clean searchable product terms
  const productQuery = clean
    .replace(/(?:at[eé]|max(?:imo)?)\s*(?:r\$\s*)?[\d.,]+/gi, "")
    .replace(/r\$\s*[\d.,]+/gi, "")
    .replace(/\bem\s+[A-ZÀ-Úa-zà-ú]+(?:\s+[A-ZÀ-Úa-zà-ú]+){0,2}(?:\s*-\s*[A-Za-z]{2})?/gi, "")
    .replace(
      /\b(barato|barata|baratos|baratas|bom|boa|pra|para|revender|revenda|sem golpe|sem defeito|perto de mim|urgente|oportunidade)\b/gi,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();

  return {
    productQuery: productQuery || clean,
    maxPrice,
    city,
  };
}

export interface AiCallResult<T> {
  data: T;
  fromCache: boolean;
  provider?: string;
  model?: string;
}

export class AiCancelledError extends Error {
  constructor() {
    super("Chamada de IA cancelada pelo usuário.");
    this.name = "AiCancelledError";
  }
}

export async function callAiEndpoint<T>(params: {
  endpoint: string;
  payload: Record<string, unknown>;
  signal: AbortSignal;
  timeoutMs?: number;
}): Promise<AiCallResult<T>> {
  const cacheKey = clientAiCache.buildKey(params.endpoint, params.payload);
  const cached = clientAiCache.get<{ data: T; provider?: string; model?: string }>(cacheKey);
  if (cached) {
    return {
      data: cached.data,
      fromCache: true,
      provider: cached.provider,
      model: cached.model,
    };
  }

  const timeoutMs = params.timeoutMs ?? 35_000;
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (params.signal.aborted) {
    throw new AiCancelledError();
  }
  params.signal.addEventListener("abort", onExternalAbort, { once: true });

  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(params.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params.payload),
      signal: controller.signal,
    });

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error(
        "Função de servidor da IA indisponível neste ambiente. Publique na Vercel com a pasta api/ e cadastre GEMINI_API_KEY nas variáveis de ambiente do servidor.",
      );
    }

    const json = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        String(
          json?.error ||
            `Erro HTTP ${res.status} ao consultar a IA. Os resultados já encontrados foram preservados.`,
        ),
      );
    }

    const provider = typeof json.provider === "string" ? json.provider : undefined;
    const model = typeof json.model === "string" ? json.model : undefined;
    const serverCached = Boolean(json.cached);

    clientAiCache.set(cacheKey, { data: json as T, provider, model });
    return {
      data: json as T,
      fromCache: serverCached,
      provider,
      model,
    };
  } catch (err) {
    if (params.signal.aborted) {
      throw new AiCancelledError();
    }
    if (timedOut) {
      throw new Error(
        "Tempo limite excedido ao aguardar a IA (35s). Os resultados e links já carregados foram mantidos — tente novamente.",
      );
    }
    throw err instanceof Error ? err : new Error("Falha inesperada na chamada de IA.");
  } finally {
    globalThis.clearTimeout(timeoutId);
    params.signal.removeEventListener("abort", onExternalAbort);
  }
}
