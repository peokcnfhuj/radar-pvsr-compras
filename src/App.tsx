import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bell,
  BellOff,
  CheckCircle2,
  Chrome,
  ExternalLink,
  FlaskConical,
  Heart,
  Info,
  Loader2,
  Radar,
  Radio,
  Scale,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import type {
  ActiveTab,
  CategoryId,
  ConditionFilter,
  DataFeedMode,
  EnrichedListing,
  HistoryEntry,
  InventoryItem,
  MarketplaceId,
  MarketplaceScanStatus,
  MonitorAlertRule,
  ProductReferenceInfo,
  RadarListing,
  RetailerSourceStatus,
  ScanSummaryInfo,
} from "./types/radar";
import {
  BRAZIL_CITIES,
  CATEGORY_DEFAULT_QUERIES,
  EXAMPLE_LISTINGS,
  EXAMPLE_PRICE_HISTORY_BY_CATEGORY,
} from "./data/exampleCatalog";
import {
  ALL_MARKETPLACES,
  buildMarketplaceSearchUrls,
  calculateLowestVsCommonSummary,
  enrichListings,
  formatBRL,
  generateRadarBriefing,
  pickTwoTopHighlights,
  sortListingsLowestPriceFirst,
} from "./utils/radarEngine";
import { runLiveRadarScan } from "./utils/liveMarketClient";
import {
  AiCancelledError,
  callAiEndpoint,
  type AiJobBannerState,
} from "./utils/aiClient";
import {
  loadAlertRules,
  loadFavorites,
  loadHistory,
  loadInventory,
  loadRealListings,
  saveAlertRules,
  saveFavorites,
  saveHistory,
  saveInventory,
  saveRealListings,
} from "./utils/storage";
import { RadarDisk3D } from "./components/RadarDisk3D";
import {
  DISK_CATEGORY_SLOTS,
  type DiskCategorySlot,
  type DiskSculptureId,
} from "./utils/radar3dMath";
import { resolveRadarObject, type RadarObjectId } from "./utils/radarObjectResolver";
import { RadarScanner2D } from "./components/RadarScanner2D";
import { RadarAssistantBar } from "./components/RadarAssistantBar";
import { QuickImportRealAd } from "./components/QuickImportRealAd";
import { AssistedBuyModal } from "./components/AssistedBuyModal";
import { ListingCard, type ListingAiQaAnswer } from "./components/ListingCard";
import { MarginCalculator } from "./components/MarginCalculator";
import { AiStudioHub, type AiTaskRunner } from "./components/AiStudioHub";
import {
  CompareListingsModal,
  type AiCompareVerdict,
} from "./components/CompareListingsModal";
import {
  AiWorkingBanner,
  type RadarScanBannerProgress,
} from "./components/AiWorkingBanner";
import {
  AiFreeSearchBar,
  type AiCitationLink,
  type AiFreeSearchPayload,
} from "./components/AiFreeSearchBar";
import { TopHighlightsBanner } from "./components/TopHighlightsBanner";
import { ExtensionSection } from "./components/ExtensionSection";
import { CityPricesView } from "./components/CityPricesView";
import { InventoryDashboard } from "./components/InventoryDashboard";
import { HistoryView } from "./components/HistoryView";

