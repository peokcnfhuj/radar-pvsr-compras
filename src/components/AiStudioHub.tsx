import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Car,
  ClipboardPaste,
  ExternalLink,
  Lightbulb,
  Loader2,
  PlusCircle,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { CategoryId, HistoryEntry, MarketplaceId, RadarListing } from "../types/radar";
import {
  analyzeScamRisk,
  detectDefectsAndFinancing,
  detectMarketplaceFromUrl,
  formatBRL,
} from "../utils/radarEngine";
import { fetchApiJsonSafe, fetchFipeLive } from "../utils/liveMarketClient";

type ToolSubTab = "colar" | "busca_ia" | "ideias_ia" | "fipe";

interface AiStudioHubProps {
  city: string;
  budget: number;
  selectedCategory: CategoryId;
  activeSubTab: ToolSubTab;
  onChangeSubTab: (tab: ToolSubTab) => void;
  onApplyAiSearchToRadar: (params: {
    query: string;
    category?: CategoryId;
    city?: string;
    budget?: number;
  }) => void;
  onAddAnalyzedListingToFeed: (listing: RadarListing) => void;
  onPushHistory: (entry: Omit<HistoryEntry, "id" | "timestamp">) => void;
}

interface CitationSource {
  url: string;
  title: string;
}

interface AiFreeSearchResult {
  produtoNormalizado?: string;
  categoriaSugerida?: CategoryId;
  cidadeInterpretada?: string;
  tetoCompraSugerido?: number;
  faixaMercadoEstimada?: { minimo: number; mediana: number; maximo: number };
  faixaRevendaEstimada?: { conservadora: number; otimista: number };
  resumoEstrategico?: string;
  alertasDeGolpe?: string[];
  checklistInspecao?: string[];
  termosBuscaOtimizados?: string[];
  avisoHonestidade?: string;
}

interface AiPasteAnalysis {
  leituraUrlStatus?: string;
  tituloIdentificado?: string;
  categoria?: CategoryId;
  precoIdentificado?: number | null;
  precoMercadoEstimado?: number | null;
  nivelRisco?: string;
  motivosRisco?: string[];
  sinaisDefeito?: string[];
  custoReparoEstimado?: number;
  sinaisFinanciamentoOuParcelas?: string[];
  precoRevendaEstimado?: number | null;
  perguntasParaVendedor?: string[];
  vereditoHonesto?: string;
}

interface AiResaleIdeasPayload {
  resumo?: string;
  ideias?: Array<{
    produto: string;
    categoria: CategoryId;
    compraEstimadaMin: number;
    compraEstimadaMax: number;
    revendaEstimadaMin: number;
    revendaEstimadaMax: number;
    liquidezEstimada: string;
    ondeProcurar: string[];
    oqueChecar: string;
    principalRisco: string;
  }>;
  avisoHonestidade?: string;
}

interface FipeOption {
  codigo: string;
  nome: string;
}

interface FipeResult {
  Valor: string;
  Marca: string;
  Modelo: string;
  AnoModelo: number;
  Combustivel: string;
  CodigoFipe: string;
  MesReferencia: string;
}

