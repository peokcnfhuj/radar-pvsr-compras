import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  ImageOff,
  Lock,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Wrench,
  X,
} from "lucide-react";
import type { EnrichedListing } from "../types/radar";
import { buildMarketplaceSearchUrls, formatBRL } from "../utils/radarEngine";

interface AssistedBuyModalProps {
  listing: EnrichedListing;
  onClose: () => void;
  onConfirmPurchasedToInventory: (listing: EnrichedListing) => void;
}

export const AssistedBuyModal: React.FC<AssistedBuyModalProps> = ({
  listing,
  onClose,
  onConfirmPurchasedToInventory,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const fallbackSearch = buildMarketplaceSearchUrls(
    listing.title,
    listing.city,
    listing.price,
  )[listing.marketplace];
  const destinationUrl = listing.originalUrl || listing.externalSearchUrl || fallbackSearch;
  const hasDirectOriginalLink = Boolean(listing.originalUrl);
  const isHighRisk = listing.scam.level === "Crítico" || listing.scam.level === "Alto";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assisted-buy-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#D4AF37]/45 bg-[#080D15] p-5 shadow-[0_0_50px_rgba(0,0,0,0.8)] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#10E88A]">
              <ShoppingBag className="h-3.5 w-3.5" />
              Compra assistida · Resumo antes de abrir o anúncio
            </p>
            <h2
              id="assisted-buy-title"
              className="mt-1 font-display text-lg font-bold leading-snug text-white sm:text-xl"
            >
              {listing.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {listing.marketplace} · {listing.city} · {listing.sourceLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar resumo de compra assistida"
            className="rounded-lg border border-white/12 p-2 text-[#94A3B8] hover:border-white/30 hover:text-white shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Product Snapshot */}
        <div className="mt-4 flex flex-col gap-4 sm:flex-row">
          {listing.photoUrl && !imgError ? (
            <img
              src={listing.photoUrl}
              alt={listing.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-28 w-full rounded-xl border border-white/10 bg-[#0D1420] object-cover sm:w-32 shrink-0"
            />
          ) : (
            <div className="flex h-24 w-full items-center justify-center rounded-xl border border-white/10 bg-[#0D1420] text-[#64748B] sm:h-28 sm:w-32 shrink-0">
              <ImageOff className="h-6 w-6" />
            </div>
          )}

          <div className="grid flex-1 grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#0B121D] p-3.5 text-xs">
            <div>
              <span className="text-[#94A3B8]">Preço anunciado</span>
              <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-white">
                {formatBRL(listing.price)}
              </p>
              {listing.discountVsMedianPct > 0 && (
                <p className="font-mono text-[11px] font-semibold text-[#10E88A]">
                  -{listing.discountVsMedianPct}% abaixo do comum
                </p>
              )}
            </div>

            <div>
              <span className="text-[#94A3B8]">Lucro líquido est. (sem garantia)</span>
              <p
                className={`mt-0.5 font-mono text-xl font-bold tabular-nums ${
                  listing.estimatedResale.netProfit > 0 ? "text-[#10E88A]" : "text-red-400"
                }`}
              >
                {formatBRL(listing.estimatedResale.netProfit)}
              </p>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                Custo total est.: {formatBRL(listing.estimatedResale.totalCost)} · ROI{" "}
                {listing.estimatedResale.roiPct}%
              </p>
            </div>

            <div>
              <span className="text-[#94A3B8]">Revenda sugerida (est.)</span>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#F3C969]">
                {formatBRL(listing.estimatedResale.suggestedTargetPrice)}
              </p>
            </div>

            <div>
              <span className="block text-[#94A3B8]">Risco de golpe</span>
              <p
                className={`mt-1 inline-flex items-center gap-1 font-semibold ${
                  listing.scam.level === "Crítico"
                    ? "text-red-400"
                    : listing.scam.level === "Alto"
                      ? "text-orange-400"
                      : listing.scam.level === "Moderado"
                        ? "text-[#F3C969]"
                        : "text-[#10E88A]"
                }`}
              >
                {isHighRisk ? (
                  <ShieldAlert className="h-3.5 w-3.5" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                Risco {listing.scam.level}
              </p>
            </div>
          </div>
        </div>

        {/* Risk & Defects Checklist */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
          <div
            className={`rounded-xl border p-3.5 ${
              isHighRisk
                ? "border-red-500/40 bg-red-950/20"
                : "border-white/10 bg-[#0B121D]"
            }`}
          >
            <p className="font-semibold text-white">Motivos da análise de risco</p>
            <ul className="mt-1.5 space-y-1 text-[#CBD5E1]">
              {listing.scam.reasons.map((r) => (
                <li key={r}>• {r}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B121D] p-3.5">
            <p className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Wrench className="h-3.5 w-3.5 text-[#D4AF37]" />
              Defeitos, reparos e parcelas
            </p>
            {listing.defectsAndFinancing.defects.length === 0 &&
            listing.defectsAndFinancing.financingFlags.length === 0 ? (
              <p className="mt-1.5 text-[#94A3B8]">
                Nenhum sinal crítico detectado no texto. Mesmo assim, confira fotos reais, número de série/IMEI e funcionamento antes de pagar.
              </p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-[#CBD5E1]">
                {listing.defectsAndFinancing.defects.map((d) => (
                  <li key={d} className="text-amber-300">
                    • {d}
                  </li>
                ))}
                {listing.defectsAndFinancing.financingFlags.map((f) => (
                  <li key={f} className="text-orange-300">
                    • {f}
                  </li>
                ))}
                {listing.defectsAndFinancing.estimatedRepairCost > 0 && (
                  <li className="font-mono text-[#F3C969]">
                    Reparo estimado já descontado:{" "}
                    {formatBRL(listing.defectsAndFinancing.estimatedRepairCost)}
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>

        {/* High risk warning */}
        {isHighRisk && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/45 bg-red-950/30 p-3 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <p>
              <strong>Atenção redobrada:</strong> este anúncio recebeu alerta de risco{" "}
              <strong>{listing.scam.level}</strong>. Nunca faça Pix antecipado, não transfira sinal para reserva e prefira encontro em local público ou pagamento garantido dentro da plataforma.
            </p>
          </div>
        )}

        {/* Strict security promise */}
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#0D131D] p-3 text-xs text-[#CBD5E1]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F3C969]" />
          <p>
            <strong className="text-white">Segurança Radar de compras e revendas PVSR:</strong> nós nunca compramos sozinhos, nunca pedimos sua senha dos marketplaces e nunca automatizamos pagamento. Você conclui a negociação diretamente no site oficial e, se fechar negócio, registra a compra no seu estoque abaixo.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <a
            href={destinationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10E88A] px-5 py-3 text-sm font-semibold text-[#04110B] shadow-[0_0_24px_rgba(16,232,138,0.25)] transition-colors hover:bg-[#34F5A0]"
          >
            {hasDirectOriginalLink
              ? `Ir para o anúncio original no ${listing.marketplace}`
              : `Abrir busca oficial no ${listing.marketplace}`}
            <ExternalLink className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => {
              onConfirmPurchasedToInventory(listing);
              onClose();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/14 px-4 py-3 text-xs font-semibold text-[#F3C969] transition-colors hover:bg-[#D4AF37]/25"
          >
            <PackageCheck className="h-4 w-4" />
            Já comprei — registrar no estoque
          </button>
        </div>
      </div>
    </div>
  );
};
