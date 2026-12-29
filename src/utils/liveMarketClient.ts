import type {
  CategoryId,
  MarketplaceId,
  MarketplaceScanStatus,
  RadarListing,
} from "../types/radar";
import { buildMarketplaceSearchUrls } from "./radarEngine";

const FIPE_DIRECT_BASE = "https://parallelum.com.br/fipe/api/v1";

export async function fetchApiJsonSafe<T>(
  url: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; staticFallback: boolean; error: string }> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return {
        ok: false,
        staticFallback: true,
        error: "Servidor de API indisponível neste ambiente estático.",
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
  } catch {
    return {
      ok: false,
      staticFallback: true,
      error: "Sem resposta do servidor de API (modo navegador estático).",
    };
  }
}

async function tryBrowserDirectMercadoLivre(params: {
  query: string;
  city: string;
  category: CategoryId;
  maxPrice: number;
}): Promise<RadarListing[]> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  try {
    const mlUrl = `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(params.query)}&limit=12`;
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
        item.permalink &&
        (params.maxPrice <= 0 || item.price <= params.maxPrice * 1.45),
    );

    return filtered.slice(0, 10).map((item, idx) => {
      const addrCity = item.address?.city_name
        ? `${item.address.city_name}${item.address.state_name ? ` - ${item.address.state_name}` : ""}`
        : params.city;
      return {
        id: `ml-browser-${item.id || idx}`,
        title: item.title!,
        category: params.category,
        marketplace: "Mercado Livre",
        city: addrCity,
        distanceKm: 12 + idx * 8,
        price: Math.round(item.price || 0),
        description: `Anúncio real lido direto da busca pública do Mercado Livre${item.condition === "used" ? " · Usado" : item.condition === "new" ? " · Novo" : ""}${item.seller?.nickname ? ` · Vendedor: ${item.seller.nickname}` : ""}.`,
        photoUrl: item.thumbnail?.replace(/^http:\/\//i, "https://"),
        originalUrl: item.permalink,
        sellerName: item.seller?.nickname,
        sellerAccountAgeDays: 365,
        sellerCompletedSales: 10,
        isExample: false,
        sourceLabel: "Anúncio real · Mercado Livre",
        radarAngleDeg: (idx * 37 + 22) % 360,
        radarRadiusPct: 30 + ((idx * 13) % 52),
        postedLabel: "Ao vivo agora",
      };
    });
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}

export async function runLiveRadarScan(params: {
  query: string;
  city: string;
  maxPrice: number;
  category: CategoryId;
  marketplaces: MarketplaceId[];
}): Promise<{
  listings: RadarListing[];
  statuses: MarketplaceScanStatus[];
  backendAvailable: boolean;
}> {
  const searchUrls = buildMarketplaceSearchUrls(params.query, params.city, params.maxPrice);

  // 1. Try server-side scan first (zero browser console errors when Express backend is present)
  let backendAvailable = false;
  let serverListings: RadarListing[] = [];
  let serverStatuses: Array<{
    marketplace: string;
    state: "live_ok" | "blocked_open_direct" | "manual_only";
    foundCount: number;
    message: string;
  }> = [];

  const serverRes = await fetchApiJsonSafe<{
    listings: Array<Omit<RadarListing, "category">>;
    statuses: typeof serverStatuses;
  }>("/api/radar/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: params.query,
      city: params.city,
      maxPrice: params.maxPrice,
      marketplaces: params.marketplaces,
      category: params.category,
    }),
  });

  if (serverRes.ok) {
    backendAvailable = true;
    serverListings = (serverRes.data.listings || []).map((l) => ({
      ...l,
      category: params.category,
    }));
    serverStatuses = serverRes.data.statuses || [];
  }

  // 2. If running statically (e.g., Vercel without /api/*), try browser-direct public Mercado Livre read
  //    from the user's residential IP (which often succeeds even when datacenter IPs get 403).
  let browserMlListings: RadarListing[] = [];
  if (!backendAvailable && params.marketplaces.includes("Mercado Livre")) {
    browserMlListings = await tryBrowserDirectMercadoLivre({
      query: params.query,
      city: params.city,
      category: params.category,
      maxPrice: params.maxPrice,
    });
  }

  const finalListings =
    browserMlListings.length > 0 ? browserMlListings : serverListings;

  const statuses: MarketplaceScanStatus[] = params.marketplaces.map((mp) => {
    if (mp === "Mercado Livre" && browserMlListings.length > 0) {
      return {
        marketplace: mp,
        state: "live_ok",
        foundCount: browserMlListings.length,
        searchUrl: searchUrls[mp],
        message: `${browserMlListings.length} anúncio(s) real(is) lido(s) ao vivo no navegador.`,
      };
    }

    const fromServer = serverStatuses.find((s) => s.marketplace === mp);
    if (fromServer) {
      return {
        marketplace: mp,
        state: fromServer.state,
        foundCount: fromServer.foundCount,
        searchUrl: searchUrls[mp],
        message: fromServer.message,
      };
    }

    if (mp === "Mercado Livre") {
      return {
        marketplace: mp,
        state: "blocked_open_direct",
        foundCount: 0,
        searchUrl: searchUrls[mp],
        message:
          "Busca pública bloqueou leitura automática — abra a busca oficial em nova aba e cole o anúncio aqui.",
      };
    }

    return {
      marketplace: mp,
      state: "manual_only",
      foundCount: 0,
      searchUrl: searchUrls[mp],
      message:
        "Exige acesso direto sem API aberta — abra a busca real em nova aba e importe o anúncio aqui.",
    };
  });

  return { listings: finalListings, statuses, backendAvailable };
}

export async function tryImportPublicAdUrl(url: string): Promise<{
  readable: boolean;
  reason?: string;
  data?: {
    title: string;
    description: string;
    photoUrl?: string;
    price: number;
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

  // Direct CORS fallback for static Vercel deploy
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