export const AiStudioHub: React.FC<AiStudioHubProps> = ({
  city,
  budget,
  selectedCategory,
  activeSubTab,
  onChangeSubTab,
  onApplyAiSearchToRadar,
  onAddAnalyzedListingToFeed,
  onPushHistory,
}) => {
  // Paste Listing state
  const [pasteUrl, setPasteUrl] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [pastePriceManual, setPastePriceManual] = useState("");
  const [pasteMarketplace, setPasteMarketplace] = useState<MarketplaceId>("OLX");
  const [pasteLoading, setPasteLoading] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pasteAiResult, setPasteAiResult] = useState<AiPasteAnalysis | null>(null);
  const [pasteSources, setPasteSources] = useState<CitationSource[]>([]);
  const [localAuditRan, setLocalAuditRan] = useState(false);

  // Free AI Search state
  const [freeQuery, setFreeQuery] = useState(
    "iPhone 13 bom pra revender até R$ 2.000 perto de mim",
  );
  const [freeLoading, setFreeLoading] = useState(false);
  const [freeError, setFreeError] = useState<string | null>(null);
  const [freeResult, setFreeResult] = useState<AiFreeSearchResult | null>(null);
  const [freeSources, setFreeSources] = useState<CitationSource[]>([]);

  // AI Resale Ideas state
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [ideasError, setIdeasError] = useState<string | null>(null);
  const [ideasResult, setIdeasResult] = useState<AiResaleIdeasPayload | null>(null);
  const [ideasSources, setIdeasSources] = useState<CitationSource[]>([]);

  // Live Tabela FIPE state
  const [fipeType, setFipeType] = useState<"carros" | "motos" | "caminhoes">("carros");
  const [fipeBrands, setFipeBrands] = useState<FipeOption[]>([]);
  const [fipeModels, setFipeModels] = useState<FipeOption[]>([]);
  const [fipeYears, setFipeYears] = useState<FipeOption[]>([]);
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [fipeAdPrice, setFipeAdPrice] = useState("78000");
  const [fipeValue, setFipeValue] = useState<FipeResult | null>(null);
  const [fipeLoading, setFipeLoading] = useState(false);
  const [fipeError, setFipeError] = useState<string | null>(null);

  // Instant deterministic audit on pasted text
  const detectedPriceFromText = (() => {
    const manual = Number(pastePriceManual.replace(/[^\d]/g, ""));
    if (manual > 0) return manual;
    const match = pasteText.match(/r\$\s*([\d.]+)/i);
    if (match?.[1]) {
      return Number(match[1].replace(/\./g, "")) || 0;
    }
    return 0;
  })();

  const localAudit = localAuditRan
    ? {
        price: detectedPriceFromText,
        scam: analyzeScamRisk({
          price: detectedPriceFromText,
          referenceMedian:
            pasteAiResult?.precoMercadoEstimado ||
            (detectedPriceFromText > 0 ? Math.round(detectedPriceFromText * 1.35) : 2500),
          title: pasteText.slice(0, 90) || pasteUrl,
          description: pasteText,
        }),
        defects: detectDefectsAndFinancing(
          pasteText.slice(0, 90),
          pasteText,
          selectedCategory,
        ),
      }
    : null;

  // Load FIPE brands when user opens FIPE tab (works both with Express backend and static Vercel)
  useEffect(() => {
    if (activeSubTab !== "fipe") return;
    let cancelled = false;
    async function loadBrands() {
      setFipeLoading(true);
      setFipeError(null);
      setFipeBrands([]);
      setFipeModels([]);
      setFipeYears([]);
      setSelectedBrand("");
      setSelectedModel("");
      setSelectedYear("");
      setFipeValue(null);
      try {
        const res = await fetchFipeLive<FipeOption[]>("brands", {
          vehicleType: fipeType,
        });
        if (!cancelled) {
          setFipeBrands(Array.isArray(res.data) ? res.data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setFipeError(
            err instanceof Error ? err.message : "Erro ao carregar marcas da Tabela FIPE.",
          );
        }
      } finally {
        if (!cancelled) setFipeLoading(false);
      }
    }
    loadBrands();
    return () => {
      cancelled = true;
    };
  }, [activeSubTab, fipeType]);

  async function handleFipeBrandChange(brandCode: string) {
    setSelectedBrand(brandCode);
    setSelectedModel("");
    setSelectedYear("");
    setFipeModels([]);
    setFipeYears([]);
    setFipeValue(null);
    if (!brandCode) return;
    setFipeLoading(true);
    setFipeError(null);
    try {
      const res = await fetchFipeLive<{ modelos?: FipeOption[] }>("models", {
        vehicleType: fipeType,
        brandCode,
      });
      setFipeModels(Array.isArray(res.data?.modelos) ? res.data.modelos : []);
    } catch (err) {
      setFipeError(err instanceof Error ? err.message : "Erro ao carregar modelos.");
    } finally {
      setFipeLoading(false);
    }
  }

  async function handleFipeModelChange(modelCode: string) {
    setSelectedModel(modelCode);
    setSelectedYear("");
    setFipeYears([]);
    setFipeValue(null);
    if (!modelCode || !selectedBrand) return;
    setFipeLoading(true);
    setFipeError(null);
    try {
      const res = await fetchFipeLive<FipeOption[]>("years", {
        vehicleType: fipeType,
        brandCode: selectedBrand,
        modelCode,
      });
      setFipeYears(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setFipeError(err instanceof Error ? err.message : "Erro ao carregar anos.");
    } finally {
      setFipeLoading(false);
    }
  }

  async function handleFipeYearChange(yearCode: string) {
    setSelectedYear(yearCode);
    setFipeValue(null);
    if (!yearCode || !selectedBrand || !selectedModel) return;
    setFipeLoading(true);
    setFipeError(null);
    try {
      const res = await fetchFipeLive<FipeResult>("value", {
        vehicleType: fipeType,
        brandCode: selectedBrand,
        modelCode: selectedModel,
        yearCode,
      });
      setFipeValue(res.data);
      onPushHistory({
        kind: "fipe",
        title: `FIPE: ${res.data.Marca} ${res.data.Modelo} (${res.data.AnoModelo})`,
        subtitle: `Valor oficial ${res.data.Valor} · Código ${res.data.CodigoFipe}`,
      });
    } catch (err) {
      setFipeError(err instanceof Error ? err.message : "Erro ao buscar valor FIPE.");
    } finally {
      setFipeLoading(false);
    }
  }

  async function handleAnalyzePasted(useAi: boolean) {
    if (!pasteText.trim() && !pasteUrl.trim()) {
      setPasteError("Cole o texto do anúncio ou informe um link para iniciar a análise.");
      return;
    }
    setPasteError(null);
    setLocalAuditRan(true);

    if (!useAi) {
      onPushHistory({
        kind: "anuncio_colado",
        title: `Auditoria rápida: ${(pasteText || pasteUrl).slice(0, 56)}`,
        subtitle: `${pasteMarketplace} · Verificação local de golpe, defeito e parcelas`,
      });
      return;
    }

    setPasteLoading(true);
    try {
      const res = await fetchApiJsonSafe<{
        analysis: AiPasteAnalysis;
        sources?: CitationSource[];
      }>("/api/ai/analyze-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: pasteText,
          url: pasteUrl,
          city,
          category: selectedCategory,
        }),
      });
      if (!res.ok) {
        if (res.staticFallback) {
          setPasteError(
            "Modo site estático (sem servidor de IA): a auditoria local completa de golpe, defeitos e financiamento acima já foi executada e você pode incluir o anúncio no Radar Real normalmente.",
          );
          return;
        }
        throw new Error(res.error || "Erro na análise por IA.");
      }
      setPasteAiResult(res.data.analysis);
      setPasteSources(Array.isArray(res.data.sources) ? res.data.sources : []);
      onPushHistory({
        kind: "anuncio_colado",
        title: `Análise IA: ${res.data.analysis?.tituloIdentificado || pasteText.slice(0, 48)}`,
        subtitle: `Risco ${res.data.analysis?.nivelRisco || "avaliado"} · ${pasteMarketplace}`,
      });
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : "Erro ao analisar anúncio.");
    } finally {
      setPasteLoading(false);
    }
  }

  function handleSendPastedToRadar() {
    const finalPrice = pasteAiResult?.precoIdentificado || detectedPriceFromText || 0;
    if (finalPrice <= 0) {
      setPasteError("Informe o preço do anúncio (no texto ou no campo Preço) para incluir no Radar.");
      return;
    }
    const cleanUrl = pasteUrl.trim();
    const validOriginalUrl = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : undefined;
    const detectedMp =
      (validOriginalUrl ? detectMarketplaceFromUrl(validOriginalUrl) : null) ||
      pasteMarketplace;

    const newListing: RadarListing = {
      id: `user-${Date.now()}`,
      title:
        pasteAiResult?.tituloIdentificado ||
        pasteText.split("\n")[0]?.slice(0, 72) ||
        "Anúncio colado pelo usuário",
      category: pasteAiResult?.categoria || selectedCategory,
      marketplace: detectedMp,
      city,
      distanceKm: 5,
      price: finalPrice,
      description: pasteText || "Anúncio inserido via link pelo usuário.",
      originalUrl: validOriginalUrl,
      sellerAccountAgeDays: 180,
      sellerCompletedSales: 2,
      isExample: false,
      sourceLabel: `Anúncio real importado · ${detectedMp}`,
      externalSearchUrl: validOriginalUrl,
      radarAngleDeg: Math.floor(Math.random() * 340) + 10,
      radarRadiusPct: 38,
      postedLabel: "Inserido agora",
    };
    onAddAnalyzedListingToFeed(newListing);
  }

  async function handleRunFreeAiSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!freeQuery.trim()) {
      setFreeError("Digite o que você procura para consultar a IA.");
      return;
    }
    setFreeLoading(true);
    setFreeError(null);
    try {
      const res = await fetchApiJsonSafe<{
        result: AiFreeSearchResult;
        sources?: CitationSource[];
      }>("/api/ai/free-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: freeQuery, city, budget }),
      });
      if (!res.ok) {
        if (res.staticFallback) {
          // Graceful static Vercel fallback: parse query locally and let user apply directly to Radar
          const priceMatch = freeQuery.match(/r\$\s*([\d.]+)/i);
          const parsedMax = priceMatch?.[1]
            ? Number(priceMatch[1].replace(/\./g, "")) || budget
            : budget;
          const cleanProduct = freeQuery
            .replace(/at[eé]\s*r\$\s*[\d.,]+/gi, "")
            .replace(/perto de mim|bom pra revender|para revender/gi, "")
            .trim();
          setFreeResult({
            produtoNormalizado: cleanProduct || freeQuery,
            categoriaSugerida: selectedCategory,
            cidadeInterpretada: city,
            tetoCompraSugerido: parsedMax,
            faixaMercadoEstimada: {
              minimo: Math.round(parsedMax * 0.8),
              mediana: Math.round(parsedMax * 1.15),
              maximo: Math.round(parsedMax * 1.45),
            },
            faixaRevendaEstimada: {
              conservadora: Math.round(parsedMax * 1.18),
              otimista: Math.round(parsedMax * 1.32),
            },
            resumoEstrategico:
              "Modo site estático (Vercel sem servidor de IA): interpretei o produto e o teto de compra localmente. Clique em 'Aplicar no Radar' para abrir os links reais filtrados nos marketplaces e importar anúncios.",
            alertasDeGolpe: [
              "Desconfie de anúncios mais de 40% abaixo do preço comum pedindo sinal no Pix.",
              "Evite pagar fora da plataforma ou retirar sem testar presencialmente.",
            ],
            checklistInspecao: [
              "Testar todas as funções principais e conferir nota fiscal ou procedência.",
              "Descontar frete, taxas de venda e eventuais reparos antes de fechar.",
            ],
            avisoHonestidade:
              "Interpretação local em modo estático (sem chave de servidor). Estimativas educacionais sem garantia de lucro.",
          });
          setFreeSources([]);
          return;
        }
        throw new Error(res.error || "Não foi possível consultar a IA.");
      }
      setFreeResult(res.data.result);
      setFreeSources(Array.isArray(res.data.sources) ? res.data.sources : []);
      onPushHistory({
        kind: "ia_busca",
        title: `Busca IA: ${freeQuery.slice(0, 60)}`,
        subtitle: `${city} · Teto sugerido ${
          res.data.result?.tetoCompraSugerido
            ? formatBRL(res.data.result.tetoCompraSugerido)
            : "sob análise"
        }`,
        payload: {
          query: res.data.result?.produtoNormalizado || freeQuery,
          city: res.data.result?.cidadeInterpretada || city,
          category: res.data.result?.categoriaSugerida,
          budget: res.data.result?.tetoCompraSugerido || budget,
        },
      });
    } catch (err) {
      setFreeError(err instanceof Error ? err.message : "Erro na busca livre com IA.");
    } finally {
      setFreeLoading(false);
    }
  }

  async function handleGenerateIdeas() {
    setIdeasLoading(true);
    setIdeasError(null);
    try {
      const res = await fetchApiJsonSafe<{
        ideas: AiResaleIdeasPayload;
        sources?: CitationSource[];
      }>("/api/ai/resale-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budget: Math.max(100, budget),
          city,
          category: selectedCategory,
        }),
      });
      if (!res.ok) {
        if (res.staticFallback) {
          const cap = Math.max(200, budget);
          setIdeasResult({
            resumo: `Modo site estático (sem servidor de IA): sugestões locais de giro rápido para caixa de ${formatBRL(cap)} em ${city} (estimativas sem garantia).`,
            ideias: [
              {
                produto: cap >= 1800 ? "iPhone 13 128GB usado bom estado" : "Apple Watch SE / AirPods Pro original",
                categoria: "Celulares",
                compraEstimadaMin: Math.round(cap * 0.65),
                compraEstimadaMax: Math.round(cap * 0.88),
                revendaEstimadaMin: Math.round(cap * 0.98),
                revendaEstimadaMax: Math.round(cap * 1.15),
                liquidezEstimada: "Alta",
                ondeProcurar: ["OLX", "Facebook Marketplace"],
                oqueChecar: "Saúde de bateria, IMEI/iCloud limpo e funcionamento completo.",
                principalRisco: "Tela paralela ou conta vinculada.",
              },
              {
                produto: cap >= 1800 ? "PlayStation 5 Slim ou Nintendo Switch OLED" : "Controle DualSense / Jogos mídia física em lote",
                categoria: "Games",
                compraEstimadaMin: Math.round(cap * 0.55),
                compraEstimadaMax: Math.round(cap * 0.85),
                revendaEstimadaMin: Math.round(cap * 0.95),
                revendaEstimadaMax: Math.round(cap * 1.14),
                liquidezEstimada: "Alta",
                ondeProcurar: ["OLX", "Facebook Marketplace", "Mercado Livre"],
                oqueChecar: "Leitor de disco, drift nos controles e lacres.",
                principalRisco: "Console banido online ou defeito intermitente.",
              },
            ],
            avisoHonestidade:
              "Sugestões locais geradas no navegador em modo estático (sem API de servidor). Sempre confira preços reais antes de comprar.",
          });
          setIdeasSources([]);
          return;
        }
        throw new Error(res.error || "Erro ao gerar ideias.");
      }
      setIdeasResult(res.data.ideas);
      setIdeasSources(Array.isArray(res.data.sources) ? res.data.sources : []);
      onPushHistory({
        kind: "ia_ideias",
        title: `Ideias IA para ${formatBRL(budget)} em ${city}`,
        subtitle: `${res.data.ideas?.ideias?.length || 0} oportunidades sugeridas (estimativas)`,
      });
    } catch (err) {
      setIdeasError(err instanceof Error ? err.message : "Erro ao gerar ideias com IA.");
    } finally {
      setIdeasLoading(false);
    }
  }

  const parsedFipeNumeric = fipeValue
    ? Number(fipeValue.Valor.replace(/[^\d,]/g, "").replace(",", "."))
    : 0;
  const parsedAdNumeric = Number(fipeAdPrice.replace(/[^\d]/g, "")) || 0;
  const fipeDiffPct =
    parsedFipeNumeric > 0 && parsedAdNumeric > 0
      ? Math.round(((parsedFipeNumeric - parsedAdNumeric) / parsedFipeNumeric) * 100)
      : null;

  return (
    <section
      id="central-ia-analise"
      aria-label="Central de análise de anúncio, busca livre com IA, ideias de revenda e Tabela FIPE"
      className="rounded-2xl border border-[#D4AF37]/25 bg-[#080D15] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-medium text-[#10E88A]">
            Análise real de texto/link · Busca com pesquisa web · Tabela FIPE ao vivo
          </p>
          <h3 className="mt-0.5 font-display text-xl font-semibold text-white">
            Central de Inteligência — Radar de compras e revendas PVSR
          </h3>
        </div>

        {/* Sub-tab switcher */}
        <div
          role="tablist"
          aria-label="Ferramentas da central de inteligência"
          className="flex flex-wrap gap-1.5 rounded-xl bg-[#0D1420] p-1"
        >
          {(
            [
              { id: "colar", label: "Colar anúncio", icon: ClipboardPaste },
              { id: "busca_ia", label: "Busca livre IA", icon: Sparkles },
              { id: "ideias_ia", label: "Ideias por caixa", icon: Lightbulb },
              { id: "fipe", label: "Tabela FIPE", icon: Car },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onChangeSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#10E88A] text-[#04110B] font-semibold"
                    : "text-[#A8B3C4] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUBTAB 1: COLAR ANÚNCIO */}
      {activeSubTab === "colar" && (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-[#A8B3C4]">
            Como marketplaces fechados (Facebook, OLX, Shopee, Mercado Livre) bloqueiam leitura automática, cole aqui o <strong className="text-white">texto do anúncio</strong> ou o <strong className="text-white">link</strong> para auditar sinais de golpe, defeitos ocultos, financiamento e estimativa de revenda.
          </p>

          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1 md:col-span-2">
              <span className="block text-xs text-[#94A3B8]">Link do anúncio (opcional)</span>
              <input
                type="url"
                value={pasteUrl}
                onChange={(e) => setPasteUrl(e.target.value)}
                placeholder="https://www.olx.com.br/..."
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Marketplace de origem</span>
              <select
                value={pasteMarketplace}
                onChange={(e) => setPasteMarketplace(e.target.value as MarketplaceId)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white focus:border-[#10E88A] focus:outline-none"
              >
                <option value="OLX">OLX</option>
                <option value="Facebook Marketplace">Facebook Marketplace</option>
                <option value="Mercado Livre">Mercado Livre</option>
                <option value="Shopee">Shopee</option>
                <option value="AliExpress">AliExpress</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <label className="space-y-1 md:col-span-3">
              <span className="block text-xs text-[#94A3B8]">
                Texto completo do anúncio (título, preço, descrição, observações do vendedor)
              </span>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Ex.: iPhone 13 128GB por R$ 1.500, tela trincada na ponta, chama no Zap e manda sinal no Pix para segurar..."
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] p-3 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Preço anunciado (R$, opcional)</span>
              <input
                type="number"
                min={0}
                value={pastePriceManual}
                onChange={(e) => setPastePriceManual(e.target.value)}
                placeholder="Ex.: 1800"
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
              />
            </label>
          </div>

          {pasteError && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {pasteError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleAnalyzePasted(false)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#10E88A]/50 bg-[#10E88A]/14 px-4 py-2 text-xs font-semibold text-[#10E88A] transition-colors hover:bg-[#10E88A]/25 whitespace-nowrap shrink-0"
            >
              <ShieldAlert className="h-4 w-4" />
              Auditoria instantânea (regras)
            </button>

            <button
              type="button"
              disabled={pasteLoading}
              onClick={() => handleAnalyzePasted(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#06090F] transition-colors hover:bg-[#F3C969] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {pasteLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Análise profunda com IA
            </button>

            {(localAudit || pasteAiResult) && (
              <button
                type="button"
                onClick={handleSendPastedToRadar}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[#10E88A] hover:text-[#10E88A] whitespace-nowrap shrink-0"
              >
                <PlusCircle className="h-4 w-4" />
                Incluir no Radar e comparar
              </button>
            )}
          </div>

          {/* Instant local audit output */}
          {localAudit && (
            <div className="grid gap-4 rounded-xl border border-white/10 bg-[#0B121D] p-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#F3C969]">
                  Detector de Golpe · Risco {localAudit.scam.level}
                </p>
                <ul className="space-y-1 text-xs text-[#CBD5E1]">
                  {localAudit.scam.reasons.map((r) => (
                    <li key={r}>• {r}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#10E88A]">
                  Defeitos, reparos e financiamento
                </p>
                {localAudit.defects.defects.length === 0 &&
                localAudit.defects.financingFlags.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">
                    Nenhum defeito ou termo de financiamento detectado no texto colado.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs text-[#CBD5E1]">
                    {localAudit.defects.defects.map((d) => (
                      <li key={d} className="text-amber-300">
                        • {d}
                      </li>
                    ))}
                    {localAudit.defects.financingFlags.map((f) => (
                      <li key={f} className="text-orange-300">
                        • {f}
                      </li>
                    ))}
                    {localAudit.defects.estimatedRepairCost > 0 && (
                      <li className="font-mono text-[#F3C969]">
                        Custo de reparo estimado: {formatBRL(localAudit.defects.estimatedRepairCost)}
                      </li>
                    )}
                    {localAudit.defects.detectedInstallmentTotal && (
                      <li className="font-mono text-orange-300">
                        Total efetivo estimado (entrada + parcelas):{" "}
                        {formatBRL(localAudit.defects.detectedInstallmentTotal)}
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Deep AI analysis output */}
          {pasteAiResult && (
            <div className="space-y-3 rounded-xl border border-[#D4AF37]/35 bg-[#0B121D] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-sm font-semibold text-white">
                  {pasteAiResult.tituloIdentificado || "Parecer da IA sobre o anúncio"}
                </p>
                <span className="font-semibold text-[#F3C969]">
                  Risco IA: {pasteAiResult.nivelRisco}
                </span>
              </div>
              {pasteAiResult.leituraUrlStatus === "bloqueada_ou_indisponivel" && (
                <p className="inline-flex items-center gap-1.5 text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  O marketplace bloqueou a leitura direta do link. Cole o texto completo acima para avaliação mais precisa.
                </p>
              )}
              {pasteAiResult.vereditoHonesto && (
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  {pasteAiResult.vereditoHonesto}
                </p>
              )}
              <div className="grid gap-3 pt-1 sm:grid-cols-3">
                <div>
                  <span className="text-[#94A3B8]">Mercado estimado:</span>
                  <p className="font-mono text-sm font-semibold text-white">
                    {pasteAiResult.precoMercadoEstimado
                      ? formatBRL(pasteAiResult.precoMercadoEstimado)
                      : "Não informado"}
                  </p>
                </div>
                <div>
                  <span className="text-[#94A3B8]">Revenda estimada:</span>
                  <p className="font-mono text-sm font-semibold text-[#10E88A]">
                    {pasteAiResult.precoRevendaEstimado
                      ? formatBRL(pasteAiResult.precoRevendaEstimado)
                      : "Não informada"}
                  </p>
                </div>
                <div>
                  <span className="text-[#94A3B8]">Reparo estimado:</span>
                  <p className="font-mono text-sm font-semibold text-[#F3C969]">
                    {formatBRL(pasteAiResult.custoReparoEstimado || 0)}
                  </p>
                </div>
              </div>
              {pasteAiResult.perguntasParaVendedor &&
                pasteAiResult.perguntasParaVendedor.length > 0 && (
                  <div className="border-t border-white/10 pt-2.5">
                    <p className="font-semibold text-white">
                      Perguntas recomendadas ao vendedor antes de pagar:
                    </p>
                    <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                      {pasteAiResult.perguntasParaVendedor.map((q) => (
                        <li key={q}>• {q}</li>
                      ))}
                    </ul>
                  </div>
                )}
              {pasteSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-2.5 text-[11px] text-[#94A3B8]">
                  <span>Fontes consultadas:</span>
                  {pasteSources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#10E88A] hover:underline"
                    >
                      {src.title.slice(0, 38)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: BUSCA LIVRE COM IA */}
      {activeSubTab === "busca_ia" && (
        <div className="mt-5 space-y-4">
          <form onSubmit={handleRunFreeAiSearch} className="flex flex-col gap-2.5 sm:flex-row">
            <label className="sr-only" htmlFor="ai-free-search-input">
              Busca livre com inteligência artificial
            </label>
            <input
              id="ai-free-search-input"
              type="text"
              value={freeQuery}
              onChange={(e) => setFreeQuery(e.target.value)}
              placeholder="Ex.: iPhone 13 bom pra revender até R$ 2.000 perto de mim"
              className="flex-1 rounded-lg border border-white/12 bg-[#0D1420] px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={freeLoading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#10E88A] px-4 py-2.5 text-xs font-semibold text-[#04110B] transition-colors hover:bg-[#34F5A0] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {freeLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Pesquisar com IA
            </button>
          </form>

          {freeError && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {freeError}
            </p>
          )}

          {freeResult && (
            <div className="space-y-3 rounded-xl border border-[#10E88A]/25 bg-[#0B121D] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-base font-semibold text-white">
                    {freeResult.produtoNormalizado}
                  </p>
                  <p className="text-[#94A3B8]">
                    {freeResult.categoriaSugerida} · {freeResult.cidadeInterpretada || city} · Estimativa de mercado
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onApplyAiSearchToRadar({
                      query: freeResult.produtoNormalizado || freeQuery,
                      category: freeResult.categoriaSugerida,
                      city: freeResult.cidadeInterpretada || city,
                      budget: freeResult.tetoCompraSugerido || budget,
                    })
                  }
                  className="rounded-lg border border-[#10E88A]/60 bg-[#10E88A]/12 px-3 py-1.5 text-xs font-semibold text-[#10E88A] hover:bg-[#10E88A]/20 whitespace-nowrap shrink-0"
                >
                  Aplicar no Radar
                </button>
              </div>

              {freeResult.resumoEstrategico && (
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  {freeResult.resumoEstrategico}
                </p>
              )}

              <div className="grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-3">
                <div>
                  <span className="text-[#94A3B8]">Teto sugerido de compra (est.)</span>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#10E88A]">
                    {formatBRL(freeResult.tetoCompraSugerido || 0)}
                  </p>
                </div>
                <div>
                  <span className="text-[#94A3B8]">Faixa de mercado (est.)</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-white">
                    {formatBRL(freeResult.faixaMercadoEstimada?.minimo || 0)} –{" "}
                    {formatBRL(freeResult.faixaMercadoEstimada?.maximo || 0)}
                  </p>
                </div>
                <div>
                  <span className="text-[#94A3B8]">Revenda estimada</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#F3C969]">
                    {formatBRL(freeResult.faixaRevendaEstimada?.conservadora || 0)} –{" "}
                    {formatBRL(freeResult.faixaRevendaEstimada?.otimista || 0)}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 border-t border-white/10 pt-3 md:grid-cols-2">
                {freeResult.alertasDeGolpe && freeResult.alertasDeGolpe.length > 0 && (
                  <div>
                    <p className="font-semibold text-red-400">Golpes comuns neste item</p>
                    <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                      {freeResult.alertasDeGolpe.map((g) => (
                        <li key={g}>• {g}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {freeResult.checklistInspecao && freeResult.checklistInspecao.length > 0 && (
                  <div>
                    <p className="font-semibold text-[#10E88A]">Checklist antes de pagar</p>
                    <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                      {freeResult.checklistInspecao.map((c) => (
                        <li key={c}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {freeSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-2.5 text-[11px] text-[#94A3B8]">
                  <span>Fontes web consultadas:</span>
                  {freeSources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#10E88A] hover:underline"
                    >
                      {src.title.slice(0, 36)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-[#94A3B8]">
                {freeResult.avisoHonestidade ||
                  "Valores baseados em estimativas e pesquisa web pública. O Radar de compras e revendas PVSR não garante lucro nem disponibilidade imediata."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: IDEIAS COM IA POR ORÇAMENTO E CIDADE */}
      {activeSubTab === "ideias_ia" && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B121D] p-4">
            <div className="text-sm text-[#CBD5E1]">
              Gerar ideias práticas para seu caixa de{" "}
              <strong className="font-mono text-[#10E88A]">{formatBRL(budget)}</strong> em{" "}
              <strong className="text-[#F3C969]">{city}</strong> (foco:{" "}
              <strong className="text-white">{selectedCategory}</strong>).
            </div>
            <button
              type="button"
              disabled={ideasLoading}
              onClick={handleGenerateIdeas}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#06090F] transition-colors hover:bg-[#F3C969] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {ideasLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lightbulb className="h-4 w-4" />
              )}
              Gerar ideias de revenda com IA
            </button>
          </div>

          {ideasError && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {ideasError}
            </p>
          )}

          {ideasResult?.ideias && ideasResult.ideias.length > 0 && (
            <div className="space-y-3">
              {ideasResult.resumo && (
                <p className="text-sm text-[#CBD5E1]">{ideasResult.resumo}</p>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                {ideasResult.ideias.map((idea) => (
                  <div
                    key={idea.produto}
                    className="rounded-xl border border-white/10 bg-[#0B121D] p-4 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-sm font-semibold text-white">
                        {idea.produto}
                      </p>
                      <span className="font-medium text-[#10E88A]">
                        Liquidez {idea.liquidezEstimada}
                      </span>
                    </div>
                    <p className="mt-1 text-[#94A3B8]">
                      {idea.categoria} · Onde buscar: {idea.ondeProcurar.join(", ")}
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-white/8 pt-2.5 font-mono tabular-nums">
                      <div>
                        <span className="text-[11px] text-[#94A3B8]">Compra est.</span>
                        <p className="text-white">
                          {formatBRL(idea.compraEstimadaMin)}–{formatBRL(idea.compraEstimadaMax)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#94A3B8]">Revenda est.</span>
                        <p className="text-[#F3C969]">
                          {formatBRL(idea.revendaEstimadaMin)}–{formatBRL(idea.revendaEstimadaMax)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 text-[#CBD5E1]">
                      <strong className="text-white">Checar:</strong> {idea.oqueChecar}
                    </p>
                    <p className="mt-1 text-amber-300">
                      <strong>Risco:</strong> {idea.principalRisco}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onApplyAiSearchToRadar({
                          query: idea.produto,
                          category: idea.categoria,
                          city,
                          budget: idea.compraEstimadaMax,
                        })
                      }
                      className="mt-3 text-xs font-semibold text-[#10E88A] hover:underline"
                    >
                      Carregar este item no Radar →
                    </button>
                  </div>
                ))}
              </div>
              {ideasSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
                  <span>Fontes web:</span>
                  {ideasSources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#10E88A] hover:underline"
                    >
                      {src.title.slice(0, 36)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-[#94A3B8]">
                {ideasResult.avisoHonestidade ||
                  "Todas as faixas são estimativas educacionais de mercado e não representam garantia de lucro."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: TABELA FIPE AO VIVO */}
      {activeSubTab === "fipe" && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-[#A8B3C4]">
              Consulta oficial em tempo real à <strong className="text-white">Tabela FIPE</strong> para comparar veículos anunciados com a referência nacional.
            </p>
            <div className="flex gap-1.5">
              {(["carros", "motos", "caminhoes"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFipeType(t)}
                  className={`rounded-lg border px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    fipeType === t
                      ? "border-[#10E88A]/60 bg-[#10E88A]/14 text-[#10E88A]"
                      : "border-white/10 bg-[#0D1420] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Marca</span>
              <select
                value={selectedBrand}
                onChange={(e) => handleFipeBrandChange(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white focus:border-[#10E88A] focus:outline-none"
              >
                <option value="">Selecione a marca</option>
                {fipeBrands.map((b) => (
                  <option key={b.codigo} value={b.codigo}>
                    {b.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Modelo</span>
              <select
                value={selectedModel}
                disabled={!selectedBrand || fipeModels.length === 0}
                onChange={(e) => handleFipeModelChange(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white disabled:opacity-50 focus:border-[#10E88A] focus:outline-none"
              >
                <option value="">Selecione o modelo</option>
                {fipeModels.map((m) => (
                  <option key={m.codigo} value={m.codigo}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Ano / Combustível</span>
              <select
                value={selectedYear}
                disabled={!selectedModel || fipeYears.length === 0}
                onChange={(e) => handleFipeYearChange(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white disabled:opacity-50 focus:border-[#10E88A] focus:outline-none"
              >
                <option value="">Selecione o ano</option>
                {fipeYears.map((y) => (
                  <option key={y.codigo} value={y.codigo}>
                    {y.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Preço do anúncio (R$)</span>
              <input
                type="number"
                min={0}
                value={fipeAdPrice}
                onChange={(e) => setFipeAdPrice(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
              />
            </label>
          </div>

          {fipeLoading && (
            <p className="inline-flex items-center gap-2 text-xs text-[#10E88A]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Consultando Tabela FIPE oficial...
            </p>
          )}
          {fipeError && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {fipeError}
            </p>
          )}

          {fipeValue && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D4AF37]/40 bg-[#0B121D] p-4">
              <div>
                <p className="text-xs text-[#10E88A]">
                  Fonte real · Tabela FIPE · {fipeValue.MesReferencia} · Código {fipeValue.CodigoFipe}
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold text-white">
                  {fipeValue.Marca} {fipeValue.Modelo} ({fipeValue.AnoModelo} · {fipeValue.Combustivel})
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-2xl font-bold tabular-nums text-[#F3C969]">
                  {fipeValue.Valor}
                </p>
                {fipeDiffPct !== null && (
                  <p
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      fipeDiffPct >= 10
                        ? "text-[#10E88A]"
                        : fipeDiffPct < 0
                          ? "text-amber-300"
                          : "text-[#CBD5E1]"
                    }`}
                  >
                    {fipeDiffPct > 0
                      ? `Anúncio ${fipeDiffPct}% abaixo da FIPE`
                      : fipeDiffPct < 0
                        ? `Anúncio ${Math.abs(fipeDiffPct)}% acima da FIPE`
                        : "Anúncio exatamente na Tabela FIPE"}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
