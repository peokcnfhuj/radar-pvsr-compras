import { runRealMultiSourceScan } from "../../lib/realMarketScanner.js";

interface VercelReq {
  method?: string;
  body?: Record<string, unknown> | string;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

function parseBody(raw: VercelReq["body"]): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return raw;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.status(204).json({});
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido. Use POST." });
    return;
  }

  const body = parseBody(req.body);
  const query = String(body.query || "").trim().slice(0, 140);
  if (!query) {
    res.status(400).json({ error: "Informe o produto para varrer." });
    return;
  }

  try {
    const result = await runRealMultiSourceScan({
      query,
      city: String(body.city || "São Paulo - SP").trim().slice(0, 80),
      maxPrice: Number(body.maxPrice || 0),
      marketplaces: Array.isArray(body.marketplaces)
        ? body.marketplaces.map(String)
        : undefined,
      maxPagesPerSource: Number(body.maxPagesPerSource || 4),
      skipCache: Boolean(body.skipCache),
    });
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    res.status(200).json(result);
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? err.message
          : "Falha ao executar varredura real nos marketplaces.",
    });
  }
}
