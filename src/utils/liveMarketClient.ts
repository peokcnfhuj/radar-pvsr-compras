import type {
  CategoryId,
  ListingCondition,
  MarketplaceId,
  MarketplaceScanStatus,
  ProductReferenceInfo,
  RadarListing,
  RetailerSourceStatus,
  ScanSummaryInfo,
} from "../types/radar";
import { buildMarketplaceSearchUrls, upgradeMercadoLivrePhotoUrl } from "./radarEngine";

const FIPE_DIRECT_BASE = "https://parallelum.com.br/fipe/api/v1";

export async function fetchApiJsonSafe<T>(
  url: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; staticFallback: boolean; error: string }> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const snippet = (await res.text()).slice(0, 140).replace(/\s+/g, " ").trim();
      return {
        ok: false,
        staticFallback: res.status === 404,
        error: `HTTP ${res.status} na rota ${url}${snippet ? ` (${snippet})` : ""}`,
      };
    }
    const json = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        staticFallback: false,
        error: String(json?.error || `Erro HTTP ${res.status}`),
      };
    }
    return { ok: true, data: json as T };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    return {
      ok: false,
      staticFallback: true,
      error: err instanceof Error ? err.message : "Sem resposta do servidor de API.",
    };
  }
}

async function tryBrowserDirectMercadoLivre(params: {
  query: string;
  city: string;
  category: CategoryId;
  signal?: AbortSignal;
}): Promise<RadarListing[]> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  const onOuterAbort = () => controller.abort();
  params.signal?.addEventListener("abort", onOuterAbort);

  try {
    const mlUrl = `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(
      params.query,
    )}&limit=25`;
    const res = await fetch(mlUrl, { signal: controller.signal });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        price?: number;
        thumbnail?: string;
        permalink?: string;
        address?: { city_name?: string; state_name?: string };
        shipping?: { free_shipping?: boolean };
        installments?: { quantity?: number; amount?: number; rate?: number };
        seller?: { nickname?: string };
        condition?: string;
      }>;
    };
    const results = Array.isArray(data?.results) ? data.results : [];
    const filtered = results.filter(
      (item) =>
        item.title &&
        typeof item.price === "number" &&
        item.price > 0 &&
        item.permalink,
    );

    return filtered.slice(0, 20).map((item, idx) => {
      const addrCity = item.address?.city_name
        ? `${item.address.city_name}${item.address.state_name ? ` - ${item.address.state_name}` : ""}`
        : params.city;
      const condLabel: ListingCondition | undefined =
        item.condition === "used"
          ? "Usado"
          : item.condition === "new"
            ? "Novo"
            : undefined;
      const freeShip = Boolean(item.shipping?.free_shipping);
      const instText =
        item.installments?.quantity && item.installments?.amount
          ? `${item.installments.quantity}x R$ ${Math.round(item.installments.amount)}${
              item.installments.rate === 0 ? " sem juros" : ""
            }`
          : undefined;
      return {
        id: `ml-browser-${item.id || idx}`,
        title: item.title!,
        category: params.category,
        marketplace: "Mercado Livre",
        city: addrCity,
        distanceKm: 14 + idx * 6,
        price: Math.round(item.price || 0),
        shippingCost: freeShip ? 0 : null,
        freeShipping: freeShip,
        installmentsText: instText,
        warrantyOrInvoice: condLabel === "Novo",
        condition: condLabel,
        description: `Anúncio real lido direto da API pública do Mercado Livre${condLabel ? ` · ${condLabel}` : ""}${freeShip ? " · Frete grátis" : ""}${item.seller?.nickname ? ` · Vendedor: ${item.seller.nickname}` : ""}.`,
        photoUrl: upgradeMercadoLivrePhotoUrl(item.thumbnail),
        originalUrl: item.permalink,
        sellerName: item.seller?.nickname,
        sellerAccountAgeDays: 365,
        sellerCompletedSales: 10,
        isExample: false,
        sourceLabel: "Anúncio real · Mercado Livre (navegador)",
        radarAngleDeg: (idx * 37 + 22) % 360,
        radarRadiusPct: 26 + ((idx * 13) % 56),
        postedLabel: "Ao vivo agora",
      };
    });
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
    params.signal?.removeEventListener("abort", onOuterAbort);
  }
}

export async function fetchReferencePriceLive(params: {
  query: string;
  category: CategoryId;
  signal?: AbortSignal;
}): Promise<ProductReferenceInfo> {
  const res = await fetchApiJsonSafe<ProductReferenceInfo>("/api/radar/reference-price", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: params.query,
      category: params.category,
    }),
    signal: params.signal,
  });

  if (res.ok) {
    return res.data;
  }

  const nowIso = new Date().toISOString();
  return {
    kind: "unconfirmed",
    referencePrice: null,
    label: params.query,
    source: "Referência não confirmada",
    consultedAt: nowIso,
    consultedDateLabel: new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(nowIso)),
    note: `Não foi possível consultar o preço de referência externo agora (${res.error}) — usando apenas a mediana dos anúncios reais.`,
  };
}

