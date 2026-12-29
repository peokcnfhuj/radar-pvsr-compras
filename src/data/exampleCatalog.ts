import type {
  CategoryId,
  HistoryEntry,
  InventoryItem,
  MonitorAlertRule,
  PriceHistoryPoint,
  RadarListing,
} from "../types/radar";

export const BRAZIL_CITIES: string[] = [
  "São Paulo - SP",
  "Rio de Janeiro - RJ",
  "Belo Horizonte - MG",
  "Curitiba - PR",
  "Campinas - SP",
  "Porto Alegre - RS",
  "Goiânia - GO",
  "Salvador - BA",
  "Recife - PE",
  "Fortaleza - CE",
  "Brasília - DF",
  "Florianópolis - SC",
];

export const CATEGORY_DEFAULT_QUERIES: Record<CategoryId, string> = {
  Veículos: "Honda Civic 2018",
  Celulares: "iPhone 13 128GB",
  Eletrônicos: "MacBook Air M1",
  Games: "PlayStation 5 Slim",
  Móveis: "Poltrona Charles Eames",
  Moda: "Tênis Air Jordan 1",
  Ferramentas: "Furadeira Makita 18V",
  Casa: "Cafeteira Espresso Oster",
};

/**
 * Dados de demonstração para prévia imediata.
 * Todos possuem `isExample: true` e são rotulados de forma transparente na interface
 * como "Dado de exemplo" — nunca apresentados como anúncios reais raspados.
 */
