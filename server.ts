import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FIPE_BASE = "https://parallelum.com.br/fipe/api/v1";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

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

  // 1. Busca livre com IA (com Google Search grounding)
  app.post("/api/ai/free-search", async (req, res) => {
    const query = String(req.body?.query || "").trim().slice(0, 320);
    const city = String(req.body?.city || "").trim().slice(0, 80);
    const budget = Number(req.body?.budget || 0);

    if (!query) {
      res.status(400).json({ error: "Descreva o que você deseja procurar." });
      return;
    }

    try {
      const ai = getGeminiClient();
      const systemInstruction = [
        "Você é o analista de compras e revendas do Radar PVSR no Brasil, falando em português do Brasil (pt-BR).",
        "REGRA ABSOLUTA DE HONESTIDADE: Nunca invente anúncios específicos, vendedores, notas, disponibilidade real ou URLs falsas de anúncios.",
        "Use a busca web apenas para referências reais de mercado e deixe claro que toda faixa de compra/revenda e margem é uma ESTIMATIVA, sem garantia de lucro.",
        "Retorne EXCLUSIVAMENTE um objeto JSON válido (sem markdown fora do JSON) com as chaves:",
        "{",
        '  "produtoNormalizado": string,',
        '  "categoriaSugerida": "Veículos" | "Celulares" | "Eletrônicos" | "Games" | "Móveis" | "Moda" | "Ferramentas" | "Casa",',
        '  "cidadeInterpretada": string,',
        '  "tetoCompraSugerido": number,',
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
        city ? `Cidade selecionada no painel: ${city}` : "Cidade: não informada",
        budget > 0 ? `Dinheiro disponível informado: R$ ${budget}` : "Orçamento: livre",
        "Pesquise referências atuais de preço no mercado brasileiro de usados/seminovos para este item e responda no JSON especificado.",
      ].join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction: systemInstruction,
        tools: [{ type: "google_search" }],
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const parsed = extractJsonObject(interaction.output_text || "{}");
      const sources = extractUrlCitations(interaction as never);

      res.json({
        result: parsed,
        sources,
        disclaimer:
          "Referências baseadas em pesquisa web e estimativas de mercado. O Radar PVSR não garante lucro nem disponibilidade em marketplaces.",
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Análise de anúncio colado (texto ou link)
  app.post("/api/ai/analyze-listing", async (req, res) => {
    const rawText = String(req.body?.text || "").trim().slice(0, 4500);
    const rawUrl = String(req.body?.url || "").trim().slice(0, 800);
    const city = String(req.body?.city || "").trim().slice(0, 80);

    if (!rawText && !rawUrl) {
      res.status(400).json({ error: "Cole o texto do anúncio ou informe um link válido." });
      return;
    }

    if (rawUrl && !isSafePublicUrl(rawUrl)) {
      res.status(400).json({ error: "Informe um link público válido começando com https:// ou http://." });
      return;
    }

    try {
      const ai = getGeminiClient();
      const tools: Array<{ type: "url_context" } | { type: "google_search" }> = [
        { type: "google_search" },
      ];
      if (rawUrl) {
        tools.push({ type: "url_context" });
      }

      const systemInstruction = [
        "Você é o auditor antifraude e analista de revenda do Radar PVSR (pt-BR).",
        "REGRA ABSOLUTA DE HONESTIDADE:",
        "- Nunca invente dados que não estejam no texto colado ou na página efetivamente lida.",
        "- Se o link pertencer a um marketplace protegido por login ou bloqueio (como Facebook Marketplace, OLX, Shopee, Mercado Livre) e não for possível ler o conteúdo, informe claramente em leituraUrlStatus = 'bloqueada_ou_indisponivel' e peça para o usuário colar o texto do anúncio.",
        "- Toda estimativa de reparo, valor de mercado ou revenda deve ser tratada explicitamente como ESTIMATIVA, sem garantia de lucro.",
        "Retorne EXCLUSIVAMENTE um objeto JSON válido com:",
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
        rawUrl ? `Link informado pelo usuário: ${rawUrl}` : "Link: não informado",
        rawText ? `Texto colado do anúncio:\n"""\n${rawText}\n"""` : "Texto colado: não informado",
        city ? `Cidade de referência do comprador: ${city}` : "",
        "Analise sinais de golpe, defeitos ocultos, financiamento/parcelas, compare com a faixa estimada de mercado no Brasil e devolva o JSON.",
      ]
        .filter(Boolean)
        .join("\n\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction: systemInstruction,
        tools,
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const parsed = extractJsonObject(interaction.output_text || "{}");
      const sources = extractUrlCitations(interaction as never);

      res.json({
        analysis: parsed,
        sources,
        disclaimer:
          "Análise baseada exclusivamente no texto/link fornecido e estimativas de mercado. Sempre verifique o produto presencialmente ou via plataforma segura.",
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Ideias com IA do que comprar para revender por orçamento e cidade
  app.post("/api/ai/resale-ideas", async (req, res) => {
    const budget = Number(req.body?.budget || 0);
    const city = String(req.body?.city || "São Paulo - SP").trim().slice(0, 80);
    const category = String(req.body?.category || "Todas").trim().slice(0, 60);

    if (!Number.isFinite(budget) || budget < 50) {
      res.status(400).json({ error: "Informe um orçamento disponível de pelo menos R$ 50." });
      return;
    }

    try {
      const ai = getGeminiClient();
      const systemInstruction = [
        "Você é consultor prático de compra e revenda local do Radar PVSR no Brasil (pt-BR).",
        "REGRA DE HONESTIDADE: Nunca prometa ou garanta lucro. Todas as faixas de compra, revenda e margem são ESTIMATIVAS dependentes de negociação, estado do item e demanda local.",
        "Nunca invente anúncios específicos existentes.",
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

      const prompt = `Orçamento disponível: R$ ${budget}. Cidade: ${city}. Preferência de categoria: ${category}. Gere 4 ideias realistas e bem dimensionadas ao orçamento para compra de oportunidade e revenda no Brasil.`;

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction: systemInstruction,
        tools: [{ type: "google_search" }],
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const parsed = extractJsonObject(interaction.output_text || "{}");
      const sources = extractUrlCitations(interaction as never);

      res.json({
        ideas: parsed,
        sources,
        disclaimer:
          "Sugestões e faixas de valor são estimativas educacionais de mercado, sem garantia de venda ou lucro.",
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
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
    console.log(`Radar PVSR rodando em http://localhost:${PORT}`);
  });
}

startServer();
