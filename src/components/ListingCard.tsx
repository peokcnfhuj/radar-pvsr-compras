import React, { useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ExternalLink,
  Heart,
  HelpCircle,
  Loader2,
  PackagePlus,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingDown,
  Wrench,
} from "lucide-react";
import type { EnrichedListing, RiskLevel } from "../types/radar";
import { buildMarketplaceSearchUrls, formatBRL } from "../utils/radarEngine";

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
  pinNumber,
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
      className={`scroll-mt-24 rounded-xl border bg-[#0A1019] p-4 transition-colors sm:p-5 ${
        isLocked
          ? "border-[#10E88A]/80 ring-1 ring-[#10E88A]/35 shadow-[0_0_26px_rgba(16,232,138,0.16)]"
          : isHighRisk
            ? "border-red-500/35"
            : "border-white/10 hover:border-[#D4AF37]/40"
      }`}
    >
      {/* Top quiet unboxed metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
        <div className="flex flex-wrap items-center gap-1.5">
          {typeof pinNumber === "number" && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-[#D4AF37]/60 bg-[#071914] px-1.5 font-mono text-[11px] font-bold text-[#10E88A]">
              #{pinNumber}
            </span>
          )}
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
          <span className="flex items-center gap-1.5 font-medium text-[#E2E8F0]">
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

        <button
          type="button"
          onClick={() => setIsAiDrawerOpen((v) => !v)}
          aria-expanded={isAiDrawerOpen}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            isAiDrawerOpen || aiQaAnswer
              ? "border-[#10E88A]/60 bg-[#10E88A]/14 text-[#10E88A]"
              : "border-[#D4AF37]/35 bg-[#0F1724] text-[#F3C969] hover:border-[#D4AF37]/70"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Ideias com IA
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

      {/* Expandable Per-Card AI Ideas / Free Question Drawer */}
      {(isAiDrawerOpen || aiQaAnswer) && (
        <div className="mt-3.5 space-y-3 rounded-xl border border-[#10E88A]/25 bg-[#070E16] p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#10E88A]">
              <Sparkles className="h-3.5 w-3.5" />
              Perguntar à IA sobre este anúncio
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Como revendo isso mais caro?",
                "O que conferir antes de comprar?",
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
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitCardQuestion(questionText);
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder='Pergunta livre: ex. "como revendo isso mais caro?" ou "o que checar na entrega?"'
              className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={aiQaLoading}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#06090F] hover:bg-[#F3C969] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {aiQaLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Perguntar
            </button>
          </form>

          {aiQaAnswer && (
            <div className="space-y-2.5 border-t border-white/8 pt-3">
              {aiQaAnswer.respostaCurta && (
                <p className="text-xs leading-relaxed text-white">
                  <strong className="text-[#F3C969]">Resposta:</strong> {aiQaAnswer.respostaCurta}
                </p>
              )}

              <div className="grid gap-2.5 md:grid-cols-2">
                <div className="rounded-lg border border-[#10E88A]/30 bg-[#061410] p-2.5">
                  <p className="inline-flex items-center gap-1 font-semibold text-[#10E88A]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Usando dado confirmado do anúncio
                  </p>
                  <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                    {(aiQaAnswer.usandoDadosConfirmados?.length
                      ? aiQaAnswer.usandoDadosConfirmados
                      : ["Nenhum dado adicional divulgado além do preço e título."]
                    ).map((line) => (
                      <li key={line}>• {line}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-[#D4AF37]/30 bg-[#14110A] p-2.5">
                  <p className="inline-flex items-center gap-1 font-semibold text-[#F3C969]">
                    <HelpCircle className="h-3.5 w-3.5" />
                    Ideias gerais (não confirmadas no anúncio)
                  </p>
                  <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                    {(aiQaAnswer.ideiasGerais?.length
                      ? aiQaAnswer.ideiasGerais
                      : ["Valide presencialmente e pesquise anúncios similares antes de precificar."]
                    ).map((line) => (
                      <li key={line}>• {line}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {aiQaAnswer.faltaConfirmar && aiQaAnswer.faltaConfirmar.length > 0 && (
                <p className="text-[11px] text-[#94A3B8]">
                  <strong className="text-amber-300">Falta confirmar com o vendedor:</strong>{" "}
                  {aiQaAnswer.faltaConfirmar.join(" · ")}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
};
