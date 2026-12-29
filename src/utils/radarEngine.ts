import type {
  CategoryId,
  DataFeedMode,
  DefectAndFinancingAnalysis,
  EnrichedListing,
  InventoryItem,
  MarginInput,
  MarginResult,
  MarketplaceId,
  MarketplaceScanStatus,
  PriceStats,
  RadarBriefing,
  RadarListing,
  RiskLevel,
  ScamAnalysis,
} from "../types/radar";

export const ALL_CATEGORIES: CategoryId[] = [
  "Veículos",
  "Celulares",
  "Eletrônicos",
  "Games",
  "Móveis",
  "Moda",
  "Ferramentas",
  "Casa",
];

export const ALL_MARKETPLACES: MarketplaceId[] = [
  "Facebook Marketplace",
  "Mercado Livre",
  "Shopee",
  "OLX",
  "AliExpress",
];

export const MARKETPLACE_FEE_PRESETS: Record<
  MarketplaceId | "Venda Direta",
  { feePct: number; fixedFee: number; label: string }
> = {
  "Facebook Marketplace": { feePct: 0, fixedFee: 0, label: "Facebook / Presencial (0%)" },
  "Venda Direta": { feePct: 0, fixedFee: 0, label: "Venda Direta / Pix (0%)" },
  OLX: { feePct: 10, fixedFee: 0, label: "OLX Pay (~10%)" },
  "Mercado Livre": { feePct: 12, fixedFee: 6, label: "Mercado Livre Clássico (~12% + R$ 6)" },
  Shopee: { feePct: 14, fixedFee: 4, label: "Shopee Padrão (~14% + R$ 4)" },
  AliExpress: { feePct: 8, fixedFee: 0, label: "AliExpress (~8%)" },
};

const VALID_UFS = new Set([
  "ac", "al", "ap", "am", "ba", "ce", "df", "es", "go", "ma", "mt", "ms",
  "mg", "pa", "pb", "pr", "pe", "pi", "rj", "rn", "rs", "ro", "rr", "sc",
  "sp", "se", "to",
]);

export function extractStateUf(city: string): string | null {
  const match = city.match(/-\s*([A-Za-z]{2})\b/);
  if (!match) return null;
  const uf = match[1].toLowerCase();
  return VALID_UFS.has(uf) ? uf : null;
}

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatBRLDetailed(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function calculatePriceStats(prices: number[]): PriceStats {
  const valid = prices
    .filter((p) => Number.isFinite(p) && p > 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) {
    return { count: 0, average: 0, median: 0, min: 0, max: 0 };
  }

  const sum = valid.reduce((acc, v) => acc + v, 0);
  const mid = Math.floor(valid.length / 2);
  const median =
    valid.length % 2 === 0
      ? Math.round((valid[mid - 1] + valid[mid]) / 2)
      : valid[mid];

  return {
    count: valid.length,
    average: Math.round(sum / valid.length),
    median,
    min: valid[0],
    max: valid[valid.length - 1],
  };
}

export function calculateDiscountVsMedian(price: number, median: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(median) || median <= 0) {
    return 0;
  }
  return Math.round(((median - price) / median) * 100);
}

const DEFECT_PATTERNS: Array<{ regex: RegExp; label: string; repairEstimate: number }> = [
  { regex: /tela\s+(trincad[ao]|quebrad[ao]|rachad[ao]|manchad[ao]|listra)/i, label: "Tela danificada / trincada", repairEstimate: 420 },
  { regex: /(sem\s+face\s*id|face\s*id\s+(não|nao)\s+funciona|biometria\s+(não|nao))/i, label: "Face ID / biometria inoperante", repairEstimate: 350 },
  { regex: /(bateria\s+(viciada|ruim|abaixo|7[0-9]%|6[0-9]%)|trocar\s+bateria)/i, label: "Bateria desgastada", repairEstimate: 220 },
  { regex: /(não\s+liga|nao\s+liga|para\s+retirada\s+de\s+peças|no\s+estado)/i, label: "Equipamento não liga / para peças", repairEstimate: 550 },
  { regex: /(trincad[ao]|quebrad[ao]|amassad[ao]|avaria|defeito|precisa\s+de?\s*reparo)/i, label: "Sinal de avaria ou necessidade de reparo", repairEstimate: 280 },
  { regex: /(risco|arranh[aã]o|detalhe\s+est[ée]tico|marcas\s+de\s+uso|descascad[ao])/i, label: "Detalhe estético / marcas de uso", repairEstimate: 110 },
  { regex: /(sem\s+carregador|sem\s+caixa|sem\s+controle|falta\s+peça|faltando)/i, label: "Acessório ou peça faltando", repairEstimate: 140 },
  { regex: /(funilaria|motor\s+fazendo\s+barulho|câmbio|embreagem|suspensão|pneu\s+careca)/i, label: "Manutenção mecânica ou funilaria", repairEstimate: 1600 },
];

