import React, { useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ExternalLink,
  Heart,
  PackagePlus,
  Scale,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  TrendingDown,
  Wrench,
} from "lucide-react";
import type { EnrichedListing, RiskLevel } from "../types/radar";
import { buildMarketplaceSearchUrls, formatBRL } from "../utils/radarEngine";

interface ListingCardProps {
  listing: EnrichedListing;
  isLocked: boolean;
  isFavorite: boolean;
  isCompared: boolean;
  fitsBudget: boolean;
  onLockTarget: (listing: EnrichedListing) => void;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onOpenCalculator: (listing: EnrichedListing) => void;
  onAddToInventory: (listing: EnrichedListing) => void;
  onStartAssistedBuy: (listing: EnrichedListing) => void;
  onDeleteRealListing?: (id: string) => void;
}

function RiskLabel({ level }: { level: RiskLevel }) {
  if (level === "Crítico") {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-red-400">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        Risco Crítico de Golpe
      </span>
    );
  }
  if (level === "Alto") {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-orange-400">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        Risco Alto
      </span>
    );
  }
  if (level === "Moderado") {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-[#F3C969]">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        Risco Moderado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 font-medium text-[#10E88A]">
      <ShieldCheck className="h-4 w-4 shrink-0" />
      Risco Baixo
    </span>
  );
}

