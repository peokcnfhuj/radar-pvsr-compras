export type CategoryId =
  | "Veículos"
  | "Celulares"
  | "Eletrônicos"
  | "Games"
  | "Móveis"
  | "Moda"
  | "Ferramentas"
  | "Casa";

export type MarketplaceId =
  | "Facebook Marketplace"
  | "Mercado Livre"
  | "Shopee"
  | "OLX"
  | "AliExpress"
  | "Lojas BR";

export type RiskLevel = "Baixo" | "Moderado" | "Alto" | "Crítico";

export type InventoryStatus = "Comprado" | "Em reparo" | "Anunciado" | "Vendido";

export type ActiveTab = "analisar" | "cidades" | "dashboard" | "historico";

export type DataFeedMode = "real" | "exemplo";

export type ListingCondition = "Novo" | "Seminovo" | "Usado" | "Recondicionado";

export type ConditionFilter = "todas" | "novo" | "usado";

export type MarketplaceScanState =
  | "idle"
  | "scanning"
  | "live_ok"
  | "blocked_open_direct"
  | "manual_only";

export interface MarketplaceScanStatus {
  marketplace: MarketplaceId;
  state: MarketplaceScanState;
  foundCount: number;
  rawScannedCount?: number;
  pagesScanned?: number;
  httpStatus?: number;
  errorDetail?: string;
  searchUrl: string;
  message: string;
}

export interface RetailerSourceStatus {
  sourceName: string;
  state: "live_ok" | "blocked_open_direct";
  foundCount: number;
  rawScannedCount: number;
  pagesScanned: number;
  httpStatus?: number;
  errorDetail?: string;
  searchUrl: string;
  message: string;
}

export interface ProductReferenceInfo {
  kind: "fipe" | "retail_new" | "unconfirmed";
  referencePrice: number | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  sampleCount?: number;
  label: string;
  source: string;
  consultedAt: string;
  consultedDateLabel: string;
  fipeCode?: string;
  referenceMonth?: string;
  note: string;
}

export interface ScanSummaryInfo {
  query: string;
  city: string;
  totalScannedRaw: number;
  totalAfterDedupe: number;
  totalReturned: number;
  totalPagesScanned: number;
  sourcesWithResults: string[];
  cached: boolean;
  scannedAt: string;
}

export interface RadarListing {
  id: string;
  title: string;
  category: CategoryId;
  marketplace: MarketplaceId;
  merchantName?: string;
  city: string;
  distanceKm: number;
  price: number;
  shippingCost?: number | null;
  freeShipping?: boolean;
  installmentsText?: string;
  warrantyOrInvoice?: boolean;
  description: string;
  photoUrl?: string;
  originalUrl?: string;
  condition?: ListingCondition;
  sellerName?: string;
  sellerReputationText?: string;
  sellerAccountAgeDays: number;
  sellerCompletedSales: number;
  hasSuspiciousPhotoText?: boolean;
  isExample: boolean;
  sourceLabel: string;
  externalSearchUrl?: string;
  fipeReference?: {
    code: string;
    value: number;
    month: string;
    vehicleLabel: string;
  };
  radarAngleDeg: number;
  radarRadiusPct: number;
  postedLabel: string;
}

export interface PriceStats {
  count: number;
  average: number;
  median: number;
  min: number;
  max: number;
}

export interface ScamAnalysis {
  score: number;
  level: RiskLevel;
  reasons: string[];
}

export interface DefectAndFinancingAnalysis {
  defects: string[];
  estimatedRepairCost: number;
  financingFlags: string[];
  detectedInstallmentTotal: number | null;
}

export interface MarginInput {
  purchasePrice: number;
  purchaseShipping: number;
  repairCost: number;
  otherCosts: number;
  resalePrice: number;
  platformFeePct: number;
  platformFixedFee: number;
  resaleShipping: number;
}

export interface MarginResult {
  totalCost: number;
  platformFeeTotal: number;
  netRevenue: number;
  netProfit: number;
  marginPct: number;
  roiPct: number;
  suggestedConservativePrice: number;
  suggestedTargetPrice: number;
}

export interface ConditionPeerStats {
  groupLabel: string;
  median: number;
  min: number;
  max: number;
  count: number;
}

export interface EnrichedListing extends RadarListing {
  detectedCondition: ListingCondition | null;
  totalDisclosedPrice: number;
  discountVsMedianPct: number;
  isOpportunity: boolean;
  scam: ScamAnalysis;
  defectsAndFinancing: DefectAndFinancingAnalysis;
  estimatedResale: MarginResult;
  conditionPeerStats: ConditionPeerStats;
}

export interface TopHighlightPick {
  listing: EnrichedListing;
  badge: "Mais barato" | "Melhor condição para você";
  totalPrice: number;
  reasonLine: string;
  score: number;
}

export interface RadarBriefing {
  headline: string;
  statusLine: string;
  bestPick: string | null;
  avoidPick: string | null;
  nextStep: string;
  speechText: string;
}

export interface InventoryItem {
  id: string;
  title: string;
  category: CategoryId;
  marketplace: MarketplaceId;
  city: string;
  status: InventoryStatus;
  purchasePrice: number;
  repairAndShippingCost: number;
  listedPrice: number;
  soldPrice: number | null;
  sellingFees: number;
  dateAdded: string;
  notes: string;
  originalUrl?: string;
  isExample?: boolean;
}

export interface MonitorAlertRule {
  id: string;
  query: string;
  city: string;
  maxPrice: number;
  marketplaces: MarketplaceId[];
  active: boolean;
  lastTriggeredAt?: string;
}

export interface HistoryEntry {
  id: string;
  kind: "radar" | "anuncio_colado" | "ia_busca" | "ia_ideias" | "fipe" | "alerta" | "compra";
  title: string;
  subtitle: string;
  timestamp: string;
  payload?: {
    query?: string;
    city?: string;
    category?: CategoryId;
    budget?: number;
  };
}

export interface PriceHistoryPoint {
  month: string;
  average: number;
  lowest: number;
}