const FINANCING_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /(assumir\s+financiamento|transferir\s+financiamento|financiado|alienado)/i, label: "Bem financiado / alienado — confira saldo devedor" },
  { regex: /(entrada\s*\+?\s*\d+|mais\s+\d+\s*(x|vezes|parcelas))/i, label: "Preço anunciado pode ser apenas a entrada + parcelas" },
  { regex: /(cons[óo]rcio|carta\s+contemplada)/i, label: "Consórcio / carta — verifique taxa administrativa e parcelas" },
  { regex: /(leil[ãa]o|sinistro|recuperado\s+de\s+seguradora|pequena\s+monta|m[ée]dia\s+monta)/i, label: "Histórico de leilão ou sinistro (desvaloriza na revenda)" },
  { regex: /(ipva\s+(atrasado|pendente)|multas\s+a\s+pagar|doc\s+pendente|np\b|só\s+rodar)/i, label: "Pendência documental / débitos ou veículo NP" },
  { regex: /(\d{1,2}x\s+(de|sem\s+juros|no\s+cart[ãa]o))/i, label: "Condição parcelada citada no anúncio" },
];

export function detectDefectsAndFinancing(
  title: string,
  description: string,
  category?: CategoryId,
): DefectAndFinancingAnalysis {
  const combined = `${title} ${description}`;
  const defects: string[] = [];
  let estimatedRepairCost = 0;

  for (const item of DEFECT_PATTERNS) {
    if (item.regex.test(combined)) {
      if (!defects.includes(item.label)) {
        defects.push(item.label);
        const multiplier = category === "Veículos" && item.repairEstimate < 500 ? 3 : 1;
        estimatedRepairCost += item.repairEstimate * multiplier;
      }
    }
  }

  const financingFlags: string[] = [];
  for (const item of FINANCING_PATTERNS) {
    if (item.regex.test(combined) && !financingFlags.includes(item.label)) {
      financingFlags.push(item.label);
    }
  }

  let detectedInstallmentTotal: number | null = null;
  const entryMatch = combined.match(/entrada\s*(?:de\s*)?(?:r\$\s*)?([\d.]+)/i);
  const parcMatch = combined.match(/(\d{1,2})\s*(?:x|vezes|parcelas)\s*(?:de\s*)?(?:r\$\s*)?([\d.]+)/i);

  if (parcMatch) {
    const qty = Number(parcMatch[1]);
    const val = Number(parcMatch[2].replace(/\./g, ""));
    const entry = entryMatch ? Number(entryMatch[1].replace(/\./g, "")) : 0;
    if (qty > 1 && val > 0) {
      detectedInstallmentTotal = entry + qty * val;
    }
  }

  return {
    defects,
    estimatedRepairCost,
    financingFlags,
    detectedInstallmentTotal,
  };
}

