import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeScamRisk,
  buildMarketplaceSearchUrls,
  calculateDiscountVsMedian,
  calculateInventorySummary,
  calculatePriceStats,
  calculateResaleMargin,
  detectDefectsAndFinancing,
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

test("buildMarketplaceSearchUrls creates valid encoded URLs for all 5 marketplaces", () => {
  const urls = buildMarketplaceSearchUrls("iPhone 13", "São Paulo - SP", 2200);
  assert.ok(urls["Mercado Livre"].startsWith("https://lista.mercadolivre.com.br/"));
  assert.ok(urls["OLX"].includes("pe=2200"));
  assert.ok(urls["Facebook Marketplace"].includes("maxPrice=2200"));
  assert.ok(urls["Shopee"].includes("keyword=iPhone%2013"));
  assert.ok(urls["AliExpress"].startsWith("https://pt.aliexpress.com/"));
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

test("enrichListings excludes critical scam outliers from clean market median and flags clean opportunity", async () => {
  const { enrichListings } = await import("./radarEngine");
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
      isExample: true,
      sourceLabel: "Dado de exemplo",
      radarAngleDeg: 30,
      radarRadiusPct: 40,
      postedLabel: "Exemplo",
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
      isExample: true,
      sourceLabel: "Dado de exemplo",
      radarAngleDeg: 180,
      radarRadiusPct: 35,
      postedLabel: "Exemplo",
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
      isExample: true,
      sourceLabel: "Dado de exemplo",
      radarAngleDeg: 270,
      radarRadiusPct: 70,
      postedLabel: "Exemplo",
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
      isExample: true,
      sourceLabel: "Dado de exemplo",
      radarAngleDeg: 320,
      radarRadiusPct: 65,
      postedLabel: "Exemplo",
    },
  ]);

  assert.equal(stats.median, 2540);
  const deal = items.find((i) => i.id === "deal")!;
  const scam = items.find((i) => i.id === "scam")!;
  assert.equal(deal.isOpportunity, true);
  assert.ok(deal.discountVsMedianPct >= 20);
  assert.ok(deal.estimatedResale.netProfit > 300);
  assert.equal(scam.scam.level, "Crítico");
  assert.equal(scam.isOpportunity, false);
});

