import React from "react";
import { Award, CheckCircle2, ExternalLink, ImageOff, ShieldCheck, Sparkles, TrendingDown } from "lucide-react";
import type { EnrichedListing, ProductReferenceInfo, TopHighlightPick } from "../types/radar";
import { formatBRL } from "../utils/radarEngine";

interface TopHighlightsBannerProps {
  cheapest: TopHighlightPick | null;
  bestCondition: TopHighlightPick | null;
  referenceInfo: ProductReferenceInfo | null;
  onSelectListing: (listing: EnrichedListing) => void;
  onBuyListing: (listing: EnrichedListing) => void;
}

export const TopHighlightsBanner: React.FC<TopHighlightsBannerProps> = ({
  cheapest,
  bestCondition,
  referenceInfo,
  onSelectListing,
  onBuyListing,
}) => {
  if (!cheapest && !bestCondition) return null;

  const isSameWinner =
    Boolean(cheapest && bestCondition && cheapest.listing.id === bestCondition.listing.id);

  const renderCard = (
    pick: TopHighlightPick,
    accent: "emerald" | "gold",
    testId: string,
  ) => {
    const isEmerald = accent === "emerald";
    const item = pick.listing;
    const refPrice = item.fipeReference?.value || referenceInfo?.referencePrice || null;
    const pctVsRef =
      refPrice && refPrice > 0
        ? Math.round(((refPrice - pick.totalPrice) / refPrice) * 100)
        : null;

    return (
      <div
        data-testid={testId}
        className={`flex min-w-0 flex-col justify-between rounded-2xl border p-4 transition-all ${
          isEmerald
            ? "border-[#10E88A]/55 bg-[#071512]/90 shadow-[0_0_24px_rgba(16,232,138,0.12)]"
            : "border-[#D4AF37]/55 bg-[#141008]/90 shadow-[0_0_24px_rgba(212,175,55,0.12)]"
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wide ${
                isEmerald
                  ? "bg-[#10E88A] text-[#04110B]"
                  : "bg-[#F3C969] text-[#140E02]"
              }`}
            >
              {isEmerald ? (
                <Award className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {pick.badge}
            </span>

            <span className="text-[11px] font-medium text-[#CBD5E1]">
              {item.merchantName ? `${item.merchantName} · ${item.marketplace}` : item.marketplace}
            </span>
          </div>

          <div className="mt-3 flex items-start gap-3">
            <button
              type="button"
              onClick={() => onSelectListing(item)}
              className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#05080F]"
              aria-label={`Ver card de ${item.title}`}
            >
              {item.photoUrl ? (
                <img
                  src={item.photoUrl}
                  alt={item.title}
                  loading="eager"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[10px] text-[#64748B]">
                  <ImageOff className="h-4 w-4" />
                  <span>Sem foto</span>
                </div>
              )}
            </button>

            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => onSelectListing(item)}
                className="line-clamp-2 text-left font-display text-sm font-bold leading-snug text-white hover:text-[#10E88A]"
              >
                {item.title}
              </button>

              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span
                  className={`font-mono text-2xl font-extrabold tabular-nums ${
                    isEmerald ? "text-[#10E88A]" : "text-[#F3C969]"
                  }`}
                >
                  {formatBRL(pick.totalPrice)}
                </span>
                {item.freeShipping && (
                  <span className="text-[11px] font-semibold text-[#10E88A]">Frete grátis</span>
                )}
                {item.detectedCondition && (
                  <span className="rounded border border-white/12 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-[#E2E8F0]">
                    {item.detectedCondition}
                  </span>
                )}
                {pctVsRef !== null && pctVsRef > 0 && (
                  <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-[#10E88A]">
                    <TrendingDown className="h-3 w-3" />-{pctVsRef}% vs ref.
                  </span>
                )}
              </div>
            </div>
          </div>

          <p className="mt-2.5 rounded-lg border border-white/8 bg-[#05080F]/75 px-3 py-2 text-xs leading-relaxed text-[#E2E8F0]">
            {isEmerald ? (
              <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5 text-[#10E88A]" />
            ) : (
              <ShieldCheck className="mr-1.5 inline h-3.5 w-3.5 text-[#F3C969]" />
            )}
            {pick.reasonLine}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => onSelectListing(item)}
            className="text-xs font-semibold text-[#CBD5E1] underline-offset-4 hover:text-white hover:underline"
          >
            Focar no card e radar
          </button>
          <button
            type="button"
            onClick={() => onBuyListing(item)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              isEmerald
                ? "bg-[#10E88A] text-[#04110B] hover:bg-[#34F5A0]"
                : "bg-[#F3C969] text-[#140E02] hover:bg-[#F7D785]"
            }`}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Comprar no original
          </button>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="Destaques principais: Mais barato e Melhor condição para você"
      data-testid="top-two-highlights"
      className="space-y-2.5"
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {cheapest && renderCard(cheapest, "emerald", "highlight-mais-barato")}
        {bestCondition && renderCard(bestCondition, "gold", "highlight-melhor-condicao")}
      </div>
      {isSameWinner && (
        <p className="text-[11px] text-[#94A3B8]">
          O mesmo anúncio venceu como <strong className="text-[#10E88A]">Mais barato</strong> e{" "}
          <strong className="text-[#F3C969]">Melhor condição para você</strong> com base apenas nos dados divulgados.
        </p>
      )}
    </section>
  );
};
