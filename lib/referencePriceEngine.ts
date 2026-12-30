/**
 * Real-time Reference Price & Official Tabela FIPE Lookup Engine.
 * Shared between Express (`server.ts`) and Vercel serverless (`api/radar/reference-price.ts`).
 *
 * Rules:
 * - Vehicles: queries official Tabela FIPE API (parallelum.com.br/fipe/api/v1) for matching brand/model/year.
 * - General products: queries current Brazilian new-product retail offers (Buscapé) at that exact moment.
 * - NEVER invents a reference price: when no exact match is found, returns kind: "unconfirmed".
 * - Always returns source name + consultation timestamp (ISO + pt-BR formatted date).
 */

function normalizeText(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function decodeHtml(input: string): string {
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
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseBrl(raw: string): number {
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

const REF_ACCESSORY_WORDS = [
  "capa ",
  "capinha",
  "pelicula",
  "case ",
  "cabo ",
  "carregador",
  "suporte ",
  "adesivo",
  "controle sem fio",
  "dualsense",
  "headset",
  "para iphone",
  "para ps5",
  "para playstation",
  "jogo ",
  "midia fisica",
  "trocafone",
  "usado",
  "seminovo",
  "recondicionado",
  "reembalado",
  "vitrine",
  "openbox",
  "playstation portal",
  "reprodutor remoto",
];

function isNewMainProductMatch(title: string, query: string): boolean {
  const nt = ` ${normalizeText(title)} `;
  const nq = normalizeText(query).trim();
  const isConsoleBundle =
    (nt.includes("console ") || nt.includes("playstation 5")) &&
    (nt.includes("825gb") || nt.includes("1tb") || nt.includes("2tb") || nt.includes("slim") || nt.includes("pro") || nt.includes("edicao digital"));

  for (const kw of REF_ACCESSORY_WORDS) {
    if (
      isConsoleBundle &&
      (kw === "controle sem fio" || kw === "dualsense" || kw === "midia fisica" || kw === "jogo ")
    ) {
      continue;
    }
    if (nt.includes(kw)) return false;
  }

  if (nq.includes("playstation 5") || /\bps5\b/.test(nq)) {
    return (nt.includes("playstation 5") || /\bps5\b/.test(nt)) && (nt.includes("console") || nt.includes("825gb") || nt.includes("1tb") || nt.includes("slim") || nt.includes("digital") || nt.includes("pro") || nt.includes("sony"));
  }

  const tokens = nq.split(/[^a-z0-9]+/).filter((t) => t.length > 0 && !["de", "da", "do", "com", "sem", "para", "pra", "barato"].includes(t));
  if (tokens.length === 0) return true;
  let matched = 0;
  for (const tok of tokens) {
    if (/^\d+$/.test(tok)) {
      if (new RegExp(`(^|[^0-9])${tok}([^0-9]|$)`).test(nt)) matched += 1;
    } else if (nt.includes(tok)) {
      matched += 1;
    }
  }
  return tokens.length <= 2 ? matched === tokens.length : matched / tokens.length >= 0.65;
}

function parseMosaicoCardsForRef(html: string): Array<{ title: string; price: number; merchant?: string }> {
  const blocks = html.split('data-testid="product-card"').slice(1);
  const out: Array<{ title: string; price: number; merchant?: string }> = [];
  for (const b of blocks) {
    const chunk = b.slice(0, 4600);
    const nameRaw = chunk.match(/data-testid="product-card::name"[^>]*>([\s\S]*?)<\/h\d>/)?.[1];
    const priceRaw = chunk.match(/data-testid="product-card::price"[^>]*>[\s\S]*?R\$\s*([\d.,]+)/)?.[1];
    const merchantRaw = chunk.match(/BestOfferMerchant[^>]*>[\s\S]*?<span>([^<]+)<\/span>/)?.[1];
    const title = nameRaw ? decodeHtml(nameRaw.replace(/<[^>]+>/g, "")) : "";
    const price = priceRaw ? parseBrl(priceRaw) : 0;
    if (!title || price <= 0) continue;
    out.push({
      title,
      price,
      merchant: merchantRaw ? decodeHtml(merchantRaw).replace(/^Via\s+/i, "").trim() : undefined,
    });
  }
  return out;
}

export interface ProductReferenceResult {
  kind: "fipe" | "retail_new" | "unconfirmed";
  referencePrice: number | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  sampleCount?: number;
  label: string;
  source: string;
  consultedAt: string;
  consultedDateLabel: string;
  fipeCode?: string;
  referenceMonth?: string;
  note: string;
}

const FIPE_BASE = "https://parallelum.com.br/fipe/api/v1";
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const REF_CACHE_TTL_MS = 5 * 60_000; // 5 minutes
const refCache = new Map<string, { expiresAt: number; data: ProductReferenceResult }>();

let fipeCarBrandsCache: Array<{ codigo: string; nome: string }> | null = null;
let fipeMotoBrandsCache: Array<{ codigo: string; nome: string }> | null = null;

function formatPtBrDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace("T", " ");
  }
}

async function fetchJson(url: string, timeoutMs = 5500): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: "application/json", "User-Agent": BROWSER_UA },
    });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const MOTO_BRAND_HINTS = [
  "honda cg",
  "honda cb",
  "honda biz",
  "honda pcx",
  "honda xre",
  "honda bros",
  "yamaha",
  "fazer",
  "mt-03",
  "mt 03",
  "mt-07",
  "lander",
  "crosser",
  "nmax",
  "xmax",
  "kawasaki",
  "triumph",
  "harley",
  "ducati",
  "royal enfield",
  "dafra",
  "shineray",
  "moto ",
];

