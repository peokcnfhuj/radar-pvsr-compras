/**
 * Real multi-source, multi-page public Brazilian marketplace & retail scanner
 * for Radar de compras e revendas PVSR.
 *
 * Shared between Express (`server.ts`) and Vercel serverless (`api/radar/scan.ts`).
 * IMPORTANT: Zero relative imports inside this file so it runs identically in
 * Node v22 native TypeScript (`node server.ts`), `tsx`, and Vercel ESM (`@vercel/node`).
 *
 * Priority Fallback Order (never relies on 403-blocked Mercado Livre API as primary):
 * 1. Buscapé (comparador público multi-página com foto/preço/loja)
 * 2. Zoom (comparador público multi-página com foto/preço/loja)
 * 3. KaBuM! (HTML público __NEXT_DATA__ multi-página com PIX, parcelas, frete e garantia)
 * 4. Americanas (busca pública VTEX Intelligent Search multi-página com foto/preço/parcelas/loja)
 * 5. Fast Shop (busca pública VTEX Intelligent Search multi-página com foto/preço/parcelas)
 * 6. Amazon Brasil (HTML público / JSON-LD — fallback honesto se HTTP 503/anti-bot)
 * 7. Magazine Luiza (HTML público __NEXT_DATA__/JSON-LD — fallback honesto se HTTP 403)
 * 8. Casas Bahia (HTML público __NEXT_DATA__/JSON-LD — fallback honesto se HTTP 403)
 * 9. Ponto (HTML público __NEXT_DATA__/JSON-LD — fallback honesto se HTTP 403)
 * 10. Carrefour (HTML público / JSON-LD — fallback honesto se HTTP 403)
 * 11. AliExpress Brasil (HTML público multi-página em BRL)
 * 12. Mercado Livre (HTML público primeiro, API MLB apenas fallback secundário)
 * 13. OLX (HTML público __NEXT_DATA__/JSON-LD)
 * 14. Shopee (API/HTML público)
 * 15. Facebook Marketplace (aviso honesto: exige login — abertura direta + Extensão Chrome)
 */

export type ScanMarketplaceId =
  | "Facebook Marketplace"
  | "Mercado Livre"
  | "Shopee"
  | "OLX"
  | "AliExpress"
  | "Lojas BR";

export type ScanListingCondition = "Novo" | "Seminovo" | "Usado" | "Recondicionado";

export interface ScannedRealListing {
  id: string;
  title: string;
  marketplace: ScanMarketplaceId;
  merchantName?: string;
  city: string;
  distanceKm: number;
  price: number;
  shippingCost?: number | null;
  freeShipping?: boolean;
  installmentsText?: string;
  warrantyOrInvoice?: boolean;
  condition?: ScanListingCondition;
  description: string;
  photoUrl?: string;
  originalUrl: string;
  sellerName?: string;
  sellerReputationText?: string;
  sellerAccountAgeDays: number;
  sellerCompletedSales: number;
  isExample: false;
  sourceLabel: string;
  radarAngleDeg: number;
  radarRadiusPct: number;
  postedLabel: string;
}

export interface SourceScanStatus {
  marketplace: ScanMarketplaceId;
  state: "live_ok" | "blocked_open_direct" | "manual_only";
  foundCount: number;
  rawScannedCount: number;
  pagesScanned: number;
  httpStatus?: number;
  errorDetail?: string;
  message: string;
}

export interface RetailerSourceStatus {
  sourceName: string;
  state: "live_ok" | "blocked_open_direct";
  foundCount: number;
  rawScannedCount: number;
  pagesScanned: number;
  httpStatus?: number;
  errorDetail?: string;
  searchUrl: string;
  message: string;
}

export interface RealScanResult {
  listings: ScannedRealListing[];
  statuses: SourceScanStatus[];
  retailerStatuses: RetailerSourceStatus[];
  summary: {
    query: string;
    city: string;
    totalScannedRaw: number;
    totalAfterDedupe: number;
    totalReturned: number;
    totalPagesScanned: number;
    sourcesWithResults: string[];
    cached: boolean;
    scannedAt: string;
  };
}

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const SCAN_CACHE_TTL_MS = 90_000;
const scanCache = new Map<string, { expiresAt: number; result: RealScanResult }>();

const ACCESSORY_KEYWORDS = [
  "capa ",
  "capas ",
  "capinha",
  "pelicula",
  "película",
  "peliculas",
  "películas",
  "case ",
  "bumper",
  "carregador",
  "carregamento",
  "estacao de carregamento",
  "estação de carregamento",
  "cabo ",
  "cabos ",
  "suporte ",
  "suportes ",
  "adesivo",
  "adesivos",
  "skin ",
  "placa de substituicao",
  "placa de substituição",
  "substituicao",
  "substituição",
  "pecas de reparo",
  "peças de reparo",
  "tampa ",
  "tampas ",
  "protetor ",
  "protetores ",
  "protetora",
  "filme ceramico",
  "filme de",
  "modulo display",
  "módulo display",
  "frontal tela",
  "tela display",
  "tela oled",
  "tela lcd",
  "ecra lcd",
  "ecrã lcd",
  "display lcd",
  "bateria compativel",
  "bateria compatível",
  "fonte compativel",
  "fonte compatível",
  "caixa vazia",
  "lente de vidro",
  "vidro temperado",
  "base carregadora",
  "berco ",
  "berço ",
  "doca ",
  "cooler ",
  "ventoinha",
  "bolsa de transporte",
  "mochila para",
  "mochila ",
  "controle sem fio",
  "controlador",
  "dualsense",
  "headset",
  "fone ",
  "thumbstick",
  "joystick",
  "volante ",
  "polegares",
  "analogico",
  "analógico",
  "silicone",
  "a prova de choque",
  "à prova de choque",
  "transparente",
  "adaptador",
  "carcaca",
  "carcaça",
  "para iphone",
  "para ps5",
  "para playstation",
  "para controle",
  "for apple",
  "for iphone",
  "for ps5",
  "jogo ",
  "midia fisica",
  "mídia física",
  "codigo na caixa",
  "código na caixa",
  "gift card",
  "cartao presente",
  "cartão presente",
  "assinatura",
  "watch dogs",
  "spider man",
  "spider-man",
  "god of war",
  "the last of us",
  "fc 25",
  "fc 26",
  "ea sports fc",
  "gta6",
  "gta 6",
  "leitor de disco",
  "tampa console",
  "faceplate",
  "playstation portal",
  "reprodutor remoto",
  "codigo digital",
  "código digital",
  "grand theft auto",
  "bundle de jogos",
  "cartao psn",
  "cartão psn",
];

const STOP_WORDS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "para",
  "pra",
  "com",
  "sem",
  "em",
  "no",
  "na",
  "barato",
  "barata",
  "usado",
  "usada",
  "novo",
  "nova",
  "seminovo",
  "revender",
  "revenda",
  "golpe",
  "ate",
  "até",
  "por",
]);

export function normalizeText(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeExternalHttpUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  const normalized = trimmed.startsWith("//")
    ? `https:${trimmed}`
    : trimmed.replace(/^http:\/\//i, "https://");
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function extractQueryTokens(query: string): string[] {
  const norm = normalizeText(query);
  const rawTokens = norm.split(/[^a-z0-9]+/).filter((t) => t.length > 0 && !STOP_WORDS.has(t));
  return Array.from(new Set(rawTokens));
}

export function userAskedForAccessory(query: string): boolean {
  const norm = ` ${normalizeText(query)} `;
  return ACCESSORY_KEYWORDS.some((kw) => norm.includes(normalizeText(kw).trim()));
}

export function isRelevantToQuery(title: string, query: string): boolean {
  const normTitle = ` ${normalizeText(title)} `;
  const normQuery = normalizeText(query).trim();
  if (!normQuery) return true;

  // Allow PS5 console bundles that include DualSense controller ("console ... controle sem fio dualsense")
  const isConsoleBundle =
    (normTitle.includes("console ") || normTitle.includes("playstation 5")) &&
    (normTitle.includes("825gb") ||
      normTitle.includes("1tb") ||
      normTitle.includes("2tb") ||
      normTitle.includes("slim") ||
      normTitle.includes("pro") ||
      normTitle.includes("edicao digital") ||
      normTitle.includes("midia fisica"));

  if (!userAskedForAccessory(query)) {
    for (const kw of ACCESSORY_KEYWORDS) {
      const cleanKw = normalizeText(kw);
      // Do not reject an actual PS5 console just because its title mentions "controle sem fio", "dualsense", "midia fisica", or a bundled game
      if (
        isConsoleBundle &&
        (cleanKw === "controle sem fio" ||
          cleanKw === "dualsense" ||
          cleanKw === "midia fisica" ||
          cleanKw === "jogo " ||
          cleanKw === "spider man" ||
          cleanKw === "spider-man" ||
          cleanKw === "god of war" ||
          cleanKw === "fc 25" ||
          cleanKw === "fc 26")
      ) {
        continue;
      }
      if (normTitle.includes(cleanKw)) {
        return false;
      }
    }
  }

  const isPs5Query =
    normQuery.includes("playstation 5") ||
    normQuery.includes("playstation5") ||
    /\bps5\b/.test(normQuery);
  if (isPs5Query) {
    const hasConsoleSignal =
      normTitle.includes("playstation 5") ||
      normTitle.includes("playstation5") ||
      /\bps5\b/.test(normTitle);
    if (!hasConsoleSignal) return false;
    // Reject non-console items like standalone games when not clearly a console
    if (
      !normTitle.includes("console") &&
      !normTitle.includes("825gb") &&
      !normTitle.includes("1tb") &&
      !normTitle.includes("2tb") &&
      !normTitle.includes("slim") &&
      !normTitle.includes("edicao digital") &&
      !normTitle.includes("pro") &&
      !normTitle.includes("sony")
    ) {
      return false;
    }
    return true;
  }

  const tokens = extractQueryTokens(query);
  if (tokens.length === 0) return true;

  let matched = 0;
  for (const tok of tokens) {
    if (/^\d+$/.test(tok)) {
      const numRe = new RegExp(`(^|[^0-9])${tok}([^0-9]|$)`);
      if (numRe.test(normTitle)) matched += 1;
    } else if (normTitle.includes(tok)) {
      matched += 1;
    }
  }

  if (tokens.length <= 2) {
    return matched === tokens.length;
  }

  const firstTwoOk = tokens.slice(0, 2).every((tok) => {
    if (/^\d+$/.test(tok)) {
      return new RegExp(`(^|[^0-9])${tok}([^0-9]|$)`).test(normTitle);
    }
    return normTitle.includes(tok);
  });
  return firstTwoOk && matched / tokens.length >= 0.6;
}

export function inferConditionFromTitle(
  title: string,
  rawCond?: string,
): ScanListingCondition | undefined {
  if (rawCond === "new") return "Novo";
  if (rawCond === "used") return "Usado";
  if (rawCond === "refurbished" || rawCond === "openbox") return "Recondicionado";
  const norm = normalizeText(title);
  if (/\b(recondicionado|reembalado|refurbished|vitrine|openbox|open box|trocafy)\b/.test(norm)) {
    return norm.includes("usado") ? "Usado" : "Recondicionado";
  }
  if (/\b(seminovo|semi-novo|semi novo)\b/.test(norm)) return "Seminovo";
  if (/\b(usado|usada|segunda mao|trocafone)\b/.test(norm)) return "Usado";
  if (/\b(novo|nova|lacrado|lacrada)\b/.test(norm)) return "Novo";
  return undefined;
}

export function parseBrlPriceString(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, "").trim();
  if (!cleaned) return 0;
  if (cleaned.includes(",")) {
    const val = Number(cleaned.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(val) ? Math.round(val) : 0;
  }
  const parts = cleaned.split(".");
  if (parts.length > 1 && parts[parts.length - 1].length === 3) {
    const val = Number(cleaned.replace(/\./g, ""));
    return Number.isFinite(val) ? Math.round(val) : 0;
  }
  const val = Number(cleaned);
  return Number.isFinite(val) ? Math.round(val) : 0;
}

function canonicalizeListingUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const trackingPrefixes = [
      "utm_",
      "fbclid",
      "gclid",
      "mc_",
      "spm",
      "algo_",
      "pdp_",
      "curpage",
      "_lc",
      "experiencevariant",
      "searchterm",
    ];
    for (const key of Array.from(parsed.searchParams.keys())) {
      const low = key.toLowerCase();
      if (trackingPrefixes.some((p) => low.startsWith(p))) {
        parsed.searchParams.delete(key);
      }
    }
    parsed.hash = "";
    const pathname = parsed.pathname.replace(/\/+$/, "");
    const qs = parsed.searchParams.toString();
    return `${parsed.origin.toLowerCase()}${pathname.toLowerCase()}${qs ? `?${qs.toLowerCase()}` : ""}`;
  } catch {
    return rawUrl.split("#")[0].replace(/\/+$/, "").toLowerCase();
  }
}