export async function runLiveRadarScan(params: {
  query: string;
  city: string;
  maxPrice: number;
  category: CategoryId;
  marketplaces: MarketplaceId[];
  maxPagesPerSource?: number;
  signal?: AbortSignal;
}): Promise<{
  listings: RadarListing[];
  statuses: MarketplaceScanStatus[];
  retailerStatuses: RetailerSourceStatus[];
  summary: ScanSummaryInfo;
  referenceInfo: ProductReferenceInfo;
  backendAvailable: boolean;
  backendError?: string;
}> {
  const searchUrls = buildMarketplaceSearchUrls(params.query, params.city, params.maxPrice);

  let backendAvailable = false;
  let backendError: string | undefined;
  let serverListings: RadarListing[] = [];
  let serverStatuses: Array<{
    marketplace: MarketplaceId;
    state: "live_ok" | "blocked_open_direct" | "manual_only";
    foundCount: number;
    rawScannedCount?: number;
    pagesScanned?: number;
    httpStatus?: number;
    errorDetail?: string;
    message: string;
  }> = [];
  let retailerStatuses: RetailerSourceStatus[] = [];
  let serverSummary: ScanSummaryInfo | null = null;

  // Run multi-source server scan AND live FIPE/retail reference lookup in parallel!
  const [serverRes, referenceInfo] = await Promise.all([
    fetchApiJsonSafe<{
      listings: Array<Omit<RadarListing, "category">>;
      statuses: typeof serverStatuses;
      retailerStatuses?: RetailerSourceStatus[];
      summary: ScanSummaryInfo;
    }>("/api/radar/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: params.query,
        city: params.city,
        maxPrice: params.maxPrice,
        marketplaces: params.marketplaces,
        category: params.category,
        maxPagesPerSource: params.maxPagesPerSource || 4,
      }),
      signal: params.signal,
    }),
    fetchReferencePriceLive({
      query: params.query,
      category: params.category,
      signal: params.signal,
    }),
  ]);

  if (serverRes.ok) {
    backendAvailable = true;
    serverListings = (serverRes.data.listings || []).map((l) => ({
      ...l,
      category: params.category,
      fipeReference:
        referenceInfo.kind === "fipe" && referenceInfo.referencePrice
          ? {
              code: referenceInfo.fipeCode || "FIPE",
              value: referenceInfo.referencePrice,
              month: referenceInfo.referenceMonth || referenceInfo.consultedDateLabel,
              vehicleLabel: referenceInfo.label,
            }
          : l.fipeReference,
    }));
    serverStatuses = serverRes.data.statuses || [];
    retailerStatuses = serverRes.data.retailerStatuses || [];
    serverSummary = serverRes.data.summary || null;
  } else {
    backendError = serverRes.error;
  }

  // Only try direct browser ML API in pure static mode (no server), preventing redundant 403 console noise
  const shouldTryBrowserMl =
    params.marketplaces.includes("Mercado Livre") && !backendAvailable;

  let browserMlListings: RadarListing[] = [];
  if (shouldTryBrowserMl && !params.signal?.aborted) {
    browserMlListings = await tryBrowserDirectMercadoLivre({
      query: params.query,
      city: params.city,
      category: params.category,
      signal: params.signal,
    });
  }

  // Merge browser ML listings (if any) with server listings and deduplicate cleanly
  const mergedListings: RadarListing[] = [];
  const seenKeys = new Set<string>();
  for (const item of [...browserMlListings, ...serverListings]) {
    const key = `${(item.originalUrl || item.id).split("#")[0].toLowerCase()}|${Math.round(item.price)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    mergedListings.push(item);
  }

  // Build ordered status list: put Lojas BR first when it has real live results, then selected marketplaces
  const statusMarketplaces: MarketplaceId[] = [];
  if (serverStatuses.some((s) => s.marketplace === "Lojas BR")) {
    statusMarketplaces.push("Lojas BR");
  }
  for (const mp of params.marketplaces) {
    if (!statusMarketplaces.includes(mp)) statusMarketplaces.push(mp);
  }

  const statuses: MarketplaceScanStatus[] = statusMarketplaces.map((mp) => {
    if (mp === "Mercado Livre" && browserMlListings.length > 0) {
      return {
        marketplace: mp,
        state: "live_ok",
        foundCount: browserMlListings.length,
        rawScannedCount: browserMlListings.length,
        pagesScanned: 1,
        httpStatus: 200,
        searchUrl: searchUrls[mp],
        message: `${browserMlListings.length} anúncio(s) real(is) lido(s) ao vivo direto pelo seu navegador.`,
      };
    }

    const fromServer = serverStatuses.find((s) => s.marketplace === mp);
    if (fromServer) {
      return {
        marketplace: mp,
        state: fromServer.state,
        foundCount: fromServer.foundCount,
        rawScannedCount: fromServer.rawScannedCount,
        pagesScanned: fromServer.pagesScanned,
        httpStatus: fromServer.httpStatus,
        errorDetail: fromServer.errorDetail,
        searchUrl: searchUrls[mp],
        message: fromServer.message,
      };
    }

    if (mp === "Facebook Marketplace") {
      return {
        marketplace: mp,
        state: "manual_only",
        foundCount: 0,
        rawScannedCount: 0,
        pagesScanned: 0,
        errorDetail: "Exige login na sua conta do Facebook.",
        searchUrl: searchUrls[mp],
        message:
          "Exige login na sua conta — abra a busca real ou use a Extensão Chrome Radar PVSR logado.",
      };
    }

    return {
      marketplace: mp,
      state: "blocked_open_direct",
      foundCount: 0,
      rawScannedCount: 0,
      pagesScanned: 1,
      errorDetail: backendError
        ? `Falha no servidor de varredura: ${backendError}`
        : "Leitura automática bloqueada nesta fonte.",
      searchUrl: searchUrls[mp],
      message: backendError
        ? `Erro real do servidor (${backendError}) — abra a busca oficial em nova aba.`
        : "Fonte bloqueou leitura automática — abra a busca oficial em nova aba ou use a Extensão Chrome.",
    };
  });

  const summary: ScanSummaryInfo = serverSummary
    ? {
        ...serverSummary,
        totalScannedRaw: serverSummary.totalScannedRaw + browserMlListings.length,
        totalAfterDedupe: mergedListings.length,
        totalReturned: mergedListings.length,
        sourcesWithResults: Array.from(
          new Set(mergedListings.map((l) => l.merchantName || l.marketplace)),
        ),
      }
    : {
        query: params.query,
        city: params.city,
        totalScannedRaw: mergedListings.length,
        totalAfterDedupe: mergedListings.length,
        totalReturned: mergedListings.length,
        totalPagesScanned: browserMlListings.length > 0 ? 1 : 0,
        sourcesWithResults: Array.from(
          new Set(mergedListings.map((l) => l.merchantName || l.marketplace)),
        ),
        cached: false,
        scannedAt: new Date().toISOString(),
      };

  return {
    listings: mergedListings,
    statuses,
    retailerStatuses,
    summary,
    referenceInfo,
    backendAvailable,
    backendError,
  };
}

export async function tryImportPublicAdUrl(url: string): Promise<{
  readable: boolean;
  reason?: string;
  data?: {
    title: string;
    description: string;
    photoUrl?: string;
    price: number;
    condition?: ListingCondition;
    originalUrl: string;
  };
}> {
  const res = await fetchApiJsonSafe<{
    readable: boolean;
    reason?: string;
    data?: {
      title: string;
      description: string;
      photoUrl?: string;
      price: number;
      condition?: ListingCondition;
      originalUrl: string;
    };
  }>("/api/radar/import-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

  if (res.ok) {
    return res.data;
  }

  return {
    readable: false,
    reason:
      "Modo estático (Vercel/navegador): leitura automática de HTML bloqueada por CORS. Cole o texto e o preço do anúncio para importar e analisar na hora.",
  };
}

// Live FIPE fetch that works BOTH with Express backend AND purely static on Vercel
export async function fetchFipeLive<T>(
  kind: "brands" | "models" | "years" | "value",
  params: {
    vehicleType: "carros" | "motos" | "caminhoes";
    brandCode?: string;
    modelCode?: string;
    yearCode?: string;
  },
): Promise<{ data: T; source: string }> {
  const qs = new URLSearchParams({ vehicleType: params.vehicleType });
  if (params.brandCode) qs.set("brandCode", params.brandCode);
  if (params.modelCode) qs.set("modelCode", params.modelCode);
  if (params.yearCode) qs.set("yearCode", params.yearCode);

  const apiRes = await fetchApiJsonSafe<{ data: T; source: string }>(
    `/api/fipe/${kind}?${qs.toString()}`,
  );
  if (apiRes.ok) {
    return apiRes.data;
  }

  let directUrl = `${FIPE_DIRECT_BASE}/${params.vehicleType}/marcas`;
  if (kind === "models") {
    directUrl = `${FIPE_DIRECT_BASE}/${params.vehicleType}/marcas/${params.brandCode}/modelos`;
  } else if (kind === "years") {
    directUrl = `${FIPE_DIRECT_BASE}/${params.vehicleType}/marcas/${params.brandCode}/modelos/${params.modelCode}/anos`;
  } else if (kind === "value") {
    directUrl = `${FIPE_DIRECT_BASE}/${params.vehicleType}/marcas/${params.brandCode}/modelos/${params.modelCode}/anos/${params.yearCode}`;
  }

  const direct = await fetch(directUrl, { headers: { Accept: "application/json" } });
  if (!direct.ok) {
    throw new Error("Não foi possível consultar a Tabela FIPE no momento.");
  }
  const data = (await direct.json()) as T;
  return { data, source: "Tabela FIPE oficial (consulta direta ao vivo)" };
}
