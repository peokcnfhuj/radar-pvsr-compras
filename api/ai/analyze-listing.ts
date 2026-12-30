import { AiServerError, runAiAnalyzeListing } from "../../lib/aiServerEngine.js";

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
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido. Use POST." });
    return;
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const exec = await runAiAnalyzeListing(body);
    res.status(200).json({
      analysis: exec.data,
      sources: exec.sources,
      provider: exec.provider,
      model: exec.model,
      cached: exec.cached,
      elapsedMs: exec.elapsedMs,
    });
  } catch (err) {
    if (err instanceof AiServerError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : "Erro interno ao auditar anúncio.",
      code: "INTERNAL_ERROR",
    });
  }
}