export function deduplicateScannedListings(items: ScannedRealListing[]): ScannedRealListing[] {
  const seenUrl = new Set<string>();
  const seenSignature = new Set<string>();
  const out: ScannedRealListing[] = [];

  for (const item of items) {
    if (!item.title || !Number.isFinite(item.price) || item.price <= 0) continue;
    const normUrl = item.originalUrl ? canonicalizeListingUrl(item.originalUrl) : "";
    const normTitle = normalizeText(item.title)
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .slice(0, 60);
    const merchantKey = normalizeText(item.merchantName || item.marketplace);
    const sig = `${merchantKey}|${normTitle}|${Math.round(item.price)}`;

    if ((normUrl && seenUrl.has(normUrl)) || seenSignature.has(sig)) {
      continue;
    }
    if (normUrl) seenUrl.add(normUrl);
    seenSignature.add(sig);
    out.push(item);
  }
  return out;
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 5500,
): Promise<{ status: number; ok: boolean; text: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
        ...headers,
      },
    });
    const text = await res.text();
    return { status: res.status, ok: res.ok, text };
  } finally {
    clearTimeout(timer);
  }
}

function getUfSlug(city: string): string {
  const m = city.match(/\b([A-Z]{2})\b/);
  return (m ? m[1] : "sp").toLowerCase();
}

function slugifyQuery(query: string): string {
  return normalizeText(query)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function upgradeMlPhoto(raw?: string): string | undefined {
  const safe = sanitizeExternalHttpUrl(raw);
  if (!safe) return undefined;
  return safe.replace(/-I\.(jpg|jpeg|webp)$/i, "-O.$1");
}

function upgradeZstPhoto(raw?: string): string | undefined {
  const safe = sanitizeExternalHttpUrl(raw);
  if (!safe) return undefined;
  if (/^https:\/\/(image|i)\.zst\.com\.br\//i.test(safe)) {
    return `/api/radar/image-proxy?url=${encodeURIComponent(safe)}`;
  }
  return safe;
}

function mapMerchantToMarketplace(merchant?: string): ScanMarketplaceId {
  const norm = normalizeText(merchant || "");
  if (norm.includes("mercado livre") || norm.includes("mercadolivre")) return "Mercado Livre";
  if (norm.includes("shopee")) return "Shopee";
  if (norm.includes("olx")) return "OLX";
  if (norm.includes("aliexpress")) return "AliExpress";
  return "Lojas BR";
}

function isMajorBrazilianRetailer(name?: string): boolean {
  if (!name) return false;
  return /(amazon|magazine luiza|magalu|kabum|casas bahia|mercado livre|fast shop|carrefour|americanas|webcontinental|extra|ponto|girafa|kalunga|pichau|trocafone)/i.test(
    name,
  );
}

// ---------------------------------------------------------------------------
// GENERIC JSON-LD Product / ItemList EXTRACTOR (used across BR retailers)
// ---------------------------------------------------------------------------
export interface GenericExtractedProduct {
  title: string;
  price: number;
  photoUrl?: string;
  originalUrl: string;
  merchant?: string;
  condition?: ScanListingCondition;
  installmentsText?: string;
  freeShipping?: boolean;
  warrantyOrInvoice?: boolean;
}

export function extractJsonLdProducts(
  html: string,
  baseDomain: string,
  defaultMerchant: string,
): GenericExtractedProduct[] {
  const out: GenericExtractedProduct[] = [];
  const matches = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );

  for (const m of matches) {
    const raw = m[1]?.trim();
    if (!raw) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      continue;
    }

    const stack: unknown[] = [parsed];
    let guard = 0;
    while (stack.length > 0 && guard < 1500) {
      guard += 1;
      const cur = stack.pop();
      if (!cur || typeof cur !== "object") continue;
      if (Array.isArray(cur)) {
        for (const el of cur) stack.push(el);
        continue;
      }
      const obj = cur as Record<string, unknown>;
      const typeVal = String(obj["@type"] || "").toLowerCase();

      if (typeVal === "product" || (typeof obj.name === "string" && obj.offers)) {
        const title = decodeHtmlEntities(String(obj.name || ""));
        const offersRaw = Array.isArray(obj.offers) ? obj.offers[0] : obj.offers;
        const offer =
          offersRaw && typeof offersRaw === "object"
            ? (offersRaw as Record<string, unknown>)
            : null;
        const priceNum = Number(
          offer?.lowPrice ?? offer?.price ?? offer?.highPrice ?? 0,
        );
        const price =
          Number.isFinite(priceNum) && priceNum > 0
            ? Math.round(priceNum)
            : parseBrlPriceString(String(offer?.price || ""));
        const urlRaw = String(offer?.url || obj.url || "");
        const resolvedUrl = urlRaw.startsWith("http")
          ? urlRaw
          : urlRaw
            ? `${baseDomain}${urlRaw.startsWith("/") ? "" : "/"}${urlRaw}`
            : "";
        const safeUrl = sanitizeExternalHttpUrl(resolvedUrl);
        const imgRaw = Array.isArray(obj.image) ? String(obj.image[0] || "") : String(obj.image || "");
        const safeImg = sanitizeExternalHttpUrl(imgRaw);
        const condRaw = String(offer?.itemCondition || "").toLowerCase();
        const condHint = condRaw.includes("used")
          ? "used"
          : condRaw.includes("refurbished")
            ? "refurbished"
            : condRaw.includes("new")
              ? "new"
              : undefined;

        if (title && price > 0 && safeUrl) {
          out.push({
            title,
            price,
            photoUrl: safeImg,
            originalUrl: safeUrl,
            merchant: defaultMerchant,
            condition: inferConditionFromTitle(title, condHint),
            warrantyOrInvoice: condHint === "new",
          });
        }
      }

      for (const v of Object.values(obj)) {
        if (v && typeof v === "object") stack.push(v);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1 & 2. BUSCAPÉ + ZOOM (Comparadores públicos BR multi-página — HTTP 200 real)
// ---------------------------------------------------------------------------
export interface BuscapeParsedCard {
  title: string;
  price: number;
  merchant?: string;
  storeCountText?: string;
  ratingText?: string;
  installmentsText?: string;
  photoUrl?: string;
  originalUrl: string;
  condition?: ScanListingCondition;
}

export function parseBuscapeSearchHtml(
  html: string,
  baseDomain = "https://www.buscape.com.br",
): BuscapeParsedCard[] {
  const blocks = html.split('data-testid="product-card"').slice(1);
  const out: BuscapeParsedCard[] = [];

  for (const b of blocks) {
    const chunk = b.slice(0, 5200);
    const hrefRaw = chunk.match(/href="([^"]+)"/)?.[1];
    const imgRaw = chunk.match(/<img[^>]+src="(https?:\/\/[^"]+)"/)?.[1];
    const nameRaw = chunk.match(/data-testid="product-card::name"[^>]*>([\s\S]*?)<\/h\d>/)?.[1];
    const priceRaw = chunk.match(
      /data-testid="product-card::price"[^>]*>[\s\S]*?R\$\s*([\d.,]+)/,
    )?.[1];
    const instRaw = chunk.match(
      /data-testid="product-card::installment"[^>]*>([\s\S]*?)<\/p>/,
    )?.[1];
    const merchantRaw = chunk.match(
      /BestOfferMerchant[^>]*>[\s\S]*?<span>([^<]+)<\/span>/,
    )?.[1];
    const storesRaw = chunk.match(
      /data-area="store-count"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/,
    )?.[1];
    const ratingRaw = chunk.match(/aria-label="(Avaliação [^"]+)"/)?.[1];

    const title = nameRaw ? decodeHtmlEntities(nameRaw.replace(/<[^>]+>/g, "")) : "";
    const price = priceRaw ? parseBrlPriceString(priceRaw) : 0;
    if (!title || price <= 0 || !hrefRaw) continue;

    const cleanHref = decodeHtmlEntities(hrefRaw);
    const rawUrl = cleanHref.startsWith("http")
      ? cleanHref
      : `${baseDomain}${cleanHref.startsWith("/") ? "" : "/"}${cleanHref}`;
    const originalUrl = sanitizeExternalHttpUrl(rawUrl);
    if (!originalUrl) continue;

    const installmentsText = instRaw
      ? decodeHtmlEntities(instRaw.replace(/<[^>]+>/g, "")).replace(/^ou\s+/i, "").trim()
      : undefined;

    out.push({
      title,
      price,
      merchant: merchantRaw
        ? decodeHtmlEntities(merchantRaw).replace(/^Via\s+/i, "").trim()
        : undefined,
      storeCountText: storesRaw ? decodeHtmlEntities(storesRaw) : undefined,
      ratingText: ratingRaw ? decodeHtmlEntities(ratingRaw) : undefined,
      installmentsText: installmentsText && installmentsText.length <= 60 ? installmentsText : undefined,
      photoUrl: upgradeZstPhoto(imgRaw),
      originalUrl,
      condition: inferConditionFromTitle(title),
    });
  }
  return out;
}

