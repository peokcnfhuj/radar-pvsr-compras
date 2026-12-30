import { runRealMultiSourceScan } from "../../lib/realMarketScanner";

interface VercelReq {
  method?: string;
  body?: Record<string, unknown>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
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