export const EXAMPLE_LISTINGS: RadarListing[] = [
  // CELULARES
  {
    id: "ex-cel-1",
    title: "iPhone 13 128GB Meia-Noite — Bateria 89% com Caixa",
    category: "Celulares",
    marketplace: "OLX",
    city: "São Paulo - SP",
    distanceKm: 8,
    price: 1890,
    description:
      "Aparelho conservado, Face ID funcionando perfeitamente, acompanha caixa e cabo original. Pagamento via OLX Pay ou retirada presencial em shopping.",
    sellerAccountAgeDays: 480,
    sellerCompletedSales: 11,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 38,
    radarRadiusPct: 42,
    postedLabel: "Exemplo · há 12 min",
  },
  {
    id: "ex-cel-2",
    title: "iPhone 13 128GB Azul — Tela trincada no canto",
    category: "Celulares",
    marketplace: "Facebook Marketplace",
    city: "Campinas - SP",
    distanceKm: 34,
    price: 1620,
    description:
      "Funciona tudo normal, porém tela trincada na parte inferior e bateria 78% (precisa trocar bateria). Sem carregador. Retirada em mãos.",
    sellerAccountAgeDays: 290,
    sellerCompletedSales: 4,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 118,
    radarRadiusPct: 60,
    postedLabel: "Exemplo · há 27 min",
  },
  {
    id: "ex-cel-3",
    title: "iPhone 13 128GB Lacrado URGENTE HOJE",
    category: "Celulares",
    marketplace: "Facebook Marketplace",
    city: "São Paulo - SP",
    distanceKm: 14,
    price: 1190,
    description:
      "Urgente hoje motivo viagem! Chama no WhatsApp e mande sinal no Pix antecipado para segurar, meu primo vai entregar no metrô. Foto ilustrativa.",
    sellerAccountAgeDays: 6,
    sellerCompletedSales: 0,
    hasSuspiciousPhotoText: true,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 204,
    radarRadiusPct: 34,
    postedLabel: "Exemplo · há 4 min",
  },
  {
    id: "ex-cel-4",
    title: "iPhone 13 128GB Estelar — Nota Fiscal + 12x",
    category: "Celulares",
    marketplace: "Mercado Livre",
    city: "Curitiba - PR",
    distanceKm: 48,
    price: 2690,
    description:
      "Seminovo revisado com nota fiscal e garantia de 90 dias. Aceita 12x sem juros no cartão pelo Mercado Livre.",
    sellerAccountAgeDays: 1420,
    sellerCompletedSales: 312,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 274,
    radarRadiusPct: 74,
    postedLabel: "Exemplo · há 1 h",
  },
  {
    id: "ex-cel-5",
    title: "iPhone 13 128GB Verde — Excelente Estado",
    category: "Celulares",
    marketplace: "Shopee",
    city: "Belo Horizonte - MG",
    distanceKm: 65,
    price: 2540,
    description:
      "Aparelho original desbloqueado, saúde da bateria 91%, envio protegido pela plataforma.",
    sellerAccountAgeDays: 760,
    sellerCompletedSales: 86,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 326,
    radarRadiusPct: 64,
    postedLabel: "Exemplo · há 40 min",
  },
  {
    id: "ex-cel-6",
    title: "iPhone 13 128GB Recondicionado Importado",
    category: "Celulares",
    marketplace: "AliExpress",
    city: "Rio de Janeiro - RJ",
    distanceKm: 95,
    price: 2290,
    description:
      "Unidade recondicionada com envio internacional. Verificar tributação de importação e prazo de entrega antes de comprar.",
    sellerAccountAgeDays: 910,
    sellerCompletedSales: 420,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 158,
    radarRadiusPct: 80,
    postedLabel: "Exemplo · há 2 h",
  },

  // VEÍCULOS
  {
    id: "ex-vei-1",
    title: "Honda Civic EX 2.0 Automático 2018 — Particular",
    category: "Veículos",
    marketplace: "OLX",
    city: "São Paulo - SP",
    distanceKm: 19,
    price: 78500,
    description:
      "Segundo dono, revisões em dia, laudo cautelar aprovado, 4 pneus bons. Detalhe estético leve no para-choque traseiro.",
    sellerAccountAgeDays: 840,
    sellerCompletedSales: 6,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    fipeReference: {
      code: "014089-9",
      value: 91200,
      month: "Referência de exemplo",
      vehicleLabel: "Honda Civic Sedan EX 2.0 Flex 16V Aut. 2018",
    },
    radarAngleDeg: 54,
    radarRadiusPct: 48,
    postedLabel: "Exemplo · há 35 min",
  },
  {
    id: "ex-vei-2",
    title: "Honda Civic 2018 — Entrada + Assumir Financiamento",
    category: "Veículos",
    marketplace: "Facebook Marketplace",
    city: "Goiânia - GO",
    distanceKm: 28,
    price: 22000,
    description:
      "Entrada de R$ 22.000 + 42x de R$ 1.890 para assumir financiamento. IPVA atrasado. Histórico de leilão pequena monta.",
    sellerAccountAgeDays: 190,
    sellerCompletedSales: 1,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    fipeReference: {
      code: "014089-9",
      value: 91200,
      month: "Referência de exemplo",
      vehicleLabel: "Honda Civic Sedan EX 2.0 Flex 16V Aut. 2018",
    },
    radarAngleDeg: 222,
    radarRadiusPct: 40,
    postedLabel: "Exemplo · há 18 min",
  },
  {
    id: "ex-vei-3",
    title: "Honda Civic EX 2018 — Completo Loja Multimarcas",
    category: "Veículos",
    marketplace: "Mercado Livre",
    city: "Curitiba - PR",
    distanceKm: 52,
    price: 92900,
    description:
      "Veículo periciado com garantia de motor e câmbio. Aceita troca e financiamento bancário.",
    sellerAccountAgeDays: 1650,
    sellerCompletedSales: 140,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    fipeReference: {
      code: "014089-9",
      value: 91200,
      month: "Referência de exemplo",
      vehicleLabel: "Honda Civic Sedan EX 2.0 Flex 16V Aut. 2018",
    },
    radarAngleDeg: 312,
    radarRadiusPct: 72,
    postedLabel: "Exemplo · há 3 h",
  },

  // ELETRÔNICOS
  {
    id: "ex-ele-1",
    title: "MacBook Air M1 8GB 256GB Cinza Espacial — 94% bateria",
    category: "Eletrônicos",
    marketplace: "OLX",
    city: "São Paulo - SP",
    distanceKm: 11,
    price: 3450,
    description:
      "Notebook impecável com carregador original, 82 ciclos de bateria, sem detalhes na tela. Retirada ou OLX Pay.",
    sellerAccountAgeDays: 620,
    sellerCompletedSales: 15,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 70,
    radarRadiusPct: 44,
    postedLabel: "Exemplo · há 20 min",
  },
  {
    id: "ex-ele-2",
    title: "MacBook Air M1 256GB — Carcaça amassada na quina",
    category: "Eletrônicos",
    marketplace: "Facebook Marketplace",
    city: "Belo Horizonte - MG",
    distanceKm: 41,
    price: 2990,
    description:
      "Funcionamento 100%, porém tem amassado leve na tampa e sem caixa original. Bateria em 85%.",
    sellerAccountAgeDays: 410,
    sellerCompletedSales: 7,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 145,
    radarRadiusPct: 62,
    postedLabel: "Exemplo · há 49 min",
  },
  {
    id: "ex-ele-3",
    title: "MacBook Air M1 256GB Seminovo Revisado",
    category: "Eletrônicos",
    marketplace: "Mercado Livre",
    city: "Porto Alegre - RS",
    distanceKm: 78,
    price: 4390,
    description:
      "Revisado em assistência, 6 meses de garantia e envio grátis pelo Mercado Envios.",
    sellerAccountAgeDays: 1200,
    sellerCompletedSales: 204,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 290,
    radarRadiusPct: 76,
    postedLabel: "Exemplo · há 2 h",
  },

  // GAMES
  {
    id: "ex-gam-1",
    title: "PlayStation 5 Slim 1TB + 2 Controles DualSense",
    category: "Games",
    marketplace: "OLX",
    city: "Curitiba - PR",
    distanceKm: 12,
    price: 2590,
    description:
      "Console com 4 meses de uso, nota fiscal nacional, 2 controles sem drift e caixa completa.",
    sellerAccountAgeDays: 530,
    sellerCompletedSales: 9,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 26,
    radarRadiusPct: 45,
    postedLabel: "Exemplo · há 16 min",
  },
  {
    id: "ex-gam-2",
    title: "PlayStation 5 Slim Digital — Sem controle",
    category: "Games",
    marketplace: "Shopee",
    city: "São Paulo - SP",
    distanceKm: 23,
    price: 2280,
    description:
      "Console funcionando perfeitamente, vendido sem controle e sem caixa, acompanha cabos HDMI e força.",
    sellerAccountAgeDays: 360,
    sellerCompletedSales: 24,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 174,
    radarRadiusPct: 58,
    postedLabel: "Exemplo · há 52 min",
  },
  {
    id: "ex-gam-3",
    title: "PlayStation 5 Slim 1TB Edição Disco",
    category: "Games",
    marketplace: "Mercado Livre",
    city: "Rio de Janeiro - RJ",
    distanceKm: 60,
    price: 3390,
    description:
      "Novo lacrado com nota fiscal e 12x sem juros no cartão.",
    sellerAccountAgeDays: 1850,
    sellerCompletedSales: 910,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 300,
    radarRadiusPct: 78,
    postedLabel: "Exemplo · há 1 h",
  },

  // MÓVEIS
  {
    id: "ex-mov-1",
    title: "Poltrona Charles Eames com Puff — Couro Ecológico Preto",
    category: "Móveis",
    marketplace: "Facebook Marketplace",
    city: "São Paulo - SP",
    distanceKm: 15,
    price: 1650,
    description:
      "Base giratória em madeira freijó, estofado firme, apenas marcas de uso sutis no apoio de braço.",
    sellerAccountAgeDays: 720,
    sellerCompletedSales: 5,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 92,
    radarRadiusPct: 50,
    postedLabel: "Exemplo · há 33 min",
  },
  {
    id: "ex-mov-2",
    title: "Poltrona Charles Eames + Puff — Loja de Design",
    category: "Móveis",
    marketplace: "Mercado Livre",
    city: "Campinas - SP",
    distanceKm: 44,
    price: 2680,
    description:
      "Acabamento premium em madeira laminada e couro sintético de alta gramatura.",
    sellerAccountAgeDays: 980,
    sellerCompletedSales: 67,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 248,
    radarRadiusPct: 70,
    postedLabel: "Exemplo · há 3 h",
  },

  // MODA
  {
    id: "ex-mod-1",
    title: "Tênis Air Jordan 1 Mid Tam. 41 — Com Nota e Caixa",
    category: "Moda",
    marketplace: "OLX",
    city: "Rio de Janeiro - RJ",
    distanceKm: 10,
    price: 580,
    description:
      "Usado 3 vezes, sola íntegra, acompanha nota fiscal da loja oficial e caixa original.",
    sellerAccountAgeDays: 450,
    sellerCompletedSales: 14,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 132,
    radarRadiusPct: 46,
    postedLabel: "Exemplo · há 22 min",
  },
  {
    id: "ex-mod-2",
    title: "Tênis Air Jordan 1 Mid Original Novo",
    category: "Moda",
    marketplace: "Shopee",
    city: "São Paulo - SP",
    distanceKm: 36,
    price: 920,
    description:
      "Produto novo original na caixa, envio rápido com garantia da plataforma.",
    sellerAccountAgeDays: 880,
    sellerCompletedSales: 195,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 338,
    radarRadiusPct: 72,
    postedLabel: "Exemplo · há 1 h",
  },

  // FERRAMENTAS
  {
    id: "ex-fer-1",
    title: "Furadeira Parafusadeira Makita 18V DHP484 + 2 Baterias",
    category: "Ferramentas",
    marketplace: "OLX",
    city: "Belo Horizonte - MG",
    distanceKm: 16,
    price: 690,
    description:
      "Motor Brushless, acompanha maleta, carregador rápido e 2 baterias 3.0Ah originais.",
    sellerAccountAgeDays: 610,
    sellerCompletedSales: 19,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 44,
    radarRadiusPct: 48,
    postedLabel: "Exemplo · há 19 min",
  },
  {
    id: "ex-fer-2",
    title: "Furadeira Makita 18V Brushless Kit Completo",
    category: "Ferramentas",
    marketplace: "Mercado Livre",
    city: "São Paulo - SP",
    distanceKm: 30,
    price: 1140,
    description:
      "Kit completo lacrado com nota fiscal e garantia de fábrica.",
    sellerAccountAgeDays: 2100,
    sellerCompletedSales: 1240,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 262,
    radarRadiusPct: 75,
    postedLabel: "Exemplo · há 2 h",
  },
  {
    id: "ex-fer-3",
    title: "Bateria Compatível 18V + Carregador Makita",
    category: "Ferramentas",
    marketplace: "AliExpress",
    city: "Curitiba - PR",
    distanceKm: 88,
    price: 260,
    description:
      "Kit paralelo compatível com linha LXT 18V. Atenção a prazo de importação.",
    sellerAccountAgeDays: 700,
    sellerCompletedSales: 310,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 190,
    radarRadiusPct: 68,
    postedLabel: "Exemplo · há 4 h",
  },

  // CASA
  {
    id: "ex-cas-1",
    title: "Cafeteira Espresso Oster PrimaLatte II Inox 127V",
    category: "Casa",
    marketplace: "Facebook Marketplace",
    city: "Curitiba - PR",
    distanceKm: 9,
    price: 680,
    description:
      "Pouco usada, acompanha todos os filtros, reservatório de leite e colher dosadora.",
    sellerAccountAgeDays: 510,
    sellerCompletedSales: 8,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 82,
    radarRadiusPct: 44,
    postedLabel: "Exemplo · há 28 min",
  },
  {
    id: "ex-cas-2",
    title: "Cafeteira Espresso Oster PrimaLatte II Nova",
    category: "Casa",
    marketplace: "Shopee",
    city: "São Paulo - SP",
    distanceKm: 42,
    price: 1180,
    description:
      "Nova na caixa, 19 bar de pressão, garantia de 12 meses.",
    sellerAccountAgeDays: 1120,
    sellerCompletedSales: 530,
    isExample: true,
    sourceLabel: "Dado de exemplo (prévia)",
    radarAngleDeg: 298,
    radarRadiusPct: 74,
    postedLabel: "Exemplo · há 2 h",
  },
];

