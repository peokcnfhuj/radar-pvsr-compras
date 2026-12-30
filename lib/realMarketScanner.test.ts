import test from "node:test";
import assert from "node:assert/strict";
import {
  deduplicateScannedListings,
  extractJsonLdProducts,
  isRelevantToQuery,
  parseAmazonBrSearchHtml,
  parseBrlPriceString,
  parseBuscapeSearchHtml,
  parseKabumNextDataHtml,
  parseVtexIntelligentSearchProducts,
  sanitizeExternalHttpUrl,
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
    isRelevantToQuery("Controle Sem Fio DualSense Branco PS5", "playstation 5"),
    false,
  );
  assert.equal(
    isRelevantToQuery(
      "Playstation Portal Para Console Ps5 Reprodutor Remoto Tela 8",
      "playstation 5",
    ),
    false,
  );
  assert.equal(
    isRelevantToQuery(
      "Grand Theft Auto VI - PlayStation 5 - [Código Digital]",
      "playstation 5",
    ),
    false,
  );
  assert.equal(
    isRelevantToQuery("Console PlayStation 5 Slim Edição Digital 1TB", "playstation 5"),
    true,
  );
  assert.equal(
    isRelevantToQuery(
      "Console Sony PlayStation 5, SSD 825GB, Controle Sem Fio DualSense + 2 Jogos Digitais, Edição Digital",
      "playstation 5",
    ),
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

test("parseKabumNextDataHtml extracts KaBuM catalogServer products with PIX price and installments", () => {
  const payload = {
    props: {
      pageProps: {
        data: {
          catalogServer: {
            meta: { totalPagesCount: 2 },
            data: [
              {
                code: 989702,
                name: "Console Sony PlayStation 5 SSD 825GB",
                friendlyName: "console-sony-playstation-5",
                sellerName: "KaBuM!",
                price: 4599,
                priceWithDiscount: 4199,
                maxInstallment: "10x de R$ 459,90",
                available: true,
                image: "https://images.kabum.com.br/produtos/fotos/989702/ps5.jpg",
              },
            ],
          },
        },
      },
    },
  };
  const html = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(payload)}</script>`;
  const res = parseKabumNextDataHtml(html);
  assert.equal(res.totalPages, 2);
  assert.equal(res.products.length, 1);
  assert.equal(res.products[0].priceWithDiscount, 4199);
});

test("parseVtexIntelligentSearchProducts extracts Americanas/Fast Shop items with installments", () => {
  const out = parseVtexIntelligentSearchProducts(
    {
      products: [
        {
          productName: "Console PlayStation 5 Edição Digital 825GB",
          linkText: "ps5-digital-825gb",
          items: [
            {
              images: [{ imageUrl: "https://americanas.vtexassets.com/ps5.jpg" }],
              sellers: [
                {
                  sellerName: "Magazine Luiza",
                  commertialOffer: {
                    Price: 4599,
                    spotPrice: 4299,
                    Installments: [
                      { NumberOfInstallments: 10, Value: 459.9, InterestRate: 0 },
                    ],
                  },
                },
              ],
            },
          ],
        },
      ],
    },
    "Americanas",
    "https://www.americanas.com.br",
  );
  assert.equal(out.length, 1);
  assert.equal(out[0].price, 4299);
  assert.equal(out[0].merchant, "Americanas (Magazine Luiza)");
  assert.equal(out[0].installmentsText, "10x R$ 460 sem juros");
  assert.equal(out[0].originalUrl, "https://www.americanas.com.br/ps5-digital-825gb/p");
});

test("parseAmazonBrSearchHtml and extractJsonLdProducts extract real products and reject unsafe URLs", () => {
  assert.equal(sanitizeExternalHttpUrl("javascript:alert(1)"), undefined);
  assert.equal(sanitizeExternalHttpUrl("data:text/html,hi"), undefined);
  assert.equal(
    sanitizeExternalHttpUrl("http://images.kabum.com.br/a.jpg"),
    "https://images.kabum.com.br/a.jpg",
  );

  const amzHtml = `
    <div data-component-type="s-search-result" data-asin="B0CK234567">
      <img class="s-image" src="https://m.media-amazon.com/images/I/ps5.jpg" />
      <h2><span>Console PlayStation 5 Slim 1TB</span></h2>
      <span class="a-price-whole">3.699</span>
      <a href="/Console-PlayStation-5/dp/B0CK234567">Ver</a>
      <span>Frete GRÁTIS</span>
    </div>
  `;
  const amz = parseAmazonBrSearchHtml(amzHtml);
  assert.equal(amz.length, 1);
  assert.equal(amz[0].price, 3699);
  assert.equal(amz[0].freeShipping, true);

  const ldHtml = `<script type="application/ld+json">{"@type":"Product","name":"Apple iPhone 13 128GB","image":"https://example.com/13.jpg","offers":{"price":3499,"url":"/iphone-13"}}</script>`;
  const ld = extractJsonLdProducts(ldHtml, "https://www.magazineluiza.com.br", "Magazine Luiza");
  assert.equal(ld.length, 1);
  assert.equal(ld[0].price, 3499);
  assert.equal(ld[0].originalUrl, "https://www.magazineluiza.com.br/iphone-13");
});

