import type {
  CategoryId,
  ConditionPeerStats,
  DataFeedMode,
  DefectAndFinancingAnalysis,
  EnrichedListing,
  InventoryItem,
  ListingCondition,
  MarginInput,
  MarginResult,
  MarketplaceId,
  MarketplaceScanStatus,
  PriceStats,
  ProductReferenceInfo,
  RadarBriefing,
  RadarListing,
  RiskLevel,
  ScamAnalysis,
  TopHighlightPick,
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
  "Lojas BR": { feePct: 10, fixedFee: 0, label: "Lojas BR / Revenda (~10%)" },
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

/**
 * Detects disclosed item condition from explicit API metadata or ad text.
 * Never invents a condition when it is not explicitly stated.
 */
export function detectListingCondition(
  title: string,
  description: string,
  explicitCondition?: string | null,
): ListingCondition | null {
  const explicit = (explicitCondition || "").trim().toLowerCase();
  if (explicit === "new" || explicit === "novo" || explicit === "newcondition") return "Novo";
  if (explicit === "used" || explicit === "usado" || explicit === "usedcondition") return "Usado";
  if (explicit === "refurbished" || explicit === "recondicionado") return "Recondicionado";
  if (explicit === "seminovo") return "Seminovo";

  const combined = `${title} ${description}`;
  if (/\b(recondicionad[oa]|refurbished|vitrine)\b/i.test(combined)) {
    return "Recondicionado";
  }
  if (/\b(seminov[oa]|pouco\s+usad[oa]|quase\s+nov[oa]|excelente\s+estado)\b/i.test(combined)) {
    return "Seminovo";
  }
  if (
    /\b(nov[oa]\s+lacrad[oa]|lacrad[oa]|nov[oa]\s+na\s+caixa|produto\s+novo|original\s+novo|zero\s+km)\b/i.test(
      combined,
    ) ||
    /\bnova\b/i.test(title) ||
    /\bnovo\b/i.test(title)
  ) {
    return "Novo";
  }
  if (
    /\b(usad[oa]|segundo\s+dono|marcas\s+de\s+uso|meses\s+de\s+uso|tela\s+trincada|bateria\s+\d+%)\b/i.test(
      combined,
    )
  ) {
    return "Usado";
  }
  return null;
}

/**
 * Upgrades Mercado Livre low-res thumbnail URLs (-I.jpg) to crisp product photos (-O.jpg)
 * over HTTPS while keeping non-ML URLs untouched.
 */
export function upgradeMercadoLivrePhotoUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return undefined;
  const httpsUrl = trimmed.replace(/^http:\/\//i, "https://");
  if (/mlstatic\.com/i.test(httpsUrl)) {
    return httpsUrl.replace(/-I\.(jpg|jpeg|webp)$/i, "-O.$1");
  }
  return httpsUrl;
}

export function getDisclosedTotalPrice(listing: Pick<RadarListing, "price" | "shippingCost">): number {
  const base = Number.isFinite(listing.price) && listing.price > 0 ? listing.price : 0;
  const ship =
    typeof listing.shippingCost === "number" && Number.isFinite(listing.shippingCost) && listing.shippingCost > 0
      ? listing.shippingCost
      : 0;
  return Math.round(base + ship);
}

/**
 * Mandatory default sort: lowest valid total price (price + disclosed shipping) ALWAYS first at the top.
 * Tie-breaks by lower scam score, then higher estimated resale profit.
 */
export function sortListingsLowestPriceFirst<
  T extends Pick<EnrichedListing, "id" | "price" | "scam" | "estimatedResale"> & {
    totalDisclosedPrice?: number;
  },
>(listings: T[]): T[] {
  return [...listings].sort((a, b) => {
    const aTotal = a.totalDisclosedPrice && a.totalDisclosedPrice > 0 ? a.totalDisclosedPrice : a.price;
    const bTotal = b.totalDisclosedPrice && b.totalDisclosedPrice > 0 ? b.totalDisclosedPrice : b.price;
    const aValid = Number.isFinite(aTotal) && aTotal > 0;
    const bValid = Number.isFinite(bTotal) && bTotal > 0;
    if (aValid && !bValid) return -1;
    if (!aValid && bValid) return 1;
    if (aTotal !== bTotal) return aTotal - bTotal;
    if (a.scam.score !== b.scam.score) return a.scam.score - b.scam.score;
    return b.estimatedResale.netProfit - a.estimatedResale.netProfit;
  });
}

export interface LowestVsCommonSummary {
  count: number;
  cheapestId: string | null;
  lowestPrice: number;
  commonPrice: number;
  averagePrice: number;
  belowCommonReais: number;
  belowCommonPct: number;
}

export function calculateLowestVsCommonSummary(
  sortedListings: EnrichedListing[],
  stats: PriceStats,
): LowestVsCommonSummary {
  if (sortedListings.length === 0) {
    return {
      count: 0,
      cheapestId: null,
      lowestPrice: 0,
      commonPrice: 0,
      averagePrice: 0,
      belowCommonReais: 0,
      belowCommonPct: 0,
    };
  }
  const cheapest = sortedListings[0];
  const lowestPrice = cheapest.totalDisclosedPrice || cheapest.price;
  const commonPrice = stats.median > 0 ? stats.median : lowestPrice;
  const averagePrice = stats.average > 0 ? stats.average : lowestPrice;
  const belowCommonReais = Math.max(0, Math.round(commonPrice - lowestPrice));
  const belowCommonPct =
    commonPrice > 0 ? Math.max(0, Math.round(((commonPrice - lowestPrice) / commonPrice) * 100)) : 0;

  return {
    count: sortedListings.length,
    cheapestId: cheapest.id,
    lowestPrice,
    commonPrice,
    averagePrice,
    belowCommonReais,
    belowCommonPct,
  };
}

/**
 * Picks the two mandatory top highlights from the current real/filtered listings:
 * 1) "Mais barato": lowest total disclosed price (price + disclosed shipping).
 * 2) "Melhor condição para você": best overall balance of disclosed price, condition,
 *    low scam risk, seller trust (when disclosed), distance, installments/warranty (when disclosed),
 *    lack of defects/financing flags, and estimated resale profit.
 * Every 1-line explanation cites ONLY real disclosed facts — never invented data.
 */
export function pickTwoTopHighlights(
  listings: EnrichedListing[],
  referenceInfo?: ProductReferenceInfo | null,
): {
  cheapest: TopHighlightPick | null;
  bestCondition: TopHighlightPick | null;
} {
  const valid = listings.filter((l) => Number.isFinite(l.price) && l.price > 0);
  if (valid.length === 0) {
    return { cheapest: null, bestCondition: null };
  }

  const sortedByTotal = sortListingsLowestPriceFirst(valid);
  const cheapestItem = sortedByTotal[0];
  const cheapestTotal = cheapestItem.totalDisclosedPrice || cheapestItem.price;

  const cheapReasons: string[] = [];
  if (cheapestItem.freeShipping) {
    cheapReasons.push("frete grátis divulgado");
  } else if (typeof cheapestItem.shippingCost === "number" && cheapestItem.shippingCost > 0) {
    cheapReasons.push(`já somando frete divulgado de ${formatBRL(cheapestItem.shippingCost)}`);
  } else {
    cheapReasons.push("menor preço total divulgado da busca");
  }

  const refPrice = cheapestItem.fipeReference?.value || referenceInfo?.referencePrice || null;
  if (refPrice && refPrice > 0 && cheapestTotal < refPrice) {
    const pctRef = Math.round(((refPrice - cheapestTotal) / refPrice) * 100);
    cheapReasons.push(`${pctRef}% abaixo da ${referenceInfo?.kind === "fipe" ? "FIPE" : "referência novo"}`);
  } else if (cheapestItem.conditionPeerStats.count >= 2 && cheapestItem.conditionPeerStats.median > cheapestTotal) {
    const pctPeer = Math.round(
      ((cheapestItem.conditionPeerStats.median - cheapestTotal) / cheapestItem.conditionPeerStats.median) * 100,
    );
    if (pctPeer > 0) {
      cheapReasons.push(`${pctPeer}% abaixo da mediana (${cheapestItem.conditionPeerStats.groupLabel})`);
    }
  }
  if (cheapestItem.scam.level === "Alto" || cheapestItem.scam.level === "Crítico") {
    cheapReasons.push(`atenção: risco ${cheapestItem.scam.level}`);
  }

  const cheapest: TopHighlightPick = {
    listing: cheapestItem,
    badge: "Mais barato",
    totalPrice: cheapestTotal,
    reasonLine: `Venceu pelo menor total (${formatBRL(cheapestTotal)}): ${cheapReasons.join(" · ")}.`,
    score: 100,
  };

  // Score every listing for "Melhor condição para você"
  const minTotal = sortedByTotal[0].totalDisclosedPrice || sortedByTotal[0].price;
  const maxTotal =
    sortedByTotal[sortedByTotal.length - 1].totalDisclosedPrice ||
    sortedByTotal[sortedByTotal.length - 1].price;
  const priceSpan = Math.max(1, maxTotal - minTotal);

  const scored = valid.map((item) => {
    const total = item.totalDisclosedPrice || item.price;
    const reasons: string[] = [];
    let score = 0;

    // 1. Price competitiveness (0..32 pts)
    const priceNorm = 1 - (total - minTotal) / priceSpan;
    score += priceNorm * 32;

    // 2. Scam safety (critical penalty if Alto/Crítico; +24 pts if Baixo)
    if (item.scam.level === "Baixo") {
      score += 24;
      reasons.push("risco baixo");
    } else if (item.scam.level === "Moderado") {
      score += 10;
    } else if (item.scam.level === "Alto") {
      score -= 28;
    } else {
      score -= 55;
    }

    // 3. Disclosed condition (+14 Novo, +10 Seminovo, +4 Usado, +6 Recondicionado)
    if (item.detectedCondition === "Novo") {
      score += 14;
      reasons.push("produto novo");
    } else if (item.detectedCondition === "Seminovo") {
      score += 10;
      reasons.push("seminovo");
    } else if (item.detectedCondition === "Recondicionado") {
      score += 5;
    } else if (item.detectedCondition === "Usado") {
      score += 4;
    }

    // 4. Defects & financing signals
    if (item.defectsAndFinancing.defects.length === 0 && item.defectsAndFinancing.financingFlags.length === 0) {
      score += 10;
      reasons.push("sem sinais de defeito");
    } else {
      score -= item.defectsAndFinancing.defects.length * 12;
      score -= item.defectsAndFinancing.financingFlags.length * 10;
    }

    // 5. Seller reputation / warranty / installments / free shipping (ONLY when disclosed)
    if (item.sellerReputationText) {
      score += 8;
      reasons.push(item.sellerReputationText);
    }
    if (item.warrantyOrInvoice) {
      score += 6;
      reasons.push("nota/garantia divulgada");
    }
    if (item.installmentsText) {
      score += 4;
      reasons.push(item.installmentsText);
    }
    if (item.freeShipping) {
      score += 5;
      reasons.push("frete grátis");
    }

    // 6. Distance proximity (up to +5 pts)
    if (Number.isFinite(item.distanceKm) && item.distanceKm <= 35) {
      score += 5;
    } else if (Number.isFinite(item.distanceKm) && item.distanceKm <= 80) {
      score += 2;
    }

    // 7. Estimated resale profit (up to +12 pts)
    if (item.estimatedResale.netProfit > 0) {
      score += Math.min(12, item.estimatedResale.netProfit / 45);
      reasons.push(`lucro est. ${formatBRL(item.estimatedResale.netProfit)}`);
    }

    return { item, total, score: Math.round(score), reasons };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.total - b.total;
  });

  const bestWinner = scored[0];
  const topReasons = bestWinner.reasons.slice(0, 4);
  const bestReasonLine =
    topReasons.length > 0
      ? `Melhor equilíbrio por ${formatBRL(bestWinner.total)}: ${topReasons.join(" · ")}.`
      : `Melhor conjunto geral de preço (${formatBRL(bestWinner.total)}) e segurança divulgados.`;

  const bestCondition: TopHighlightPick = {
    listing: bestWinner.item,
    badge: "Melhor condição para você",
    totalPrice: bestWinner.total,
    reasonLine: bestReasonLine,
    score: bestWinner.score,
  };

  return { cheapest, bestCondition };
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

  // Pre-detect condition for every listing so we can calculate peer medians ("vendido do mesmo jeito")
  const prelimConditions = listings.map((l) =>
    detectListingCondition(l.title, l.description, l.condition),
  );

  const conditionGroupKey = (cond: ListingCondition | null): "novo" | "usado" | "geral" => {
    if (cond === "Novo") return "novo";
    if (cond === "Usado" || cond === "Seminovo" || cond === "Recondicionado") return "usado";
    return "geral";
  };

  const groupPrices: Record<"novo" | "usado" | "geral", number[]> = {
    novo: [],
    usado: [],
    geral: [],
  };
  listings.forEach((l, idx) => {
    if (Number.isFinite(l.price) && l.price > 0) {
      const k = conditionGroupKey(prelimConditions[idx]);
      groupPrices[k].push(l.price);
    }
  });
  const groupStatsMap: Record<"novo" | "usado" | "geral", PriceStats> = {
    novo: calculatePriceStats(groupPrices.novo),
    usado: calculatePriceStats(groupPrices.usado),
    geral: calculatePriceStats(groupPrices.geral),
  };

  const items: EnrichedListing[] = listings.map((listing, idx) => {
    const detectedCondition = prelimConditions[idx];
    const gKey = conditionGroupKey(detectedCondition);
    const peerBase = groupStatsMap[gKey].count >= 2 ? groupStatsMap[gKey] : stats;
    const conditionPeerStats: ConditionPeerStats = {
      groupLabel:
        gKey === "novo" && groupStatsMap.novo.count >= 2
          ? "Novos iguais"
          : gKey === "usado" && groupStatsMap.usado.count >= 2
            ? "Usados/Seminovos iguais"
            : "Anúncios reais da busca",
      median: peerBase.median,
      min: peerBase.min,
      max: peerBase.max,
      count: peerBase.count,
    };

    const totalDisclosedPrice = getDisclosedTotalPrice(listing);
    const benchmark = listing.fipeReference?.value || conditionPeerStats.median || stats.median || listing.price;
    const discountVsMedianPct = calculateDiscountVsMedian(totalDisclosedPrice, benchmark);
    const scam = analyzeScamRisk({
      price: listing.price,
      referenceMedian: conditionPeerStats.median || stats.median,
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

    // Anchor estimated resale strictly to FIPE or same-condition peer median (never inflate using high-tier new outliers)
    const targetResalePrice = listing.fipeReference?.value
      ? Math.round(listing.fipeReference.value * 0.96)
      : Math.max(
          Math.round(benchmark),
          Math.round(totalDisclosedPrice * 1.08),
        );

    const resaleFeePct = listing.category === "Veículos" ? 0 : 4;
    const estimatedResale = calculateResaleMargin({
      purchasePrice: listing.price,
      purchaseShipping:
        listing.freeShipping
          ? 0
          : typeof listing.shippingCost === "number" && listing.shippingCost >= 0
            ? listing.shippingCost
            : listing.marketplace === "AliExpress"
              ? 45
              : 20,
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
      detectedCondition,
      totalDisclosedPrice,
      discountVsMedianPct,
      isOpportunity,
      scam,
      defectsAndFinancing,
      estimatedResale,
      conditionPeerStats,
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
    "Lojas BR": `https://www.buscape.com.br/search?q=${qEnc}`,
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
