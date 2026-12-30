import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeScamRisk,
  buildMarketplaceSearchUrls,
  calculateDiscountVsMedian,
  calculateInventorySummary,
  calculateLowestVsCommonSummary,
  calculatePriceStats,
  calculateResaleMargin,
  detectDefectsAndFinancing,
  detectListingCondition,
  enrichListings,
  extractStateUf,
  generateRadarBriefing,
  parsePastedAdText,
  sortListingsLowestPriceFirst,
  upgradeMercadoLivrePhotoUrl,
} from "./radarEngine";

test("calculatePriceStats computes average, median (odd and even), min, max", () => {
  const odd = calculatePriceStats([1800, 2000, 2200, 2500, 3000]);
  assert.equal(odd.count, 5);
  assert.equal(odd.median, 2200);
  assert.equal(odd.min, 1800);
  assert.equal(odd.max, 3000);
  assert.equal(odd.average, 2300);

  const even = calculatePriceStats([1000, 2000, 3000, 4000]);
  assert.equal(even.median, 2500);
  assert.equal(calculateDiscountVsMedian(1800, 2500), 28);
});

test("analyzeScamRisk flags too-good-to-be-true price and upfront Pix demands as Crítico", () => {
  const risky = analyzeScamRisk({
    price: 1100,
    referenceMedian: 2500,
    title: "iPhone 13 urgente hoje",
    description: "Chama no WhatsApp e mande sinal no Pix antecipado para segurar, meu primo vai entregar.",
    sellerAccountAgeDays: 5,
    sellerCompletedSales: 0,
  });

  assert.equal(risky.level, "Crítico");
  assert.ok(risky.score >= 65);
  assert.ok(risky.reasons.length >= 3);

  const safe = analyzeScamRisk({
    price: 2350,
    referenceMedian: 2500,
    title: "iPhone 13 128GB azul completo",
    description: "Aparelho com nota fiscal, caixa original, entrega pela plataforma.",
    sellerAccountAgeDays: 600,
    sellerCompletedSales: 18,
  });

  assert.equal(safe.level, "Baixo");
});

test("detectDefectsAndFinancing detects cracked screen, battery wear, and down-payment + installments", () => {
  const phone = detectDefectsAndFinancing(
    "iPhone 13 com tela trincada",
    "Bateria viciada em 74%, sem Face ID, sem carregador.",
    "Celulares",
  );
  assert.ok(phone.defects.length >= 3);
  assert.ok(phone.estimatedRepairCost > 800);

  const car = detectDefectsAndFinancing(
    "Honda Civic 2019",
    "Entrada de R$ 15.000 + 48x de R$ 1.800 para assumir financiamento, IPVA atrasado.",
    "Veículos",
  );
  assert.ok(car.financingFlags.length >= 2);
  assert.equal(car.detectedInstallmentTotal, 15000 + 48 * 1800);
});

test("calculateResaleMargin computes total cost, platform fee, net profit, margin, and ROI", () => {
  const result = calculateResaleMargin({
    purchasePrice: 1500,
    purchaseShipping: 40,
    repairCost: 160,
    otherCosts: 0,
    resalePrice: 2400,
    platformFeePct: 12,
    platformFixedFee: 6,
    resaleShipping: 34,
  });

  assert.equal(result.totalCost, 1700);
  assert.equal(result.platformFeeTotal, 294);
  assert.equal(result.netRevenue, 2072);
  assert.equal(result.netProfit, 372);
  assert.ok(result.roiPct > 21);
  assert.ok(result.suggestedTargetPrice > result.totalCost);
});

test("buildMarketplaceSearchUrls creates valid regional & price-filtered URLs for all 5 marketplaces", () => {
  assert.equal(extractStateUf("São Paulo - SP"), "sp");
  assert.equal(extractStateUf("Curitiba - PR"), "pr");

  const urls = buildMarketplaceSearchUrls("iPhone 13", "São Paulo - SP", 2200);
  assert.ok(urls["Mercado Livre"].startsWith("https://lista.mercadolivre.com.br/iphone-13_PriceRange_0-2200"));
  assert.ok(urls["OLX"].startsWith("https://www.olx.com.br/estado-sp?q=iPhone%2013&pe=2200"));
  assert.ok(urls["Facebook Marketplace"].includes("maxPrice=2200"));
  assert.ok(urls["Shopee"].includes("keyword=iPhone%2013&maxPrice=2200"));
  assert.ok(urls["AliExpress"].includes("maxPrice=2200"));
});