async function scanMosaicoComparator(params: {
  sourceName: "Buscapé" | "Zoom";
  baseDomain: "https://www.buscape.com.br" | "https://www.zoom.com.br";
  query: string;
  city: string;
  maxPages: number;
}): Promise<{ listings: ScannedRealListing[]; status: RetailerSourceStatus }> {
  const pageCount = Math.min(Math.max(1, params.maxPages), 4);
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);
  const searchUrl = `${params.baseDomain}/search?q=${encodeURIComponent(params.query)}`;

  let rawScannedCount = 0;
  let pagesScanned = 0;
  let lastHttpStatus: number | undefined;
  const collected: ScannedRealListing[] = [];

  const pageResults = await Promise.all(
    pages.map(async (pageNum) => {
      const url = `${searchUrl}&page=${pageNum}`;
      try {
        const res = await fetchWithTimeout(url, { Accept: "text/html" }, 5500);
        return {
          pageNum,
          status: res.status,
          cards: res.ok ? parseBuscapeSearchHtml(res.text, params.baseDomain) : [],
        };
      } catch {
        return { pageNum, status: 0, cards: [] as BuscapeParsedCard[] };
      }
    }),
  );

  for (const pr of pageResults) {
    if (pr.cards.length > 0 || pr.pageNum === 1) {
      pagesScanned += 1;
    }
    if (pr.status) lastHttpStatus = pr.status;
    rawScannedCount += pr.cards.length;

    pr.cards.forEach((card, idx) => {
      if (!isRelevantToQuery(card.title, params.query)) return;

      const condition = card.condition || "Novo";
      const mappedMarketplace = mapMerchantToMarketplace(card.merchant);
      const isTrusted = isMajorBrazilianRetailer(card.merchant);

      collected.push({
        id: `${params.sourceName.toLowerCase().slice(0, 3)}-p${pr.pageNum}-${idx}-${card.price}-${normalizeText(card.title).slice(0, 12).replace(/\W/g, "")}`,
        title: card.title,
        marketplace: mappedMarketplace,
        merchantName: card.merchant || params.sourceName,
        city: params.city,
        distanceKm: isTrusted ? 10 + ((idx * 5) % 24) : 22 + ((idx * 9) % 48),
        price: card.price,
        shippingCost: null,
        freeShipping: false,
        installmentsText: card.installmentsText,
        warrantyOrInvoice: condition === "Novo" && isTrusted,
        condition,
        description: [
          card.merchant
            ? `Oferta real via ${card.merchant} (${params.sourceName})`
            : `Oferta real em lojas brasileiras (${params.sourceName})`,
          `Condição: ${condition}`,
          card.installmentsText ? `Parcelas: ${card.installmentsText}` : null,
          card.storeCountText ? card.storeCountText : null,
          card.ratingText ? card.ratingText : null,
        ]
          .filter(Boolean)
          .join(" · "),
        photoUrl: card.photoUrl,
        originalUrl: card.originalUrl,
        sellerName: card.merchant || `Loja verificada (${params.sourceName})`,
        sellerReputationText: isTrusted
          ? `Loja oficial (${card.merchant})`
          : card.ratingText || `Comparador ${params.sourceName}`,
        sellerAccountAgeDays: isTrusted ? 1200 : 540,
        sellerCompletedSales: isTrusted ? 500 : 40,
        isExample: false,
        sourceLabel: card.merchant
          ? `Anúncio real · ${card.merchant} (${params.sourceName})`
          : `Anúncio real · ${params.sourceName}`,
        radarAngleDeg: ((pr.pageNum * 47 + idx * 23 + (params.sourceName === "Zoom" ? 135 : 12)) % 360),
        radarRadiusPct: 20 + ((idx * 13) % 60),
        postedLabel: "Ao vivo agora",
      });
    });
  }

  return {
    listings: collected,
    status: {
      sourceName: params.sourceName,
      state: collected.length > 0 ? "live_ok" : "blocked_open_direct",
      foundCount: collected.length,
      rawScannedCount,
      pagesScanned: Math.max(1, pagesScanned),
      httpStatus: lastHttpStatus,
      searchUrl,
      errorDetail:
        collected.length === 0
          ? `${params.sourceName} retornou HTTP ${lastHttpStatus || "sem resposta"} sem ofertas compatíveis.`
          : undefined,
      message:
        collected.length > 0
          ? `${collected.length} oferta(s) real(is) varrida(s) em ${Math.max(1, pagesScanned)} pág.`
          : `Sem ofertas compatíveis no ${params.sourceName} nesta tentativa.`,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. KABUM! (HTML público __NEXT_DATA__ multi-página — HTTP 200 real)
// ---------------------------------------------------------------------------
export interface KabumRawProduct {
  code?: number;
  name?: string;
  friendlyName?: string;
  sellerName?: string;
  image?: string;
  thumbnail?: string;
  photos?: { g?: string[]; m?: string[] };
  price?: number;
  priceWithDiscount?: number;
  maxInstallment?: string;
  rating?: number;
  ratingCount?: number;
  available?: boolean;
  warranty?: string;
  flags?: {
    isMarketplace?: boolean;
    isOpenbox?: boolean;
    isFreeShipping?: boolean;
  };
}

export function parseKabumNextDataHtml(html: string): {
  products: KabumRawProduct[];
  totalPages: number;
} {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m?.[1]) return { products: [], totalPages: 0 };
  try {
    const parsed = JSON.parse(m[1]) as {
      props?: {
        pageProps?: {
          data?: {
            catalogServer?: {
              data?: KabumRawProduct[];
              meta?: { totalPagesCount?: number };
            };
          };
        };
      };
    };
    const cs = parsed?.props?.pageProps?.data?.catalogServer;
    const products = Array.isArray(cs?.data) ? cs.data : [];
    const totalPages = Number(cs?.meta?.totalPagesCount || 1);
    return { products, totalPages };
  } catch {
    return { products: [], totalPages: 0 };
  }
}

async function scanKabum(params: {
  query: string;
  city: string;
  maxPages: number;
}): Promise<{ listings: ScannedRealListing[]; status: RetailerSourceStatus }> {
  const slug = slugifyQuery(params.query) || "oferta";
  const baseUrl = `https://www.kabum.com.br/busca/${encodeURIComponent(slug)}`;
  const maxP = Math.min(Math.max(1, params.maxPages), 3);

  let rawScannedCount = 0;
  let pagesScanned = 0;
  let lastHttpStatus: number | undefined;
  const collected: ScannedRealListing[] = [];

  async function fetchKabumPage(pageNum: number) {
    const url =
      pageNum === 1
        ? baseUrl
        : `${baseUrl}?page_number=${pageNum}&page_size=40&facet_filters=&sort=most_searched`;
    try {
      const res = await fetchWithTimeout(url, { Accept: "text/html" }, 5500);
      if (!res.ok) return { pageNum, status: res.status, products: [] as KabumRawProduct[], totalPages: 1 };
      const parsed = parseKabumNextDataHtml(res.text);
      return { pageNum, status: res.status, ...parsed };
    } catch {
      return { pageNum, status: 0, products: [] as KabumRawProduct[], totalPages: 1 };
    }
  }

  const p1 = await fetchKabumPage(1);
  pagesScanned = 1;
  if (p1.status) lastHttpStatus = p1.status;

  const allPages = [p1];
  const extraCount = Math.min(maxP, Math.max(1, p1.totalPages)) - 1;
  if (p1.products.length > 0 && extraCount > 0) {
    const rest = await Promise.all(
      Array.from({ length: extraCount }, (_, i) => fetchKabumPage(i + 2)),
    );
    for (const r of rest) {
      pagesScanned += 1;
      if (r.status) lastHttpStatus = r.status;
      allPages.push(r);
    }
  }

  for (const pr of allPages) {
    rawScannedCount += pr.products.length;
    pr.products.forEach((item, idx) => {
      if (item.available === false) return;
      const title = decodeHtmlEntities(String(item.name || ""));
      const bestPrice =
        typeof item.priceWithDiscount === "number" && item.priceWithDiscount > 0
          ? item.priceWithDiscount
          : typeof item.price === "number" && item.price > 0
            ? item.price
            : 0;
      const price = Math.round(bestPrice);
      if (!title || price <= 0 || !item.code) return;
      if (!isRelevantToQuery(title, params.query)) return;

      const rawPhoto = item.photos?.g?.[0] || item.image || item.photos?.m?.[0] || item.thumbnail;
      const photoUrl = sanitizeExternalHttpUrl(rawPhoto);
      const originalUrl = `https://www.kabum.com.br/produto/${item.code}/${encodeURIComponent(
        item.friendlyName || slug,
      )}`;
      const sellerName = item.sellerName?.trim() || "KaBuM!";
      const isOpenbox = Boolean(item.flags?.isOpenbox);
      const condition =
        inferConditionFromTitle(title, isOpenbox ? "openbox" : undefined) || "Novo";
      const freeShip = Boolean(item.flags?.isFreeShipping);
      const instText = item.maxInstallment?.trim() || undefined;
      const hasWarranty = Boolean(item.warranty) || condition === "Novo";

      collected.push({
        id: `kabum-${item.code}`,
        title,
        marketplace: "Lojas BR",
        merchantName: sellerName === "KaBuM!" ? "KaBuM!" : `KaBuM! (${sellerName})`,
        city: params.city,
        distanceKm: 14 + ((idx * 7) % 28),
        price,
        shippingCost: freeShip ? 0 : null,
        freeShipping: freeShip,
        installmentsText: instText,
        warrantyOrInvoice: hasWarranty,
        condition,
        description: [
          `Oferta real lida direto do KaBuM! (vendedor: ${sellerName})`,
          `Condição: ${condition}`,
          instText ? `Parcelas: ${instText}` : null,
          freeShip ? "Frete grátis divulgado" : null,
          item.rating && item.ratingCount
            ? `Avaliação ${item.rating}/5 (${item.ratingCount})`
            : null,
        ]
          .filter(Boolean)
          .join(" · "),
        photoUrl,
        originalUrl,
        sellerName,
        sellerReputationText:
          sellerName === "KaBuM!" ? "Vendido e entregue por KaBuM!" : `Marketplace KaBuM! · ${sellerName}`,
        sellerAccountAgeDays: sellerName === "KaBuM!" ? 1800 : 720,
        sellerCompletedSales: sellerName === "KaBuM!" ? 1000 : 120,
        isExample: false,
        sourceLabel: `Anúncio real · KaBuM! (${sellerName})`,
        radarAngleDeg: ((pr.pageNum * 61 + idx * 29 + 44) % 360),
        radarRadiusPct: 24 + ((idx * 11) % 58),
        postedLabel: "Ao vivo agora",
      });
    });
  }

  return {
    listings: collected,
    status: {
      sourceName: "KaBuM!",
      state: collected.length > 0 ? "live_ok" : "blocked_open_direct",
      foundCount: collected.length,
      rawScannedCount,
      pagesScanned,
      httpStatus: lastHttpStatus,
      searchUrl: baseUrl,
      errorDetail:
        collected.length === 0
          ? lastHttpStatus && lastHttpStatus >= 400
            ? `KaBuM! retornou HTTP ${lastHttpStatus}.`
            : rawScannedCount > 0
              ? `${rawScannedCount} itens lidos, mas nenhum era o produto principal.`
              : "KaBuM! sem resposta pública nesta tentativa."
          : undefined,
      message:
        collected.length > 0
          ? `${collected.length} oferta(s) real(is) em ${pagesScanned} pág. (PIX, parcelas e garantia).`
          : `Sem ofertas compatíveis no KaBuM! (HTTP ${lastHttpStatus || "timeout"}).`,
    },
  };
}

// ---------------------------------------------------------------------------
// 4 & 5. AMERICANAS + FAST SHOP (VTEX Intelligent Search API pública — HTTP 200)
// ---------------------------------------------------------------------------
export interface VtexIsProduct {
  productId?: string;
  productName?: string;
  link?: string;
  linkText?: string;
  priceRange?: {
    sellingPrice?: { lowPrice?: number; highPrice?: number };
  };
  items?: Array<{
    images?: Array<{ imageUrl?: string }>;
    sellers?: Array<{
      sellerName?: string;
      commertialOffer?: {
        Price?: number;
        spotPrice?: number;
        AvailableQuantity?: number;
        Installments?: Array<{
          NumberOfInstallments?: number;
          Value?: number;
          InterestRate?: number;
        }>;
      };
    }>;
  }>;
}

export function parseVtexIntelligentSearchProducts(
  data: { products?: VtexIsProduct[] },
  storeName: string,
  baseDomain: string,
): GenericExtractedProduct[] {
  const products = Array.isArray(data?.products) ? data.products : [];
  const out: GenericExtractedProduct[] = [];

  for (const p of products) {
    const title = decodeHtmlEntities(String(p.productName || ""));
    if (!title) continue;

    let bestPrice = 0;
    let sellerName = storeName;
    let installmentsText: string | undefined;
    let photoUrl: string | undefined;

    for (const sku of p.items || []) {
      if (!photoUrl && sku.images?.[0]?.imageUrl) {
        photoUrl = sanitizeExternalHttpUrl(sku.images[0].imageUrl);
      }
      for (const seller of sku.sellers || []) {
        const offer = seller.commertialOffer;
        if (!offer) continue;
        const candidate =
          typeof offer.spotPrice === "number" && offer.spotPrice > 0
            ? offer.spotPrice
            : typeof offer.Price === "number" && offer.Price > 0
              ? offer.Price
              : 0;
        if (candidate > 0 && (bestPrice === 0 || candidate < bestPrice)) {
          bestPrice = candidate;
          sellerName = seller.sellerName?.trim() || storeName;
          const zeroRate = (offer.Installments || [])
            .filter(
              (ins) =>
                typeof ins.NumberOfInstallments === "number" &&
                ins.NumberOfInstallments > 1 &&
                ins.InterestRate === 0 &&
                typeof ins.Value === "number" &&
                ins.Value > 0,
            )
            .sort((a, b) => (b.NumberOfInstallments || 0) - (a.NumberOfInstallments || 0))[0];
          if (zeroRate) {
            installmentsText = `${zeroRate.NumberOfInstallments}x R$ ${Math.round(
              zeroRate.Value || 0,
            )} sem juros`;
          }
        }
      }
    }

    if (bestPrice <= 0) {
      const rangeLow = p.priceRange?.sellingPrice?.lowPrice;
      if (typeof rangeLow === "number" && rangeLow > 0) {
        bestPrice = rangeLow;
      }
    }

    const price = Math.round(bestPrice);
    if (price <= 0) continue;

    const rawLink = p.linkText
      ? `${baseDomain}/${p.linkText}/p`
      : p.link
        ? p.link.startsWith("http")
          ? p.link
          : `${baseDomain}${p.link.startsWith("/") ? "" : "/"}${p.link}`
        : "";
    const originalUrl = sanitizeExternalHttpUrl(rawLink);
    if (!originalUrl) continue;

    const condition = inferConditionFromTitle(title) || "Novo";

    out.push({
      title,
      price,
      photoUrl,
      originalUrl,
      merchant: sellerName === storeName ? storeName : `${storeName} (${sellerName})`,
      condition,
      installmentsText,
      warrantyOrInvoice: condition === "Novo",
    });
  }

  return out;
}

async function scanVtexIntelligentSearchStore(params: {
  storeName: "Americanas" | "Fast Shop";
  baseDomain: "https://www.americanas.com.br" | "https://site.fastshop.com.br";
  publicSearchUrl: string;
  query: string;
  city: string;
  maxPages: number;
}): Promise<{ listings: ScannedRealListing[]; status: RetailerSourceStatus }> {
  const pageCount = Math.min(Math.max(1, params.maxPages), 3);
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);

  let rawScannedCount = 0;
  let pagesScanned = 0;
  let lastHttpStatus: number | undefined;
  const collected: ScannedRealListing[] = [];

  const pageResults = await Promise.all(
    pages.map(async (pageNum) => {
      const url = `${params.baseDomain}/api/io/_v/api/intelligent-search/product_search/?query=${encodeURIComponent(
        params.query,
      )}&count=24&page=${pageNum}&allowRedirect=false`;
      try {
        const res = await fetchWithTimeout(url, { Accept: "application/json" }, 5500);
        if (!res.ok) return { pageNum, status: res.status, items: [] as GenericExtractedProduct[] };
        const json = JSON.parse(res.text) as { products?: VtexIsProduct[] };
        return {
          pageNum,
          status: res.status,
          items: parseVtexIntelligentSearchProducts(json, params.storeName, params.baseDomain),
        };
      } catch {
        return { pageNum, status: 0, items: [] as GenericExtractedProduct[] };
      }
    }),
  );

  for (const pr of pageResults) {
    if (pr.items.length > 0 || pr.pageNum === 1) pagesScanned += 1;
    if (pr.status) lastHttpStatus = pr.status;
    rawScannedCount += pr.items.length;

    pr.items.forEach((item, idx) => {
      if (!isRelevantToQuery(item.title, params.query)) return;
      const condition = item.condition || "Novo";

      collected.push({
        id: `${params.storeName.toLowerCase().replace(/\s+/g, "")}-p${pr.pageNum}-${idx}-${item.price}`,
        title: item.title,
        marketplace: "Lojas BR",
        merchantName: item.merchant || params.storeName,
        city: params.city,
        distanceKm: 16 + ((idx * 7) % 30),
        price: item.price,
        shippingCost: null,
        freeShipping: false,
        installmentsText: item.installmentsText,
        warrantyOrInvoice: condition === "Novo",
        condition,
        description: [
          `Oferta real lida da busca pública ${item.merchant || params.storeName}`,
          `Condição: ${condition}`,
          item.installmentsText ? `Parcelas: ${item.installmentsText}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        photoUrl: item.photoUrl,
        originalUrl: item.originalUrl,
        sellerName: item.merchant || params.storeName,
        sellerReputationText: `Loja oficial (${item.merchant || params.storeName})`,
        sellerAccountAgeDays: 1400,
        sellerCompletedSales: 600,
        isExample: false,
        sourceLabel: `Anúncio real · ${item.merchant || params.storeName}`,
        radarAngleDeg: ((pr.pageNum * 73 + idx * 31 + (params.storeName === "Fast Shop" ? 210 : 95)) % 360),
        radarRadiusPct: 26 + ((idx * 13) % 58),
        postedLabel: "Ao vivo agora",
      });
    });
  }

  return {
    listings: collected,
    status: {
      sourceName: params.storeName,
      state: collected.length > 0 ? "live_ok" : "blocked_open_direct",
      foundCount: collected.length,
      rawScannedCount,
      pagesScanned: Math.max(1, pagesScanned),
      httpStatus: lastHttpStatus,
      searchUrl: params.publicSearchUrl,
      errorDetail:
        collected.length === 0
          ? lastHttpStatus && lastHttpStatus >= 400
            ? `${params.storeName} retornou HTTP ${lastHttpStatus}.`
            : rawScannedCount > 0
              ? `${rawScannedCount} itens varridos, mas eram apenas acessórios/sem estoque.`
              : `${params.storeName} sem itens públicos compatíveis.`
          : undefined,
      message:
        collected.length > 0
          ? `${collected.length} oferta(s) real(is) em ${Math.max(1, pagesScanned)} pág.`
          : rawScannedCount > 0
            ? `${rawScannedCount} itens lidos (apenas acessórios/indisponíveis).`
            : `Sem ofertas compatíveis (${lastHttpStatus ? `HTTP ${lastHttpStatus}` : "timeout"}).`,
    },
  };
}

// ---------------------------------------------------------------------------
// 6. AMAZON BRASIL (HTML público s-search-result + diagnóstico honesto HTTP 503)
// ---------------------------------------------------------------------------
export function parseAmazonBrSearchHtml(html: string): GenericExtractedProduct[] {
  const blocks = html.split('data-component-type="s-search-result"').slice(1);
  const out: GenericExtractedProduct[] = [];

  for (const b of blocks) {
    const chunk = b.slice(0, 5500);
    const asin = chunk.match(/data-asin="([A-Z0-9]{10})"/)?.[1];
    const titleRaw =
      chunk.match(/<h2[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/)?.[1] ||
      chunk.match(/alt="([^"]{10,})"/)?.[1];
    const wholeRaw = chunk.match(/class="a-price-whole">([\d.,]+)</)?.[1];
    const imgRaw = chunk.match(/class="s-image"[^>]+src="(https?:\/\/[^"]+)"/)?.[1];
    const hrefRaw = chunk.match(/href="(\/[^"]*\/dp\/[A-Z0-9]{10}[^"]*)"/)?.[1];
    const freeShip = /frete gr[aá]tis/i.test(chunk);

    const title = titleRaw ? decodeHtmlEntities(titleRaw.replace(/<[^>]+>/g, "")) : "";
    const price = wholeRaw ? parseBrlPriceString(wholeRaw) : 0;
    const rawUrl = hrefRaw
      ? `https://www.amazon.com.br${decodeHtmlEntities(hrefRaw)}`
      : asin
        ? `https://www.amazon.com.br/dp/${asin}`
        : "";
    const originalUrl = sanitizeExternalHttpUrl(rawUrl);

    if (!title || price <= 0 || !originalUrl) continue;
    out.push({
      title,
      price,
      photoUrl: sanitizeExternalHttpUrl(imgRaw),
      originalUrl,
      merchant: "Amazon Brasil",
      condition: inferConditionFromTitle(title) || "Novo",
      freeShipping: freeShip,
      warrantyOrInvoice: true,
    });
  }
  return out;
}

async function scanAmazonBr(params: {
  query: string;
  city: string;
}): Promise<{ listings: ScannedRealListing[]; status: RetailerSourceStatus }> {
  const searchUrl = `https://www.amazon.com.br/s?k=${encodeURIComponent(params.query)}`;
  try {
    const res = await fetchWithTimeout(
      searchUrl,
      {
        Accept: "text/html,application/xhtml+xml",
        "Upgrade-Insecure-Requests": "1",
      },
      3500,
    );
    if (!res.ok) {
      const detail = `Amazon BR retornou HTTP ${res.status} (proteção anti-bot no servidor; ofertas Amazon seguem cobertas via Buscapé/Zoom).`;
      return {
        listings: [],
        status: {
          sourceName: "Amazon Brasil",
          state: "blocked_open_direct",
          foundCount: 0,
          rawScannedCount: 0,
          pagesScanned: 1,
          httpStatus: res.status,
          searchUrl,
          errorDetail: detail,
          message: `HTTP ${res.status} na leitura direta (ofertas Amazon cobertas via Buscapé/Zoom).`,
        },
      };
    }

    const parsed = parseAmazonBrSearchHtml(res.text);
    const collected: ScannedRealListing[] = [];
    parsed.forEach((item, idx) => {
      if (!isRelevantToQuery(item.title, params.query)) return;
      collected.push({
        id: `amz-real-${idx}-${item.price}`,
        title: item.title,
        marketplace: "Lojas BR",
        merchantName: "Amazon Brasil",
        city: params.city,
        distanceKm: 12 + ((idx * 5) % 24),
        price: item.price,
        shippingCost: item.freeShipping ? 0 : null,
        freeShipping: Boolean(item.freeShipping),
        warrantyOrInvoice: true,
        condition: item.condition || "Novo",
        description: `Oferta real lida da Amazon Brasil${item.freeShipping ? " · Frete grátis" : ""}.`,
        photoUrl: item.photoUrl,
        originalUrl: item.originalUrl,
        sellerName: "Amazon Brasil",
        sellerReputationText: "Loja oficial (Amazon Brasil)",
        sellerAccountAgeDays: 2000,
        sellerCompletedSales: 2000,
        isExample: false,
        sourceLabel: "Anúncio real · Amazon Brasil",
        radarAngleDeg: (idx * 37 + 160) % 360,
        radarRadiusPct: 22 + ((idx * 13) % 58),
        postedLabel: "Ao vivo agora",
      });
    });

    return {
      listings: collected,
      status: {
        sourceName: "Amazon Brasil",
        state: collected.length > 0 ? "live_ok" : "blocked_open_direct",
        foundCount: collected.length,
        rawScannedCount: parsed.length,
        pagesScanned: 1,
        httpStatus: res.status,
        searchUrl,
        errorDetail:
          collected.length === 0
            ? "Amazon BR respondeu página de verificação anti-bot sem lista pública."
            : undefined,
        message:
          collected.length > 0
            ? `${collected.length} oferta(s) real(is) lida(s) direto da Amazon Brasil.`
            : "Verificação anti-bot ativa — ofertas Amazon cobertas via Buscapé/Zoom ou busca direta.",
      },
    };
  } catch (err) {
    return {
      listings: [],
      status: {
        sourceName: "Amazon Brasil",
        state: "blocked_open_direct",
        foundCount: 0,
        rawScannedCount: 0,
        pagesScanned: 1,
        searchUrl,
        errorDetail: err instanceof Error ? err.message : "Timeout ao acessar Amazon BR.",
        message: "Timeout na leitura direta da Amazon BR (abra busca direta ou veja ofertas via Buscapé/Zoom).",
      },
    };
  }
}

// ---------------------------------------------------------------------------
// 7-10. MAGAZINE LUIZA, CASAS BAHIA, PONTO, CARREFOUR (HTML/JSON-LD com diagnóstico real)
// ---------------------------------------------------------------------------
async function scanBrazilianHtmlRetailer(params: {
  sourceName: "Magazine Luiza" | "Casas Bahia" | "Ponto" | "Carrefour";
  baseDomain: string;
  searchUrl: string;
  query: string;
  city: string;
}): Promise<{ listings: ScannedRealListing[]; status: RetailerSourceStatus }> {
  try {
    const res = await fetchWithTimeout(params.searchUrl, { Accept: "text/html" }, 3200);
    if (!res.ok) {
      const detail = `${params.sourceName} retornou HTTP ${res.status} (bloqueio anti-bot no IP do servidor).`;
      return {
        listings: [],
        status: {
          sourceName: params.sourceName,
          state: "blocked_open_direct",
          foundCount: 0,
          rawScannedCount: 0,
          pagesScanned: 1,
          httpStatus: res.status,
          searchUrl: params.searchUrl,
          errorDetail: detail,
          message: `HTTP ${res.status} na leitura direta (ofertas cobertas via Buscapé/Zoom/Americanas).`,
        },
      };
    }

    const extracted = extractJsonLdProducts(res.text, params.baseDomain, params.sourceName);
    const collected: ScannedRealListing[] = [];
    extracted.forEach((item, idx) => {
      if (!isRelevantToQuery(item.title, params.query)) return;
      collected.push({
        id: `${slugifyQuery(params.sourceName)}-${idx}-${item.price}`,
        title: item.title,
        marketplace: "Lojas BR",
        merchantName: params.sourceName,
        city: params.city,
        distanceKm: 15 + ((idx * 6) % 28),
        price: item.price,
        shippingCost: null,
        freeShipping: Boolean(item.freeShipping),
        installmentsText: item.installmentsText,
        warrantyOrInvoice: item.condition !== "Usado",
        condition: item.condition || "Novo",
        description: `Oferta real lida direto da loja ${params.sourceName}.`,
        photoUrl: item.photoUrl,
        originalUrl: item.originalUrl,
        sellerName: params.sourceName,
        sellerReputationText: `Loja oficial (${params.sourceName})`,
        sellerAccountAgeDays: 1600,
        sellerCompletedSales: 800,
        isExample: false,
        sourceLabel: `Anúncio real · ${params.sourceName}`,
        radarAngleDeg: (idx * 43 + 250) % 360,
        radarRadiusPct: 24 + ((idx * 11) % 58),
        postedLabel: "Ao vivo agora",
      });
    });

    return {
      listings: collected,
      status: {
        sourceName: params.sourceName,
        state: collected.length > 0 ? "live_ok" : "blocked_open_direct",
        foundCount: collected.length,
        rawScannedCount: extracted.length,
        pagesScanned: 1,
        httpStatus: res.status,
        searchUrl: params.searchUrl,
        errorDetail:
          collected.length === 0
            ? `${params.sourceName} retornou HTTP ${res.status} sem JSON-LD público de produtos.`
            : undefined,
        message:
          collected.length > 0
            ? `${collected.length} oferta(s) real(is) lida(s) direto de ${params.sourceName}.`
            : `HTTP ${res.status} sem catálogo público legível — busca direta disponível.`,
      },
    };
  } catch (err) {
    return {
      listings: [],
      status: {
        sourceName: params.sourceName,
        state: "blocked_open_direct",
        foundCount: 0,
        rawScannedCount: 0,
        pagesScanned: 1,
        searchUrl: params.searchUrl,
        errorDetail: err instanceof Error ? err.message : `Timeout em ${params.sourceName}`,
        message: `Timeout na leitura direta de ${params.sourceName} — busca direta disponível.`,
      },
    };
  }
}

// ---------------------------------------------------------------------------
// 11. MERCADO LIVRE (HTML público primeiro — API pública 403 é apenas diagnóstico!)
// ---------------------------------------------------------------------------
export function parseMercadoLivrePublicHtml(html: string): GenericExtractedProduct[] {
  // Try JSON-LD first (if ML serves structured ItemList/Product)
  const ldItems = extractJsonLdProducts(html, "https://www.mercadolivre.com.br", "Mercado Livre");
  if (ldItems.length > 0) return ldItems;

  // Fallback: parse poly-card / ui-search-layout__item blocks when ML serves public HTML without anti-bot wall
  const blocks = html.split("ui-search-layout__item").slice(1);
  const out: GenericExtractedProduct[] = [];
  for (const b of blocks) {
    const chunk = b.slice(0, 4800);
    const titleRaw =
      chunk.match(/class="[^"]*poly-component__title[^"]*"[^>]*>([\s\S]*?)<\/a>/)?.[1] ||
      chunk.match(/class="[^"]*ui-search-item__title[^"]*"[^>]*>([\s\S]*?)<\/h\d>/)?.[1];
    const hrefRaw =
      chunk.match(/href="(https:\/\/[^"]*mercadolivre\.com\.br[^"]+)"/)?.[1];
    const priceRaw = chunk.match(/class="andes-money-amount__fraction"[^>]*>([\d.]+)</)?.[1];
    const imgRaw =
      chunk.match(/data-src="(https:\/\/http2\.mlstatic\.com[^"]+)"/)?.[1] ||
      chunk.match(/src="(https:\/\/http2\.mlstatic\.com[^"]+)"/)?.[1];
    const freeShip = /frete gr[aá]tis/i.test(chunk);

    const title = titleRaw ? decodeHtmlEntities(titleRaw.replace(/<[^>]+>/g, "")) : "";
    const price = priceRaw ? parseBrlPriceString(priceRaw) : 0;
    const originalUrl = sanitizeExternalHttpUrl(hrefRaw ? decodeHtmlEntities(hrefRaw) : undefined);

    if (!title || price <= 0 || !originalUrl) continue;
    out.push({
      title,
      price,
      photoUrl: upgradeMlPhoto(imgRaw),
      originalUrl,
      merchant: "Mercado Livre",
      condition: inferConditionFromTitle(title),
      freeShipping: freeShip,
    });
  }
  return out;
}

async function scanMercadoLivre(params: {
  query: string;
  city: string;
}): Promise<{ listings: ScannedRealListing[]; status: SourceScanStatus }> {
  const slug = slugifyQuery(params.query) || "oferta";
  const htmlUrl = `https://lista.mercadolivre.com.br/${encodeURIComponent(slug)}`;

  // 1) Try public HTML first (because API /sites/MLB/search now returns 403 Forbidden without OAuth token)
  let htmlStatus: number | undefined;
  let htmlBotWall = false;
  try {
    const htmlRes = await fetchWithTimeout(htmlUrl, { Accept: "text/html" }, 3500);
    htmlStatus = htmlRes.status;
    htmlBotWall = /suspicious-traffic|captcha|account-verification|access denied/i.test(
      htmlRes.text.slice(0, 12000),
    );
    if (htmlRes.ok && !htmlBotWall) {
      const parsed = parseMercadoLivrePublicHtml(htmlRes.text);
      const collected: ScannedRealListing[] = [];
      parsed.forEach((item, idx) => {
        if (!isRelevantToQuery(item.title, params.query)) return;
        collected.push({
          id: `ml-html-${idx}-${item.price}`,
          title: item.title,
          marketplace: "Mercado Livre",
          city: params.city,
          distanceKm: 16 + ((idx * 7) % 58),
          price: item.price,
          shippingCost: item.freeShipping ? 0 : null,
          freeShipping: Boolean(item.freeShipping),
          condition: item.condition,
          description: `Anúncio real lido da busca pública do Mercado Livre${item.freeShipping ? " · Frete grátis" : ""}.`,
          photoUrl: item.photoUrl,
          originalUrl: item.originalUrl,
          sellerAccountAgeDays: 365,
          sellerCompletedSales: 20,
          isExample: false,
          sourceLabel: "Anúncio real · Mercado Livre (HTML público)",
          radarAngleDeg: (idx * 31 + 18) % 360,
          radarRadiusPct: 24 + ((idx * 13) % 58),
          postedLabel: "Ao vivo agora",
        });
      });

      if (collected.length > 0) {
        return {
          listings: collected,
          status: {
            marketplace: "Mercado Livre",
            state: "live_ok",
            foundCount: collected.length,
            rawScannedCount: parsed.length,
            pagesScanned: 1,
            httpStatus: 200,
            message: `${collected.length} anúncio(s) real(is) lido(s) do HTML público do Mercado Livre.`,
          },
        };
      }
    }
  } catch {
    // Fall through to honest status report
  }

  // 2) Quick diagnostic check on MLB API (non-blocking, short timeout)
  let apiStatus: number | undefined;
  try {
    const apiRes = await fetchWithTimeout(
      `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(params.query)}&limit=25`,
      { Accept: "application/json" },
      2800,
    );
    apiStatus = apiRes.status;
    if (apiRes.ok) {
      const data = JSON.parse(apiRes.text) as {
        results?: Array<{
          id?: string;
          title?: string;
          price?: number;
          thumbnail?: string;
          permalink?: string;
          condition?: string;
          address?: { city_name?: string; state_name?: string };
          shipping?: { free_shipping?: boolean };
          installments?: { quantity?: number; amount?: number; rate?: number };
          seller?: { nickname?: string };
        }>;
      };
      const rows = Array.isArray(data.results) ? data.results : [];
      const collected: ScannedRealListing[] = [];
      rows.forEach((item, idx) => {
        if (!item.title || typeof item.price !== "number" || item.price <= 0 || !item.permalink) return;
        if (!isRelevantToQuery(item.title, params.query)) return;
        const safeUrl = sanitizeExternalHttpUrl(item.permalink);
        if (!safeUrl) return;
        const cond = inferConditionFromTitle(item.title, item.condition);
        const freeShip = Boolean(item.shipping?.free_shipping);
        const instText =
          item.installments?.quantity && item.installments?.amount
            ? `${item.installments.quantity}x R$ ${Math.round(item.installments.amount)}${
                item.installments.rate === 0 ? " sem juros" : ""
              }`
            : undefined;
        collected.push({
          id: `ml-api-${item.id || idx}`,
          title: item.title.trim(),
          marketplace: "Mercado Livre",
          city: item.address?.city_name
            ? `${item.address.city_name}${item.address.state_name ? ` - ${item.address.state_name}` : ""}`
            : params.city,
          distanceKm: 18 + ((idx * 7) % 60),
          price: Math.round(item.price),
          shippingCost: freeShip ? 0 : null,
          freeShipping: freeShip,
          installmentsText: instText,
          warrantyOrInvoice: cond === "Novo",
          condition: cond,
          description: `Anúncio real lido do Mercado Livre${cond ? ` · ${cond}` : ""}${freeShip ? " · Frete grátis" : ""}.`,
          photoUrl: upgradeMlPhoto(item.thumbnail),
          originalUrl: safeUrl,
          sellerName: item.seller?.nickname,
          sellerAccountAgeDays: 365,
          sellerCompletedSales: 20,
          isExample: false,
          sourceLabel: "Anúncio real · Mercado Livre",
          radarAngleDeg: (idx * 31) % 360,
          radarRadiusPct: 26 + ((idx * 13) % 58),
          postedLabel: "Ao vivo agora",
        });
      });
      if (collected.length > 0) {
        return {
          listings: collected,
          status: {
            marketplace: "Mercado Livre",
            state: "live_ok",
            foundCount: collected.length,
            rawScannedCount: rows.length,
            pagesScanned: 1,
            httpStatus: 200,
            message: `${collected.length} anúncio(s) real(is) lido(s) do Mercado Livre.`,
          },
        };
      }
    }
  } catch {
    // Report honest block below
  }

  const detail = htmlBotWall
    ? `HTML público exigiu verificação anti-bot e API MLB retornou HTTP ${apiStatus || 403} sem token.`
    : `API MLB retornou HTTP ${apiStatus || 403} (sem token) e página pública retornou HTTP ${htmlStatus || "bloqueado"}.`;

  return {
    listings: [],
    status: {
      marketplace: "Mercado Livre",
      state: "blocked_open_direct",
      foundCount: 0,
      rawScannedCount: 0,
      pagesScanned: 1,
      httpStatus: apiStatus || htmlStatus || 403,
      errorDetail: detail,
      message: `${detail} As lojas brasileiras públicas cobrem a busca; para o ML use busca direta ou a Extensão Chrome.`,
    },
  };
}

// ---------------------------------------------------------------------------
// 12. OLX (HTML público __NEXT_DATA__ / JSON-LD + diagnóstico real HTTP 403)
// ---------------------------------------------------------------------------
async function scanOlx(params: {
  query: string;
  city: string;
}): Promise<{ listings: ScannedRealListing[]; status: SourceScanStatus }> {
  const uf = getUfSlug(params.city);
  const url = `https://www.olx.com.br/estado-${uf}?q=${encodeURIComponent(params.query)}`;
  try {
    const res = await fetchWithTimeout(url, { Accept: "text/html" }, 3200);
    if (!res.ok) {
      const detail = `OLX retornou HTTP ${res.status} (proteção Cloudflare/anti-bot no servidor).`;
      return {
        listings: [],
        status: {
          marketplace: "OLX",
          state: "blocked_open_direct",
          foundCount: 0,
          rawScannedCount: 0,
          pagesScanned: 1,
          httpStatus: res.status,
          errorDetail: detail,
          message: `${detail} Abra a busca oficial ou use a Extensão Chrome na página da OLX.`,
        },
      };
    }

    const nextMatch = res.text.match(
      /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
    );
    const collected: ScannedRealListing[] = [];
    if (nextMatch?.[1]) {
      try {
        const parsed = JSON.parse(nextMatch[1]) as {
          props?: {
            pageProps?: {
              ads?: Array<{
                subject?: string;
                title?: string;
                price?: string;
                url?: string;
                location?: string;
                thumbnail?: string;
                images?: Array<{ original?: string; thumbnail?: string }>;
              }>;
            };
          };
        };
        const ads = parsed?.props?.pageProps?.ads || [];
        ads.forEach((ad, idx) => {
          const title = decodeHtmlEntities(ad.subject || ad.title || "");
          const price = parseBrlPriceString(String(ad.price || ""));
          const safeUrl = sanitizeExternalHttpUrl(ad.url);
          if (!title || price <= 0 || !safeUrl) return;
          if (!isRelevantToQuery(title, params.query)) return;
          const photo = sanitizeExternalHttpUrl(ad.images?.[0]?.original || ad.thumbnail);
          collected.push({
            id: `olx-real-${idx}-${price}`,
            title,
            marketplace: "OLX",
            city: ad.location || params.city,
            distanceKm: 12 + ((idx * 9) % 55),
            price,
            condition: inferConditionFromTitle(title),
            description: `Anúncio real lido da OLX (${ad.location || params.city}).`,
            photoUrl: photo,
            originalUrl: safeUrl,
            sellerAccountAgeDays: 180,
            sellerCompletedSales: 3,
            isExample: false,
            sourceLabel: "Anúncio real · OLX (leitura pública)",
            radarAngleDeg: (idx * 41 + 15) % 360,
            radarRadiusPct: 26 + ((idx * 17) % 60),
            postedLabel: "Ao vivo agora",
          });
        });
      } catch {
        // Fall through
      }
    }

    if (collected.length > 0) {
      return {
        listings: collected,
        status: {
          marketplace: "OLX",
          state: "live_ok",
          foundCount: collected.length,
          rawScannedCount: collected.length,
          pagesScanned: 1,
          httpStatus: res.status,
          message: `${collected.length} anúncio(s) real(is) lido(s) da OLX.`,
        },
      };
    }

    return {
      listings: [],
      status: {
        marketplace: "OLX",
        state: "blocked_open_direct",
        foundCount: 0,
        rawScannedCount: 0,
        pagesScanned: 1,
        httpStatus: res.status,
        errorDetail: `OLX respondeu HTTP ${res.status} sem lista pública legível.`,
        message: "OLX exige navegação direta — abra a busca oficial ou use a Extensão Chrome.",
      },
    };
  } catch (err) {
    const detail = `Falha ao acessar OLX (${err instanceof Error ? err.message : "timeout"}).`;
    return {
      listings: [],
      status: {
        marketplace: "OLX",
        state: "blocked_open_direct",
        foundCount: 0,
        rawScannedCount: 0,
        pagesScanned: 1,
        errorDetail: detail,
        message: `${detail} Abra a busca oficial ou use a Extensão Chrome.`,
      },
    };
  }
}

// ---------------------------------------------------------------------------
// 13. SHOPEE (Tentativa pública + diagnóstico real de HTTP 403/login)
// ---------------------------------------------------------------------------
async function scanShopee(params: {
  query: string;
  city: string;
}): Promise<{ listings: ScannedRealListing[]; status: SourceScanStatus }> {
  const apiUrl = `https://shopee.com.br/api/v4/search/search_items?by=relevancy&keyword=${encodeURIComponent(
    params.query,
  )}&limit=25&newest=0&order=desc&page_type=search&scenario=PAGE_GLOBAL_SEARCH&version=2`;
  try {
    const res = await fetchWithTimeout(
      apiUrl,
      { Accept: "application/json", Referer: "https://shopee.com.br/" },
      3200,
    );
    if (res.ok) {
      try {
        const parsed = JSON.parse(res.text) as {
          items?: Array<{
            item_basic?: {
              itemid?: number;
              shopid?: number;
              name?: string;
              price?: number;
              price_min?: number;
              image?: string;
              shop_location?: string;
              historical_sold?: number;
              shopee_verified?: boolean;
            };
          }>;
        };
        const collected: ScannedRealListing[] = [];
        for (const [idx, row] of (parsed.items || []).entries()) {
          const b = row.item_basic;
          if (!b?.name || !b?.itemid || !b?.shopid) continue;
          const rawPrice = (b.price_min || b.price || 0) / 100000;
          if (rawPrice <= 0) continue;
          if (!isRelevantToQuery(b.name, params.query)) continue;
          collected.push({
            id: `shopee-real-${b.shopid}-${b.itemid}`,
            title: b.name.trim(),
            marketplace: "Shopee",
            city: b.shop_location || params.city,
            distanceKm: 20 + ((idx * 11) % 65),
            price: Math.round(rawPrice),
            condition: inferConditionFromTitle(b.name),
            description: `Anúncio real lido da Shopee${b.historical_sold ? ` · ${b.historical_sold} vendidos` : ""}${b.shopee_verified ? " · Loja verificada" : ""}.`,
            photoUrl: b.image ? `https://down-br.img.susercontent.com/file/${b.image}` : undefined,
            originalUrl: `https://shopee.com.br/product/${b.shopid}/${b.itemid}`,
            sellerReputationText: b.shopee_verified ? "Loja verificada Shopee" : undefined,
            sellerAccountAgeDays: b.shopee_verified ? 540 : 180,
            sellerCompletedSales: b.historical_sold || 5,
            isExample: false,
            sourceLabel: "Anúncio real · Shopee",
            radarAngleDeg: (idx * 37 + 80) % 360,
            radarRadiusPct: 28 + ((idx * 13) % 58),
            postedLabel: "Ao vivo agora",
          });
        }
        if (collected.length > 0) {
          return {
            listings: collected,
            status: {
              marketplace: "Shopee",
              state: "live_ok",
              foundCount: collected.length,
              rawScannedCount: collected.length,
              pagesScanned: 1,
              httpStatus: 200,
              message: `${collected.length} anúncio(s) real(is) lido(s) da Shopee.`,
            },
          };
        }
      } catch {
        // Fall through
      }
    }
    const detail = `Shopee retornou HTTP ${res.status} (exige sessão/login anti-bot para leitura da busca).`;
    return {
      listings: [],
      status: {
        marketplace: "Shopee",
        state: "blocked_open_direct",
        foundCount: 0,
        rawScannedCount: 0,
        pagesScanned: 1,
        httpStatus: res.status,
        errorDetail: detail,
        message: `${detail} Abra a busca real ou use a Extensão Chrome logado na Shopee.`,
      },
    };
  } catch (err) {
    const detail = `Falha ao acessar Shopee (${err instanceof Error ? err.message : "timeout"}).`;
    return {
      listings: [],
      status: {
        marketplace: "Shopee",
        state: "blocked_open_direct",
        foundCount: 0,
        rawScannedCount: 0,
        pagesScanned: 1,
        errorDetail: detail,
        message: `${detail} Abra a busca real ou use a Extensão Chrome.`,
      },
    };
  }
}

// ---------------------------------------------------------------------------
// 14. ALIEXPRESS (Leitura pública real multi-página em BRL via _init_data_)
// ---------------------------------------------------------------------------
interface AliRawItem {
  productId?: string;
  image?: { imgUrl?: string };
  title?: { displayTitle?: string; seoTitle?: string };
  prices?: {
    salePrice?: {
      minPrice?: number;
      formattedPrice?: string;
      currencyCode?: string;
    };
  };
  store?: { storeName?: string };
  trade?: { tradeDesc?: string };
  evaluation?: { starRating?: number };
}

function extractAliExpressItemsFromHtml(html: string): AliRawItem[] {
  const m = html.match(
    /window\._dida_config_\._init_data_\s*=\s*\{\s*data:\s*(\{[\s\S]*?\})\s*\}\s*\/\*!-->init-data-end--\*\//,
  );
  if (!m?.[1]) return [];
  try {
    const root = JSON.parse(m[1]) as Record<string, unknown>;
    const found: AliRawItem[] = [];
    const stack: unknown[] = [root];
    let guard = 0;
    while (stack.length > 0 && guard < 6000) {
      guard += 1;
      const cur = stack.pop();
      if (!cur || typeof cur !== "object") continue;
      if (Array.isArray(cur)) {
        for (const el of cur) stack.push(el);
        continue;
      }
      const obj = cur as Record<string, unknown>;
      if (
        typeof obj.productId === "string" &&
        obj.title &&
        typeof obj.title === "object" &&
        obj.prices &&
        typeof obj.prices === "object"
      ) {
        found.push(obj as unknown as AliRawItem);
        continue;
      }
      for (const v of Object.values(obj)) {
        if (v && typeof v === "object") stack.push(v);
      }
    }
    return found;
  } catch {
    return [];
  }
}

async function scanAliExpress(params: {
  query: string;
  city: string;
  maxPages: number;
}): Promise<{ listings: ScannedRealListing[]; status: SourceScanStatus }> {
  const slug = slugifyQuery(params.query) || "oferta";
  const pageCount = Math.min(Math.max(1, params.maxPages), 3);
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);

  let rawScannedCount = 0;
  let pagesScanned = 0;
  let lastHttpStatus: number | undefined;
  const collected: ScannedRealListing[] = [];

  const pageResults = await Promise.all(
    pages.map(async (pageNum) => {
      const url = `https://pt.aliexpress.com/w/wholesale-${encodeURIComponent(
        slug,
      )}.html?SearchText=${encodeURIComponent(params.query)}&page=${pageNum}`;
      try {
        const res = await fetchWithTimeout(
          url,
          {
            Accept: "text/html",
            Cookie: "aep_usuc_f=site=bra&c_tp=BRL&region=BR&b_locale=pt_BR",
          },
          5500,
        );
        return {
          pageNum,
          status: res.status,
          ok: res.ok,
          items: res.ok ? extractAliExpressItemsFromHtml(res.text) : [],
        };
      } catch {
        return { pageNum, status: 0, ok: false, items: [] as AliRawItem[] };
      }
    }),
  );

  for (const pr of pageResults) {
    pagesScanned += 1;
    if (pr.status) lastHttpStatus = pr.status;
    rawScannedCount += pr.items.length;

    pr.items.forEach((item, idx) => {
      const title = decodeHtmlEntities(item.title?.displayTitle || item.title?.seoTitle || "");
      const minPrice = item.prices?.salePrice?.minPrice;
      const formatted = item.prices?.salePrice?.formattedPrice || "";
      const price =
        typeof minPrice === "number" && minPrice > 0
          ? Math.round(minPrice)
          : parseBrlPriceString(formatted);
      if (!title || price <= 0 || !item.productId) return;
      if (!isRelevantToQuery(title, params.query)) return;

      const photoUrl = sanitizeExternalHttpUrl(item.image?.imgUrl);
      const rating = item.evaluation?.starRating;
      const soldDesc = item.trade?.tradeDesc;
      const storeName = item.store?.storeName;

      collected.push({
        id: `ali-real-${item.productId}`,
        title,
        marketplace: "AliExpress",
        merchantName: storeName,
        city: "Envio internacional / BR",
        distanceKm: 120,
        price,
        condition: inferConditionFromTitle(title) || "Novo",
        description: [
          "Anúncio real lido do AliExpress Brasil (BRL)",
          storeName ? `Loja: ${storeName}` : null,
          rating ? `Nota ${rating.toFixed(1)}★` : null,
          soldDesc ? soldDesc : null,
        ]
          .filter(Boolean)
          .join(" · "),
        photoUrl,
        originalUrl: `https://pt.aliexpress.com/item/${item.productId}.html`,
        sellerName: storeName,
        sellerReputationText: rating ? `Avaliação ${rating.toFixed(1)}★` : undefined,
        sellerAccountAgeDays: 420,
        sellerCompletedSales: soldDesc ? Number(soldDesc.replace(/\D/g, "")) || 20 : 10,
        isExample: false,
        sourceLabel: "Anúncio real · AliExpress (leitura pública)",
        radarAngleDeg: ((pr.pageNum * 67 + idx * 29) % 360),
        radarRadiusPct: 48 + ((idx * 11) % 40),
        postedLabel: "Ao vivo agora",
      });
    });
  }

  if (collected.length > 0 || rawScannedCount > 0) {
    return {
      listings: collected,
      status: {
        marketplace: "AliExpress",
        state: collected.length > 0 ? "live_ok" : "blocked_open_direct",
        foundCount: collected.length,
        rawScannedCount,
        pagesScanned,
        httpStatus: lastHttpStatus || 200,
        errorDetail:
          collected.length === 0
            ? `${rawScannedCount} itens varridos, apenas acessórios/peças.`
            : undefined,
        message:
          collected.length > 0
            ? `${collected.length} anúncio(s) compatível(is) lido(s) de ${rawScannedCount} varridos em ${pagesScanned} pág.`
            : `${rawScannedCount} itens varridos em ${pagesScanned} pág., mas eram apenas acessórios/peças — busca direta disponível.`,
      },
    };
  }

  return {
    listings: [],
    status: {
      marketplace: "AliExpress",
      state: "blocked_open_direct",
      foundCount: 0,
      rawScannedCount: 0,
      pagesScanned,
      httpStatus: lastHttpStatus,
      errorDetail: `AliExpress retornou HTTP ${lastHttpStatus || "sem resposta"} sem itens legíveis.`,
      message: "AliExpress não retornou itens públicos nesta tentativa — abra a busca oficial.",
    },
  };
}

// ---------------------------------------------------------------------------
// MAIN ENTRYPOINT: Full parallel multi-source, multi-page real scan
// ---------------------------------------------------------------------------
export async function runRealMultiSourceScan(input: {
  query: string;
  city?: string;
  maxPrice?: number;
  marketplaces?: string[];
  maxPagesPerSource?: number;
  skipCache?: boolean;
}): Promise<RealScanResult> {
  const query = String(input.query || "").trim().slice(0, 140);
  const city = String(input.city || "São Paulo - SP").trim().slice(0, 80);
  const maxPages = Math.min(Math.max(1, Number(input.maxPagesPerSource || 4)), 6);
  const requestedMps =
    Array.isArray(input.marketplaces) && input.marketplaces.length > 0
      ? input.marketplaces.map(String)
      : ["Mercado Livre", "OLX", "Shopee", "AliExpress", "Facebook Marketplace"];

  const cacheKey = `${normalizeText(query)}|${normalizeText(city)}|${maxPages}|${requestedMps.slice().sort().join(",")}`;
  const now = Date.now();
  if (!input.skipCache) {
    const hit = scanCache.get(cacheKey);
    if (hit && hit.expiresAt > now) {
      return {
        ...hit.result,
        summary: {
          ...hit.result.summary,
          cached: true,
        },
      };
    }
  }

  const slug = slugifyQuery(query) || "oferta";
  const qEnc = encodeURIComponent(query);

  // TIER A & B: Always query ALL public Brazilian retail sources in parallel so if any source blocks, the others cover!
  const brRetailPromises: Array<
    Promise<{ listings: ScannedRealListing[]; status: RetailerSourceStatus }>
  > = [
    scanMosaicoComparator({
      sourceName: "Buscapé",
      baseDomain: "https://www.buscape.com.br",
      query,
      city,
      maxPages,
    }),
    scanMosaicoComparator({
      sourceName: "Zoom",
      baseDomain: "https://www.zoom.com.br",
      query,
      city,
      maxPages: Math.min(maxPages, 3),
    }),
    scanKabum({ query, city, maxPages: Math.min(maxPages, 3) }),
    scanVtexIntelligentSearchStore({
      storeName: "Americanas",
      baseDomain: "https://www.americanas.com.br",
      publicSearchUrl: `https://www.americanas.com.br/busca/${encodeURIComponent(slug)}`,
      query,
      city,
      maxPages: Math.min(maxPages, 3),
    }),
    scanVtexIntelligentSearchStore({
      storeName: "Fast Shop",
      baseDomain: "https://site.fastshop.com.br",
      publicSearchUrl: `https://site.fastshop.com.br/s?q=${qEnc}`,
      query,
      city,
      maxPages: Math.min(maxPages, 2),
    }),
    scanAmazonBr({ query, city }),
    scanBrazilianHtmlRetailer({
      sourceName: "Magazine Luiza",
      baseDomain: "https://www.magazineluiza.com.br",
      searchUrl: `https://www.magazineluiza.com.br/busca/${qEnc}/`,
      query,
      city,
    }),
    scanBrazilianHtmlRetailer({
      sourceName: "Casas Bahia",
      baseDomain: "https://www.casasbahia.com.br",
      searchUrl: `https://www.casasbahia.com.br/${encodeURIComponent(slug)}/b`,
      query,
      city,
    }),
    scanBrazilianHtmlRetailer({
      sourceName: "Ponto",
      baseDomain: "https://www.pontofrio.com.br",
      searchUrl: `https://www.pontofrio.com.br/${encodeURIComponent(slug)}/b`,
      query,
      city,
    }),
    scanBrazilianHtmlRetailer({
      sourceName: "Carrefour",
      baseDomain: "https://www.carrefour.com.br",
      searchUrl: `https://www.carrefour.com.br/busca/${qEnc}`,
      query,
      city,
    }),
  ];

  // Classic Marketplaces (HTML/API pública onde permitirem, nunca travando o resto)
  const mpPromises: Array<
    Promise<{ listings: ScannedRealListing[]; status: SourceScanStatus }>
  > = [];
  if (requestedMps.includes("Mercado Livre")) {
    mpPromises.push(scanMercadoLivre({ query, city }));
  }
  if (requestedMps.includes("OLX")) {
    mpPromises.push(scanOlx({ query, city }));
  }
  if (requestedMps.includes("Shopee")) {
    mpPromises.push(scanShopee({ query, city }));
  }
  if (requestedMps.includes("AliExpress")) {
    mpPromises.push(scanAliExpress({ query, city, maxPages }));
  }

  const [brSettled, mpSettled] = await Promise.all([
    Promise.all(brRetailPromises),
    Promise.all(mpPromises),
  ]);

  const allRawListings: ScannedRealListing[] = [];
  const statuses: SourceScanStatus[] = [];
  const retailerStatuses: RetailerSourceStatus[] = [];
  let totalScannedRaw = 0;
  let totalPagesScanned = 0;

  let brCombinedFound = 0;
  let brCombinedRaw = 0;
  let brCombinedPages = 0;
  const brWorkingNames: string[] = [];

  for (const res of brSettled) {
    allRawListings.push(...res.listings);
    retailerStatuses.push(res.status);
    totalScannedRaw += res.status.rawScannedCount;
    totalPagesScanned += res.status.pagesScanned;
    brCombinedFound += res.status.foundCount;
    brCombinedRaw += res.status.rawScannedCount;
    brCombinedPages += res.status.pagesScanned;
    if (res.status.foundCount > 0) {
      brWorkingNames.push(res.status.sourceName);
    }
  }

  // Consolidated "Lojas BR" summary card in statuses (covers Buscapé, Zoom, KaBuM!, Americanas, Fast Shop, etc.)
  statuses.push({
    marketplace: "Lojas BR",
    state: brCombinedFound > 0 ? "live_ok" : "blocked_open_direct",
    foundCount: brCombinedFound,
    rawScannedCount: brCombinedRaw,
    pagesScanned: brCombinedPages,
    httpStatus: brCombinedFound > 0 ? 200 : retailerStatuses[0]?.httpStatus,
    errorDetail:
      brCombinedFound === 0
        ? "Nenhuma das fontes públicas brasileiras retornou oferta compatível."
        : undefined,
    message:
      brCombinedFound > 0
        ? `${brCombinedFound} oferta(s) real(is) em ${brCombinedPages} pág. via ${brWorkingNames.join(", ")}.`
        : "Nenhuma oferta compatível encontrada nas fontes públicas brasileiras nesta busca.",
  });

  for (const res of mpSettled) {
    allRawListings.push(...res.listings);
    statuses.push(res.status);
    totalScannedRaw += res.status.rawScannedCount;
    totalPagesScanned += res.status.pagesScanned;
  }

  if (requestedMps.includes("Facebook Marketplace")) {
    statuses.push({
      marketplace: "Facebook Marketplace",
      state: "manual_only",
      foundCount: 0,
      rawScannedCount: 0,
      pagesScanned: 0,
      errorDetail: "Exige login na sua conta do Facebook (sem leitura pública anônima).",
      message:
        "Exige login na sua conta — abra a busca oficial em nova aba ou use a Extensão Chrome Radar PVSR logado no Facebook.",
    });
  }

  // Deduplicate across all sources & pages
  const dedupedRaw = deduplicateScannedListings(allRawListings);

  // Smart accessory/game outlier guard:
  // If Brazilian offers establish a clear device median >= R$ 600 (and user didn't search for accessories),
  // drop ultra-cheap AliExpress replacement parts (< 25% of median) AND any stray < 20% non-device outliers when median >= R$ 1.200.
  const brPrices = dedupedRaw
    .filter((item) => item.marketplace !== "AliExpress" && item.price > 0)
    .map((item) => item.price)
    .sort((a, b) => a - b);

  let deduped = dedupedRaw;
  if (!userAskedForAccessory(query) && brPrices.length >= 2) {
    const brMedian = brPrices[Math.floor(brPrices.length / 2)];
    if (brMedian >= 600) {
      const minAliPrice = Math.round(brMedian * 0.25);
      const minGeneralDevicePrice = brMedian >= 1200 ? Math.round(brMedian * 0.2) : 0;
      deduped = dedupedRaw.filter((item) => {
        if (item.marketplace === "AliExpress") return item.price >= minAliPrice;
        if (minGeneralDevicePrice > 0 && item.price < minGeneralDevicePrice) return false;
        return true;
      });
      const remainingAli = deduped.filter((i) => i.marketplace === "AliExpress").length;
      const aliStatus = statuses.find((s) => s.marketplace === "AliExpress");
      if (aliStatus && aliStatus.foundCount !== remainingAli) {
        aliStatus.foundCount = remainingAli;
        if (remainingAli === 0) {
          aliStatus.state = "blocked_open_direct";
          aliStatus.errorDetail =
            "Apenas acessórios/peças abaixo do preço real do aparelho foram descartados.";
          aliStatus.message =
            "Itens baratos de acessórios/peças no AliExpress foram filtrados — abra a busca oficial se quiser ver.";
        }
      }
    }
  }

  // Always sort lowest price first!
  deduped.sort((a, b) => a.price - b.price);

  // Cap at 80 unique lowest-price real listings for fast rendering
  const finalListings = deduped.slice(0, 80);

  const sourcesWithResults = Array.from(
    new Set(
      finalListings.map((l) => l.merchantName || l.marketplace),
    ),
  );

  const result: RealScanResult = {
    listings: finalListings,
    statuses,
    retailerStatuses,
    summary: {
      query,
      city,
      totalScannedRaw,
      totalAfterDedupe: deduped.length,
      totalReturned: finalListings.length,
      totalPagesScanned,
      sourcesWithResults,
      cached: false,
      scannedAt: new Date().toISOString(),
    },
  };

  if (finalListings.length > 0) {
    scanCache.set(cacheKey, { expiresAt: now + SCAN_CACHE_TTL_MS, result });
  }

  return result;
}