export function analyzeScamRisk(params: {
  price: number;
  referenceMedian: number;
  title: string;
  description: string;
  sellerAccountAgeDays?: number;
  sellerCompletedSales?: number;
  hasSuspiciousPhotoText?: boolean;
  fipeValue?: number;
}): ScamAnalysis {
  const combined = `${params.title} ${params.description}`;
  const reasons: string[] = [];
  let score = 0;

  const benchmark = params.fipeValue && params.fipeValue > 0 ? params.fipeValue : params.referenceMedian;
  if (benchmark > 0 && params.price > 0) {
    const pctBelow = ((benchmark - params.price) / benchmark) * 100;
    if (pctBelow >= 45) {
      score += 42;
      reasons.push(
        `Preço ${Math.round(pctBelow)}% abaixo da referência comum — sinal forte de anúncio isca ou valor apenas de entrada.`,
      );
    } else if (pctBelow >= 30) {
      score += 22;
      reasons.push(
        `Preço ${Math.round(pctBelow)}% abaixo da mediana de mercado — exige conferência rigorosa antes de pagar.`,
      );
    }
  }

  if (/(pix\s+antecipado|sinal\s+(no\s+)?pix|pague?\s+antes|dep[óo]sito\s+para\s+segurar|taxa\s+de\s+entrega\s+antecipada|reserva\s+via\s+pix)/i.test(combined)) {
    score += 45;
    reasons.push("Pedido de pagamento antecipado, sinal via Pix ou taxa prévia para segurar o produto.");
  }

  if (/(chama\s+no\s+(zap|whats)|s[óo]\s+pelo\s+whatsapp|link\s+externo|fora\s+da\s+plataforma|pagar\s+por\s+fora|mercado\s+pago\s+no\s+e-?mail)/i.test(combined)) {
    score += 25;
    reasons.push("Tentativa de levar a negociação ou pagamento para fora da proteção da plataforma.");
  }

  if (/(urgente\s+hoje|preciso\s+do\s+dinheiro\s+agora|viajando\s+amanh[ãa]|motivo\s+viagem|primo\s+vai\s+entregar|terceiro\s+vai\s+mostrar)/i.test(combined)) {
    score += 24;
    reasons.push("Padrão clássico de urgência artificial ou intermediação por terceiro (golpe do intermediário).");
  }

  if (
    params.sellerAccountAgeDays !== undefined &&
    params.sellerAccountAgeDays < 30 &&
    (params.sellerCompletedSales ?? 0) === 0
  ) {
    score += 20;
    reasons.push("Perfil de vendedor muito recente e sem histórico comprovado de vendas.");
  } else if (params.sellerCompletedSales !== undefined && params.sellerCompletedSales === 0) {
    score += 10;
    reasons.push("Vendedor sem histórico de vendas anteriores concluídas.");
  }

  if (params.hasSuspiciousPhotoText || /(foto\s+ilustrativa|print\s+de\s+tela|sem\s+nota\s+e\s+sem\s+caixa)/i.test(combined)) {
    score += 16;
    reasons.push("Indício de foto ilustrativa/genérica ou texto com poucos detalhes verificáveis.");
  }

  const clamped = Math.min(100, score);
  let level: RiskLevel = "Baixo";
  if (clamped >= 65) {
    level = "Crítico";
  } else if (clamped >= 40) {
    level = "Alto";
  } else if (clamped >= 20) {
    level = "Moderado";
  }

  if (reasons.length === 0) {
    reasons.push("Nenhum padrão clássico de golpe detectado automaticamente. Ainda assim, valide presencialmente ou use pagamento protegido.");
  }

  return { score: clamped, level, reasons };
}

export function calculateResaleMargin(input: MarginInput): MarginResult {
  const purchasePrice = Math.max(0, input.purchasePrice);
  const purchaseShipping = Math.max(0, input.purchaseShipping);
  const repairCost = Math.max(0, input.repairCost);
  const otherCosts = Math.max(0, input.otherCosts);
  const resalePrice = Math.max(0, input.resalePrice);
  const platformFeePct = Math.max(0, input.platformFeePct);
  const platformFixedFee = Math.max(0, input.platformFixedFee);
  const resaleShipping = Math.max(0, input.resaleShipping);

  const totalCost = Math.round(purchasePrice + purchaseShipping + repairCost + otherCosts);
  const platformFeeTotal = Math.round((resalePrice * platformFeePct) / 100 + platformFixedFee);
  const netRevenue = Math.round(resalePrice - platformFeeTotal - resaleShipping);
  const netProfit = Math.round(netRevenue - totalCost);
  const marginPct = resalePrice > 0 ? Math.round((netProfit / resalePrice) * 1000) / 10 : 0;
  const roiPct = totalCost > 0 ? Math.round((netProfit / totalCost) * 1000) / 10 : 0;

  const feeDivisor = Math.max(0.5, 1 - platformFeePct / 100);
  const suggestedConservativePrice = Math.round(
    (totalCost * 1.15 + resaleShipping + platformFixedFee) / feeDivisor,
  );
  const suggestedTargetPrice = Math.round(
    (totalCost * 1.28 + resaleShipping + platformFixedFee) / feeDivisor,
  );

  return {
    totalCost,
    platformFeeTotal,
    netRevenue,
    netProfit,
    marginPct,
    roiPct,
    suggestedConservativePrice,
    suggestedTargetPrice,
  };
}