export const EXAMPLE_PRICE_HISTORY_BY_CATEGORY: Record<CategoryId, PriceHistoryPoint[]> = {
  Celulares: [
    { month: "Jul", average: 2820, lowest: 2350 },
    { month: "Ago", average: 2740, lowest: 2290 },
    { month: "Set", average: 2660, lowest: 2180 },
    { month: "Out", average: 2590, lowest: 2120 },
    { month: "Nov", average: 2490, lowest: 1990 },
    { month: "Dez", average: 2420, lowest: 1950 },
  ],
  Veículos: [
    { month: "Jul", average: 93800, lowest: 85000 },
    { month: "Ago", average: 93100, lowest: 83900 },
    { month: "Set", average: 92400, lowest: 82500 },
    { month: "Out", average: 91900, lowest: 81200 },
    { month: "Nov", average: 91500, lowest: 79900 },
    { month: "Dez", average: 91200, lowest: 78500 },
  ],
  Eletrônicos: [
    { month: "Jul", average: 4450, lowest: 3750 },
    { month: "Ago", average: 4320, lowest: 3650 },
    { month: "Set", average: 4210, lowest: 3580 },
    { month: "Out", average: 4120, lowest: 3490 },
    { month: "Nov", average: 3980, lowest: 3390 },
    { month: "Dez", average: 3920, lowest: 3350 },
  ],
  Games: [
    { month: "Jul", average: 3380, lowest: 2850 },
    { month: "Ago", average: 3320, lowest: 2790 },
    { month: "Set", average: 3260, lowest: 2720 },
    { month: "Out", average: 3180, lowest: 2650 },
    { month: "Nov", average: 3050, lowest: 2550 },
    { month: "Dez", average: 3120, lowest: 2590 },
  ],
  Móveis: [
    { month: "Jul", average: 2590, lowest: 1850 },
    { month: "Ago", average: 2560, lowest: 1820 },
    { month: "Set", average: 2520, lowest: 1790 },
    { month: "Out", average: 2490, lowest: 1740 },
    { month: "Nov", average: 2440, lowest: 1690 },
    { month: "Dez", average: 2410, lowest: 1650 },
  ],
  Moda: [
    { month: "Jul", average: 890, lowest: 640 },
    { month: "Ago", average: 870, lowest: 620 },
    { month: "Set", average: 860, lowest: 610 },
    { month: "Out", average: 850, lowest: 595 },
    { month: "Nov", average: 830, lowest: 575 },
    { month: "Dez", average: 845, lowest: 580 },
  ],
  Ferramentas: [
    { month: "Jul", average: 1120, lowest: 780 },
    { month: "Ago", average: 1090, lowest: 760 },
    { month: "Set", average: 1080, lowest: 740 },
    { month: "Out", average: 1060, lowest: 720 },
    { month: "Nov", average: 1020, lowest: 695 },
    { month: "Dez", average: 1040, lowest: 690 },
  ],
  Casa: [
    { month: "Jul", average: 1160, lowest: 760 },
    { month: "Ago", average: 1140, lowest: 745 },
    { month: "Set", average: 1120, lowest: 730 },
    { month: "Out", average: 1095, lowest: 710 },
    { month: "Nov", average: 1060, lowest: 685 },
    { month: "Dez", average: 1080, lowest: 680 },
  ],
};

