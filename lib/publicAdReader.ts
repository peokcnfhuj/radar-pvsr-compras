/**
 * Shared SSRF-safe public marketplace URL metadata extractor (OpenGraph, Twitter Card, JSON-LD).
 * Used by both Express (server.ts) and Vercel serverless (/api/radar/import-url.ts).
 */

export function isSafePublicUrl(raw: string): boolean {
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

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function normalizeImageUrl(raw: string | undefined, baseUrl: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = decodeHtmlEntities(raw.trim());
  if (!cleaned || cleaned.startsWith("data:")) return undefined;
  try {
    const resolved = new URL(cleaned, baseUrl).toString();
    if (!/^https?:\/\//i.test(resolved)) return undefined;
    const httpsResolved = resolved.replace(/^http:\/\//i, "https://");
    if (/mlstatic\.com/i.test(httpsResolved)) {
      return httpsResolved.replace(/-I\.(jpg|jpeg|webp)$/i, "-O.$1");
    }
    return httpsResolved;
  } catch {
    return undefined;
  }
}

export interface PublicAdImportResult {
  readable: boolean;
  reason?: string;
  data?: {
    title: string;
    description: string;
    photoUrl?: string;
    price: number;
    condition?: "Novo" | "Seminovo" | "Usado" | "Recondicionado";
    originalUrl: string;
  };
}

export async function readPublicAdMetadata(rawUrl: string): Promise<PublicAdImportResult> {
  const cleanUrl = rawUrl.trim().slice(0, 900);
  if (!cleanUrl || !isSafePublicUrl(cleanUrl)) {
    return {
      readable: false,
      reason: "Informe um link público válido começando com https://.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(cleanUrl, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
    });

    if (!response.ok) {
      return {
        readable: false,
        reason: `O marketplace retornou acesso restrito (HTTP ${response.status}). Cole o texto, o preço e, se quiser, a URL da foto do anúncio abaixo.`,
      };
    }

    const html = (await response.text()).slice(0, 260000);
    const getMeta = (prop: string): string | undefined => {
      const escaped = prop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(
        `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
        "i",
      );
      const reAlt = new RegExp(
        `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
        "i",
      );
      const val = html.match(re)?.[1] || html.match(reAlt)?.[1];
      return val ? decodeHtmlEntities(val.trim()) : undefined;
    };

    let title =
      getMeta("og:title") ||
      getMeta("twitter:title") ||
      html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
    if (title) title = decodeHtmlEntities(title.trim());

    let description =
      getMeta("og:description") || getMeta("twitter:description") || getMeta("description");

    let photoUrl =
      normalizeImageUrl(getMeta("og:image:secure_url"), cleanUrl) ||
      normalizeImageUrl(getMeta("og:image"), cleanUrl) ||
      normalizeImageUrl(getMeta("twitter:image"), cleanUrl) ||
      normalizeImageUrl(getMeta("twitter:image:src"), cleanUrl);

    let price = Number((getMeta("product:price:amount") || "").replace(/[^\d.]/g, ""));
    let condition: "Novo" | "Seminovo" | "Usado" | "Recondicionado" | undefined;

    const rawCondMeta = (getMeta("product:condition") || "").toLowerCase();
    if (rawCondMeta.includes("new") || rawCondMeta.includes("novo")) condition = "Novo";
    else if (rawCondMeta.includes("used") || rawCondMeta.includes("usado")) condition = "Usado";
    else if (rawCondMeta.includes("refurb")) condition = "Recondicionado";

    // Parse JSON-LD Product / Offer schema
    const ldMatches = html.matchAll(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
    );
    for (const m of ldMatches) {
      try {
        const parsed = JSON.parse(m[1].trim());
        const stack = Array.isArray(parsed)
          ? [...parsed]
          : Array.isArray(parsed?.["@graph"])
            ? [...parsed["@graph"]]
            : [parsed];

        for (const node of stack) {
          if (!node || typeof node !== "object") continue;
          if (node.name && !title) title = String(node.name).trim();
          if (node.description && !description) description = String(node.description).trim();
          if (node.image && !photoUrl) {
            const firstImg = Array.isArray(node.image)
              ? typeof node.image[0] === "string"
                ? node.image[0]
                : node.image[0]?.url
              : typeof node.image === "string"
                ? node.image
                : node.image?.url;
            photoUrl = normalizeImageUrl(firstImg ? String(firstImg) : undefined, cleanUrl);
          }

          const offer = Array.isArray(node.offers) ? node.offers[0] : node.offers;
          const offerPrice = offer?.price ?? offer?.lowPrice;
          if ((!price || Number.isNaN(price)) && offerPrice !== undefined) {
            price = Math.round(Number(String(offerPrice).replace(/[^\d.]/g, "")));
          }
          const itemCond = String(offer?.itemCondition || node.itemCondition || "").toLowerCase();
          if (!condition && itemCond) {
            if (itemCond.includes("new")) condition = "Novo";
            else if (itemCond.includes("refurb")) condition = "Recondicionado";
            else if (itemCond.includes("used")) condition = "Usado";
          }
        }
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    }

    if (!title && !photoUrl) {
      return {
        readable: false,
        reason:
          "A página exigiu login ou bloqueou leitura automática. Cole o texto, o preço e a URL da foto do anúncio abaixo.",
      };
    }

    return {
      readable: true,
      data: {
        title: (title || "Anúncio importado pelo link").slice(0, 140),
        description: (description || "").slice(0, 420),
        photoUrl,
        price: Number.isFinite(price) && price > 0 ? Math.round(price) : 0,
        condition,
        originalUrl: cleanUrl,
      },
    };
  } catch {
    return {
      readable: false,
      reason:
        "Não foi possível ler o link automaticamente (bloqueio ou tempo limite). Cole o texto, o preço e a URL da foto abaixo.",
    };
  } finally {
    clearTimeout(timer);
  }
}