export function enrichListings(listings: RadarListing[]): {
  stats: PriceStats;
  items: EnrichedListing[];
} {
  const rawStats = calculatePriceStats(listings.map((l) => l.price));

  const cleanPrices = listings
    .filter((l) => {
      const prelim = analyzeScamRisk({
        price: l.price,
        referenceMedian: rawStats.median,
        title: l.title,
        description: l.description,
        sellerAccountAgeDays: l.sellerAccountAgeDays,
        sellerCompletedSales: l.sellerCompletedSales,
        hasSuspiciousPhotoText: l.hasSuspiciousPhotoText,
        fipeValue: l.fipeReference?.value,
      });
      return prelim.level !== "Crítico";
    })
    .map((l) => l.price);

  const stats =
    cleanPrices.length >= 2 ? calculatePriceStats(cleanPrices) : rawStats;
  const resaleCeiling =
    cleanPrices.length >= 2
      ? Math.round((stats.median + stats.max) / 2)
      : Math.round(stats.median * 1.12);

  const items: EnrichedListing[] = listings.map((listing) => {
    const benchmark = listing.fipeReference?.value || stats.median || listing.price;
    const discountVsMedianPct = calculateDiscountVsMedian(listing.price, benchmark);
    const scam = analyzeScamRisk({
      price: listing.price,
      referenceMedian: stats.median,
      title: listing.title,
      description: listing.description,
      sellerAccountAgeDays: listing.sellerAccountAgeDays,
      sellerCompletedSales: listing.sellerCompletedSales,
      hasSuspiciousPhotoText: listing.hasSuspiciousPhotoText,
      fipeValue: listing.fipeReference?.value,
    });
    const defectsAndFinancing = detectDefectsAndFinancing(
      listing.title,
      listing.description,
      listing.category,
    );

    const targetResalePrice = listing.fipeReference?.value
      ? Math.round(listing.fipeReference.value * 0.96)
      : Math.max(resaleCeiling, Math.round(benchmark * 1.04));

    const resaleFeePct = listing.category === "Veículos" ? 0 : 4;
    const estimatedResale = calculateResaleMargin({
      purchasePrice: listing.price,
      purchaseShipping: listing.marketplace === "AliExpress" ? 45 : 20,
      repairCost: defectsAndFinancing.estimatedRepairCost,
      otherCosts: 0,
      resalePrice: targetResalePrice,
      platformFeePct: resaleFeePct,
      platformFixedFee: 0,
      resaleShipping: listing.category === "Veículos" ? 0 : 25,
    });

    const isOpportunity =
      discountVsMedianPct >= 10 &&
      scam.level !== "Crítico" &&
      estimatedResale.netProfit > 0;

    return {
      ...listing,
      discountVsMedianPct,
      isOpportunity,
      scam,
      defectsAndFinancing,
      estimatedResale,
    };
  });

  return { stats, items };
}

export function detectMarketplaceFromUrl(url: string): MarketplaceId | null {
  const lower = url.toLowerCase();
  if (lower.includes("mercadolivre.com") || lower.includes("mercadolibre.com")) {
    return "Mercado Livre";
  }
  if (lower.includes("olx.com")) return "OLX";
  if (lower.includes("facebook.com/marketplace") || lower.includes("fb.com")) {
    return "Facebook Marketplace";
  }
  if (lower.includes("shopee.com")) return "Shopee";
  if (lower.includes("aliexpress.com")) return "AliExpress";
  return null;
}

export function parsePastedAdText(params: {
  rawText: string;
  rawUrl?: string;
  fallbackCity: string;
  fallbackCategory: CategoryId;
  fallbackMarketplace: MarketplaceId;
  manualPrice?: number;
}): {
  title: string;
  price: number;
  marketplace: MarketplaceId;
  city: string;
  description: string;
  originalUrl?: string;
} {
  const cleanedLines = params.rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const detectedMp =
    (params.rawUrl ? detectMarketplaceFromUrl(params.rawUrl) : null) ||
    detectMarketplaceFromUrl(params.rawText) ||
    params.fallbackMarketplace;

  let price = params.manualPrice && params.manualPrice > 0 ? params.manualPrice : 0;
  if (price <= 0) {
    const brlMatch = params.rawText.match(/r\$\s*([\d.]+)(?:,\d{2})?/i);
    if (brlMatch?.[1]) {
      price = Number(brlMatch[1].replace(/\./g, "")) || 0;
    }
  }

  const cityMatch = params.rawText.match(
    /\b([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Úa-zà-ú]+){0,2}\s*-\s*[A-Z]{2})\b/,
  );

  const titleCandidate =
    cleanedLines.find((line) => line.length >= 6 && !/^https?:\/\//i.test(line)) ||
    "Anúncio importado pelo usuário";

  const trimmedUrl = params.rawUrl?.trim();
  const validUrl =
    trimmedUrl && /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : undefined;

  return {
    title: titleCandidate.slice(0, 96),
    price,
    marketplace: detectedMp,
    city: cityMatch?.[1] || params.fallbackCity,
    description:
      params.rawText.trim() || "Anúncio importado via link original para análise.",
    originalUrl: validUrl,
  };
}