function formatNowShort(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("analisar");
  const [feedMode, setFeedMode] = useState<DataFeedMode>("real");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("Celulares");
  const [query, setQuery] = useState<string>(CATEGORY_DEFAULT_QUERIES.Celulares);
  const [city, setCity] = useState<string>("São Paulo - SP");
  const [radiusKm, setRadiusKm] = useState<number>(100);
  const [budget, setBudget] = useState<number>(2500);
  const [selectedMarketplaces, setSelectedMarketplaces] = useState<MarketplaceId[]>([
    ...ALL_MARKETPLACES,
  ]);

  // 3D Radar Disk & 2D Radar animation states
  const [activeSculptureId, setActiveSculptureId] = useState<DiskSculptureId>("celular");
  const [isDiskSpinning, setIsDiskSpinning] = useState<boolean>(true);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [hasScannedOnce, setHasScannedOnce] = useState<boolean>(false);
  const [discoveredCount, setDiscoveredCount] = useState<number>(0);
  const [lockedListingId, setLockedListingId] = useState<string | null>(null);

  // Real data (strictly separated from examples)
  const [liveFetchedListings, setLiveFetchedListings] = useState<RadarListing[]>([]);
  const [importedRealListings, setImportedRealListings] = useState<RadarListing[]>(() =>
    loadRealListings(),
  );
  const [scanStatuses, setScanStatuses] = useState<MarketplaceScanStatus[]>([]);
  const [retailerStatuses, setRetailerStatuses] = useState<RetailerSourceStatus[]>([]);
  const [scanSummary, setScanSummary] = useState<ScanSummaryInfo | null>(null);
  const [referenceInfo, setReferenceInfo] = useState<ProductReferenceInfo | null>(null);
  const [scanProgress, setScanProgress] = useState<RadarScanBannerProgress | null>(null);

  // Listing filters, comparison, and assisted purchase modal
  const [listFilter, setListFilter] = useState<
    "todos" | "oportunidades" | "favoritos" | "caixa" | "seguros"
  >("todos");
  const [conditionFilter, setConditionFilter] = useState<ConditionFilter>("todas");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);
  const [activeBuyListing, setActiveBuyListing] = useState<EnrichedListing | null>(null);

  // Margin calculator target
  const [calcTarget, setCalcTarget] = useState<{
    purchasePrice: number;
    repairCost: number;
    resalePrice: number;
    marketplace: MarketplaceId;
    label: string;
  }>({
    purchasePrice: 1980,
    repairCost: 0,
    resalePrice: 2550,
    marketplace: "OLX",
    label: "Simulação inicial · Ajuste os valores abaixo",
  });

  // Central IA active sub-tab
  const [aiSubTab, setAiSubTab] = useState<"colar" | "busca_ia" | "ideias_ia" | "fipe">(
    "colar",
  );

  // Live screen-open monitoring state
  const [isMonitorActive, setIsMonitorActive] = useState<boolean>(false);
  const [monitorIntervalSec, setMonitorIntervalSec] = useState<number>(20);
  const [monitorCountdown, setMonitorCountdown] = useState<number>(20);
  const [monitorBanner, setMonitorBanner] = useState<string | null>(null);

  // Feedback toast message
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Global AI Working Banner + AbortController + Per-Feature AI states
  const [aiJob, setAiJob] = useState<AiJobBannerState>({
    status: "idle",
    taskLabel: "",
    startedAt: null,
    elapsedSec: 0,
  });
  const [topAiSearchResult, setTopAiSearchResult] = useState<AiFreeSearchPayload | null>(null);
  const [topAiSearchSources, setTopAiSearchSources] = useState<AiCitationLink[]>([]);
  const [topAiSearchBusy, setTopAiSearchBusy] = useState<boolean>(false);
  const [cardAiQaById, setCardAiQaById] = useState<Record<string, ListingAiQaAnswer>>({});
  const [activeCardQaId, setActiveCardQaId] = useState<string | null>(null);
  const [compareAiVerdict, setCompareAiVerdict] = useState<AiCompareVerdict | null>(null);
  const [compareAiLoading, setCompareAiLoading] = useState<boolean>(false);

  // Persistent localStorage state
  const [inventory, setInventory] = useState<InventoryItem[]>(() => loadInventory());
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [alertRules, setAlertRules] = useState<MonitorAlertRule[]>(() =>
    loadAlertRules(),
  );

  useEffect(() => saveInventory(inventory), [inventory]);
  useEffect(() => saveFavorites(favorites), [favorites]);
  useEffect(() => saveHistory(history), [history]);
  useEffect(() => saveAlertRules(alertRules), [alertRules]);
  useEffect(() => saveRealListings(importedRealListings), [importedRealListings]);

  const scanTimerRef = useRef<number | null>(null);
  const scanProgressTimerRef = useRef<number | null>(null);
  const scanFetchAbortRef = useRef<AbortController | null>(null);
  const scanAbortRef = useRef<number>(0);
  const aiAbortRef = useRef<AbortController | null>(null);
  const aiRunTokenRef = useRef<number>(0);

  // Live 100ms stopwatch while AI is working
  useEffect(() => {
    if (aiJob.status !== "working" || aiJob.startedAt === null) return;
    const startedAt = aiJob.startedAt;
    const timer = window.setInterval(() => {
      setAiJob((cur) => {
        if (cur.status !== "working" || cur.startedAt !== startedAt) return cur;
        return {
          ...cur,
          elapsedSec: Math.max(0, (Date.now() - startedAt) / 1000),
        };
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [aiJob.status, aiJob.startedAt]);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  // Reset AI comparison verdict whenever selected comparison items change
  useEffect(() => {
    setCompareAiVerdict(null);
  }, [compareIds]);

  const handleCancelAi = useCallback(() => {
    aiRunTokenRef.current += 1;
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAiJob((cur) => {
      if (cur.status !== "working") return cur;
      const elapsedSec = cur.startedAt
        ? Math.max(0, (Date.now() - cur.startedAt) / 1000)
        : cur.elapsedSec;
      return {
        ...cur,
        status: "cancelled",
        elapsedSec,
      };
    });
  }, []);

  const runAiTask = useCallback<AiTaskRunner>(
    async ({ taskLabel, endpoint, payload }) => {
      // Abort any previous in-flight AI call cleanly
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;
      const token = ++aiRunTokenRef.current;
      const startedAt = Date.now();

      setAiJob({
        status: "working",
        taskLabel,
        startedAt,
        elapsedSec: 0,
      });

      try {
        const result = await callAiEndpoint<never>({
          endpoint,
          payload,
          signal: controller.signal,
        });

        const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
        if (aiRunTokenRef.current === token) {
          aiAbortRef.current = null;
          setAiJob({
            status: "done",
            taskLabel,
            startedAt: null,
            elapsedSec,
            providerLabel: [result.provider, result.model].filter(Boolean).join(" · "),
            fromCache: result.fromCache,
          });
        }
        return {
          ok: true,
          data: result.data,
          fromCache: result.fromCache,
        };
      } catch (err) {
        const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
        if (err instanceof AiCancelledError || controller.signal.aborted) {
          if (aiRunTokenRef.current === token) {
            aiAbortRef.current = null;
            setAiJob({
              status: "cancelled",
              taskLabel,
              startedAt: null,
              elapsedSec,
            });
          }
          return { ok: false, cancelled: true };
        }

        const msg =
          err instanceof Error
            ? err.message
            : "Não foi possível completar a chamada de IA.";

        if (aiRunTokenRef.current === token) {
          aiAbortRef.current = null;
          setAiJob({
            status: "error",
            taskLabel,
            startedAt: null,
            elapsedSec,
            detailMessage: msg,
          });
        }
        return { ok: false, cancelled: false, error: msg };
      }
    },
    [],
  );

  const pushHistory = useCallback((entry: Omit<HistoryEntry, "id" | "timestamp">) => {
    setHistory((prev) => [
      {
        ...entry,
        id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: `Hoje, ${formatNowShort()}`,
      },
      ...prev.slice(0, 59),
    ]);
  }, []);

  const showToast = useCallback((msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => {
      setFeedbackBanner((cur) => (cur === msg ? null : cur));
    }, 4400);
  }, []);

  // Real search URLs always stay synced with current query, city, and budget
  const directSearchUrls = useMemo(
    () => buildMarketplaceSearchUrls(query || selectedCategory, city, budget),
    [query, selectedCategory, city, budget],
  );

  // Effective per-marketplace statuses (never invent results, put Lojas BR first when active)
  const displayedMarketplaceStatuses: MarketplaceScanStatus[] = useMemo(() => {
    const orderedSources: MarketplaceId[] = [];
    if (scanStatuses.some((s) => s.marketplace === "Lojas BR")) {
      orderedSources.push("Lojas BR");
    }
    for (const mp of selectedMarketplaces) {
      if (!orderedSources.includes(mp)) orderedSources.push(mp);
    }

    return orderedSources.map((mp) => {
      const existing = scanStatuses.find((s) => s.marketplace === mp);
      if (existing) {
        return {
          ...existing,
          searchUrl: directSearchUrls[mp],
        };
      }
      return {
        marketplace: mp,
        state: isScanning ? "scanning" : "idle",
        foundCount: 0,
        searchUrl: directSearchUrls[mp],
        message: isScanning
          ? "Varrendo páginas públicas e preparando busca filtrada..."
          : "Pronto para varrer e abrir busca real filtrada por produto, região e caixa.",
      };
    });
  }, [selectedMarketplaces, scanStatuses, directSearchUrls, isScanning]);

  // STRICT SEPARATION: Real mode only uses real (live + imported) listings.
  // Example mode only uses EXAMPLE_LISTINGS. Never mixed!
  const matchedRawListings = useMemo(() => {
    if (feedMode === "real") {
      const combinedReal = [...importedRealListings, ...liveFetchedListings];
      return combinedReal.filter(
        (item) =>
          item.marketplace === "Lojas BR" ||
          selectedMarketplaces.includes(item.marketplace),
      );
    }

    const queryLower = query.trim().toLowerCase();
    let subset = EXAMPLE_LISTINGS.filter((item) => {
      const mpOk = selectedMarketplaces.includes(item.marketplace);
      const radiusOk = radiusKm >= 500 || item.distanceKm <= radiusKm;
      const catOk = item.category === selectedCategory;
      return mpOk && radiusOk && catOk;
    });

    if (queryLower.length >= 2) {
      const textMatches = EXAMPLE_LISTINGS.filter(
        (item) =>
          selectedMarketplaces.includes(item.marketplace) &&
          (item.title.toLowerCase().includes(queryLower) ||
            item.description.toLowerCase().includes(queryLower) ||
            item.category.toLowerCase().includes(queryLower)),
      );
      if (textMatches.length > 0) {
        subset = textMatches;
      }
    }

    return subset;
  }, [
    feedMode,
    importedRealListings,
    liveFetchedListings,
    query,
    selectedCategory,
    selectedMarketplaces,
    radiusKm,
  ]);

  const { stats, items: enrichedListings } = useMemo(
    () => enrichListings(matchedRawListings),
    [matchedRawListings],
  );

  // Stop scan cleanly (cancels active HTTP scan while preserving already-found ads)
  const stopRadarScan = useCallback(() => {
    scanAbortRef.current += 1;
    scanFetchAbortRef.current?.abort();
    scanFetchAbortRef.current = null;
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (scanProgressTimerRef.current !== null) {
      window.clearInterval(scanProgressTimerRef.current);
      scanProgressTimerRef.current = null;
    }
    setScanProgress(null);
    setIsScanning(false);
  }, []);

  // Animate staggered target-lock pin discovery across a known list
  const runPinDiscoveryAnimation = useCallback(
    (itemsToReveal: RadarListing[]) => {
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current);
        scanTimerRef.current = null;
      }
      if (itemsToReveal.length === 0) {
        setDiscoveredCount(0);
        setLockedListingId(null);
        setIsScanning(false);
        return;
      }

      setDiscoveredCount(0);
      setLockedListingId(null);
      let current = 0;

      scanTimerRef.current = window.setInterval(() => {
        current += 1;
        setDiscoveredCount(current);
        const target = itemsToReveal[current - 1];
        if (target) {
          setLockedListingId(target.id);
        }
        if (current >= itemsToReveal.length) {
          if (scanTimerRef.current !== null) {
            window.clearInterval(scanTimerRef.current);
            scanTimerRef.current = null;
          }
          setIsScanning(false);
        }
      }, 540);
    },
    [],
  );

  // Main Radar Scan trigger:
  // - In "real" mode: tries live public read + builds all filtered real search URLs + locks onto real items
  // - In "exemplo" mode: animates sweep across clearly labeled example items
  const startRadarScan = useCallback(
    async (
      explicitMode?: DataFeedMode,
      overrides?: {
        query?: string;
        city?: string;
        budget?: number;
        category?: CategoryId;
      },
    ) => {
      const targetMode = explicitMode ?? feedMode;
      const effectiveQuery = overrides?.query ?? query;
      const effectiveCity = overrides?.city ?? city;
      const effectiveBudget = overrides?.budget ?? budget;

      // Harmonize active 3D sculpture & category label with the searched product (e.g., "playstation 5" -> Games / console)
      const inferredObj = resolveRadarObject({ query: effectiveQuery });
      const objToSlot: Partial<Record<RadarObjectId, { cat: CategoryId; sculpt: DiskSculptureId }>> = {
        celular: { cat: "Celulares", sculpt: "celular" },
        videogame: { cat: "Games", sculpt: "console" },
        carro: { cat: "Veículos", sculpt: "carro" },
        moto: { cat: "Veículos", sculpt: "moto" },
        notebook: { cat: "Eletrônicos", sculpt: "notebook" },
        relogio: { cat: "Eletrônicos", sculpt: "relogio" },
        tenis: { cat: "Moda", sculpt: "tenis" },
        sofa: { cat: "Móveis", sculpt: "sofa" },
        mesa: { cat: "Móveis", sculpt: "sofa" },
        cama: { cat: "Móveis", sculpt: "sofa" },
        geladeira: { cat: "Casa", sculpt: "sofa" },
        fogao: { cat: "Casa", sculpt: "sofa" },
        ar_condicionado: { cat: "Casa", sculpt: "sofa" },
        tv: { cat: "Eletrônicos", sculpt: "notebook" },
        pc: { cat: "Eletrônicos", sculpt: "notebook" },
        tablet: { cat: "Eletrônicos", sculpt: "notebook" },
        camera: { cat: "Eletrônicos", sculpt: "notebook" },
        fone: { cat: "Eletrônicos", sculpt: "celular" },
      };
      const matchedSlot = effectiveQuery.trim() ? objToSlot[inferredObj.id] : undefined;
      const effectiveCategory = overrides?.category ?? matchedSlot?.cat ?? selectedCategory;
      if (matchedSlot) {
        if (!overrides?.category) setSelectedCategory(matchedSlot.cat);
        setActiveSculptureId(matchedSlot.sculpt);
      }

      const effectiveUrls = buildMarketplaceSearchUrls(
        effectiveQuery || effectiveCategory,
        effectiveCity,
        effectiveBudget,
      );

      stopRadarScan();
      const runToken = ++scanAbortRef.current;

      setIsScanning(true);
      setHasScannedOnce(true);

      pushHistory({
        kind: "radar",
        title: `Varredura ${targetMode === "real" ? "real" : "exemplo"}: ${effectiveQuery || effectiveCategory}`,
        subtitle: `${effectiveCity} · Raio ${radiusKm >= 500 ? "Brasil" : `${radiusKm} km`} · ${selectedMarketplaces.length} marketplaces`,
        payload: {
          query: effectiveQuery,
          city: effectiveCity,
          category: effectiveCategory,
          budget: effectiveBudget,
        },
      });

      if (targetMode === "exemplo") {
        const { items: exampleEnriched } = enrichListings(
          EXAMPLE_LISTINGS.filter(
            (item) =>
              selectedMarketplaces.includes(item.marketplace) &&
              item.category === effectiveCategory,
          ),
        );
        runPinDiscoveryAnimation(exampleEnriched);
        return;
      }

      // REAL MODE MULTI-PAGE SCAN (non-blocking — runs in parallel with AI when triggered by Busca livre com IA)
      const fetchController = new AbortController();
      scanFetchAbortRef.current = fetchController;
      const scanStartedAt = Date.now();
      const totalPagesPlanned = 5;

      setScanProgress({
        active: true,
        query: effectiveQuery || effectiveCategory,
        currentPage: 1,
        totalPages: totalPagesPlanned,
        stageLabel:
          "Varrendo múltiplas páginas dos marketplaces e consultando FIPE / referência ao vivo...",
        elapsedSec: 0,
      });

      const stageLabels = [
        "Varrendo página 1 de 5: Buscapé, Zoom, KaBuM!, Americanas e Fast Shop...",
        "Varrendo páginas 2 e 3 em paralelo · Amazon BR, Magalu, Casas Bahia, Ponto e Carrefour...",
        "Varrendo páginas 4 e 5 · checando AliExpress, ML, OLX, Shopee e removendo duplicados...",
        "Consultando Tabela FIPE / preço de referência novo ao vivo...",
        "Organizando menor preço no topo e calculando Melhor condição para você...",
      ];

      scanProgressTimerRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - scanStartedAt) / 1000;
        const pageIdx = Math.min(totalPagesPlanned, Math.max(1, Math.floor(elapsed / 0.9) + 1));
        setScanProgress({
          active: true,
          query: effectiveQuery || effectiveCategory,
          currentPage: pageIdx,
          totalPages: totalPagesPlanned,
          stageLabel: stageLabels[Math.min(stageLabels.length - 1, pageIdx - 1)],
          elapsedSec: elapsed,
        });
      }, 200);

      setScanStatuses(
        selectedMarketplaces.map((mp) => ({
          marketplace: mp,
          state: "scanning",
          foundCount: 0,
          searchUrl: effectiveUrls[mp],
          message: "Varrendo páginas públicas (até 5 páginas) e montando link filtrado...",
        })),
      );

      let scanResult;
      try {
        scanResult = await runLiveRadarScan({
          query: effectiveQuery || effectiveCategory,
          city: effectiveCity,
          maxPrice: effectiveBudget,
          category: effectiveCategory,
          marketplaces: selectedMarketplaces,
          maxPagesPerSource: totalPagesPlanned,
          signal: fetchController.signal,
        });
      } catch {
        if (scanProgressTimerRef.current !== null) {
          window.clearInterval(scanProgressTimerRef.current);
          scanProgressTimerRef.current = null;
        }
        setScanProgress(null);
        setIsScanning(false);
        return;
      }

      if (scanProgressTimerRef.current !== null) {
        window.clearInterval(scanProgressTimerRef.current);
        scanProgressTimerRef.current = null;
      }
      setScanProgress(null);

      if (scanAbortRef.current !== runToken) {
        return; // User hit "Parar busca" / "Cancelar"
      }

      setLiveFetchedListings(scanResult.listings);
      setScanStatuses(scanResult.statuses);
      setRetailerStatuses(scanResult.retailerStatuses || []);
      setScanSummary(scanResult.summary);
      setReferenceInfo(scanResult.referenceInfo);

      const combinedReal = [...importedRealListings, ...scanResult.listings].filter(
        (item) =>
          item.marketplace === "Lojas BR" ||
          selectedMarketplaces.includes(item.marketplace),
      );

      if (combinedReal.length > 0) {
        runPinDiscoveryAnimation(combinedReal);
      } else {
        // Keep radar sweeping briefly for visual continuity then settle cleanly
        window.setTimeout(() => {
          if (scanAbortRef.current === runToken) {
            setDiscoveredCount(0);
            setLockedListingId(null);
            setIsScanning(false);
          }
        }, 700);
      }
    },
    [
      feedMode,
      stopRadarScan,
      pushHistory,
      query,
      selectedCategory,
      city,
      radiusKm,
      selectedMarketplaces,
      budget,
      importedRealListings,
      runPinDiscoveryAnimation,
    ],
  );

  useEffect(() => {
    return () => {
      scanFetchAbortRef.current?.abort();
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current);
      }
      if (scanProgressTimerRef.current !== null) {
        window.clearInterval(scanProgressTimerRef.current);
      }
    };
  }, []);

  // Keep discoveredCount synced when outside active scan
  useEffect(() => {
    if (!isScanning) {
      setDiscoveredCount(enrichedListings.length);
      if (
        enrichedListings.length > 0 &&
        !enrichedListings.some((item) => item.id === lockedListingId)
      ) {
        setLockedListingId(enrichedListings[0].id);
      } else if (enrichedListings.length === 0) {
        setLockedListingId(null);
      }
    }
  }, [enrichedListings, isScanning, lockedListingId]);

  // Live Screen-Open Monitoring timer
  useEffect(() => {
    if (!isMonitorActive) return;
    setMonitorCountdown(monitorIntervalSec);

    const timer = window.setInterval(() => {
      setMonitorCountdown((prev) => {
        if (prev <= 1) {
          const opportunity = enrichedListings.find(
            (item) => item.isOpportunity && item.price <= budget,
          );
          if (opportunity) {
            const alertMsg = `Monitor aberto (${formatNowShort()}): "${opportunity.title}" por ${formatBRL(opportunity.price)} (-${opportunity.discountVsMedianPct}% vs mediana · ${opportunity.isExample ? "Modo Exemplo" : opportunity.sourceLabel}).`;
            setMonitorBanner(alertMsg);
            setLockedListingId(opportunity.id);
            pushHistory({
              kind: "alerta",
              title: `Alerta de oportunidade: ${opportunity.title}`,
              subtitle: `${formatBRL(opportunity.price)} em ${opportunity.marketplace} (${opportunity.city})`,
              payload: {
                query: opportunity.title,
                city: opportunity.city,
                category: opportunity.category,
                budget,
              },
            });
          } else {
            setMonitorBanner(
              `Ciclo concluído às ${formatNowShort()}: nenhum alvo abaixo de ${formatBRL(budget)} nos anúncios carregados. Abra os links reais abaixo ou importe novos anúncios para continuar monitorando.`,
            );
          }
          return monitorIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isMonitorActive, monitorIntervalSec, enrichedListings, budget, pushHistory]);

  // Keep active 3D sculpture slot in sync whenever category changes externally
  useEffect(() => {
    const currentSlot = DISK_CATEGORY_SLOTS.find((s) => s.id === activeSculptureId);
    if (!currentSlot || currentSlot.category !== selectedCategory) {
      const match = DISK_CATEGORY_SLOTS.find((s) => s.category === selectedCategory);
      if (match) {
        setActiveSculptureId(match.id);
      }
    }
  }, [selectedCategory, activeSculptureId]);

  function handleSelectCategorySlot(slot: DiskCategorySlot) {
    setActiveSculptureId(slot.id);
    setSelectedCategory(slot.category);
    setQuery(slot.defaultQuery);
    setActiveTab("analisar");
    showToast(`Foco no disco 3D: ${slot.plaqueLabel} · Busca pronta para "${slot.defaultQuery}".`);
  }

  function handleSelectPinAndOpenCard(listing: EnrichedListing) {
    setLockedListingId(listing.id);
    setListFilter("todos");
    window.setTimeout(() => {
      document
        .getElementById(`listing-card-${listing.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  function handleSwitchFeedMode(nextMode: DataFeedMode) {
    stopRadarScan();
    setFeedMode(nextMode);
    setCompareIds([]);
    setListFilter("todos");
  }

  function handleToggleMarketplace(mp: MarketplaceId) {
    setSelectedMarketplaces((prev) => {
      if (prev.includes(mp)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== mp);
      }
      return [...prev, mp];
    });
  }

  function handleToggleFavorite(id: string) {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev],
    );
  }

  function handleToggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  }

  function handleAddListingToInventory(listing: EnrichedListing, fromAssistedBuy = false) {
    const newItem: InventoryItem = {
      id: `inv-${Date.now()}`,
      title: listing.title,
      category: listing.category,
      marketplace: listing.marketplace,
      city: listing.city,
      status: listing.defectsAndFinancing.estimatedRepairCost > 0 ? "Em reparo" : "Comprado",
      purchasePrice: listing.price,
      repairAndShippingCost: listing.defectsAndFinancing.estimatedRepairCost,
      listedPrice: listing.estimatedResale.suggestedTargetPrice,
      soldPrice: null,
      sellingFees: 0,
      dateAdded: new Date().toISOString().slice(0, 10),
      notes: fromAssistedBuy
        ? `Compra assistida concluída no ${listing.marketplace}.`
        : listing.isExample
          ? "Registrado a partir do Modo Exemplo."
          : `Registrado a partir do Fluxo Real (${listing.marketplace}).`,
      originalUrl: listing.originalUrl,
      isExample: listing.isExample,
    };
    setInventory((prev) => [newItem, ...prev]);
    if (fromAssistedBuy) {
      pushHistory({
        kind: "compra",
        title: `Compra registrada: ${listing.title}`,
        subtitle: `${formatBRL(listing.price)} no ${listing.marketplace} (${listing.city}) · Estoque atualizado`,
      });
    }
    showToast(`"${listing.title}" registrado no seu estoque (aba Dashboard).`);
  }

  function handleImportRealListing(newListing: RadarListing) {
    setImportedRealListings((prev) => [newListing, ...prev]);
    if (!selectedMarketplaces.includes(newListing.marketplace)) {
      setSelectedMarketplaces((prev) => [...prev, newListing.marketplace]);
    }
    setFeedMode("real");
    setListFilter("todos");
    setLockedListingId(newListing.id);
    pushHistory({
      kind: "anuncio_colado",
      title: `Importado real: ${newListing.title}`,
      subtitle: `${formatBRL(newListing.price)} · ${newListing.marketplace} (${newListing.city})`,
    });
    showToast(
      `"${newListing.title}" travado no Radar Real! Veja o risco, lucro estimado ou clique em Comprar.`,
    );
  }

  function handleDeleteRealListing(id: string) {
    setImportedRealListings((prev) => prev.filter((item) => item.id !== id));
    setLiveFetchedListings((prev) => prev.filter((item) => item.id !== id));
    setCompareIds((prev) => prev.filter((x) => x !== id));
    showToast("Anúncio removido do Fluxo Real.");
  }

  function handleCreateAlertRule() {
    if (!query.trim()) return;
    const rule: MonitorAlertRule = {
      id: `rule-${Date.now()}`,
      query: query.trim(),
      city,
      maxPrice: budget,
      marketplaces: [...selectedMarketplaces],
      active: true,
    };
    setAlertRules((prev) => [rule, ...prev]);
    setIsMonitorActive(true);
    showToast(`Alerta salvo para "${rule.query}" até ${formatBRL(rule.maxPrice)}.`);
  }

  // Discovered items arrive 1 by 1 in radar lock order, then reorganize LIVE with lowest price first
  const discoveredListings = useMemo(
    () => sortListingsLowestPriceFirst(enrichedListings.slice(0, discoveredCount)),
    [enrichedListings, discoveredCount],
  );

  // Synced list for 2D radar so pin #1 always matches cheapest discovered card while preserving X/Y target counter
  const radar2dSyncedListings = useMemo(
    () => [...discoveredListings, ...enrichedListings.slice(discoveredCount)],
    [discoveredListings, enrichedListings, discoveredCount],
  );

  // Mandatory default sort: lowest total disclosed price first inside EVERY filter
  const visibleFeedListings = useMemo(() => {
    const filtered = discoveredListings.filter((item) => {
      if (conditionFilter === "novo" && item.detectedCondition !== "Novo") {
        return false;
      }
      if (
        conditionFilter === "usado" &&
        item.detectedCondition !== "Usado" &&
        item.detectedCondition !== "Seminovo"
      ) {
        return false;
      }
      if (listFilter === "oportunidades") return item.isOpportunity;
      if (listFilter === "favoritos") return favorites.includes(item.id);
      if (listFilter === "caixa") return item.totalDisclosedPrice <= budget;
      if (listFilter === "seguros")
        return item.scam.level !== "Crítico" && item.scam.level !== "Alto";
      return true;
    });
    return sortListingsLowestPriceFirst(filtered);
  }, [discoveredListings, conditionFilter, listFilter, favorites, budget]);

  const lowestVsCommonSummary = useMemo(
    () => calculateLowestVsCommonSummary(visibleFeedListings, stats),
    [visibleFeedListings, stats],
  );

  const topHighlights = useMemo(
    () => pickTwoTopHighlights(visibleFeedListings, referenceInfo),
    [visibleFeedListings, referenceInfo],
  );

  const compareListings = useMemo(
    () =>
      compareIds
        .map((id) => enrichedListings.find((l) => l.id === id))
        .filter((x): x is EnrichedListing => Boolean(x)),
    [compareIds, enrichedListings],
  );

  // Direct pt-BR talking assistant briefing
  const radarBriefing = useMemo(
    () =>
      generateRadarBriefing({
        mode: feedMode,
        isScanning,
        query: query || selectedCategory,
        city,
        budget,
        items: discoveredListings,
        stats,
        scanStatuses: hasScannedOnce ? displayedMarketplaceStatuses : [],
      }),
    [
      feedMode,
      isScanning,
      query,
      selectedCategory,
      city,
      budget,
      discoveredListings,
      stats,
      hasScannedOnce,
      displayedMarketplaceStatuses,
    ],
  );

  const opportunitiesCount = discoveredListings.filter((i) => i.isOpportunity).length;

  function jumpToImportReal() {
    setActiveTab("analisar");
    setFeedMode("real");
    window.setTimeout(() => {
      document.getElementById("importar-anuncio-real")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }

  function jumpToExtensionSection() {
    setActiveTab("analisar");
    window.setTimeout(() => {
      document.getElementById("extensao-chrome")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }

  // Top Free AI Search: launches REAL marketplace scan IMMEDIATELY in parallel with Gemini AI
  async function handleTopAiFreeSearch(params: {
    rawPrompt: string;
    quickIntent: { productQuery: string; maxPrice: number; city: string };
  }) {
    const { rawPrompt, quickIntent } = params;

    // 1. Update panel fields and launch REAL scan immediately (results & links appear BEFORE AI finishes)
    setFeedMode("real");
    setQuery(quickIntent.productQuery);
    setCity(quickIntent.city);
    setBudget(quickIntent.maxPrice);
    void startRadarScan("real", {
      query: quickIntent.productQuery,
      city: quickIntent.city,
      budget: quickIntent.maxPrice,
    });

    // 2. Call server Gemini AI in parallel, passing ONLY confirmed real listings (never example items)
    const confirmedRealSnapshot = enrichListings([
      ...importedRealListings,
      ...liveFetchedListings,
    ])
      .items.slice(0, 8)
      .map((it) => ({
        title: it.title,
        marketplace: it.marketplace,
        price: it.price,
        city: it.city,
        riskLevel: it.scam.level,
        netProfitEst: it.estimatedResale.netProfit,
      }));

    setTopAiSearchBusy(true);
    try {
      const outcome = await runAiTask<{
        result: AiFreeSearchPayload;
        sources?: AiCitationLink[];
      }>({
        taskLabel: `Busca livre IA: "${rawPrompt.slice(0, 42)}"`,
        endpoint: "/api/ai/free-search",
        payload: {
          query: rawPrompt,
          city: quickIntent.city,
          budget: quickIntent.maxPrice,
          confirmedListings: confirmedRealSnapshot,
        },
      });

      if (!outcome.ok) return;

      const aiRes = outcome.data.result;
      setTopAiSearchResult(aiRes);
      setTopAiSearchSources(Array.isArray(outcome.data.sources) ? outcome.data.sources : []);

      if (aiRes?.categoriaSugerida) {
        setSelectedCategory(aiRes.categoriaSugerida);
      }

      pushHistory({
        kind: "ia_busca",
        title: `Busca livre IA: ${rawPrompt.slice(0, 56)}`,
        subtitle: `IA entendeu: ${aiRes?.produtoNormalizado || quickIntent.productQuery} · Teto ${formatBRL(
          aiRes?.tetoCompraSugerido || quickIntent.maxPrice,
        )}`,
        payload: {
          query: aiRes?.produtoNormalizado || quickIntent.productQuery,
          city: aiRes?.cidadeInterpretada || quickIntent.city,
          category: aiRes?.categoriaSugerida,
          budget: aiRes?.tetoCompraSugerido || quickIntent.maxPrice,
        },
      });
    } finally {
      setTopAiSearchBusy(false);
    }
  }

  // Per-card AI Q&A ("Ideias com IA" inside each listing card)
  async function handleAskAiAboutListing(listing: EnrichedListing, question: string) {
    setActiveCardQaId(listing.id);
    try {
      const outcome = await runAiTask<{
        answer: Omit<ListingAiQaAnswer, "question">;
      }>({
        taskLabel: `Ideias IA · ${listing.title.slice(0, 36)}`,
        endpoint: "/api/ai/listing-qa",
        payload: {
          question,
          listing: {
            title: listing.title,
            marketplace: listing.marketplace,
            city: listing.city,
            distanceKm: listing.distanceKm,
            price: listing.price,
            description: listing.description,
            isExample: listing.isExample,
            sourceLabel: listing.sourceLabel,
            discountVsMedianPct: listing.discountVsMedianPct,
            scamLevel: listing.scam.level,
            scamReasons: listing.scam.reasons,
            defects: listing.defectsAndFinancing.defects,
            financingFlags: listing.defectsAndFinancing.financingFlags,
            estimatedRepairCost: listing.defectsAndFinancing.estimatedRepairCost,
            estimatedTotalCost: listing.estimatedResale.totalCost,
            estimatedNetProfit: listing.estimatedResale.netProfit,
            suggestedResalePrice: listing.estimatedResale.suggestedTargetPrice,
          },
        },
      });

      if (!outcome.ok) return;

      setCardAiQaById((prev) => ({
        ...prev,
        [listing.id]: {
          question,
          ...outcome.data.answer,
        },
      }));
    } finally {
      setActiveCardQaId((cur) => (cur === listing.id ? null : cur));
    }
  }

  // Side-by-side AI verdict (strictly using disclosed listing fields + marking missing facts)
  async function handleAskAiCompare(left: EnrichedListing, right: EnrichedListing) {
    const serialize = (it: EnrichedListing) => ({
      title: it.title,
      marketplace: it.marketplace,
      city: it.city,
      distanceKm: it.distanceKm,
      price: it.price,
      discountVsMedianPct: it.discountVsMedianPct,
      scamLevel: it.scam.level,
      scamReasons: it.scam.reasons,
      defects: it.defectsAndFinancing.defects,
      financingFlags: it.defectsAndFinancing.financingFlags,
      platformFeeTotal: it.estimatedResale.platformFeeTotal,
      estimatedRepairCost: it.defectsAndFinancing.estimatedRepairCost,
      totalCost: it.estimatedResale.totalCost,
      suggestedResalePrice: it.estimatedResale.suggestedTargetPrice,
      netProfit: it.estimatedResale.netProfit,
      roiPct: it.estimatedResale.roiPct,
      hasOriginalUrl: Boolean(it.originalUrl),
      hasPhoto: Boolean(it.photoUrl),
      isExample: it.isExample,
      description: it.description.slice(0, 360),
    });

    setCompareAiLoading(true);
    try {
      const outcome = await runAiTask<{ verdict: AiCompareVerdict }>({
        taskLabel: "Comparação lado a lado com IA",
        endpoint: "/api/ai/compare",
        payload: {
          left: serialize(left),
          right: serialize(right),
        },
      });
      if (!outcome.ok) return;
      setCompareAiVerdict(outcome.data.verdict);
    } finally {
      setCompareAiLoading(false);
    }
  }

  return (
    <div className="pvsr-space-bg min-h-screen overflow-x-clip text-[#E6EDF3]">
      {/* Top Bar: 3 clean zones (Brand — 4 single-line nav links — 1 primary CTA) */}
      <header className="sticky top-0 z-40 border-b border-[#D4AF37]/20 bg-[#05070B]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("analisar");
            }}
            className="inline-flex min-w-0 items-center gap-2 font-display text-sm font-bold leading-tight tracking-tight text-white sm:text-base lg:text-lg"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/70 bg-[#071914] text-[#10E88A] shadow-[0_0_12px_rgba(16,232,138,0.3)]"
            >
              <Radar className="h-4 w-4" />
            </span>
            <span className="leading-tight">
              Radar de compras e revendas <span className="text-[#F3C969]">PVSR</span>
            </span>
          </a>

          <nav
            aria-label="Navegação principal do Radar de compras e revendas PVSR"
            className="hidden items-center gap-5 md:flex lg:gap-6"
          >
            {(
              [
                { id: "analisar", label: "Analisar" },
                { id: "cidades", label: "Preços por cidade" },
                { id: "dashboard", label: "Dashboard" },
                { id: "historico", label: "Histórico" },
              ] as const
            ).map((navItem) => {
              const active = activeTab === navItem.id;
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => setActiveTab(navItem.id)}
                  aria-current={active ? "page" : undefined}
                  className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[#10E88A] text-[#10E88A]"
                      : "border-transparent text-[#A8B3C4] hover:border-[#D4AF37]/60 hover:text-white"
                  }`}
                >
                  {navItem.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={jumpToExtensionSection}
              className="inline-flex items-center gap-1.5 border-b-2 border-transparent py-1 text-sm font-medium text-[#F3C969] transition-colors hover:border-[#F3C969] hover:text-white whitespace-nowrap shrink-0"
            >
              <Chrome className="h-3.5 w-3.5" />
              Extensão Chrome
            </button>
          </nav>

          <button
            type="button"
            onClick={jumpToImportReal}
            className="rounded-lg bg-[#10E88A] px-3.5 py-2 text-xs font-semibold text-[#04110B] transition-colors hover:bg-[#34F5A0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10E88A] whitespace-nowrap shrink-0"
          >
            Importar anúncio
          </button>
        </div>

        {/* Mobile single-row scrollable tab bar */}
        <nav
          aria-label="Abas no celular"
          className="flex items-center gap-2 overflow-x-auto border-t border-white/8 px-4 py-1.5 md:hidden"
        >
          {(
            [
              { id: "analisar", label: "Analisar" },
              { id: "cidades", label: "Preços por cidade" },
              { id: "dashboard", label: "Dashboard" },
              { id: "historico", label: "Histórico" },
            ] as const
          ).map((navItem) => {
            const active = activeTab === navItem.id;
            return (
              <button
                key={`mob-${navItem.id}`}
                type="button"
                onClick={() => setActiveTab(navItem.id)}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#10E88A]/16 text-[#10E88A]"
                    : "text-[#A8B3C4] hover:text-white"
                }`}
              >
                {navItem.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={jumpToExtensionSection}
            className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium text-[#F3C969] hover:text-white whitespace-nowrap shrink-0"
          >
            <Chrome className="h-3.5 w-3.5" />
            Extensão
          </button>
        </nav>
      </header>

      {/* Fixed/Sticky "IA TRABALHANDO" Banner on EVERY AI call AND live multi-page Radar scan */}
      <AiWorkingBanner
        job={aiJob}
        scanProgress={scanProgress}
        onCancel={handleCancelAi}
        onCancelScan={stopRadarScan}
        onDismiss={() => setAiJob((cur) => ({ ...cur, status: "idle" }))}
      />

      {/* Main Content Container */}
      <main id="top" className="mx-auto max-w-[1320px] space-y-6 px-4 py-6 sm:px-6">
        {feedbackBanner && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#10E88A]/40 bg-[#081A14] px-4 py-2.5 text-xs font-medium text-[#10E88A]"
          >
            <span>{feedbackBanner}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="text-[#CBD5E1] hover:text-white shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {/* TAB 1: ANALISAR */}
        {activeTab === "analisar" && (
          <>
            {/* Hero Title Row + Visible Purpose Description + Strict Real vs Example Mode Switcher */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-3xl">
                <p className="text-xs font-medium text-[#D4AF37]">
                  Busca real nos marketplaces · Compra assistida no anúncio original · Zero dados inventados
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-4xl">
                  Radar de compras e revendas PVSR
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1] sm:text-[15px]">
                  Varre os marketplaces — Facebook Marketplace, Mercado Livre, Shopee, OLX e AliExpress — para achar produtos abaixo do preço comum, avisar quando o anúncio parece golpe, mostrar sinais de defeito, financiamento e parcelas, e estimar quanto dá para revender com lucro, já contando frete, taxas e reparos.{" "}
                  <strong className="font-semibold text-[#10E88A]">
                    Objetivo: você comprar bem, evitar prejuízo e revender ganhando.
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:pt-1">
                {feedMode === "real" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#10E88A]/45 bg-[#071914] px-3 py-1.5 text-xs font-semibold text-[#10E88A] whitespace-nowrap shrink-0">
                    <Radio className="h-3.5 w-3.5" />
                    Busca Real ({importedRealListings.length + liveFetchedListings.length})
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSwitchFeedMode("real")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-[#F3C969] hover:bg-[#D4AF37]/25 whitespace-nowrap shrink-0"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Sair do Modo Exemplo → Busca Real
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setListFilter((f) => (f === "favoritos" ? "todos" : "favoritos"))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0A1019] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-[#F3C969] whitespace-nowrap shrink-0"
                >
                  <Heart className="h-3.5 w-3.5 text-[#F3C969]" />
                  Favoritos ({favorites.length})
                </button>
                <button
                  type="button"
                  disabled={compareIds.length === 0}
                  onClick={() => setIsCompareOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#0A1019] px-3 py-1.5 text-xs font-medium text-[#F3C969] hover:bg-[#D4AF37]/12 disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Comparar ({compareIds.length}/2)
                </button>
              </div>
            </div>

            {/* FREE AI SEARCH BAR + PARALLEL REAL MARKETPLACE SCAN */}
            <AiFreeSearchBar
              city={city}
              budget={budget}
              isBusy={topAiSearchBusy}
              result={topAiSearchResult}
              sources={topAiSearchSources}
              onSubmitFreeSearch={handleTopAiFreeSearch}
              onApplyRefinedToRadar={(params) => {
                if (params.category) setSelectedCategory(params.category);
                if (params.query) setQuery(params.query);
                if (params.city) setCity(params.city);
                if (params.budget && params.budget > 0) setBudget(params.budget);
                setFeedMode("real");
                void startRadarScan("real", {
                  query: params.query,
                  city: params.city || city,
                  budget: params.budget || budget,
                  category: params.category || selectedCategory,
                });
                showToast(`Varredura real disparada para "${params.query}".`);
              }}
            />

            {/* REAL THREE.JS 3D RADAR MAP DISK (Presentation + Live Search Targets) */}
            <RadarDisk3D
              selectedCategory={selectedCategory}
              activeSculptureId={activeSculptureId}
              onSelectCategorySlot={handleSelectCategorySlot}
              isSpinning={isDiskSpinning}
              onToggleSpin={() => setIsDiskSpinning((s) => !s)}
              onPauseSpin={() => setIsDiskSpinning(false)}
              isScanning={isScanning}
              feedMode={feedMode}
              discoveredListings={discoveredListings}
              lockedListingId={lockedListingId}
              onSelectListingPin={handleSelectPinAndOpenCard}
              city={city}
            />

            {/* REFERENCE-SITE DYNAMIC: Left Search Console + Right Sweeping 2D Radar & Talking pt-BR Assistant */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
              {/* LEFT PANEL (5 cols): Search, City, Radius, Budget, Marketplaces, Radar/Stop, Open-Screen Monitor */}
              <section
                aria-label="Painel de busca e controle do Radar"
                className="min-w-0 rounded-2xl border border-[#D4AF37]/25 bg-[#080D15] p-5 lg:col-span-5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/8 pb-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F3C969]">
                      Painel de varredura
                    </p>
                    <h2 className="font-display text-lg font-semibold text-white">
                      {feedMode === "real"
                        ? "Buscar ofertas reais"
                        : "Simular busca (Modo Exemplo)"}
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-[#10E88A]">
                    {selectedCategory}
                  </span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    startRadarScan();
                  }}
                  className="mt-4 space-y-3.5"
                >
                  <label className="block space-y-1">
                    <span className="block text-xs text-[#94A3B8]">Produto ou modelo</span>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Ex.: iPhone 13 128GB, Civic 2018, PS5 Slim..."
                        className="w-full rounded-lg border border-white/12 bg-[#0D1420] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
                      />
                    </div>
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="block text-xs text-[#94A3B8]">Cidade / Estado</span>
                      <input
                        type="text"
                        list="pvsr-brazil-cities"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Ex.: São Paulo - SP"
                        className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
                      />
                      <datalist id="pvsr-brazil-cities">
                        {BRAZIL_CITIES.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </label>

                    <label className="block space-y-1">
                      <span className="block text-xs text-[#94A3B8]">Raio de busca</span>
                      <select
                        value={radiusKm}
                        onChange={(e) => setRadiusKm(Number(e.target.value))}
                        className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2.5 text-sm text-white focus:border-[#10E88A] focus:outline-none"
                      >
                        <option value={15}>Até 15 km</option>
                        <option value={30}>Até 30 km</option>
                        <option value={50}>Até 50 km</option>
                        <option value={100}>Até 100 km</option>
                        <option value={250}>Até 250 km</option>
                        <option value={500}>Todo o Brasil</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="block text-xs text-[#94A3B8]">
                      Dinheiro disponível / teto de compra (R$)
                    </span>
                    <input
                      type="number"
                      min={50}
                      step={50}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-[#D4AF37]/35 bg-[#0D1420] px-3 py-2.5 font-mono text-sm font-semibold tabular-nums text-[#F3C969] focus:border-[#10E88A] focus:outline-none"
                    />
                  </label>

                  {/* Selectable Marketplace Chips */}
                  <div className="space-y-1.5 pt-1">
                    <span className="block text-xs text-[#94A3B8]">
                      Marketplaces na varredura
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_MARKETPLACES.map((mp) => {
                        const active = selectedMarketplaces.includes(mp);
                        return (
                          <button
                            key={mp}
                            type="button"
                            onClick={() => handleToggleMarketplace(mp)}
                            aria-pressed={active}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? "border-[#10E88A]/65 bg-[#10E88A]/14 text-[#10E88A]"
                                : "border-white/10 bg-[#0D1420] text-[#94A3B8] hover:text-white"
                            }`}
                          >
                            {mp.replace("Facebook Marketplace", "Facebook")}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Primary Radar & Stop Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="submit"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#10E88A] px-5 py-2.5 text-sm font-semibold text-[#04110B] shadow-[0_0_22px_rgba(16,232,138,0.28)] transition-colors hover:bg-[#34F5A0] whitespace-nowrap"
                    >
                      {isScanning ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Radar className="h-4 w-4" />
                      )}
                      {isScanning ? "Varrendo..." : "Radar"}
                    </button>

                    <button
                      type="button"
                      onClick={stopRadarScan}
                      disabled={!isScanning}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/45 bg-red-500/12 px-4 py-2.5 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Parar busca
                    </button>
                  </div>
                </form>

                {/* Open-screen monitor & saved alert rules */}
                <div className="mt-4 space-y-2.5 border-t border-white/8 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setIsMonitorActive((v) => !v)}
                      aria-pressed={isMonitorActive}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isMonitorActive
                          ? "border-[#10E88A] bg-[#10E88A]/18 text-[#10E88A]"
                          : "border-white/15 bg-[#0F1724] text-[#CBD5E1] hover:border-[#D4AF37]/50"
                      }`}
                    >
                      {isMonitorActive ? (
                        <Bell className="h-3.5 w-3.5" />
                      ) : (
                        <BellOff className="h-3.5 w-3.5" />
                      )}
                      {isMonitorActive
                        ? `Monitor ativo (${monitorCountdown}s)`
                        : "Monitorar tela aberta"}
                    </button>

                    <div className="flex items-center gap-2 text-xs">
                      <select
                        aria-label="Intervalo de verificação do monitor"
                        value={monitorIntervalSec}
                        onChange={(e) => {
                          const sec = Number(e.target.value);
                          setMonitorIntervalSec(sec);
                          setMonitorCountdown(sec);
                        }}
                        className="rounded-md border border-white/12 bg-[#0D1420] px-2 py-1 text-xs text-white"
                      >
                        <option value={15}>15s</option>
                        <option value={20}>20s</option>
                        <option value={60}>60s</option>
                      </select>

                      <button
                        type="button"
                        onClick={handleCreateAlertRule}
                        className="font-semibold text-[#F3C969] hover:underline whitespace-nowrap shrink-0"
                      >
                        + Salvar alerta
                      </button>
                    </div>
                  </div>

                  {monitorBanner && (
                    <div
                      role="status"
                      className="rounded-lg border border-[#10E88A]/35 bg-[#071914] px-3 py-2 text-xs text-[#CBD5E1]"
                    >
                      {monitorBanner}
                    </div>
                  )}

                  {alertRules.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A3B8]">
                      <span>Alertas:</span>
                      {alertRules.slice(0, 3).map((rule) => (
                        <span
                          key={rule.id}
                          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#0D1420] px-2 py-0.5 text-[#CBD5E1]"
                        >
                          {rule.query} · {formatBRL(rule.maxPrice)}
                          <button
                            type="button"
                            aria-label={`Remover alerta ${rule.query}`}
                            onClick={() =>
                              setAlertRules((prev) => prev.filter((r) => r.id !== rule.id))
                            }
                            className="text-[#94A3B8] hover:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* RIGHT PANEL (7 cols): Live 2D Radar Scope + Direct pt-BR Talking Assistant */}
              <div className="min-w-0 space-y-4 lg:col-span-7">
                <RadarScanner2D
                  listings={radar2dSyncedListings}
                  discoveredCount={discoveredCount}
                  isScanning={isScanning}
                  lockedListingId={lockedListingId}
                  onSelectPin={handleSelectPinAndOpenCard}
                  radiusKm={radiusKm}
                  city={city}
                  query={query}
                  selectedCategory={selectedCategory}
                  activeSculptureId={activeSculptureId}
                />

                <RadarAssistantBar briefing={radarBriefing} isScanning={isScanning} />
              </div>
            </div>

            {/* PER-MARKETPLACE LIVE SCAN STATUS & REAL FILTERED SEARCH LINKS */}
            <section
              aria-label="Links reais de busca nos marketplaces e status da leitura pública"
              className="rounded-2xl border border-[#D4AF37]/25 bg-[#080D15] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Varredura real nos marketplaces · Links filtrados para{" "}
                    <span className="text-[#10E88A]">{query || selectedCategory}</span> em{" "}
                    <span className="text-[#F3C969]">{city}</span>
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Onde a plataforma permite leitura pública, os anúncios entram direto no Radar. Onde há bloqueio sem login, abra a busca oficial em nova aba e cole o anúncio logo abaixo.
                  </p>
                </div>
                {feedMode === "exemplo" && (
                  <button
                    type="button"
                    onClick={() => handleSwitchFeedMode("real")}
                    className="rounded-lg border border-[#10E88A]/50 bg-[#10E88A]/12 px-3 py-1.5 text-xs font-semibold text-[#10E88A] hover:bg-[#10E88A]/20 whitespace-nowrap shrink-0"
                  >
                    Voltar ao Fluxo Real
                  </button>
                )}
              </div>

              {/* Real Multi-Page Scan Telemetry Bar */}
              {scanSummary && feedMode === "real" && (
                <div
                  data-testid="scan-telemetry-bar"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#10E88A]/30 bg-[#071613] px-3.5 py-2.5 text-xs text-[#CBD5E1]"
                >
                  <span>
                    <strong className="text-[#10E88A]">
                      {scanSummary.totalScannedRaw} anúncio(s) varrido(s)
                    </strong>{" "}
                    em{" "}
                    <strong className="text-white">
                      {scanSummary.totalPagesScanned} página(s)
                    </strong>{" "}
                    ·{" "}
                    <strong className="text-[#F3C969]">
                      {scanSummary.totalAfterDedupe} único(s)
                    </strong>{" "}
                    após remover duplicados e acessórios
                    {scanSummary.cached ? " (cache curto)" : ""}
                  </span>
                  {scanSummary.sourcesWithResults.length > 0 && (
                    <span className="text-[11px] text-[#94A3B8]">
                      Fontes com oferta real:{" "}
                      <strong className="text-white">
                        {scanSummary.sourcesWithResults.slice(0, 6).join(", ")}
                      </strong>
                    </span>
                  )}
                </div>
              )}

              <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {displayedMarketplaceStatuses.map((status) => (
                  <div
                    key={status.marketplace}
                    data-testid={`source-status-${status.marketplace}`}
                    className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0B121D] p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {status.marketplace === "Facebook Marketplace"
                            ? "Facebook"
                            : status.marketplace === "Lojas BR"
                              ? "Lojas BR (Geral)"
                              : status.marketplace}
                        </span>
                        {status.state === "live_ok" ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10E88A]" />
                        ) : status.state === "scanning" ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#10E88A]" />
                        ) : (
                          <AlertCircle className="h-4 w-4 shrink-0 text-[#F3C969]" />
                        )}
                      </div>

                      {status.state === "live_ok" ? (
                        <p className="mt-1 font-mono text-[11px] font-semibold text-[#10E88A]">
                          {status.foundCount} real(is) · {status.pagesScanned || 1} pág.
                        </p>
                      ) : status.httpStatus || status.errorDetail ? (
                        <p className="mt-1 font-mono text-[10px] font-semibold text-amber-300">
                          {status.httpStatus ? `HTTP ${status.httpStatus} · ` : ""}
                          {status.errorDetail || "Bloqueado sem login"}
                        </p>
                      ) : null}

                      <p className="mt-1.5 leading-snug text-[#A8B3C4]">
                        {status.message}
                      </p>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <a
                        href={status.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#10E88A]/40 bg-[#10E88A]/10 px-2.5 py-2 text-xs font-semibold text-[#10E88A] transition-colors hover:bg-[#10E88A]/22"
                      >
                        Abrir busca real
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      {(status.state === "manual_only" ||
                        status.state === "blocked_open_direct") && (
                        <button
                          type="button"
                          onClick={jumpToExtensionSection}
                          className="w-full text-center text-[10px] font-semibold text-[#F3C969] hover:underline"
                        >
                          Ou varrer logado com Extensão Chrome
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {retailerStatuses.length > 0 && (
                <div
                  data-testid="br-retailer-sources"
                  className="mt-4 rounded-xl border border-white/10 bg-[#080D16] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold uppercase tracking-wider text-[#F3C969]">
                      Fontes públicas brasileiras consultadas (fallback automático)
                    </span>
                    <span className="text-[#94A3B8]">
                      {retailerStatuses.filter((r) => r.state === "live_ok").length} de{" "}
                      {retailerStatuses.length} responderam ao vivo com ofertas
                    </span>
                  </div>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    {retailerStatuses.map((src) => (
                      <a
                        key={src.sourceName}
                        href={src.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-[11px] transition-colors ${
                          src.state === "live_ok"
                            ? "border-[#10E88A]/35 bg-[#10E88A]/10 text-white hover:bg-[#10E88A]/16"
                            : "border-white/10 bg-[#0D1522] text-[#A8B3C4] hover:border-white/25"
                        }`}
                        title={src.errorDetail || src.message}
                      >
                        <span className="truncate font-semibold">{src.sourceName}</span>
                        {src.state === "live_ok" ? (
                          <span className="shrink-0 font-mono text-[10px] font-bold text-[#10E88A]">
                            {src.foundCount} real(is)
                          </span>
                        ) : (
                          <span className="shrink-0 font-mono text-[10px] text-amber-300">
                            {src.httpStatus === 200 && src.rawScannedCount > 0
                              ? "0 (só acess.)"
                              : src.httpStatus
                                ? `HTTP ${src.httpStatus}`
                                : "0 / bloq."}
                          </span>
                        )}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* QUICK REAL AD IMPORTER (Only shown in Real Mode, keeping Real & Example strictly separated) */}
            {feedMode === "real" && (
              <QuickImportRealAd
                defaultCity={city}
                defaultCategory={selectedCategory}
                onImportRealListing={handleImportRealListing}
              />
            )}

            {/* Clear notice when in separated Example Mode */}
            {feedMode === "exemplo" && (
              <div
                role="note"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/40 bg-[#12100A] px-4 py-3 text-xs text-[#F3C969]"
              >
                <span>
                  <strong>Modo Exemplo (Demonstração isolada):</strong> os itens abaixo são exemplos didáticos rotulados e nunca se misturam aos resultados reais.
                </span>
                <button
                  type="button"
                  onClick={() => handleSwitchFeedMode("real")}
                  className="rounded-lg bg-[#10E88A] px-3 py-1.5 font-semibold text-[#04110B] whitespace-nowrap shrink-0"
                >
                  Ir para Fluxo Real
                </button>
              </div>
            )}

            {/* 4-Column Market Stats Strip */}
            <section
              aria-label="Estatísticas de preço dos itens analisados"
              className="grid grid-cols-2 gap-3 lg:grid-cols-4"
            >
              <div className="rounded-xl border border-white/10 bg-[#080D15] p-4">
                <p className="text-xs text-[#94A3B8]">Preço médio</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                  {stats.count > 0 ? formatBRL(stats.average) : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#D4AF37]/30 bg-[#080D15] p-4">
                <p className="text-xs text-[#D4AF37]">Preço mediano (comum)</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#F3C969]">
                  {stats.count > 0 ? formatBRL(stats.median) : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#10E88A]/30 bg-[#080D15] p-4">
                <p className="text-xs text-[#10E88A]">Menor preço encontrado</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#10E88A]">
                  {lowestVsCommonSummary && lowestVsCommonSummary.lowestPrice > 0
                    ? formatBRL(lowestVsCommonSummary.lowestPrice)
                    : stats.count > 0
                      ? formatBRL(stats.min)
                      : "—"}
                </p>
                {lowestVsCommonSummary &&
                  lowestVsCommonSummary.lowestPrice > 0 &&
                  stats.count > 0 &&
                  stats.min > lowestVsCommonSummary.lowestPrice && (
                    <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                      Sem risco alto: <span className="font-mono text-[#E2E8F0]">{formatBRL(stats.min)}</span>
                    </p>
                  )}
              </div>
              <div className="rounded-xl border border-white/10 bg-[#080D15] p-4">
                <p className="text-xs text-[#94A3B8]">Maior preço · Oportunidades</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                  {stats.count > 0 ? formatBRL(stats.max) : "—"}
                  <span className="ml-2 font-sans text-xs font-semibold text-[#10E88A]">
                    ({opportunitiesCount} abaixo do comum)
                  </span>
                </p>
              </div>
            </section>

            {/* Discovered Listings Feed — Always Ordered Lowest Price First */}
            <section aria-label="Lista de anúncios analisados" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-semibold text-white">
                      {feedMode === "real"
                        ? `Anúncios reais no Radar (${visibleFeedListings.length})`
                        : `Anúncios de exemplo (${visibleFeedListings.length})`}
                    </h2>
                    <span className="rounded-md border border-[#10E88A]/45 bg-[#10E88A]/12 px-2 py-0.5 text-[11px] font-semibold text-[#10E88A]">
                      Menor preço primeiro
                    </span>
                    {isScanning && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#F3C969]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Reorganizando ao vivo...
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    {feedMode === "real"
                      ? "O mais barato sobe automaticamente para o topo com foto, preço grande e botão Comprar no anúncio original."
                      : "Ambiente de demonstração separado. Os cards entram um a um com a trava da mira e se reorganizam pelo menor preço."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ["todos", "Todos"],
                      ["oportunidades", "Oportunidades"],
                      ["caixa", `Até ${formatBRL(budget)}`],
                      ["seguros", "Sem risco alto"],
                      ["favoritos", `Favoritos (${favorites.length})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setListFilter(id)}
                      aria-pressed={listFilter === id}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        listFilter === id
                          ? "border-[#10E88A]/60 bg-[#10E88A]/14 text-[#10E88A]"
                          : "border-white/10 bg-[#0D1420] text-[#94A3B8] hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}

                  <span
                    aria-hidden="true"
                    className="mx-1 hidden h-4 w-px bg-white/12 sm:inline-block"
                  />

                  {(
                    [
                      ["todas", "Condição: Todas"],
                      ["novo", "Novo"],
                      ["usado", "Usado / Seminovo"],
                    ] as const
                  ).map(([cond, condLabel]) => (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => setConditionFilter(cond)}
                      aria-pressed={conditionFilter === cond}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        conditionFilter === cond
                          ? "border-[#D4AF37]/70 bg-[#D4AF37]/16 text-[#F3C969]"
                          : "border-white/10 bg-[#0D1420] text-[#94A3B8] hover:text-white"
                      }`}
                    >
                      {condLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Reference / FIPE Summary Bar + Common / Lowest Price */}
              {lowestVsCommonSummary.count > 0 && (
                <div className="space-y-2.5">
                  <div
                    data-testid="lowest-vs-common-bar"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#10E88A]/30 bg-[#071412] px-4 py-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#CBD5E1]">
                      <span>
                        Preço comum (mediana):{" "}
                        <strong className="font-mono text-sm tabular-nums text-[#F3C969]">
                          {formatBRL(lowestVsCommonSummary.commonPrice)}
                        </strong>
                      </span>
                      <span>
                        Médio:{" "}
                        <strong className="font-mono text-sm tabular-nums text-white">
                          {formatBRL(lowestVsCommonSummary.averagePrice)}
                        </strong>
                      </span>
                      <span>
                        Menor no topo:{" "}
                        <strong className="font-mono text-sm tabular-nums text-[#10E88A]">
                          {formatBRL(lowestVsCommonSummary.lowestPrice)}
                        </strong>
                      </span>
                    </div>

                    {lowestVsCommonSummary.belowCommonReais > 0 ? (
                      <span className="font-mono text-xs font-bold tabular-nums text-[#10E88A]">
                        -{lowestVsCommonSummary.belowCommonPct}% ({formatBRL(lowestVsCommonSummary.belowCommonReais)} abaixo do comum)
                      </span>
                    ) : (
                      <span className="text-[#94A3B8]">
                        Ordenado do menor para o maior preço
                      </span>
                    )}
                  </div>

                  {/* Live FIPE / Retail Reference Bar (always with source + consultation date) */}
                  {referenceInfo && (
                    <div
                      data-testid="reference-price-summary-bar"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#100E08] px-4 py-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#E2E8F0]">
                        <Info className="h-3.5 w-3.5 shrink-0 text-[#F3C969]" />
                        {referenceInfo.referencePrice ? (
                          <>
                            <span>
                              {referenceInfo.kind === "fipe"
                                ? "Tabela FIPE ao vivo:"
                                : "Referência de mercado (novo):"}
                            </span>
                            <strong className="font-mono text-sm tabular-nums text-[#F3C969]">
                              {formatBRL(referenceInfo.referencePrice)}
                            </strong>
                            <span className="text-[#94A3B8]">
                              · Fonte: <strong className="text-[#CBD5E1]">{referenceInfo.source}</strong> · Consultado em{" "}
                              <strong className="text-[#CBD5E1]">{referenceInfo.consultedDateLabel}</strong>
                            </span>
                          </>
                        ) : (
                          <span className="text-[#CBD5E1]">
                            <strong className="text-[#F3C969]">Referência não confirmada</strong> ·{" "}
                            {referenceInfo.note} ({referenceInfo.consultedDateLabel})
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TWO TOP HIGHLIGHTS: Mais barato & Melhor condição para você */}
              {visibleFeedListings.length > 0 && (
                <TopHighlightsBanner
                  cheapest={topHighlights.cheapest}
                  bestCondition={topHighlights.bestCondition}
                  referenceInfo={referenceInfo}
                  onSelectListing={handleSelectPinAndOpenCard}
                  onBuyListing={(it) => setActiveBuyListing(it)}
                />
              )}

              {compareListings.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#12100A] px-4 py-3 text-xs">
                  <span className="text-[#F3C969]">
                    <strong>{compareListings.length}/2</strong> selecionado(s) para comparação lado a lado:{" "}
                    {compareListings.map((c) => c.title).join("  vs  ")}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCompareOpen(true)}
                      className="rounded-lg bg-[#D4AF37] px-3 py-1.5 font-semibold text-[#06090F] hover:bg-[#F3C969] whitespace-nowrap shrink-0"
                    >
                      Abrir comparação
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareIds([])}
                      className="text-[#94A3B8] hover:text-white"
                    >
                      Limpar
                    </button>
                  </div>
                </div>
              )}

              {visibleFeedListings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#080D15] p-8 text-center">
                  <p className="font-display text-base font-semibold text-white">
                    {feedMode === "real"
                      ? "Nenhum anúncio real exibido neste filtro ainda"
                      : "Nenhum item de exemplo neste filtro"}
                  </p>
                  <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#A8B3C4]">
                    {feedMode === "real"
                      ? "O Radar de compras e revendas PVSR nunca inventa preço nem foto. Aperte Radar para varrer várias páginas reais agora, ajuste os filtros acima, ou use a Extensão Chrome no seu navegador logado."
                      : "Troque o filtro ou volte à Busca Real para buscar anúncios verdadeiros."}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setListFilter("todos");
                        setConditionFilter("todas");
                        startRadarScan();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#10E88A] px-4 py-2 text-xs font-semibold text-[#04110B] hover:bg-[#34F5A0]"
                    >
                      <Radar className="h-3.5 w-3.5" />
                      Varrer anúncios reais agora
                    </button>
                    {feedMode === "real" && (
                      <button
                        type="button"
                        onClick={jumpToExtensionSection}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-4 py-2 text-xs font-semibold text-[#F3C969] hover:bg-[#D4AF37]/20"
                      >
                        <Chrome className="h-3.5 w-3.5" />
                        Instalar Extensão Chrome (Side Panel)
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  data-testid="listings-card-grid"
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {visibleFeedListings.map((listing, visibleIdx) => {
                    const pinIdx = discoveredListings.findIndex((d) => d.id === listing.id);
                    return (
                      <ListingCard
                        key={listing.id}
                        listing={listing}
                        pinNumber={pinIdx >= 0 ? pinIdx + 1 : undefined}
                        isCheapest={visibleIdx === 0 && listing.price > 0}
                        isBestCondition={
                          topHighlights.bestCondition?.listing.id === listing.id
                        }
                        referenceInfo={referenceInfo}
                        isLocked={lockedListingId === listing.id}
                        isFavorite={favorites.includes(listing.id)}
                        isCompared={compareIds.includes(listing.id)}
                        fitsBudget={listing.totalDisclosedPrice <= budget}
                        aiQaAnswer={cardAiQaById[listing.id] || null}
                        aiQaLoading={activeCardQaId === listing.id}
                        onAskAiAboutListing={handleAskAiAboutListing}
                        onLockTarget={(it) => setLockedListingId(it.id)}
                        onToggleFavorite={handleToggleFavorite}
                        onToggleCompare={handleToggleCompare}
                        onOpenCalculator={(it) => {
                          setCalcTarget({
                            purchasePrice: it.price,
                            repairCost: it.defectsAndFinancing.estimatedRepairCost,
                            resalePrice: it.estimatedResale.suggestedTargetPrice,
                            marketplace: it.marketplace,
                            label: it.title,
                          });
                          document
                            .getElementById("calculadora-margem")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        onAddToInventory={(it) => handleAddListingToInventory(it, false)}
                        onStartAssistedBuy={(it) => setActiveBuyListing(it)}
                        onDeleteRealListing={
                          !listing.isExample ? handleDeleteRealListing : undefined
                        }
                      />
                    );
                  })}
                </div>
              )}
            </section>

            {/* Margin Calculator + Price History Chart */}
            <MarginCalculator
              initialPurchasePrice={calcTarget.purchasePrice}
              initialRepairCost={calcTarget.repairCost}
              initialResalePrice={calcTarget.resalePrice}
              initialMarketplace={calcTarget.marketplace}
              activeLabel={calcTarget.label}
              historySeries={EXAMPLE_PRICE_HISTORY_BY_CATEGORY[selectedCategory]}
              selectedCategory={selectedCategory}
            />

            {/* Central de Inteligência (Deep Paste Audit, Free AI Search, AI Resale Ideas, Live FIPE) */}
            <AiStudioHub
              city={city}
              budget={budget}
              selectedCategory={selectedCategory}
              activeSubTab={aiSubTab}
              onChangeSubTab={setAiSubTab}
              runAiTask={runAiTask}
              onApplyAiSearchToRadar={(params) => {
                if (params.category) setSelectedCategory(params.category);
                if (params.query) setQuery(params.query);
                if (params.city) setCity(params.city);
                if (params.budget && params.budget > 0) setBudget(params.budget);
                window.scrollTo({ top: 0, behavior: "smooth" });
                showToast(`Filtros atualizados no Radar para "${params.query}".`);
              }}
              onAddAnalyzedListingToFeed={(newListing) => {
                handleImportRealListing(newListing);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onPushHistory={pushHistory}
            />

            {/* Chrome Extension Side Panel Section & ZIP Download */}
            <ExtensionSection />
          </>
        )}

        {/* TAB 2: PREÇOS POR CIDADE */}
        {activeTab === "cidades" && (
          <CityPricesView
            query={query}
            selectedCategory={selectedCategory}
            activeCity={city}
            listings={
              feedMode === "real"
                ? enrichedListings
                : enrichListings(
                    EXAMPLE_LISTINGS.filter((i) => i.category === selectedCategory),
                  ).items
            }
            onSelectCityForRadar={(chosenCity) => {
              setCity(chosenCity);
              setActiveTab("analisar");
              showToast(`Cidade do Radar atualizada para ${chosenCity}.`);
            }}
          />
        )}

        {/* TAB 3: DASHBOARD / ESTOQUE */}
        {activeTab === "dashboard" && (
          <InventoryDashboard
            items={inventory}
            defaultCity={city}
            onAddItem={(item) => {
              setInventory((prev) => [
                { ...item, id: `inv-${Date.now()}` },
                ...prev,
              ]);
              showToast(`"${item.title}" adicionado ao estoque.`);
            }}
            onUpdateItem={(id, patch) => {
              setInventory((prev) =>
                prev.map((it) => (it.id === id ? { ...it, ...patch } : it)),
              );
            }}
            onDeleteItem={(id) => {
              setInventory((prev) => prev.filter((it) => it.id !== id));
            }}
          />
        )}

        {/* TAB 4: HISTÓRICO */}
        {activeTab === "historico" && (
          <HistoryView
            entries={history}
            onReopenSearch={(payload) => {
              if (payload.category) setSelectedCategory(payload.category);
              if (payload.query) setQuery(payload.query);
              if (payload.city) setCity(payload.city);
              if (payload.budget) setBudget(payload.budget);
              setActiveTab("analisar");
            }}
            onClearHistory={() => {
              setHistory([]);
              showToast("Histórico limpo.");
            }}
          />
        )}
      </main>

      {/* Assisted Buy Modal (only for real listings) */}
      {activeBuyListing && (
        <AssistedBuyModal
          listing={activeBuyListing}
          onClose={() => setActiveBuyListing(null)}
          onConfirmPurchasedToInventory={(item) => handleAddListingToInventory(item, true)}
        />
      )}

      {/* Side-by-side Compare Modal */}
      {isCompareOpen && (
        <CompareListingsModal
          items={compareListings}
          aiVerdict={compareAiVerdict}
          aiLoading={compareAiLoading}
          onAskAiVerdict={handleAskAiCompare}
          onClose={() => setIsCompareOpen(false)}
          onRemoveItem={(id) =>
            setCompareIds((prev) => prev.filter((item) => item !== id))
          }
        />
      )}

      {/* Clean Minimal Footer + Isolated Secondary Example Disclosure */}
      <footer className="mt-10 border-t border-white/8 bg-[#05070B]">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3 px-4 py-6 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            <strong className="text-[#CBD5E1]">Radar de compras e revendas PVSR</strong> · Varredura real assistida e gestão de revendas.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <p>
              Nunca pedimos senhas nem automatizamos pagamentos. Estimativas não garantem lucro.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveTab("analisar");
                handleSwitchFeedMode(feedMode === "exemplo" ? "real" : "exemplo");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="text-[11px] text-[#64748B] underline underline-offset-4 hover:text-[#CBD5E1]"
            >
              {feedMode === "exemplo"
                ? "Voltar à Busca Real"
                : "Modo demonstração isolado (exemplos)"}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
