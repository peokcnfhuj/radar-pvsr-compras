import test from "node:test";
import assert from "node:assert/strict";
import {
  deduplicateScannedListings,
  isRelevantToQuery,
  parseBrlPriceString,
  parseBuscapeSearchHtml,
} from "./realMarketScanner";

test("isRelevantToQuery rejects cheap phone cases & PS5 games when searching for devices", () => {
  assert.equal(isRelevantToQuery("Capa Capinha Silicone para iPhone 13", "iphone 13"), false);
  assert.equal(isRelevantToQuery("Película 3D Vidro iPhone 13 Pro", "iphone 13"), false);
  assert.equal(isRelevantToQuery("Apple iPhone 13 128GB Seminovo", "iphone 13"), true);

  assert.equal(
    isRelevantToQuery("Jogo FIFA 24 PS5 Mídia Física", "playstation 5"),
    false,
  );
  assert.equal(
    isRelevantToQuery("Console PlayStation 5 Slim Edição Digital 1TB", "playstation 5"),
    true,
  );
  // If user explicitly searches for a case, allow it
  assert.equal(isRelevantToQuery("Capinha Silicone iPhone 13", "capinha iphone 13"), true);
});

test("deduplicateScannedListings merges duplicate URLs and title+price across pages", () => {
  const deduped = deduplicateScannedListings([
    {
      id: "a1",
      title: "PlayStation 5 Slim 1TB Digital",
      marketplace: "Lojas BR",
      city: "Brasil",
      distanceKm: 20,
      price: 3699,
      description: "Novo",
      originalUrl: "https://www.buscape.com.br/lead?id=100",
      sellerAccountAgeDays: 500,
      sellerCompletedSales: 100,
      isExample: false,
      sourceLabel: "Buscapé",
      radarAngleDeg: 10,
      radarRadiusPct: 30,
      postedLabel: "Agora",
    },
    {
      id: "a2",
      title: "PlayStation 5 Slim 1TB Digital",
      marketplace: "Lojas BR",
      city: "Brasil",
      distanceKm: 20,
      price: 3699,
      description: "Novo",
      originalUrl: "https://www.buscape.com.br/lead?id=100&utm_source=p2",
      sellerAccountAgeDays: 500,
      sellerCompletedSales: 100,
      isExample: false,
      sourceLabel: "Buscapé",
      radarAngleDeg: 20,
      radarRadiusPct: 40,
      postedLabel: "Agora",
    },
    {
      id: "a3",
      title: "PlayStation 5 Slim 1TB com Leitor",
      marketplace: "Lojas BR",
      city: "Brasil",
      distanceKm: 25,
      price: 3999,
      description: "Novo",
      originalUrl: "https://www.buscape.com.br/lead?id=200",
      sellerAccountAgeDays: 500,
      sellerCompletedSales: 100,
      isExample: false,
      sourceLabel: "Buscapé",
      radarAngleDeg: 30,
      radarRadiusPct: 50,
      postedLabel: "Agora",
    },
  ]);

  assert.equal(deduped.length, 2);
});

test("parseBrlPriceString handles standard pt-BR currency formats", () => {
  assert.equal(parseBrlPriceString("4.236,90"), 4237);
  assert.equal(parseBrlPriceString("2.316"), 2316);
  assert.equal(parseBrlPriceString("3699.00"), 3699);
});

test("parseBuscapeSearchHtml extracts real product cards from Buscapé search HTML", () => {
  const sampleHtml = `
    <div data-testid="product-card">
      <a href="/celular/smartphone-apple-iphone-13-128gb-usado">
        <img src="https://image.zst.com.br/thumbs/45/1/iphone13.jpg" />
        <h2 data-testid="product-card::name">Apple iPhone 13 128GB Usado</h2>
        <p data-testid="product-card::price">R$ 2.316,05</p>
        <div class="BestOfferMerchant"><span>Via Trocafy</span></div>
      </a>
    </div>
  `;

  const parsed = parseBuscapeSearchHtml(sampleHtml);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].price, 2316);
  assert.equal(parsed[0].merchant, "Trocafy");
  assert.equal(parsed[0].condition, "Usado");
  assert.ok(parsed[0].photoUrl?.includes("image.zst.com.br"));
  assert.equal(
    parsed[0].originalUrl,
    "https://www.buscape.com.br/celular/smartphone-apple-iphone-13-128gb-usado",
  );
});