export function buildMarketplaceSearchUrls(
  query: string,
  city: string,
  maxPrice?: number,
): Record<MarketplaceId, string> {
  const cleanQuery = (query || "ofertas").trim();
  const qEnc = encodeURIComponent(cleanQuery);
  const qSlug = encodeURIComponent(
    cleanQuery
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "ofertas",
  );
  const uf = extractStateUf(city);
  const cityOnly = city.split("-")[0]?.trim() || "";
  const olxPath = uf ? `estado-${uf}` : "brasil";
  const olxQueryEnc = encodeURIComponent(
    uf ? cleanQuery : `${cleanQuery} ${cityOnly}`.trim(),
  );

  const roundedMax = maxPrice && maxPrice > 0 ? Math.round(maxPrice) : 0;
  const priceSuffixML = roundedMax > 0 ? `_PriceRange_0-${roundedMax}` : "";
  const priceParamOLX = roundedMax > 0 ? `&pe=${roundedMax}` : "";
  const priceParamFB = roundedMax > 0 ? `&maxPrice=${roundedMax}` : "";
  const priceParamShopee = roundedMax > 0 ? `&maxPrice=${roundedMax}` : "";
  const priceParamAli = roundedMax > 0 ? `?SearchText=${qEnc}&maxPrice=${roundedMax}` : `?SearchText=${qEnc}`;

  return {
    "Mercado Livre": `https://lista.mercadolivre.com.br/${qSlug}${priceSuffixML}`,
    OLX: `https://www.olx.com.br/${olxPath}?q=${olxQueryEnc}${priceParamOLX}`,
    "Facebook Marketplace": `https://www.facebook.com/marketplace/search/?query=${qEnc}${priceParamFB}`,
    Shopee: `https://shopee.com.br/search?keyword=${qEnc}${priceParamShopee}`,
    AliExpress: `https://pt.aliexpress.com/w/wholesale-${qSlug}.html${priceParamAli}`,
  };
}

