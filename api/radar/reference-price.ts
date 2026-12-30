import { lookupProductReferencePrice } from "../../lib/referencePriceEngine";

interface VercelReq {
  method?: string;
  body?: Record<string, unknown>;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.status(204).json({});
    return;
  }

  const rawQuery =
    req.method === "GET"
      ? String(Array.isArray(req.query?.query) ? req.query?.query[0] : req.query?.query || "")
      : String(req.body?.query || "");
  const rawCategory =
    req.method === "GET"
      ? String(Array.isArray(req.query?.category) ? req.query?.category[0] : req.query?.category || "")
      : String(req.body?.category || "");

  const query = rawQuery.trim().slice(0, 140);
  if (!query) {
    res.status(400).json({ error: "Informe o produto ou veículo para consultar referência." });
    return;
  }

  try {
    const result = await lookupProductReferencePrice({
      query,
      category: rawCategory.trim().slice(0, 40),
    });
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.status(200).json(result);
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? err.message
          : "Não foi possível consultar preço de referência agora.",
    });
  }
}
