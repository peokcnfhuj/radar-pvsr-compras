import React, { useState } from "react";
import {
  AlertTriangle,
  Award,
  Calculator,
  Car,
  CheckCircle2,
  Coffee,
  ExternalLink,
  Gamepad2,
  Heart,
  HelpCircle,
  ImageOff,
  Laptop,
  Loader2,
  MapPin,
  PackagePlus,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sofa,
  Sparkles,
  Trash2,
  TrendingDown,
  Wrench,
} from "lucide-react";
import type {
  CategoryId,
  EnrichedListing,
  MarketplaceId,
  ProductReferenceInfo,
  RiskLevel,
} from "../types/radar";
import { buildMarketplaceSearchUrls, formatBRL } from "../utils/radarEngine";
import { getExampleIllustrationUrl } from "../utils/exampleVisuals";

export interface ListingAiQaAnswer {
  question: string;
  respostaCurta?: string;
  usandoDadosConfirmados?: string[];
  ideiasGerais?: string[];
  faltaConfirmar?: string[];
}

interface ListingCardProps {
  listing: EnrichedListing;
  pinNumber?: number;
  isCheapest?: boolean;
  isBestCondition?: boolean;
  referenceInfo?: ProductReferenceInfo | null;
  isLocked: boolean;
  isFavorite: boolean;
  isCompared: boolean;
  fitsBudget: boolean;
  aiQaAnswer?: ListingAiQaAnswer | null;
  aiQaLoading?: boolean;
  onAskAiAboutListing: (listing: EnrichedListing, question: string) => void;
  onLockTarget: (listing: EnrichedListing) => void;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onOpenCalculator: (listing: EnrichedListing) => void;
  onAddToInventory: (listing: EnrichedListing) => void;
  onStartAssistedBuy: (listing: EnrichedListing) => void;
  onDeleteRealListing?: (id: string) => void;
}

const MARKETPLACE_SEAL_STYLES: Record<MarketplaceId, { short: string; badgeClass: string }> = {
  "Mercado Livre": {
    short: "Mercado Livre",
    badgeClass: "border-amber-400/70 bg-[#05080F]/92 text-amber-300",
  },
  OLX: {
    short: "OLX",
    badgeClass: "border-purple-400/70 bg-[#05080F]/92 text-purple-200",
  },
  "Facebook Marketplace": {
    short: "Facebook",
    badgeClass: "border-sky-400/70 bg-[#05080F]/92 text-sky-200",
  },
  Shopee: {
    short: "Shopee",
    badgeClass: "border-orange-400/70 bg-[#05080F]/92 text-orange-200",
  },
  AliExpress: {
    short: "AliExpress",
    badgeClass: "border-rose-400/70 bg-[#05080F]/92 text-rose-200",
  },
  "Lojas BR": {
    short: "Lojas BR",
    badgeClass: "border-[#10E88A]/70 bg-[#05080F]/92 text-[#10E88A]",
  },
};

function CategoryFallbackIcon({ category }: { category: CategoryId }) {
  const cls = "h-10 w-10 text-[#64748B]";
  switch (category) {
    case "Celulares":
      return <Smartphone className={cls} />;
    case "Veículos":
      return <Car className={cls} />;
    case "Eletrônicos":
      return <Laptop className={cls} />;
    case "Games":
      return <Gamepad2 className={cls} />;
    case "Móveis":
      return <Sofa className={cls} />;
    case "Moda":
      return <Shirt className={cls} />;
    case "Ferramentas":
      return <Wrench className={cls} />;
    default:
      return <Coffee className={cls} />;
  }
}

function RiskLabel({ level }: { level: RiskLevel }) {
  if (level === "Crítico") {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-red-400">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        Golpe Crítico
      </span>
    );
  }
  if (level === "Alto") {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-orange-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        Risco Alto
      </span>
    );
  }
  if (level === "Moderado") {
    return (
      <span className="inline-flex items-center gap-1 font-medium text-[#F3C969]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        Risco Moderado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-medium text-[#10E88A]">
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
      Risco Baixo
    </span>
  );
}

