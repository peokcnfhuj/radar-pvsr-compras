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
} from "./lib/aiServerEngine";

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

  // Real public marketplace scan (attempts official public endpoints; never fabricates listings)
  app.post("/api/radar/scan", async (req, res) => {
    const query = String(req.body?.query || "").trim().slice(0, 160);
    const city = String(req.body?.city || "São Paulo - SP").trim().slice(0, 80);
    const maxPrice = Number(req.body?.maxPrice || 0);
    const marketplaces: string[] = Array.isArray(req.body?.marketplaces)
      ? req.body.marketplaces.map(String)
      : ["Mercado Livre", "OLX", "Facebook Marketplace", "Shopee", "AliExpress"];

    if (!query) {
      res.status(400).json({ error: "Informe o produto para varrer." });
      return;
    }

    const listings: Array<Record<string, unknown>> = [];
    const statuses: Array<{
      marketplace: string;
      state: "live_ok" | "blocked_open_direct" | "manual_only";
      foundCount: number;
      message: string;
    }> = [];

    for (const mp of marketplaces) {
      if (mp === "Mercado Livre") {
        try {
          const mlUrl = `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(query)}&limit=12`;
          const raw = (await fetchJsonWithTimeout(mlUrl, 5000)) as {
            results?: Array<{
              id?: string;
              title?: string;
              price?: number;
              thumbnail?: string;
              permalink?: string;
              address?: { city_name?: string; state_name?: string };
              seller?: { nickname?: string };
              condition?: string;
            }>;
          };
          const results = Array.isArray(raw?.results) ? raw.results : [];
          const filtered = results.filter(
            (item) =>
              item.title &&
              typeof item.price === "number" &&
              item.price > 0 &&
              item.permalink &&
              (maxPrice <= 0 || item.price <= maxPrice * 1.45),
          );

          filtered.slice(0, 10).forEach((item, idx) => {
            const addrCity = item.address?.city_name
              ? `${item.address.city_name}${item.address.state_name ? ` - ${item.address.state_name}` : ""}`
              : city;
            listings.push({
              id: `ml-real-${item.id || idx}`,
              title: item.title,
              marketplace: "Mercado Livre",
              city: addrCity,
              distanceKm: 15 + idx * 7,
              price: Math.round(item.price || 0),
              description: `Anúncio real lido da busca pública do Mercado Livre${item.condition === "used" ? " · Usado" : item.condition === "new" ? " · Novo" : ""}${item.seller?.nickname ? ` · Vendedor: ${item.seller.nickname}` : ""}.`,
              photoUrl: item.thumbnail?.replace(/^http:\/\//i, "https://"),
              originalUrl: item.permalink,
              sellerName: item.seller?.nickname,
              sellerAccountAgeDays: 365,
              sellerCompletedSales: 10,
              isExample: false,
              sourceLabel: "Anúncio real · Mercado Livre",
              radarAngleDeg: (idx * 37 + 22) % 360,
              radarRadiusPct: 30 + ((idx * 13) % 52),
              postedLabel: "Ao vivo agora",
            });
          });

          statuses.push({
            marketplace: mp,
            state: filtered.length > 0 ? "live_ok" : "blocked_open_direct",
            foundCount: filtered.length,
            message:
              filtered.length > 0
                ? `${filtered.length} anúncio(s) real(is) lido(s) ao vivo.`
                : "Nenhum anúncio retornado diretamente — abra a busca oficial em nova aba.",
          });
        } catch {
          statuses.push({
            marketplace: mp,
            state: "blocked_open_direct",
            foundCount: 0,
            message:
              "API pública bloqueou leitura automática neste servidor — abra a busca oficial e cole o anúncio aqui.",
          });
        }
      } else {
        statuses.push({
          marketplace: mp,
          state: "manual_only",
          foundCount: 0,
          message:
            "Plataforma exige acesso direto sem API aberta — abra a busca oficial em nova aba e importe o anúncio.",
        });
      }
    }

    res.json({ listings, statuses });
  });

  // Real public URL metadata importer (OpenGraph / JSON-LD with SSRF guard)
  app.post("/api/radar/import-url", async (req, res) => {
    const rawUrl = String(req.body?.url || "").trim().slice(0, 900);
    if (!rawUrl || !isSafePublicUrl(rawUrl)) {
      res.status(400).json({ error: "Informe um link público válido (https://...)." });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const response = await fetch(rawUrl, {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; RadarPVSR/1.0)",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "pt-BR,pt;q=0.9",
        },
      });
      if (!response.ok) {
        res.json({
          readable: false,
          reason: `O marketplace retornou acesso restrito (HTTP ${response.status}). Cole o texto e o preço do anúncio abaixo para analisar na hora.`,
        });
        return;
      }

      const html = (await response.text()).slice(0, 220000);
      const getMeta = (prop: string): string | undefined => {
        const re = new RegExp(
          `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`,
          "i",
        );
        const reAlt = new RegExp(
          `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`,
          "i",
        );
        return html.match(re)?.[1] || html.match(reAlt)?.[1];
      };

      let title = getMeta("og:title") || html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
      let description = getMeta("og:description") || getMeta("description");
      let photoUrl = getMeta("og:image");
      let price = Number(
        (getMeta("product:price:amount") || "").replace(/[^\d.]/g, ""),
      );

      // Parse JSON-LD Product schema if present
      const ldMatches = html.matchAll(
        /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
      );
      for (const m of ldMatches) {
        try {
          const parsed = JSON.parse(m[1].trim());
          const nodes = Array.isArray(parsed) ? parsed : [parsed];
          for (const node of nodes) {
            if (node?.name && !title) title = String(node.name);
            if (node?.description && !description) description = String(node.description);
            if (node?.image && !photoUrl) {
              photoUrl = Array.isArray(node.image) ? String(node.image[0]) : String(node.image);
            }
            const offerPrice = node?.offers?.price ?? node?.offers?.[0]?.price;
            if ((!price || Number.isNaN(price)) && offerPrice) {
              price = Math.round(Number(String(offerPrice).replace(/[^\d.]/g, "")));
            }
          }
        } catch {
          // Ignore malformed JSON-LD block
        }
      }

      if (!title) {
        res.json({
          readable: false,
          reason:
            "A página exigiu login ou bloqueou leitura automática. Cole o texto do anúncio abaixo para analisar na hora.",
        });
        return;
      }

      res.json({
        readable: true,
        data: {
          title: title.trim().slice(0, 140),
          description: (description || "").trim().slice(0, 400),
          photoUrl: photoUrl && /^https?:\/\//i.test(photoUrl) ? photoUrl : undefined,
          price: Number.isFinite(price) && price > 0 ? Math.round(price) : 0,
          originalUrl: rawUrl,
        },
      });
    } catch {
      res.json({
        readable: false,
        reason:
          "Não foi possível ler o link automaticamente (bloqueio ou tempo limite). Cole o texto do anúncio abaixo para análise imediata.",
      });
    } finally {
      clearTimeout(timer);
    }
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
