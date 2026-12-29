import type {
  CategoryId,
  DefectAndFinancingAnalysis,
  EnrichedListing,
  InventoryItem,
  MarginInput,
  MarginResult,
  MarketplaceId,
  PriceStats,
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

  // Detect pattern like "entrada R$ 8.000 + 36x de R$ 950" or "48x de 850"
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

  // Target 18% conservative and 28% target net ROI after platform fees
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

  // Preliminary scam check so obvious scam bait does not artificially depress the market median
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
      : Math.round(stats.median * 1.1);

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

    // Assume direct / local resale (0% fee) for local deals, or moderate platform fee if above benchmark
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

export function buildMarketplaceSearchUrls(
  query: string,
  city: string,
  maxPrice?: number,
): Record<MarketplaceId, string> {
  const cleanQuery = (query || "ofertas").trim();
  const qEnc = encodeURIComponent(cleanQuery);
  const qSlug = encodeURIComponent(cleanQuery.toLowerCase().replace(/\s+/g, "-"));
  const cityClean = city.split("-")[0]?.trim() || "";
  const cityEnc = encodeURIComponent(`${cleanQuery} ${cityClean}`.trim());
  const priceSuffixML = maxPrice && maxPrice > 0 ? `_PriceRange_0-${Math.round(maxPrice)}` : "";
  const priceParamOLX = maxPrice && maxPrice > 0 ? `&pe=${Math.round(maxPrice)}` : "";
  const priceParamFB = maxPrice && maxPrice > 0 ? `&maxPrice=${Math.round(maxPrice)}` : "";

  return {
    "Mercado Livre": `https://lista.mercadolivre.com.br/${qSlug}${priceSuffixML}`,
    OLX: `https://www.olx.com.br/brasil?q=${cityEnc}${priceParamOLX}`,
    "Facebook Marketplace": `https://www.facebook.com/marketplace/search/?query=${qEnc}${priceParamFB}`,
    Shopee: `https://shopee.com.br/search?keyword=${qEnc}`,
    AliExpress: `https://pt.aliexpress.com/w/wholesale-${qSlug}.html`,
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