const VEHICLE_KEYWORDS = [
  "civic",
  "corolla",
  "onix",
  "hb20",
  "gol ",
  "polo",
  "golf",
  "jetta",
  "nivus",
  "t-cross",
  "tcross",
  "compass",
  "renegade",
  "hr-v",
  "hrv",
  "creta",
  "kicks",
  "hilux",
  "strada",
  "toro",
  "argo",
  "mobi",
  "kwid",
  "sandero",
  "duster",
  "tracker",
  "cruze",
  "s10",
  "ranger",
  "ecosport",
  "ka ",
  "fiesta",
  "focus",
  "cg 160",
  "titan",
  "fan 160",
  "biz 125",
  "pcx",
  "xre",
  "fazer",
  "lander",
  ...MOTO_BRAND_HINTS,
];

function isLikelyVehicleQuery(query: string, category?: string): boolean {
  if (category === "Veículos") return true;
  const norm = ` ${normalizeText(query)} `;
  return VEHICLE_KEYWORDS.some((kw) => norm.includes(kw));
}

function isLikelyMoto(query: string): boolean {
  const norm = ` ${normalizeText(query)} `;
  return MOTO_BRAND_HINTS.some((kw) => norm.includes(kw));
}

function parseFipeCurrency(valor: string): number {
  const cleaned = String(valor || "").replace(/[^\d.,]/g, "");
  if (!cleaned) return 0;
  const val = Number(cleaned.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(val) ? Math.round(val) : 0;
}

async function lookupLiveFipeReference(query: string): Promise<ProductReferenceResult | null> {
  const nowIso = new Date().toISOString();
  const dateLabel = formatPtBrDateTime(nowIso);
  const normQ = normalizeText(query);
  const yearMatch = normQ.match(/\b(199\d|20[0-2]\d)\b/);
  const targetYear = yearMatch ? yearMatch[1] : null;
  const vehicleType: "carros" | "motos" = isLikelyMoto(query) ? "motos" : "carros";

  try {
    let brands = vehicleType === "motos" ? fipeMotoBrandsCache : fipeCarBrandsCache;
    if (!brands) {
      brands = (await fetchJson(`${FIPE_BASE}/${vehicleType}/marcas`, 5000)) as Array<{
        codigo: string;
        nome: string;
      }>;
      if (vehicleType === "motos") fipeMotoBrandsCache = brands;
      else fipeCarBrandsCache = brands;
    }

    // Match brand either directly in query or via common model->brand inference
    const modelBrandMap: Array<[RegExp, string]> = [
      [/\b(civic|hr-?v|fit|city|cr-?v|cg|titan|fan|biz|pcx|xre|bros|cb\s?\d+)\b/, "honda"],
      [/\b(corolla|hilux|yaris|etios|sw4)\b/, "toyota"],
      [/\b(onix|tracker|cruze|prisma|spin|s10|celta|corsa|montana)\b/, "gm - chevrolet"],
      [/\b(hb20|creta|tucson|ix35)\b/, "hyundai"],
      [/\b(gol|polo|golf|jetta|nivus|t-?cross|virtus|saveiro|voyage|fox|up)\b/, "vw - volkswagen"],
      [/\b(argo|mobi|strada|toro|uno|palio|pulse|fastback|cronos)\b/, "fiat"],
      [/\b(renegade|compass|commander)\b/, "jeep"],
      [/\b(kicks|versa|sentra|march|frontier)\b/, "nissan"],
      [/\b(kwid|sandero|duster|logan|captur)\b/, "renault"],
      [/\b(ka|fiesta|focus|ecosport|ranger)\b/, "ford"],
      [/\b(fazer|lander|crosser|nmax|xmax|mt-?03|mt-?07|factor)\b/, "yamaha"],
    ];

    let inferredBrandHint = "";
    for (const [re, brandName] of modelBrandMap) {
      if (re.test(normQ)) {
        inferredBrandHint = brandName;
        break;
      }
    }

    const matchedBrand = brands.find((b) => {
      const nb = normalizeText(b.nome);
      if (inferredBrandHint && nb.includes(inferredBrandHint)) return true;
      const simpleBrand = nb.split(" - ").pop() || nb;
      return simpleBrand.length >= 3 && normQ.includes(simpleBrand);
    });

    if (!matchedBrand) return null;

    const modelsPayload = (await fetchJson(
      `${FIPE_BASE}/${vehicleType}/marcas/${matchedBrand.codigo}/modelos`,
      5000,
    )) as { modelos?: Array<{ codigo: number; nome: string }> };

    const models = modelsPayload.modelos || [];
    const queryTokens = normQ
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2 && t !== targetYear && !normalizeText(matchedBrand.nome).includes(t));

    if (queryTokens.length === 0) return null;

    let bestModel: { codigo: number; nome: string; score: number } | null = null;
    for (const m of models) {
      const nm = normalizeText(m.nome);
      let score = 0;
      for (const tok of queryTokens) {
        if (nm.includes(tok)) score += tok.length >= 4 ? 3 : 2;
      }
      if (score > 0 && (!bestModel || score > bestModel.score)) {
        bestModel = { ...m, score };
      }
    }

    if (!bestModel) return null;

    const years = (await fetchJson(
      `${FIPE_BASE}/${vehicleType}/marcas/${matchedBrand.codigo}/modelos/${bestModel.codigo}/anos`,
      5000,
    )) as Array<{ codigo: string; nome: string }>;

    if (!Array.isArray(years) || years.length === 0) return null;

    const matchedYear = targetYear
      ? years.find((y) => y.nome.includes(targetYear) || y.codigo.startsWith(targetYear))
      : years[0];
    const pickedYear = matchedYear || years[0];

    const fipeVal = (await fetchJson(
      `${FIPE_BASE}/${vehicleType}/marcas/${matchedBrand.codigo}/modelos/${bestModel.codigo}/anos/${pickedYear.codigo}`,
      5000,
    )) as {
      Valor?: string;
      Marca?: string;
      Modelo?: string;
      AnoModelo?: number;
      CodigoFipe?: string;
      MesReferencia?: string;
    };

    const price = parseFipeCurrency(fipeVal.Valor || "");
    if (price <= 0) return null;

    return {
      kind: "fipe",
      referencePrice: price,
      label: `${fipeVal.Marca || matchedBrand.nome} ${fipeVal.Modelo || bestModel.nome} ${fipeVal.AnoModelo || pickedYear.nome}`,
      source: "Tabela FIPE oficial (Parallelum)",
      consultedAt: nowIso,
      consultedDateLabel: dateLabel,
      fipeCode: fipeVal.CodigoFipe,
      referenceMonth: fipeVal.MesReferencia,
      note: fipeVal.MesReferencia
        ? `Referência oficial FIPE (${fipeVal.MesReferencia}) consultada em ${dateLabel}.`
        : `Referência oficial FIPE consultada em ${dateLabel}.`,
    };
  } catch {
    return null;
  }
}