test("parsePastedAdText extracts title, BRL price, marketplace from URL, and city", () => {
  const parsed = parsePastedAdText({
    rawText: "PlayStation 5 Slim 1TB com 2 controles\nR$ 2.450 em Curitiba - PR\nNota fiscal e caixa.",
    rawUrl: "https://pr.olx.com.br/regiao-de-curitiba/games/ps5-123456",
    fallbackCity: "São Paulo - SP",
    fallbackCategory: "Games",
    fallbackMarketplace: "Mercado Livre",
  });

  assert.equal(parsed.title, "PlayStation 5 Slim 1TB com 2 controles");
  assert.equal(parsed.price, 2450);
  assert.equal(parsed.marketplace, "OLX");
  assert.equal(parsed.city, "Curitiba - PR");
  assert.equal(parsed.originalUrl, "https://pr.olx.com.br/regiao-de-curitiba/games/ps5-123456");
});

test("generateRadarBriefing speaks clearly in pt-BR about best opportunity and scam to avoid", () => {
  const { stats, items } = enrichListings([
    {
      id: "deal",
      title: "iPhone 13 128GB completo",
      category: "Celulares",
      marketplace: "OLX",
      city: "São Paulo - SP",
      distanceKm: 10,
      price: 1890,
      description: "Conservado com caixa e cabo original.",
      sellerAccountAgeDays: 400,
      sellerCompletedSales: 10,
      isExample: false,
      sourceLabel: "Anúncio real",
      originalUrl: "https://sp.olx.com.br/anuncio/1",
      radarAngleDeg: 30,
      radarRadiusPct: 40,
      postedLabel: "Agora",
    },
    {
      id: "scam",
      title: "iPhone 13 lacrado urgente hoje",
      category: "Celulares",
      marketplace: "Facebook Marketplace",
      city: "São Paulo - SP",
      distanceKm: 12,
      price: 1100,
      description: "Chama no WhatsApp e mande sinal no Pix antecipado, meu primo vai entregar.",
      sellerAccountAgeDays: 3,
      sellerCompletedSales: 0,
      isExample: false,
      sourceLabel: "Anúncio real",
      originalUrl: "https://facebook.com/marketplace/item/2",
      radarAngleDeg: 180,
      radarRadiusPct: 35,
      postedLabel: "Agora",
    },
    {
      id: "market1",
      title: "iPhone 13 128GB seminovo",
      category: "Celulares",
      marketplace: "Mercado Livre",
      city: "Curitiba - PR",
      distanceKm: 50,
      price: 2650,
      description: "Com nota fiscal e garantia.",
      sellerAccountAgeDays: 900,
      sellerCompletedSales: 120,
      isExample: false,
      sourceLabel: "Anúncio real",
      originalUrl: "https://produto.mercadolivre.com.br/MLB-1",
      radarAngleDeg: 270,
      radarRadiusPct: 70,
      postedLabel: "Agora",
    },
    {
      id: "market2",
      title: "iPhone 13 128GB excelente",
      category: "Celulares",
      marketplace: "Shopee",
      city: "Belo Horizonte - MG",
      distanceKm: 60,
      price: 2540,
      description: "Original com bateria 91%.",
      sellerAccountAgeDays: 700,
      sellerCompletedSales: 65,
      isExample: false,
      sourceLabel: "Anúncio real",
      originalUrl: "https://shopee.com.br/item-2",
      radarAngleDeg: 320,
      radarRadiusPct: 65,
      postedLabel: "Agora",
    },
  ]);

  assert.equal(stats.median, 2540);
  const briefing = generateRadarBriefing({
    mode: "real",
    isScanning: false,
    query: "iPhone 13",
    city: "São Paulo - SP",
    budget: 2500,
    items,
    stats,
    scanStatuses: [
      {
        marketplace: "Mercado Livre",
        state: "live_ok",
        foundCount: 1,
        searchUrl: "https://lista.mercadolivre.com.br/iphone-13",
        message: "1 anúncio real",
      },
    ],
  });

  assert.ok(briefing.bestPick?.includes("iPhone 13 128GB completo"));
  assert.ok(briefing.avoidPick?.includes("iPhone 13 lacrado urgente hoje"));
  assert.ok(briefing.speechText.length > 40);
});

