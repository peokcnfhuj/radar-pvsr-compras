import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  ExternalLink,
  Heart,
  Info,
  Radar,
  Scale,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import type {
  ActiveTab,
  CategoryId,
  EnrichedListing,
  HistoryEntry,
  InventoryItem,
  MarketplaceId,
  MonitorAlertRule,
  RadarListing,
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
  enrichListings,
  formatBRL,
} from "./utils/radarEngine";
import {
  loadAlertRules,
  loadFavorites,
  loadHistory,
  loadInventory,
  saveAlertRules,
  saveFavorites,
  saveHistory,
  saveInventory,
} from "./utils/storage";
import { CategoryTurntable3D } from "./components/CategoryTurntable3D";
import { RadarScanner2D } from "./components/RadarScanner2D";
import { ListingCard } from "./components/ListingCard";
import { MarginCalculator } from "./components/MarginCalculator";
import { AiStudioHub } from "./components/AiStudioHub";
import { CompareListingsModal } from "./components/CompareListingsModal";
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
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("Celulares");
  const [query, setQuery] = useState<string>(CATEGORY_DEFAULT_QUERIES.Celulares);
  const [city, setCity] = useState<string>("São Paulo - SP");
  const [radiusKm, setRadiusKm] = useState<number>(100);
  const [budget, setBudget] = useState<number>(2500);
  const [selectedMarketplaces, setSelectedMarketplaces] = useState<MarketplaceId[]>([
    ...ALL_MARKETPLACES,
  ]);

  // Turntable & 2D Radar animation states
  const [isDiskSpinning, setIsDiskSpinning] = useState<boolean>(true);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [discoveredCount, setDiscoveredCount] = useState<number>(6);
  const [lockedListingId, setLockedListingId] = useState<string | null>("ex-cel-1");

  // User-pasted listings merged into the catalog
  const [customListings, setCustomListings] = useState<RadarListing[]>([]);

  // Listing filters & comparison
  const [listFilter, setListFilter] = useState<
    "todos" | "oportunidades" | "favoritos" | "caixa" | "seguros"
  >("todos");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);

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
    label: "iPhone 13 128GB (Exemplo)",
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

  const scanTimerRef = useRef<number | null>(null);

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
    }, 4200);
  }, []);

  // Build filtered catalog for current search + category + marketplaces + radius
  const matchedRawListings = useMemo(() => {
    const all = [...customListings, ...EXAMPLE_LISTINGS];
    const queryLower = query.trim().toLowerCase();

    let subset = all.filter((item) => {
      const mpOk = selectedMarketplaces.includes(item.marketplace);
      const radiusOk = radiusKm >= 500 || item.distanceKm <= radiusKm;
      const catOk = item.category === selectedCategory;
      return mpOk && radiusOk && catOk;
    });

    // If user typed something matching another category's items, include matching items too
    if (queryLower.length >= 2) {
      const textMatches = all.filter(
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
  }, [customListings, query, selectedCategory, selectedMarketplaces, radiusKm]);

  const { stats, items: enrichedListings } = useMemo(
    () => enrichListings(matchedRawListings),
    [matchedRawListings],
  );

  // Stop scan cleanly
  const stopRadarScan = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    setIsScanning(false);
  }, []);

  // Start animated 2D radar sweep discovering pins one by one with target lock
  const startRadarScan = useCallback(
    (overrideCount?: number) => {
      stopRadarScan();
      const total = overrideCount ?? enrichedListings.length;
      if (total === 0) {
        setDiscoveredCount(0);
        setLockedListingId(null);
        showToast("Nenhum item corresponde aos filtros atuais. Selecione mais marketplaces ou amplie o raio.");
        return;
      }

      setIsScanning(true);
      setDiscoveredCount(0);
      setLockedListingId(null);

      let current = 0;
      scanTimerRef.current = window.setInterval(() => {
        current += 1;
        setDiscoveredCount(current);
        const found = enrichedListings[current - 1];
        if (found) {
          setLockedListingId(found.id);
        }
        if (current >= total) {
          stopRadarScan();
        }
      }, 620);

      pushHistory({
        kind: "radar",
        title: `Varredura: ${query || selectedCategory}`,
        subtitle: `${city} · Raio ${radiusKm >= 500 ? "Brasil" : `${radiusKm} km`} · ${selectedMarketplaces.length} marketplaces`,
        payload: {
          query,
          city,
          category: selectedCategory,
          budget,
        },
      });
    },
    [
      enrichedListings,
      stopRadarScan,
      pushHistory,
      query,
      selectedCategory,
      city,
      radiusKm,
      selectedMarketplaces.length,
      budget,
      showToast,
    ],
  );

  useEffect(() => {
    return () => {
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current);
      }
    };
  }, []);

  // Keep discoveredCount synced when category changes outside active scan
  useEffect(() => {
    if (!isScanning) {
      setDiscoveredCount(enrichedListings.length);
      if (
        enrichedListings.length > 0 &&
        !enrichedListings.some((item) => item.id === lockedListingId)
      ) {
        setLockedListingId(enrichedListings[0].id);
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
            const alertMsg = `Monitor aberto (${formatNowShort()}): "${opportunity.title}" por ${formatBRL(opportunity.price)} (-${opportunity.discountVsMedianPct}% vs mediana · ${opportunity.isExample ? "Dado de exemplo" : opportunity.sourceLabel}).`;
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
              `Ciclo concluído às ${formatNowShort()}: nenhum item abaixo do caixa (${formatBRL(budget)}) nos dados carregados. Use os links diretos abaixo para checar novos anúncios reais.`,
            );
          }
          return monitorIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isMonitorActive, monitorIntervalSec, enrichedListings, budget, pushHistory]);

  function handleSelectCategory(cat: CategoryId) {
    setSelectedCategory(cat);
    setQuery(CATEGORY_DEFAULT_QUERIES[cat]);
    setActiveTab("analisar");
  }

  function handleToggleMarketplace(mp: MarketplaceId) {
    setSelectedMarketplaces((prev) => {
      if (prev.includes(mp)) {
        if (prev.length === 1) return prev; // Keep at least 1 selected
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

  function handleAddListingToInventory(listing: EnrichedListing) {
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
      notes: listing.isExample
        ? "Registrado a partir de item de exemplo do Radar PVSR."
        : "Registrado a partir de análise do Radar PVSR.",
      isExample: listing.isExample,
    };
    setInventory((prev) => [newItem, ...prev]);
    showToast(`"${listing.title}" registrado no estoque (aba Dashboard).`);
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
    showToast(`Alerta criado para "${rule.query}" até ${formatBRL(rule.maxPrice)}.`);
  }

  const discoveredListings = enrichedListings.slice(0, discoveredCount);

  const visibleFeedListings = useMemo(() => {
    return discoveredListings.filter((item) => {
      if (listFilter === "oportunidades") return item.isOpportunity;
      if (listFilter === "favoritos") return favorites.includes(item.id);
      if (listFilter === "caixa") return item.price <= budget;
      if (listFilter === "seguros")
        return item.scam.level !== "Crítico" && item.scam.level !== "Alto";
      return true;
    });
  }, [discoveredListings, listFilter, favorites, budget]);

  const compareListings = useMemo(
    () =>
      compareIds
        .map((id) => enrichedListings.find((l) => l.id === id))
        .filter((x): x is EnrichedListing => Boolean(x)),
    [compareIds, enrichedListings],
  );

  const directSearchUrls = useMemo(
    () => buildMarketplaceSearchUrls(query || selectedCategory, city, budget),
    [query, selectedCategory, city, budget],
  );

  const opportunitiesCount = discoveredListings.filter((i) => i.isOpportunity).length;

  function jumpToPasteAnalyzer() {
    setActiveTab("analisar");
    setAiSubTab("colar");
    window.setTimeout(() => {
      document.getElementById("central-ia-analise")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }

  return (
    <div className="pvsr-space-bg min-h-screen overflow-x-clip text-[#E6EDF3]">
      {/* Top Bar Contract: 3 clean zones (Brand — 4 single-line nav links — 1 primary CTA) */}
      <header className="sticky top-0 z-40 border-b border-[#D4AF37]/20 bg-[#05070B]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
          {/* Zone 1: Single-line Brand wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("analisar");
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D4AF37]/70 bg-[#071914] text-[#10E88A] shadow-[0_0_12px_rgba(16,232,138,0.3)]"
            >
              <Radar className="h-4 w-4" />
            </span>
            <span>
              Radar <span className="text-[#F3C969]">PVSR</span>
            </span>
          </a>

          {/* Zone 2: 4 concise single-line navigation tabs (desktop) */}
          <nav
            aria-label="Navegação principal do Radar PVSR"
            className="hidden items-center gap-6 md:flex"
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
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={jumpToPasteAnalyzer}
            className="rounded-lg bg-[#10E88A] px-3.5 py-2 text-xs font-semibold text-[#04110B] transition-colors hover:bg-[#34F5A0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10E88A] whitespace-nowrap shrink-0"
          >
            Analisar anúncio
          </button>
        </div>

        {/* Mobile single-row scrollable tab bar (kept ultra-slim so total sticky height stays well under 15% of 844px) */}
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
        </nav>
      </header>

      {/* Main Content Container */}
      <main id="top" className="mx-auto max-w-[1320px] space-y-6 px-4 py-6 sm:px-6">
        {/* Global transient feedback banner */}
        {feedbackBanner && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#10E88A]/40 bg-[#081A14] px-4 py-2.5 text-xs font-medium text-[#10E88A]"
          >
            <span>{feedbackBanner}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="text-[#CBD5E1] hover:text-white"
            >
              Fechar
            </button>
          </div>
        )}

        {/* TAB 1: ANALISAR */}
        {activeTab === "analisar" && (
          <>
            {/* Hero Title Row */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#D4AF37]">
                  Compras e Revendas no Brasil · Transparência total sobre dados reais e exemplos
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-4xl">
                  Radar PVSR — Compras e Revendas
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                <button
                  type="button"
                  onClick={() => setListFilter((f) => (f === "favoritos" ? "todos" : "favoritos"))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0A1019] px-3 py-1.5 font-medium text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-[#F3C969] whitespace-nowrap shrink-0"
                >
                  <Heart className="h-3.5 w-3.5 text-[#F3C969]" />
                  Favoritos ({favorites.length})
                </button>
                <button
                  type="button"
                  disabled={compareIds.length === 0}
                  onClick={() => setIsCompareOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#0A1019] px-3 py-1.5 font-medium text-[#F3C969] hover:bg-[#D4AF37]/12 disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Comparar ({compareIds.length}/2)
                </button>
              </div>
            </div>

            {/* Hero 2-Column Visual Stage: 3D Rotating Category Disk + 2D Radar Sweep */}
            <div className="grid items-stretch gap-6 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">
                <CategoryTurntable3D
                  selectedCategory={selectedCategory}
                  onSelectCategory={handleSelectCategory}
                  isSpinning={isDiskSpinning}
                  onToggleSpin={() => setIsDiskSpinning((s) => !s)}
                />
              </div>
              <div className="min-w-0 lg:col-span-5">
                <RadarScanner2D
                  listings={enrichedListings}
                  discoveredCount={discoveredCount}
                  isScanning={isScanning}
                  lockedListingId={lockedListingId}
                  onSelectPin={(item) => setLockedListingId(item.id)}
                  radiusKm={radiusKm}
                  city={city}
                />
              </div>
            </div>

            {/* Search & Radar Control Console */}
            <section
              aria-label="Filtros de busca e monitoramento do Radar"
              className="rounded-2xl border border-white/10 bg-[#080D15] p-5 sm:p-6"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startRadarScan();
                }}
                className="space-y-4"
              >
                <div className="grid gap-3 md:grid-cols-12">
                  <label className="space-y-1 md:col-span-4">
                    <span className="block text-xs text-[#94A3B8]">Produto ou modelo</span>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Ex.: iPhone 13, Civic 2018, PS5 Slim..."
                        className="w-full rounded-lg border border-white/12 bg-[#0D1420] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
                      />
                    </div>
                  </label>

                  <label className="space-y-1 md:col-span-3">
                    <span className="block text-xs text-[#94A3B8]">Cidade</span>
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

                  <label className="space-y-1 md:col-span-2">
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

                  <label className="space-y-1 md:col-span-3">
                    <span className="block text-xs text-[#94A3B8]">Dinheiro disponível (R$)</span>
                    <input
                      type="number"
                      min={50}
                      step={50}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-[#D4AF37]/35 bg-[#0D1420] px-3 py-2.5 font-mono text-sm font-semibold tabular-nums text-[#F3C969] focus:border-[#10E88A] focus:outline-none"
                    />
                  </label>
                </div>

                {/* Selectable Marketplace Chips + Radar / Stop Buttons */}
                <div className="flex flex-col gap-3 border-t border-white/8 pt-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5">
                    <span className="block text-xs text-[#94A3B8]">
                      Marketplaces selecionados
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
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? "border-[#10E88A]/65 bg-[#10E88A]/14 text-[#10E88A]"
                                : "border-white/10 bg-[#0D1420] text-[#94A3B8] hover:text-white"
                            }`}
                          >
                            {mp}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#10E88A] px-5 py-2.5 text-sm font-semibold text-[#04110B] shadow-[0_0_20px_rgba(16,232,138,0.28)] transition-colors hover:bg-[#34F5A0] whitespace-nowrap shrink-0"
                    >
                      <Radar className="h-4 w-4" />
                      Radar
                    </button>

                    <button
                      type="button"
                      onClick={stopRadarScan}
                      disabled={!isScanning}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-500/45 bg-red-500/12 px-4 py-2.5 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Parar busca
                    </button>
                  </div>
                </div>
              </form>

              {/* Open-screen monitoring bar */}
              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0B121D] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsMonitorActive((v) => !v)}
                    aria-pressed={isMonitorActive}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
                      : "Monitorar com tela aberta"}
                  </button>

                  <label className="inline-flex items-center gap-2 text-[#94A3B8]">
                    <span>Intervalo:</span>
                    <select
                      value={monitorIntervalSec}
                      onChange={(e) => {
                        const sec = Number(e.target.value);
                        setMonitorIntervalSec(sec);
                        setMonitorCountdown(sec);
                      }}
                      className="rounded-md border border-white/12 bg-[#0D1420] px-2 py-1 text-xs text-white"
                    >
                      <option value={15}>15 seg</option>
                      <option value={20}>20 seg</option>
                      <option value={60}>60 seg</option>
                    </select>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleCreateAlertRule}
                  className="text-left text-xs font-semibold text-[#F3C969] hover:underline sm:text-right whitespace-nowrap shrink-0"
                >
                  + Salvar alerta desta busca
                </button>
              </div>

              {monitorBanner && (
                <div
                  role="status"
                  className="mt-3 rounded-lg border border-[#10E88A]/35 bg-[#071914] px-3.5 py-2.5 text-xs text-[#CBD5E1]"
                >
                  {monitorBanner}
                </div>
              )}

              {alertRules.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                  <span>Alertas salvos:</span>
                  {alertRules.slice(0, 4).map((rule) => (
                    <span
                      key={rule.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#0D1420] px-2.5 py-1 text-[#CBD5E1]"
                    >
                      {rule.query} · até {formatBRL(rule.maxPrice)} ({rule.city.split("-")[0].trim()})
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
            </section>

            {/* Honesty & Direct Marketplace Access Bar */}
            <section
              aria-label="Transparência de fontes e acesso direto aos marketplaces"
              className="rounded-xl border border-[#D4AF37]/30 bg-[#0A0F18] p-4"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#CBD5E1]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F3C969]" />
                  <p>
                    <strong className="text-white">Transparência total:</strong> Facebook Marketplace, OLX, Mercado Livre, Shopee e AliExpress não permitem leitura automática direta no navegador. Os cartões de demonstração abaixo estão marcados como <strong className="text-[#F3C969]">Dado de exemplo</strong>. Abra a busca oficial em cada marketplace e cole qualquer anúncio na Central de Inteligência para análise real.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedMarketplaces.map((mp) => (
                    <a
                      key={`open-${mp}`}
                      href={directSearchUrls[mp]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-[#0F1724] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#10E88A]/60 hover:text-[#10E88A] whitespace-nowrap shrink-0"
                    >
                      {mp.replace("Facebook Marketplace", "Facebook")}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            </section>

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
                  {stats.count > 0 ? formatBRL(stats.min) : "—"}
                </p>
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

            {/* Discovered Listings Feed */}
            <section aria-label="Lista de anúncios analisados" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-white">
                    Anúncios no Radar ({visibleFeedListings.length})
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Clique em um título para travar a mira no radar 2D ou selecione 2 itens para comparar lado a lado.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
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
                </div>
              </div>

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
                <div className="rounded-2xl border border-dashed border-white/12 bg-[#080D15] p-10 text-center">
                  <p className="text-sm text-[#CBD5E1]">
                    Nenhum item exibido neste filtro no momento.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setListFilter("todos");
                      startRadarScan();
                    }}
                    className="mt-3 rounded-lg bg-[#10E88A] px-4 py-2 text-xs font-semibold text-[#04110B]"
                  >
                    Rodar Radar novamente
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {visibleFeedListings.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      isLocked={lockedListingId === listing.id}
                      isFavorite={favorites.includes(listing.id)}
                      isCompared={compareIds.includes(listing.id)}
                      fitsBudget={listing.price <= budget}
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
                      onAddToInventory={handleAddListingToInventory}
                    />
                  ))}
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

            {/* Central de Inteligência (Paste Ad Audit, Free AI Search, AI Resale Ideas, Live FIPE) */}
            <AiStudioHub
              city={city}
              budget={budget}
              selectedCategory={selectedCategory}
              activeSubTab={aiSubTab}
              onChangeSubTab={setAiSubTab}
              onApplyAiSearchToRadar={(params) => {
                if (params.category) setSelectedCategory(params.category);
                if (params.query) setQuery(params.query);
                if (params.city) setCity(params.city);
                if (params.budget && params.budget > 0) setBudget(params.budget);
                window.scrollTo({ top: 0, behavior: "smooth" });
                showToast(`Filtros atualizados no Radar para "${params.query}".`);
              }}
              onAddAnalyzedListingToFeed={(newListing) => {
                setCustomListings((prev) => [newListing, ...prev]);
                setSelectedCategory(newListing.category);
                setQuery(newListing.title.split(" ").slice(0, 3).join(" "));
                setLockedListingId(newListing.id);
                setListFilter("todos");
                showToast("Seu anúncio colado foi adicionado ao Radar e já pode ser comparado.");
              }}
              onPushHistory={pushHistory}
            />
          </>
        )}

        {/* TAB 2: PREÇOS POR CIDADE */}
        {activeTab === "cidades" && (
          <CityPricesView
            query={query}
            selectedCategory={selectedCategory}
            activeCity={city}
            listings={enrichedListings}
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

      {/* Side-by-side Compare Modal */}
      {isCompareOpen && (
        <CompareListingsModal
          items={compareListings}
          onClose={() => setIsCompareOpen(false)}
          onRemoveItem={(id) =>
            setCompareIds((prev) => prev.filter((item) => item !== id))
          }
        />
      )}

      {/* Clean Minimal Footer */}
      <footer className="mt-10 border-t border-white/8 bg-[#05070B]">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-4 py-6 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            <strong className="text-[#CBD5E1]">Radar PVSR — Compras e Revendas</strong> · Ferramenta de análise e gestão de revendas.
          </p>
          <p>
            Estimativas de lucro, reparo e revenda não constituem garantia de retorno financeiro.
          </p>
        </div>
      </footer>
    </div>
  );
}