export const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  pinNumber,
  isCheapest = false,
  isBestCondition = false,
  referenceInfo = null,
  isLocked,
  isFavorite,
  isCompared,
  fitsBudget,
  aiQaAnswer,
  aiQaLoading,
  onAskAiAboutListing,
  onLockTarget,
  onToggleFavorite,
  onToggleCompare,
  onOpenCalculator,
  onAddToInventory,
  onStartAssistedBuy,
  onDeleteRealListing,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [questionText, setQuestionText] = useState("");

  const searchUrls = buildMarketplaceSearchUrls(listing.title, listing.city, listing.price);
  const realSearchUrl =
    listing.originalUrl || listing.externalSearchUrl || searchUrls[listing.marketplace];
  const isHighRisk = listing.scam.level === "Crítico" || listing.scam.level === "Alto";
  const seal = MARKETPLACE_SEAL_STYLES[listing.marketplace];

  // Strict photo honesty:
  // - Real listings ONLY display genuine ad photos (never invented/generic photos).
  // - Example listings display clearly labeled studio illustrations.
  const hasRealPhoto = Boolean(listing.photoUrl && !imgFailed);
  const exampleIllustrationSrc =
    listing.isExample && !hasRealPhoto
      ? getExampleIllustrationUrl({
          category: listing.category,
          title: listing.title,
        })
      : null;

  function submitCardQuestion(q: string) {
    const clean = q.trim();
    if (!clean) return;
    setIsAiDrawerOpen(true);
    setQuestionText(clean);
    onAskAiAboutListing(listing, clean);
  }

  return (
    <article
      id={`listing-card-${listing.id}`}
      data-listing-pin={pinNumber ?? undefined}
      data-cheapest={isCheapest ? "true" : "false"}
      data-price={listing.price}
      className={`pvsr-card-enter flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-[#0A1019] transition-all ${
        isCheapest
          ? "border-[#10E88A]/80 ring-1 ring-[#10E88A]/35 shadow-[0_0_28px_rgba(16,232,138,0.16)]"
          : isLocked
            ? "border-[#F3C969]/80 ring-1 ring-[#D4AF37]/40 shadow-[0_0_24px_rgba(212,175,55,0.14)]"
            : isHighRisk
              ? "border-red-500/45"
              : "border-white/10 hover:border-[#D4AF37]/45"
      }`}
    >
      {/* TOP: Large Fixed-Aspect-Ratio Product Photo Stage (zero distortion, strict honesty) */}
      <div
        className={`relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b border-white/8 ${
          hasRealPhoto && listing.photoUrl?.startsWith("/api/radar/image-proxy")
            ? "bg-white"
            : "bg-[#060B12]"
        }`}
      >
        {hasRealPhoto ? (
          <img
            src={listing.photoUrl}
            alt={listing.title}
            loading={
              isCheapest || isBestCondition || (pinNumber !== undefined && pinNumber <= 6)
                ? "eager"
                : "lazy"
            }
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`h-full w-full transition-transform duration-300 hover:scale-[1.03] ${
              listing.photoUrl?.startsWith("/api/radar/image-proxy")
                ? "object-contain p-2.5"
                : "object-cover object-center"
            }`}
          />
        ) : exampleIllustrationSrc ? (
          <img
            src={exampleIllustrationSrc}
            alt={`Ilustração de exemplo para ${listing.title}`}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-[#0C1420]">
              <CategoryFallbackIcon category={listing.category} />
            </div>
            <div className="space-y-0.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                <ImageOff className="h-3.5 w-3.5 text-[#94A3B8]" />
                Sem foto do anúncio
              </p>
              <p className="text-[11px] text-[#64748B]">
                Foto real indisponível · nunca inventamos imagem
              </p>
            </div>
          </div>
        )}

        {/* Top-Left Overlay: MENOR PREÇO + Melhor Condição + Pin Number */}
        <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
          {isCheapest && (
            <span
              data-testid="badge-menor-preco"
              className="inline-flex items-center gap-1 rounded-md bg-[#10E88A] px-2.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-wide text-[#04110B] shadow-[0_2px_14px_rgba(16,232,138,0.45)]"
            >
              <Award className="h-3.5 w-3.5" />
              MENOR PREÇO
            </span>
          )}
          {isBestCondition && (
            <span
              data-testid="badge-melhor-condicao"
              className="inline-flex items-center gap-1 rounded-md bg-[#F3C969] px-2 py-1 font-display text-[10px] font-extrabold uppercase tracking-wide text-[#140E02] shadow-[0_2px_12px_rgba(243,201,105,0.4)]"
            >
              <Sparkles className="h-3 w-3" />
              MELHOR CONDIÇÃO
            </span>
          )}
          {typeof pinNumber === "number" && (
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-[#D4AF37]/65 bg-[#05080F]/92 px-1.5 font-mono text-xs font-bold text-[#F3C969]">
              #{pinNumber}
            </span>
          )}
        </div>

        {/* Top-Right Overlay: Favorite Button */}
        <button
          type="button"
          onClick={() => onToggleFavorite(listing.id)}
          aria-label={
            isFavorite
              ? `Remover ${listing.title} dos favoritos`
              : `Salvar ${listing.title} nos favoritos`
          }
          aria-pressed={isFavorite}
          className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#05080F]/85 text-[#CBD5E1] transition-colors hover:border-[#F3C969] hover:text-[#F3C969]"
        >
          <Heart className={`h-4 w-4 ${isFavorite ? "fill-[#F3C969] text-[#F3C969]" : ""}`} />
        </button>

        {/* Bottom Overlay: Unified flex row preventing badge overlap on narrow mobile screens */}
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold backdrop-blur-[2px] ${seal.badgeClass}`}
            >
              {listing.merchantName && listing.marketplace === "Lojas BR"
                ? listing.merchantName
                : seal.short}
            </span>
            {listing.detectedCondition && (
              <span className="rounded-md border border-white/15 bg-[#05080F]/88 px-2 py-0.5 text-[11px] font-medium text-[#E2E8F0]">
                {listing.detectedCondition}
              </span>
            )}
          </div>
          {exampleIllustrationSrc && (
            <span className="whitespace-nowrap rounded-md border border-[#D4AF37]/50 bg-[#05080F]/92 px-2 py-0.5 text-[10px] font-semibold text-[#F3C969]">
              Foto ilustrativa · Exemplo
            </span>
          )}
        </div>
      </div>

      {/* BODY: Title + GIANT PRICE + Discount + City + Risk/Profit Summary + Actions */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Title */}
        <button
          type="button"
          onClick={() => onLockTarget(listing)}
          className="line-clamp-2 text-left font-display text-base font-bold leading-snug text-white transition-colors hover:text-[#10E88A] sm:text-[17px]"
        >
          {listing.title}
        </button>

        {/* GIANT PROMINENT PRICE right below photo & title */}
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <p
            data-testid="card-price"
            className={`font-mono text-3xl font-extrabold leading-none tracking-tight tabular-nums sm:text-[32px] ${
              isCheapest || listing.isOpportunity ? "text-[#10E88A]" : "text-white"
            }`}
          >
            {formatBRL(listing.price)}
          </p>

          {listing.isOpportunity && (
            <span className="rounded-md border border-[#10E88A]/50 bg-[#10E88A]/14 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#10E88A]">
              Oportunidade
            </span>
          )}
        </div>

        {/* Discount vs Common Price + Budget Fit */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          {listing.discountVsMedianPct > 0 ? (
            <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[#10E88A]">
              <TrendingDown className="h-3.5 w-3.5" />
              -{listing.discountVsMedianPct}% abaixo do comum
            </span>
          ) : listing.discountVsMedianPct < 0 ? (
            <span className="font-mono tabular-nums text-[#94A3B8]">
              +{Math.abs(listing.discountVsMedianPct)}% acima do comum
            </span>
          ) : (
            <span className="font-mono text-[#94A3B8]">No preço comum</span>
          )}

          {fitsBudget && (
            <span className="text-[11px] font-medium text-[#F3C969]">· Cabe no caixa</span>
          )}
        </div>

        {/* City / Distance / Honest Source Line */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/8 pt-2.5 text-xs text-[#94A3B8]">
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
            <span className="truncate">{listing.city}</span>
            <span className="shrink-0 font-mono tabular-nums">· {listing.distanceKm} km</span>
          </span>
          <span
            className={`shrink-0 text-[11px] font-medium ${
              listing.isExample ? "text-[#F3C969]" : "text-[#10E88A]"
            }`}
          >
            {listing.isExample ? "Exemplo" : "Anúncio real"}
          </span>
        </div>

        {/* Disclosed shipping / installments / warranty / seller trust badges (ONLY when disclosed) */}
        {(listing.freeShipping ||
          (typeof listing.shippingCost === "number" && listing.shippingCost > 0) ||
          listing.installmentsText ||
          listing.warrantyOrInvoice ||
          listing.sellerReputationText) && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
            {listing.freeShipping && (
              <span className="rounded border border-[#10E88A]/35 bg-[#10E88A]/10 px-1.5 py-0.5 font-medium text-[#10E88A]">
                Frete grátis
              </span>
            )}
            {typeof listing.shippingCost === "number" && listing.shippingCost > 0 && (
              <span className="rounded border border-white/12 bg-white/5 px-1.5 py-0.5 text-[#CBD5E1]">
                Frete {formatBRL(listing.shippingCost)}
              </span>
            )}
            {listing.installmentsText && (
              <span className="rounded border border-white/12 bg-white/5 px-1.5 py-0.5 text-[#CBD5E1]">
                {listing.installmentsText}
              </span>
            )}
            {listing.warrantyOrInvoice && (
              <span className="rounded border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-1.5 py-0.5 text-[#F3C969]">
                Nota / Garantia
              </span>
            )}
            {listing.sellerReputationText && (
              <span className="rounded border border-white/12 bg-white/5 px-1.5 py-0.5 text-[#94A3B8]">
                {listing.sellerReputationText}
              </span>
            )}
          </div>
        )}

        {/* Mandatory FIPE / Retail Reference + Same-Condition Median Comparison Box */}
        {(() => {
          const refVal = listing.fipeReference?.value || referenceInfo?.referencePrice || null;
          const refLabel = listing.fipeReference
            ? "FIPE"
            : referenceInfo?.kind === "fipe"
              ? "FIPE"
              : referenceInfo?.kind === "retail_new"
                ? "Ref. novo"
                : null;
          const refDeltaPct =
            refVal && refVal > 0
              ? Math.round(((refVal - listing.totalDisclosedPrice) / refVal) * 100)
              : null;
          const peer = listing.conditionPeerStats;
          const peerDeltaPct =
            peer.median > 0
              ? Math.round(((peer.median - listing.totalDisclosedPrice) / peer.median) * 100)
              : 0;

          return (
            <div
              data-testid="card-reference-strip"
              className="mt-2.5 space-y-1 rounded-xl border border-[#D4AF37]/22 bg-[#0D1119] px-2.5 py-2 text-[11px]"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug text-[#CBD5E1]">
                <span>
                  Anúncio{" "}
                  <strong className="font-mono tabular-nums text-white">
                    {formatBRL(listing.totalDisclosedPrice)}
                  </strong>
                </span>
                <span className="text-[#475569]">·</span>
                {refVal && refLabel ? (
                  <span>
                    {refLabel}{" "}
                    <strong className="font-mono tabular-nums text-[#F3C969]">
                      {formatBRL(refVal)}
                    </strong>
                    {refDeltaPct !== null && (
                      <span
                        className={`ml-1 font-mono font-semibold tabular-nums ${
                          refDeltaPct > 0
                            ? "text-[#10E88A]"
                            : refDeltaPct < 0
                              ? "text-amber-300"
                              : "text-[#94A3B8]"
                        }`}
                      >
                        ({refDeltaPct > 0
                          ? `-${refDeltaPct}% abaixo`
                          : refDeltaPct < 0
                            ? `+${Math.abs(refDeltaPct)}% acima`
                            : "no valor"})
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[#94A3B8]">Referência não confirmada</span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#94A3B8]">
                <span>
                  Vendido do mesmo jeito ({peer.groupLabel}):{" "}
                  <strong className="font-mono tabular-nums text-[#E2E8F0]">
                    {peer.median > 0 ? formatBRL(peer.median) : "—"}
                  </strong>
                  {peer.count >= 2 && (
                    <span className="ml-1 font-mono tabular-nums text-[#64748B]">
                      ({formatBRL(peer.min)}–{formatBRL(peer.max)})
                    </span>
                  )}
                </span>
                {peer.median > 0 && peerDeltaPct !== 0 && (
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      peerDeltaPct > 0 ? "text-[#10E88A]" : "text-[#94A3B8]"
                    }`}
                  >
                    {peerDeltaPct > 0
                      ? `${peerDeltaPct}% abaixo`
                      : `${Math.abs(peerDeltaPct)}% acima`}
                  </span>
                )}
              </div>

              {(listing.fipeReference || referenceInfo) && (
                <p className="truncate text-[10px] text-[#64748B]">
                  Fonte:{" "}
                  {listing.fipeReference
                    ? `Tabela FIPE (${listing.fipeReference.month})`
                    : `${referenceInfo?.source} · ${referenceInfo?.consultedDateLabel}`}
                </p>
              )}
            </div>
          );
        })()}

        {/* Compact Scam Risk + Estimated Resale Profit Grid */}
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl border border-white/8 bg-[#070C14] p-2.5">
            <RiskLabel level={listing.scam.level} />
            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#94A3B8]">
              {listing.scam.reasons[0]}
            </p>
          </div>

          <div className="rounded-xl border border-white/8 bg-[#070C14] p-2.5">
            <span className="block text-[11px] text-[#94A3B8]">Lucro revenda est.</span>
            <p
              className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                listing.estimatedResale.netProfit > 0 ? "text-[#10E88A]" : "text-red-400"
              }`}
            >
              {formatBRL(listing.estimatedResale.netProfit)}
            </p>
            <p className="font-mono text-[10px] tabular-nums text-[#94A3B8]">
              Rev. {formatBRL(listing.estimatedResale.suggestedTargetPrice)} · ROI{" "}
              {listing.estimatedResale.roiPct}%
            </p>
          </div>
        </div>

        {/* Defects / Financing Alert Line when detected */}
        {(listing.defectsAndFinancing.defects.length > 0 ||
          listing.defectsAndFinancing.financingFlags.length > 0) && (
          <div className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/8 px-2.5 py-2 text-[11px] text-amber-200">
            <div className="flex items-start gap-1.5">
              <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <div className="min-w-0 space-y-0.5">
                {listing.defectsAndFinancing.defects.slice(0, 1).map((d) => (
                  <p key={d} className="leading-snug">
                    {d}
                    {listing.defectsAndFinancing.estimatedRepairCost > 0
                      ? ` (reparo est. ${formatBRL(listing.defectsAndFinancing.estimatedRepairCost)})`
                      : ""}
                  </p>
                ))}
                {listing.defectsAndFinancing.financingFlags.slice(0, 1).map((f) => (
                  <p key={f} className="leading-snug text-orange-300">
                    {f}
                    {listing.defectsAndFinancing.detectedInstallmentTotal
                      ? ` · Total c/ parcelas: ${formatBRL(listing.defectsAndFinancing.detectedInstallmentTotal)}`
                      : ""}
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Primary Action Buttons: Comprar + Comparar + Ideias */}
        <div className="mt-auto pt-3.5">
          <div className="grid grid-cols-3 gap-1.5">
            {!listing.isExample ? (
              <button
                type="button"
                onClick={() => onStartAssistedBuy(listing)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#10E88A] px-2.5 py-2.5 text-xs font-bold text-[#04110B] shadow-[0_0_16px_rgba(16,232,138,0.24)] transition-colors hover:bg-[#34F5A0] whitespace-nowrap"
              >
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                Comprar
              </button>
            ) : (
              <a
                href={realSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#10E88A] px-2.5 py-2.5 text-xs font-bold text-[#04110B] transition-colors hover:bg-[#34F5A0] whitespace-nowrap"
                title={`Abrir busca real no ${listing.marketplace}`}
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                Comprar
              </a>
            )}

            <button
              type="button"
              onClick={() => onToggleCompare(listing.id)}
              aria-pressed={isCompared}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                isCompared
                  ? "border-[#D4AF37] bg-[#D4AF37]/18 text-[#F3C969]"
                  : "border-white/12 bg-[#0F1724] text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white"
              }`}
            >
              <Scale className="h-3.5 w-3.5 shrink-0" />
              {isCompared ? "Comparando" : "Comparar"}
            </button>

            <button
              type="button"
              onClick={() => setIsAiDrawerOpen((v) => !v)}
              aria-expanded={isAiDrawerOpen}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                isAiDrawerOpen || aiQaAnswer
                  ? "border-[#10E88A]/65 bg-[#10E88A]/14 text-[#10E88A]"
                  : "border-[#D4AF37]/35 bg-[#0F1724] text-[#F3C969] hover:border-[#D4AF37]/75"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              Ideias
            </button>
          </div>

          {/* Secondary Utility Links: Margin, Stock, Original Ad, Remove */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2 text-[11px] text-[#94A3B8]">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenCalculator(listing)}
                className="inline-flex items-center gap-1 hover:text-[#10E88A]"
              >
                <Calculator className="h-3 w-3" />
                Margem
              </button>
              <button
                type="button"
                onClick={() => onAddToInventory(listing)}
                className="inline-flex items-center gap-1 hover:text-[#10E88A]"
              >
                <PackagePlus className="h-3 w-3" />
                Estoque
              </button>
              {!listing.isExample && onDeleteRealListing && (
                <button
                  type="button"
                  onClick={() => onDeleteRealListing(listing.id)}
                  aria-label={`Remover ${listing.title} da lista real`}
                  className="inline-flex items-center gap-1 hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>

            <a
              href={realSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#CBD5E1] hover:text-[#F3C969]"
            >
              {listing.originalUrl ? "Anúncio original" : `Buscar no ${seal.short}`}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Expandable Per-Card AI Ideas / Free Question Drawer */}
        {(isAiDrawerOpen || aiQaAnswer) && (
          <div className="mt-3 space-y-2.5 rounded-xl border border-[#10E88A]/25 bg-[#070E16] p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#10E88A]">
                <Sparkles className="h-3.5 w-3.5" />
                Ideias com IA
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                "Como revendo mais caro?",
                "O que conferir antes?",
                "Vale negociar ou evitar?",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={aiQaLoading}
                  onClick={() => submitCardQuestion(preset)}
                  className="rounded-md border border-white/10 bg-[#0D1420] px-2 py-1 text-[11px] text-[#CBD5E1] hover:border-[#10E88A]/50 hover:text-[#10E88A] disabled:opacity-50"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitCardQuestion(questionText);
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Pergunte sobre este anúncio..."
                className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#0D1420] px-2.5 py-1.5 text-xs text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={aiQaLoading}
                aria-label="Enviar pergunta para a IA"
                className="inline-flex items-center justify-center rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#06090F] hover:bg-[#F3C969] disabled:opacity-60 shrink-0"
              >
                {aiQaLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </form>

            {aiQaAnswer && (
              <div className="space-y-2 border-t border-white/8 pt-2.5">
                {aiQaAnswer.respostaCurta && (
                  <p className="text-xs leading-relaxed text-white">
                    <strong className="text-[#F3C969]">Resposta:</strong> {aiQaAnswer.respostaCurta}
                  </p>
                )}

                <div className="space-y-2">
                  <div className="rounded-lg border border-[#10E88A]/30 bg-[#061410] p-2">
                    <p className="inline-flex items-center gap-1 font-semibold text-[#10E88A]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Dado confirmado do anúncio
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-[#CBD5E1]">
                      {(aiQaAnswer.usandoDadosConfirmados?.length
                        ? aiQaAnswer.usandoDadosConfirmados
                        : ["Nenhum dado adicional divulgado além do preço e título."]
                      ).map((line) => (
                        <li key={line}>• {line}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-[#D4AF37]/30 bg-[#14110A] p-2">
                    <p className="inline-flex items-center gap-1 font-semibold text-[#F3C969]">
                      <HelpCircle className="h-3.5 w-3.5" />
                      Ideias gerais (não confirmadas)
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-[#CBD5E1]">
                      {(aiQaAnswer.ideiasGerais?.length
                        ? aiQaAnswer.ideiasGerais
                        : ["Valide presencialmente e compare anúncios similares antes de precificar."]
                      ).map((line) => (
                        <li key={line}>• {line}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {aiQaAnswer.faltaConfirmar && aiQaAnswer.faltaConfirmar.length > 0 && (
                  <p className="text-[11px] text-[#94A3B8]">
                    <strong className="text-amber-300">Falta confirmar:</strong>{" "}
                    {aiQaAnswer.faltaConfirmar.join(" · ")}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