test("calculateInventorySummary computes realized profit and active stock value accurately", () => {
  const summary = calculateInventorySummary([
    {
      id: "1",
      title: "PS5 Slim",
      category: "Games",
      marketplace: "OLX",
      city: "Curitiba - PR",
      status: "Vendido",
      purchasePrice: 2500,
      repairAndShippingCost: 80,
      listedPrice: 3200,
      soldPrice: 3200,
      sellingFees: 120,
      dateAdded: "2026-12-01",
      notes: "",
    },
    {
      id: "2",
      title: "Furadeira Makita",
      category: "Ferramentas",
      marketplace: "Mercado Livre",
      city: "São Paulo - SP",
      status: "Em reparo",
      purchasePrice: 450,
      repairAndShippingCost: 50,
      listedPrice: 720,
      soldPrice: null,
      sellingFees: 0,
      dateAdded: "2026-12-10",
      notes: "",
    },
  ]);

  assert.equal(summary.realizedProfit, 500);
  assert.equal(summary.investedInStock, 500);
  assert.equal(summary.potentialStockValue, 720);
  assert.equal(summary.counts.Vendido, 1);
  assert.equal(summary.counts["Em reparo"], 1);
});

test("sortListingsLowestPriceFirst always puts lowest valid price first and ties by lower risk", () => {
  const sorted = sortListingsLowestPriceFirst([
    { id: "high", price: 2600, scam: { score: 0, level: "Baixo", reasons: [] }, estimatedResale: { netProfit: 100 } as never },
    { id: "tie-risky", price: 1500, scam: { score: 50, level: "Alto", reasons: [] }, estimatedResale: { netProfit: 500 } as never },
    { id: "tie-safe", price: 1500, scam: { score: 10, level: "Baixo", reasons: [] }, estimatedResale: { netProfit: 400 } as never },
    { id: "lowest", price: 1190, scam: { score: 75, level: "Crítico", reasons: [] }, estimatedResale: { netProfit: 800 } as never },
  ]);

  assert.deepEqual(
    sorted.map((s) => s.id),
    ["lowest", "tie-safe", "tie-risky", "high"],
  );
});

test("calculateLowestVsCommonSummary computes savings below common median price", () => {
  const { stats, items } = enrichListings([
    {
      id: "a",
      title: "iPhone 13 128GB usado",
      category: "Celulares",
      marketplace: "OLX",
      city: "São Paulo - SP",
      distanceKm: 5,
      price: 1800,
      description: "Usado em bom estado.",
      sellerAccountAgeDays: 500,
      sellerCompletedSales: 10,
      isExample: false,
      sourceLabel: "Real",
      radarAngleDeg: 20,
      radarRadiusPct: 30,
      postedLabel: "Agora",
    },
    {
      id: "b",
      title: "iPhone 13 128GB seminovo",
      category: "Celulares",
      marketplace: "Mercado Livre",
      city: "São Paulo - SP",
      distanceKm: 15,
      price: 2500,
      description: "Seminovo completo.",
      sellerAccountAgeDays: 500,
      sellerCompletedSales: 40,
      isExample: false,
      sourceLabel: "Real",
      radarAngleDeg: 90,
      radarRadiusPct: 50,
      postedLabel: "Agora",
    },
    {
      id: "c",
      title: "iPhone 13 128GB novo lacrado",
      category: "Celulares",
      marketplace: "Shopee",
      city: "São Paulo - SP",
      distanceKm: 25,
      price: 2700,
      description: "Novo na caixa.",
      sellerAccountAgeDays: 500,
      sellerCompletedSales: 90,
      isExample: false,
      sourceLabel: "Real",
      radarAngleDeg: 180,
      radarRadiusPct: 70,
      postedLabel: "Agora",
    },
  ]);

  const sorted = sortListingsLowestPriceFirst(items);
  const summary = calculateLowestVsCommonSummary(sorted, stats);
  assert.equal(summary.cheapestId, "a");
  assert.equal(summary.lowestPrice, 1800);
  assert.equal(summary.commonPrice, 2500);
  assert.equal(summary.belowCommonReais, 700);
  assert.equal(summary.belowCommonPct, 28);
});

