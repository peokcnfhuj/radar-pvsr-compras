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
  | "AliExpress";

export type RiskLevel = "Baixo" | "Moderado" | "Alto" | "Crítico";

export type InventoryStatus = "Comprado" | "Em reparo" | "Anunciado" | "Vendido";

export type ActiveTab = "analisar" | "cidades" | "dashboard" | "historico";

export interface RadarListing {
  id: string;
  title: string;
  category: CategoryId;
  marketplace: MarketplaceId;
  city: string;
  distanceKm: number;
  price: number;
  description: string;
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
  score: number; // 0-100 internal severity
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

export interface EnrichedListing extends RadarListing {
  discountVsMedianPct: number;
  isOpportunity: boolean;
  scam: ScamAnalysis;
  defectsAndFinancing: DefectAndFinancingAnalysis;
  estimatedResale: MarginResult;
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
  kind: "radar" | "anuncio_colado" | "ia_busca" | "ia_ideias" | "fipe" | "alerta";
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
