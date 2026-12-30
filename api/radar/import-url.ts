import { readPublicAdMetadata } from "../../lib/publicAdReader.js";

interface VercelReq {
  method?: string;
  body?: Record<string, unknown> | string;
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

  const body =
    typeof req.body === "string"
      ? (JSON.parse(req.body || "{}") as Record<string, unknown>)
      : req.body || {};

  const rawUrl = String(body.url || "").trim();
  if (!rawUrl) {
    res.status(400).json({ error: "Informe o link público do anúncio." });
    return;
  }

  const result = await readPublicAdMetadata(rawUrl);
  res.status(200).json(result);
}