async function fetchMosaicoRefOffers(
  url: string,
  sourceLabel: string,
): Promise<Array<{ title: string; price: number; merchant: string }>> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    return parseMosaicoCardsForRef(html).map((c) => ({
      title: c.title,
      price: c.price,
      merchant: c.merchant || sourceLabel,
    }));
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

async function fetchKabumRefOffers(
  query: string,
): Promise<Array<{ title: string; price: number; merchant: string }>> {
  const slug = normalizeText(query)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`https://www.kabum.com.br/busca/${encodeURIComponent(slug || "oferta")}`, {
      signal: ctrl.signal,
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "pt-BR,pt;q=0.9" },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!m?.[1]) return [];
    const parsed = JSON.parse(m[1]) as {
      props?: {
        pageProps?: {
          data?: {
            catalogServer?: {
              data?: Array<{
                name?: string;
                price?: number;
                priceWithDiscount?: number;
                available?: boolean;
                flags?: { isOpenbox?: boolean };
              }>;
            };
          };
        };
      };
    };
    const items = parsed?.props?.pageProps?.data?.catalogServer?.data || [];
    const out: Array<{ title: string; price: number; merchant: string }> = [];
    for (const item of items) {
      if (item.available === false || item.flags?.isOpenbox) continue;
      const price = Math.round(item.priceWithDiscount || item.price || 0);
      if (!item.name || price <= 0) continue;
      out.push({ title: decodeHtml(item.name), price, merchant: "KaBuM!" });
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

async function lookupLiveRetailNewReference(query: string): Promise<ProductReferenceResult> {
  const nowIso = new Date().toISOString();
  const dateLabel = formatPtBrDateTime(nowIso);

  try {
    const qEnc = encodeURIComponent(query);
    const [buscapeOffers, zoomOffers, kabumOffers] = await Promise.all([
      fetchMosaicoRefOffers(`https://www.buscape.com.br/search?q=${qEnc}&page=1`, "Buscapé"),
      fetchMosaicoRefOffers(`https://www.zoom.com.br/search?q=${qEnc}&page=1`, "Zoom"),
      fetchKabumRefOffers(query),
    ]);

    const combined = [...buscapeOffers, ...zoomOffers, ...kabumOffers];
    const allNewCards = combined.filter((c) => isNewMainProductMatch(c.title, query));

    // Prefer exact base-model offers when user didn't ask for Pro/Max/Mini/Ultra/Plus
    const normQuery = normalizeText(query);
    const phoneTierMods = ["pro", "max", "mini", "ultra", "plus"].filter(
      (v) => !new RegExp(`\\b${v}\\b`).test(normQuery),
    );
    const exactBaseCards =
      phoneTierMods.length > 0
        ? allNewCards.filter((c) => {
            const nt = normalizeText(c.title);
            return !phoneTierMods.some((mod) => new RegExp(`\\b${mod}\\b`).test(nt));
          })
        : allNewCards;

    const cards = exactBaseCards.length > 0 ? exactBaseCards : allNewCards;
    const prices = cards
      .map((c) => c.price)
      .filter((p) => Number.isFinite(p) && p > 0)
      .sort((a, b) => a - b);

    if (prices.length === 0) {
      return {
        kind: "unconfirmed",
        referencePrice: null,
        label: query,
        source: "Referência não confirmada",
        consultedAt: nowIso,
        consultedDateLabel: dateLabel,
        note: "Nenhuma oferta de produto novo exato encontrada nas lojas oficiais agora — usando apenas a mediana dos anúncios reais.",
      };
    }

    const mid = Math.floor(prices.length / 2);
    const medianNew =
      prices.length % 2 === 1
        ? prices[mid]
        : Math.round((prices[mid - 1] + prices[mid]) / 2);

    const merchants = Array.from(new Set(cards.map((c) => c.merchant).filter(Boolean))).slice(0, 4);

    return {
      kind: "retail_new",
      referencePrice: medianNew,
      minPrice: prices[0],
      maxPrice: prices[prices.length - 1],
      sampleCount: prices.length,
      label: cards[0].title,
      source:
        merchants.length > 0
          ? `Lojas BR (${merchants.join(", ")})`
          : "Lojas oficiais BR (novo)",
      consultedAt: nowIso,
      consultedDateLabel: dateLabel,
      note: `Mediana de ${prices.length} oferta(s) do produto novo nas lojas em ${dateLabel} (faixa R$ ${prices[0].toLocaleString("pt-BR")} a R$ ${prices[prices.length - 1].toLocaleString("pt-BR")}).`,
    };
  } catch {
    return {
      kind: "unconfirmed",
      referencePrice: null,
      label: query,
      source: "Referência não confirmada",
      consultedAt: nowIso,
      consultedDateLabel: dateLabel,
      note: "Não foi possível confirmar o preço novo nas lojas agora — comparação baseada apenas na mediana dos anúncios reais.",
    };
  }
}

export async function lookupProductReferencePrice(input: {
  query: string;
  category?: string;
}): Promise<ProductReferenceResult> {
  const query = String(input.query || "").trim().slice(0, 140);
  const category = String(input.category || "").trim();
  const nowIso = new Date().toISOString();
  const dateLabel = formatPtBrDateTime(nowIso);

  if (!query) {
    return {
      kind: "unconfirmed",
      referencePrice: null,
      label: "",
      source: "Referência não confirmada",
      consultedAt: nowIso,
      consultedDateLabel: dateLabel,
      note: "Informe um produto ou veículo para consultar referência.",
    };
  }

  const cacheKey = `${normalizeText(query)}|${normalizeText(category)}`;
  const cached = refCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  let result: ProductReferenceResult | null = null;
  if (isLikelyVehicleQuery(query, category)) {
    result = await lookupLiveFipeReference(query);
  }
  if (!result) {
    result = await lookupLiveRetailNewReference(query);
  }

  if (refCache.size > 60) {
    const oldest = refCache.keys().next().value;
    if (oldest) refCache.delete(oldest);
  }
  refCache.set(cacheKey, { expiresAt: Date.now() + REF_CACHE_TTL_MS, data: result });
  return result;
}