export interface CityPriceBenchmark {
  city: string;
  averagePrice: number;
  medianPrice: number;
  lowestPrice: number;
  highestPrice: number;
  estimatedShippingToSP: number;
  liquidityLabel: "Alta" | "Média" | "Moderada";
}

export function buildCityBenchmarks(
  baseMedian: number,
  category: CategoryId,
): CityPriceBenchmark[] {
  const safeBase = baseMedian > 0 ? baseMedian : 2400;
  const factors: Array<{
    city: string;
    factor: number;
    spread: number;
    shipping: number;
    liquidity: "Alta" | "Média" | "Moderada";
  }> = [
    { city: "São Paulo - SP", factor: 0.96, spread: 0.17, shipping: 0, liquidity: "Alta" },
    { city: "Campinas - SP", factor: 0.94, spread: 0.15, shipping: 35, liquidity: "Alta" },
    { city: "Curitiba - PR", factor: 0.95, spread: 0.14, shipping: 55, liquidity: "Alta" },
    { city: "Belo Horizonte - MG", factor: 0.98, spread: 0.16, shipping: 60, liquidity: "Média" },
    { city: "Rio de Janeiro - RJ", factor: 1.02, spread: 0.18, shipping: 55, liquidity: "Alta" },
    { city: "Goiânia - GO", factor: 1.04, spread: 0.15, shipping: 75, liquidity: "Média" },
    { city: "Porto Alegre - RS", factor: 1.01, spread: 0.14, shipping: 70, liquidity: "Média" },
    { city: "Salvador - BA", factor: 1.07, spread: 0.16, shipping: 95, liquidity: "Moderada" },
  ];

  const shippingMultiplier = category === "Veículos" ? 18 : category === "Móveis" ? 4.5 : 1;

  return factors.map((row) => {
    const medianPrice = Math.round(safeBase * row.factor);
    const averagePrice = Math.round(medianPrice * 1.02);
    const lowestPrice = Math.round(medianPrice * (1 - row.spread));
    const highestPrice = Math.round(medianPrice * (1 + row.spread));
    return {
      city: row.city,
      averagePrice,
      medianPrice,
      lowestPrice,
      highestPrice,
      estimatedShippingToSP: Math.round(row.shipping * shippingMultiplier),
      liquidityLabel: row.liquidity,
    };
  });
}