test("detectListingCondition only returns condition when explicitly stated", () => {
  assert.equal(detectListingCondition("PS5 Slim", "Novo lacrado com nota fiscal"), "Novo");
  assert.equal(detectListingCondition("iPhone 13", "Seminovo revisado"), "Seminovo");
  assert.equal(detectListingCondition("iPhone 13", "Aparelho usado com bateria 86%"), "Usado");
  assert.equal(detectListingCondition("iPhone 13", "Unidade recondicionada"), "Recondicionado");
  assert.equal(detectListingCondition("Mesa de jantar", "Madeira maciça 6 lugares"), null);
});

test("upgradeMercadoLivrePhotoUrl upgrades -I.jpg thumbnails to crisp HTTPS -O.jpg", () => {
  assert.equal(
    upgradeMercadoLivrePhotoUrl("http://http2.mlstatic.com/D_123456-MLB999-I.jpg"),
    "https://http2.mlstatic.com/D_123456-MLB999-O.jpg",
  );
  assert.equal(
    upgradeMercadoLivrePhotoUrl("https://cdn.example.com/photo.jpg"),
    "https://cdn.example.com/photo.jpg",
  );
  assert.equal(upgradeMercadoLivrePhotoUrl("not-a-url"), undefined);
});

test("pickTwoTopHighlights separates Mais barato from Melhor condição para você and enriches conditionPeerStats", async () => {
  const { pickTwoTopHighlights } = await import("./radarEngine");
  const { items } = enrichListings([
    {
      id: "cheap-risky",
      title: "iPhone 13 128GB usado tela trincada",
      category: "Celulares",
      marketplace: "OLX",
      city: "São Paulo - SP",
      distanceKm: 15,
      price: 1550,
      description: "Usado com tela trincada, chama no WhatsApp e manda pix adiantado.",
      sellerAccountAgeDays: 4,
      sellerCompletedSales: 0,
      isExample: false,
      sourceLabel: "Real",
      radarAngleDeg: 10,
      radarRadiusPct: 30,
      postedLabel: "Agora",
    },
    {
      id: "balanced-winner",
      title: "iPhone 13 128GB novo lacrado com nota fiscal",
      category: "Celulares",
      marketplace: "Lojas BR",
      merchantName: "Amazon",
      city: "São Paulo - SP",
      distanceKm: 8,
      price: 2599,
      freeShipping: true,
      warrantyOrInvoice: true,
      installmentsText: "10x sem juros",
      description: "Novo lacrado com garantia e nota fiscal.",
      sellerAccountAgeDays: 900,
      sellerCompletedSales: 500,
      isExample: false,
      sourceLabel: "Real",
      radarAngleDeg: 120,
      radarRadiusPct: 40,
      postedLabel: "Agora",
    },
    {
      id: "expensive-new",
      title: "iPhone 13 128GB novo",
      category: "Celulares",
      marketplace: "Lojas BR",
      merchantName: "Magalu",
      city: "São Paulo - SP",
      distanceKm: 12,
      price: 3199,
      description: "Novo com garantia.",
      sellerAccountAgeDays: 900,
      sellerCompletedSales: 400,
      isExample: false,
      sourceLabel: "Real",
      radarAngleDeg: 220,
      radarRadiusPct: 60,
      postedLabel: "Agora",
    },
  ]);

  const sorted = sortListingsLowestPriceFirst(items);
  assert.equal(sorted[0].id, "cheap-risky");
  const newItem = sorted.find((i) => i.id === "balanced-winner")!;
  assert.equal(newItem.conditionPeerStats.groupLabel, "Novos iguais");
  assert.equal(newItem.conditionPeerStats.count, 2);
  assert.equal(newItem.conditionPeerStats.median, 2899);

  const picks = pickTwoTopHighlights(sorted, null);
  assert.equal(picks.cheapest?.listing.id, "cheap-risky");
  assert.equal(picks.bestCondition?.listing.id, "balanced-winner");
  assert.ok(picks.cheapest?.reasonLine.length);
  assert.ok(picks.bestCondition?.reasonLine.length);
});