export const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  isLocked,
  isFavorite,
  isCompared,
  fitsBudget,
  onLockTarget,
  onToggleFavorite,
  onToggleCompare,
  onOpenCalculator,
  onAddToInventory,
  onStartAssistedBuy,
  onDeleteRealListing,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const searchUrls = buildMarketplaceSearchUrls(listing.title, listing.city, listing.price);
  const realSearchUrl =
    listing.originalUrl || listing.externalSearchUrl || searchUrls[listing.marketplace];
  const isHighRisk = listing.scam.level === "Crítico" || listing.scam.level === "Alto";

  return (
    <article
      className={`rounded-xl border bg-[#0A1019] p-4 transition-colors sm:p-5 ${
        isLocked
          ? "border-[#10E88A]/70 shadow-[0_0_24px_rgba(16,232,138,0.12)]"
          : isHighRisk
            ? "border-red-500/35"
            : "border-white/10 hover:border-[#D4AF37]/40"
      }`}
    >
      {/* Top quiet unboxed metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-[#F3C969]">{listing.marketplace}</span>
          <span aria-hidden="true">·</span>
          <span>{listing.city}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{listing.distanceKm} km</span>
          <span aria-hidden="true">·</span>
          <span className={listing.isExample ? "text-[#CBD5E1]" : "text-[#10E88A]"}>
            {listing.isExample ? "Dado de exemplo" : listing.sourceLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onToggleFavorite(listing.id)}
          aria-label={
            isFavorite
              ? `Remover ${listing.title} dos favoritos`
              : `Salvar ${listing.title} nos favoritos`
          }
          aria-pressed={isFavorite}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            isFavorite
              ? "text-[#F3C969] hover:text-white"
              : "text-[#94A3B8] hover:text-white"
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${isFavorite ? "fill-[#F3C969] text-[#F3C969]" : ""}`} />
          {isFavorite ? "Favorito" : "Favoritar"}
        </button>
      </div>

      {/* Main row: Optional real photo + Title + Price */}
      <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {listing.photoUrl && !imgFailed && (
            <img
              src={listing.photoUrl}
              alt={listing.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-16 w-16 shrink-0 rounded-lg border border-white/10 bg-[#0D1420] object-cover sm:h-20 sm:w-20"
            />
          )}
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onLockTarget(listing)}
              className="text-left font-display text-base font-semibold leading-snug text-white transition-colors hover:text-[#10E88A] sm:text-lg"
            >
              {listing.title}
            </button>
            <p className="mt-1 text-sm leading-relaxed text-[#A8B3C4]">
              {listing.description}
            </p>
          </div>
        </div>

        <div className="shrink-0 sm:text-right">
          <p className="font-mono text-2xl font-bold tabular-nums text-white">
            {formatBRL(listing.price)}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs sm:justify-end">
            {listing.discountVsMedianPct > 0 ? (
              <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[#10E88A]">
                <TrendingDown className="h-3.5 w-3.5" />
                -{listing.discountVsMedianPct}% abaixo do comum
              </span>
            ) : listing.discountVsMedianPct < 0 ? (
              <span className="font-mono tabular-nums text-[#94A3B8]">
                +{Math.abs(listing.discountVsMedianPct)}% acima da mediana
              </span>
            ) : (
              <span className="font-mono text-[#94A3B8]">Na mediana do mercado</span>
            )}
          </div>
          {fitsBudget && (
            <p className="mt-0.5 text-[11px] text-[#10E88A]/90">Cabe no caixa disponível</p>
          )}
        </div>
      </div>

      {/* FIPE Reference (when vehicle) */}
      {listing.fipeReference && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2.5 text-xs">
          <span className="text-[#CBD5E1]">
            Tabela FIPE ({listing.fipeReference.code}):{" "}
            <strong className="font-mono tabular-nums text-[#F3C969]">
              {formatBRL(listing.fipeReference.value)}
            </strong>{" "}
            <span className="text-[#94A3B8]">({listing.fipeReference.month})</span>
          </span>
          <span className="font-mono tabular-nums text-[#10E88A]">
            {listing.price < listing.fipeReference.value
              ? `${Math.round(((listing.fipeReference.value - listing.price) / listing.fipeReference.value) * 100)}% abaixo da FIPE`
              : "Acima da FIPE"}
          </span>
        </div>
      )}

      {/* Scam Risk + Defects / Financing + Resale Estimate Grid */}
      <div className="mt-3.5 grid gap-3 border-t border-white/8 pt-3.5 text-xs md:grid-cols-3">
        {/* Scam Analysis */}
        <div className="space-y-1">
          <RiskLabel level={listing.scam.level} />
          <ul className="space-y-1 text-[#A8B3C4]">
            {listing.scam.reasons.slice(0, 2).map((reason) => (
              <li key={reason} className="leading-snug">
                • {reason}
              </li>
            ))}
          </ul>
        </div>

        {/* Defects & Financing */}
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#E2E8F0]">
            <Wrench className="h-3.5 w-3.5 text-[#D4AF37]" />
            Defeitos e financiamento
          </span>
          {listing.defectsAndFinancing.defects.length === 0 &&
          listing.defectsAndFinancing.financingFlags.length === 0 ? (
            <p className="inline-flex items-center gap-1 text-[#94A3B8]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#10E88A]" />
              Sem sinais críticos no texto
            </p>
          ) : (
            <ul className="space-y-1 text-[#CBD5E1]">
              {listing.defectsAndFinancing.defects.map((defect) => (
                <li key={defect} className="leading-snug text-amber-300">
                  • {defect}
                </li>
              ))}
              {listing.defectsAndFinancing.financingFlags.map((flag) => (
                <li key={flag} className="leading-snug text-orange-300">
                  • {flag}
                </li>
              ))}
              {listing.defectsAndFinancing.estimatedRepairCost > 0 && (
                <li className="font-mono tabular-nums text-[#94A3B8]">
                  Reparo estimado: {formatBRL(listing.defectsAndFinancing.estimatedRepairCost)}
                </li>
              )}
              {listing.defectsAndFinancing.detectedInstallmentTotal && (
                <li className="font-mono font-semibold tabular-nums text-orange-300">
                  Total estimado c/ parcelas:{" "}
                  {formatBRL(listing.defectsAndFinancing.detectedInstallmentTotal)}
                </li>
              )}
            </ul>
          )}
        </div>

        {/* Estimated Resale & Profit */}
        <div className="space-y-1">
          <span className="font-medium text-[#E2E8F0]">
            Revenda estimada (sem garantia)
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[#94A3B8]">Lucro líquido est.:</span>
            <span
              className={`font-mono text-sm font-bold tabular-nums ${
                listing.estimatedResale.netProfit > 0 ? "text-[#10E88A]" : "text-red-400"
              }`}
            >
              {formatBRL(listing.estimatedResale.netProfit)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 text-[#94A3B8]">
            <span>Custo total / ROI est.:</span>
            <span className="font-mono tabular-nums text-[#CBD5E1]">
              {formatBRL(listing.estimatedResale.totalCost)} · {listing.estimatedResale.roiPct}%
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 text-[#94A3B8]">
            <span>Revenda sugerida:</span>
            <span className="font-mono tabular-nums text-[#F3C969]">
              {formatBRL(listing.estimatedResale.suggestedTargetPrice)}
            </span>
          </div>
        </div>
      </div>

      {/* Action bar */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
        {!listing.isExample && (
          <button
            type="button"
            onClick={() => onStartAssistedBuy(listing)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#10E88A] px-3.5 py-1.5 text-xs font-semibold text-[#04110B] shadow-[0_0_16px_rgba(16,232,138,0.22)] transition-colors hover:bg-[#34F5A0] whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Comprar
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleCompare(listing.id)}
          aria-pressed={isCompared}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            isCompared
              ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#F3C969]"
              : "border-white/12 bg-[#0F1724] text-[#CBD5E1] hover:border-[#D4AF37]/45 hover:text-white"
          }`}
        >
          <Scale className="h-3.5 w-3.5" />
          {isCompared ? "Na comparação" : "Comparar"}
        </button>

        <button
          type="button"
          onClick={() => onOpenCalculator(listing)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0F1724] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#10E88A]/50 hover:text-[#10E88A] whitespace-nowrap shrink-0"
        >
          <Calculator className="h-3.5 w-3.5" />
          Calcular margem
        </button>

        <button
          type="button"
          onClick={() => onAddToInventory(listing)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#10E88A]/35 bg-[#10E88A]/10 px-3 py-1.5 text-xs font-semibold text-[#10E88A] transition-colors hover:bg-[#10E88A]/20 whitespace-nowrap shrink-0"
        >
          <PackagePlus className="h-3.5 w-3.5" />
          Registrar compra
        </button>

        {!listing.isExample && onDeleteRealListing && (
          <button
            type="button"
            onClick={() => onDeleteRealListing(listing.id)}
            aria-label={`Remover ${listing.title} da lista real`}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#94A3B8] hover:border-red-500/40 hover:text-red-400 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}

        <a
          href={realSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-[#D4AF37]/45 hover:text-[#F3C969] whitespace-nowrap shrink-0"
        >
          {listing.originalUrl
            ? `Ver anúncio original (${listing.marketplace})`
            : `Abrir busca real no ${listing.marketplace}`}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </article>
  );
};