export const INITIAL_INVENTORY_EXAMPLES: InventoryItem[] = [
  {
    id: "inv-ex-1",
    title: "iPhone 13 128GB Meia-Noite (Exemplo)",
    category: "Celulares",
    marketplace: "OLX",
    city: "São Paulo - SP",
    status: "Vendido",
    purchasePrice: 1920,
    repairAndShippingCost: 85,
    listedPrice: 2550,
    soldPrice: 2490,
    sellingFees: 0,
    dateAdded: "2026-12-08",
    notes: "Exemplo inicial: película nova + limpeza, vendido presencialmente.",
    isExample: true,
  },
  {
    id: "inv-ex-2",
    title: "PlayStation 5 Slim 1TB (Exemplo)",
    category: "Games",
    marketplace: "Facebook Marketplace",
    city: "Curitiba - PR",
    status: "Anunciado",
    purchasePrice: 2480,
    repairAndShippingCost: 60,
    listedPrice: 3090,
    soldPrice: null,
    sellingFees: 0,
    dateAdded: "2026-12-18",
    notes: "Exemplo inicial: testado, pronto para entrega.",
    isExample: true,
  },
  {
    id: "inv-ex-3",
    title: "Furadeira Makita 18V Brushless (Exemplo)",
    category: "Ferramentas",
    marketplace: "OLX",
    city: "Belo Horizonte - MG",
    status: "Em reparo",
    purchasePrice: 620,
    repairAndShippingCost: 90,
    listedPrice: 980,
    soldPrice: null,
    sellingFees: 0,
    dateAdded: "2026-12-23",
    notes: "Exemplo inicial: revisão do mandril e limpeza geral.",
    isExample: true,
  },
];

export const INITIAL_MONITOR_RULES: MonitorAlertRule[] = [
  {
    id: "rule-ex-1",
    query: "iPhone 13 128GB",
    city: "São Paulo - SP",
    maxPrice: 2100,
    marketplaces: ["OLX", "Facebook Marketplace", "Mercado Livre"],
    active: true,
  },
  {
    id: "rule-ex-2",
    query: "PlayStation 5 Slim",
    city: "Curitiba - PR",
    maxPrice: 2650,
    marketplaces: ["OLX", "Shopee", "Mercado Livre"],
    active: true,
  },
];

export const INITIAL_HISTORY: HistoryEntry[] = [
  {
    id: "hist-ex-1",
    kind: "radar",
    title: "Varredura de exemplo: iPhone 13 128GB",
    subtitle: "São Paulo - SP · 5 marketplaces · 6 itens de exemplo analisados",
    timestamp: "Hoje, 10:15",
    payload: {
      query: "iPhone 13 128GB",
      city: "São Paulo - SP",
      category: "Celulares",
      budget: 2500,
    },
  },
];
