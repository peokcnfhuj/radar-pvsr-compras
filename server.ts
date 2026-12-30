import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import {
  AiServerError,
  runAiAnalyzeListing,
  runAiCompareListings,
  runAiFreeSearch,
  runAiListingQa,
  runAiResaleIdeas,
} from "./lib/aiServerEngine.ts";
import { readPublicAdMetadata } from "./lib/publicAdReader.ts";
import { runRealMultiSourceScan } from "./lib/realMarketScanner.ts";
import { lookupProductReferencePrice } from "./lib/referencePriceEngine.ts";
import { handleImageProxy } from "./lib/imageProxy.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FIPE_BASE = "https://parallelum.com.br/fipe/api/v1";

function isSafePublicUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === "169.254.169.254" ||
      host.endsWith(".local")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function extractUrlCitations(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): Array<{ url: string; title: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title: string }> = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block.type === "text") {
          for (const ann of block.annotations ?? []) {
            if (ann.type === "url_citation" && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({
                url: ann.url,
                title: ann.title || ann.url,
              });
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 8);
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim()) as Record<string, unknown>;
    }
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
    }
    throw new Error("INVALID_JSON_RESPONSE");
  }
}

function formatApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === "GEMINI_API_KEY_MISSING") {
    return {
      status: 503,
      message:
        "Serviço de IA não configurado neste ambiente. Verifique a chave de API nas configurações do projeto.",
    };
  }
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Limite temporário de consultas de IA atingido. Tente novamente em instantes.",
    };
  }
  if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "Chave de API da IA inválida ou sem permissão. Verifique em Configurações > Segredos.",
    };
  }
  return {
    status: 502,
    message: "Não foi possível concluir a análise com IA no momento. Tente novamente em instantes.",
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 7000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const VALID_VEHICLE_TYPES = new Set(["carros", "motos", "caminhoes"]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "radar-pvsr" });
  });

  // Allowlisted MIME-fixing image proxy (fixes Buscapé CDN serving JPEG bytes as image/webp)
  app.get("/api/radar/image-proxy", async (req, res) => {
    await handleImageProxy(
      {
        method: req.method,
        query: req.query as Record<string, string | string[] | undefined>,
      },
      res,
    );
  });

  // Real multi-source, multi-page public marketplace scan (never fabricates listings)
  app.post("/api/radar/scan", async (req, res) => {
    const query = String(req.body?.query || "").trim().slice(0, 140);
    if (!query) {
      res.status(400).json({ error: "Informe o produto para varrer." });
      return;
    }

    try {
      const result = await runRealMultiSourceScan({
        query,
        city: String(req.body?.city || "São Paulo - SP").trim().slice(0, 80),
        maxPrice: Number(req.body?.maxPrice || 0),
        marketplaces: Array.isArray(req.body?.marketplaces)
          ? req.body.marketplaces.map(String)
          : undefined,
        maxPagesPerSource: Number(req.body?.maxPagesPerSource || 5),
        skipCache: Boolean(req.body?.skipCache),
      });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : "Falha ao executar varredura real nos marketplaces.",
      });
    }
  });

  // Live Tabela FIPE (vehicles) or Brazilian new-product retail reference price
  app.post("/api/radar/reference-price", async (req, res) => {
    const query = String(req.body?.query || "").trim().slice(0, 140);
    const category = String(req.body?.category || "").trim().slice(0, 40);
    if (!query) {
      res.status(400).json({ error: "Informe o produto ou veículo para consultar referência." });
      return;
    }
    try {
      const result = await lookupProductReferencePrice({ query, category });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível consultar o preço de referência agora.",
      });
    }
  });

  // Real public URL metadata importer (OpenGraph og:image / Twitter / JSON-LD with SSRF guard)
  app.post("/api/radar/import-url", async (req, res) => {
    const rawUrl = String(req.body?.url || "").trim().slice(0, 900);
    if (!rawUrl) {
      res.status(400).json({ error: "Informe um link público válido (https://...)." });
      return;
    }
    const result = await readPublicAdMetadata(rawUrl);
    res.json(result);
  });

  // Live Tabela FIPE proxy (Parallelum public FIPE API)
  app.get("/api/fipe/brands", async (req, res) => {
    const vehicleType = String(req.query.vehicleType || "carros").toLowerCase();
    if (!VALID_VEHICLE_TYPES.has(vehicleType)) {
      res.status(400).json({ error: "Tipo de veículo inválido." });
      return;
    }
    try {
      const data = await fetchJsonWithTimeout(`${FIPE_BASE}/${vehicleType}/marcas`);
      res.json({ source: "Tabela FIPE (API pública)", data });
    } catch {
      res.status(502).json({
        error: "Não foi possível consultar a Tabela FIPE agora. Tente novamente em instantes.",
      });
    }
  });

  app.get("/api/fipe/models", async (req, res) => {
    const vehicleType = String(req.query.vehicleType || "carros").toLowerCase();
    const brandCode = String(req.query.brandCode || "").replace(/[^0-9]/g, "");
    if (!VALID_VEHICLE_TYPES.has(vehicleType) || !brandCode) {
      res.status(400).json({ error: "Parâmetros FIPE inválidos." });
      return;
    }
    try {
      const data = await fetchJsonWithTimeout(
        `${FIPE_BASE}/${vehicleType}/marcas/${brandCode}/modelos`,
      );
      res.json({ source: "Tabela FIPE (API pública)", data });
    } catch {
      res.status(502).json({
        error: "Não foi possível carregar os modelos da Tabela FIPE.",
      });
    }
  });

  app.get("/api/fipe/years", async (req, res) => {
    const vehicleType = String(req.query.vehicleType || "carros").toLowerCase();
    const brandCode = String(req.query.brandCode || "").replace(/[^0-9]/g, "");
    const modelCode = String(req.query.modelCode || "").replace(/[^0-9]/g, "");
    if (!VALID_VEHICLE_TYPES.has(vehicleType) || !brandCode || !modelCode) {
      res.status(400).json({ error: "Parâmetros FIPE inválidos." });
      return;
    }
    try {
      const data = await fetchJsonWithTimeout(
        `${FIPE_BASE}/${vehicleType}/marcas/${brandCode}/modelos/${modelCode}/anos`,
      );
      res.json({ source: "Tabela FIPE (API pública)", data });
    } catch {
      res.status(502).json({
        error: "Não foi possível carregar os anos da Tabela FIPE.",
      });
    }
  });

  app.get("/api/fipe/value", async (req, res) => {
    const vehicleType = String(req.query.vehicleType || "carros").toLowerCase();
    const brandCode = String(req.query.brandCode || "").replace(/[^0-9]/g, "");
    const modelCode = String(req.query.modelCode || "").replace(/[^0-9]/g, "");
    const yearCode = String(req.query.yearCode || "").replace(/[^0-9-]/g, "");
    if (!VALID_VEHICLE_TYPES.has(vehicleType) || !brandCode || !modelCode || !yearCode) {
      res.status(400).json({ error: "Parâmetros FIPE inválidos." });
      return;
    }
    try {
      const data = await fetchJsonWithTimeout(
        `${FIPE_BASE}/${vehicleType}/marcas/${brandCode}/modelos/${modelCode}/anos/${yearCode}`,
      );
      res.json({ source: "Tabela FIPE oficial (consulta em tempo real)", data });
    } catch {
      res.status(502).json({
        error: "Não foi possível consultar o valor na Tabela FIPE.",
      });
    }
  });

  function sendAiError(res: express.Response, err: unknown) {
    if (err instanceof AiServerError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : "Erro interno ao consultar a IA.",
      code: "INTERNAL_ERROR",
    });
  }

  // 1. Busca livre com IA (Flash-Lite primeiro + reserva Groq/OpenRouter + cache 10 min)
  app.post("/api/ai/free-search", async (req, res) => {
    try {
      const exec = await runAiFreeSearch(req.body || {});
      res.json({
        result: exec.data,
        sources: exec.sources,
        provider: exec.provider,
        model: exec.model,
        cached: exec.cached,
        elapsedMs: exec.elapsedMs,
        disclaimer:
          "Referências baseadas em pesquisa web e estimativas. O Radar de compras e revendas PVSR não inventa anúncios nem garante lucro.",
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 2. Análise de anúncio colado (texto ou link)
  app.post("/api/ai/analyze-listing", async (req, res) => {
    try {
      const exec = await runAiAnalyzeListing(req.body || {});
      res.json({
        analysis: exec.data,
        sources: exec.sources,
        provider: exec.provider,
        model: exec.model,
        cached: exec.cached,
        elapsedMs: exec.elapsedMs,
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 3. Ideias com IA do que comprar para revender por orçamento e cidade
  app.post("/api/ai/resale-ideas", async (req, res) => {
    try {
      const exec = await runAiResaleIdeas(req.body || {});
      res.json({
        ideas: exec.data,
        sources: exec.sources,
        provider: exec.provider,
        model: exec.model,
        cached: exec.cached,
        elapsedMs: exec.elapsedMs,
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 4. Pergunta livre com IA dentro de cada card de anúncio (Confirmado x Ideias gerais)
  app.post("/api/ai/listing-qa", async (req, res) => {
    try {
      const exec = await runAiListingQa(req.body || {});
      res.json({
        answer: exec.data,
        provider: exec.provider,
        model: exec.model,
        cached: exec.cached,
        elapsedMs: exec.elapsedMs,
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 5. Veredito da IA comparando 2 anúncios lado a lado usando só dados divulgados
  app.post("/api/ai/compare", async (req, res) => {
    try {
      const exec = await runAiCompareListings(req.body || {});
      res.json({
        verdict: exec.data,
        provider: exec.provider,
        model: exec.model,
        cached: exec.cached,
        elapsedMs: exec.elapsedMs,
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Radar de compras e revendas PVSR rodando em http://localhost:${PORT}`);
  });
}

startServer();