export function generateRadarBriefing(params: {
  mode: DataFeedMode;
  isScanning: boolean;
  query: string;
  city: string;
  budget: number;
  items: EnrichedListing[];
  stats: PriceStats;
  scanStatuses: MarketplaceScanStatus[];
}): RadarBriefing {
  const { mode, isScanning, query, city, budget, items, stats, scanStatuses } = params;
  const productLabel = query.trim() || "seu produto";

  if (isScanning) {
    const headline = `Varredura em andamento para ${productLabel}`;
    const statusLine = `Estou varrendo ${scanStatuses.length || 5} marketplaces em ${city} com caixa de até ${formatBRL(budget)} e preparando os links oficiais filtrados.`;
    return {
      headline,
      statusLine,
      bestPick: null,
      avoidPick: null,
      nextStep: "Aguarde a trava de mira nos alvos ou clique em Parar busca a qualquer momento.",
      speechText: `${headline}. ${statusLine}`,
    };
  }

  const liveCount = scanStatuses.reduce((acc, s) => acc + s.foundCount, 0);
  const blockedNames = scanStatuses
    .filter((s) => s.state === "blocked_open_direct" || s.state === "manual_only")
    .map((s) => s.marketplace.replace("Facebook Marketplace", "Facebook"));

  if (items.length === 0) {
    const headline =
      mode === "real"
        ? `Busca real pronta para ${productLabel} em ${city}`
        : `Nenhum item de exemplo neste filtro`;
    const statusLine =
      mode === "real"
        ? blockedNames.length > 0
          ? `As plataformas ${blockedNames.join(", ")} bloquearam leitura automática sem login. Montei os links reais filtrados abaixo — abra os marketplaces, copie um anúncio real e cole aqui para auditar risco e lucro na hora.`
          : `Aperte Radar para tentar leitura pública ao vivo e gerar os links diretos filtrados de cada marketplace para ${productLabel}.`
        : "Amplie os filtros ou volte para o Modo Real para buscar anúncios verdadeiros.";

    return {
      headline,
      statusLine,
      bestPick: null,
      avoidPick: null,
      nextStep:
        "Abra a busca real nos botões abaixo ou cole o link/texto de um anúncio real para colocá-lo no Radar.",
      speechText: `${headline}. ${statusLine}`,
    };
  }

  const safeOpportunities = items
    .filter((i) => i.scam.level !== "Crítico" && i.scam.level !== "Alto")
    .sort((a, b) => b.estimatedResale.netProfit - a.estimatedResale.netProfit);

  const best = safeOpportunities[0] || null;
  const risky = items
    .filter((i) => i.scam.level === "Crítico" || i.scam.level === "Alto")
    .sort((a, b) => b.scam.score - a.scam.score)[0] || null;

  const modeTag = mode === "exemplo" ? " (modo demonstração)" : " no fluxo real";
  const headline = `${items.length} alvo(s) analisado(s)${modeTag} · Preço comum ${formatBRL(stats.median)}`;

  const statusLine =
    mode === "real"
      ? liveCount > 0
        ? `Li ${liveCount} anúncio(s) real(is) ao vivo e analisei o conjunto com mediana de ${formatBRL(stats.median)} (menor ${formatBRL(stats.min)}, maior ${formatBRL(stats.max)}).`
        : `Analisei ${items.length} anúncio(s) real(is) importado(s) por você. Mediana atual em ${formatBRL(stats.median)}${blockedNames.length > 0 ? `; para ${blockedNames.join(", ")}, use os links diretos abaixo.` : "."}`
      : `Exibindo ${items.length} itens de exemplo separados do fluxo real para você testar a dinâmica do Radar. Mediana de referência: ${formatBRL(stats.median)}.`;

  const bestPick = best
    ? best.estimatedResale.netProfit > 0
      ? `Vale olhar primeiro: "${best.title}" por ${formatBRL(best.price)} no ${best.marketplace}${best.discountVsMedianPct > 0 ? ` (${best.discountVsMedianPct}% abaixo do comum)` : ""}, risco ${best.scam.level} e lucro líquido estimado de ${formatBRL(best.estimatedResale.netProfit)}.`
      : `Mais equilibrado no momento: "${best.title}" por ${formatBRL(best.price)} (${best.marketplace}, risco ${best.scam.level}), mas negocie abaixo de ${formatBRL(Math.max(50, Math.round(best.price * 0.85)))} para abrir margem de revenda.`
    : null;

  const avoidPick = risky
    ? `Melhor evitar: "${risky.title}" por ${formatBRL(risky.price)} (${risky.marketplace}) — Risco ${risky.scam.level}: ${risky.scam.reasons[0]}`
    : null;

  const nextStep =
    mode === "real"
      ? "Clique em Comprar no anúncio real desejado para revisar o resumo e concluir direto na plataforma original."
      : "Alterne para o Modo Real e aperte Radar para buscar e importar anúncios verdadeiros.";

  const speechParts = [headline, statusLine, bestPick, avoidPick].filter(Boolean);

  return {
    headline,
    statusLine,
    bestPick,
    avoidPick,
    nextStep,
    speechText: speechParts.join(" "),
  };
}

export function calculateInventorySummary(items: InventoryItem[]) {
  let investedInStock = 0;
  let potentialStockValue = 0;
  let realizedRevenue = 0;
  let realizedProfit = 0;
  let realizedCost = 0;

  const counts: Record<InventoryItem["status"], number> = {
    Comprado: 0,
    "Em reparo": 0,
    Anunciado: 0,
    Vendido: 0,
  };

  for (const item of items) {
    counts[item.status] += 1;
    const totalItemCost = item.purchasePrice + item.repairAndShippingCost;
    if (item.status === "Vendido" && item.soldPrice !== null) {
      realizedRevenue += item.soldPrice;
      realizedCost += totalItemCost;
      realizedProfit += item.soldPrice - item.sellingFees - totalItemCost;
    } else {
      investedInStock += totalItemCost;
      potentialStockValue += item.listedPrice;
    }
  }

  const realizedRoiPct =
    realizedCost > 0 ? Math.round((realizedProfit / realizedCost) * 1000) / 10 : 0;

  return {
    investedInStock,
    potentialStockValue,
    realizedRevenue,
    realizedProfit,
    realizedRoiPct,
    counts,
  };
}
