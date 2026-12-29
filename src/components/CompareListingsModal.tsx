import React from "react";
import { Scale, X } from "lucide-react";
import type { EnrichedListing } from "../types/radar";
import { formatBRL } from "../utils/radarEngine";

interface CompareListingsModalProps {
  items: EnrichedListing[];
  onClose: () => void;
  onRemoveItem: (id: string) => void;
}

export const CompareListingsModal: React.FC<CompareListingsModalProps> = ({
  items,
  onClose,
  onRemoveItem,
}) => {
  if (items.length === 0) return null;

  const [left, right] = items;

  const recommendation = (() => {
    if (!left || !right) return "Selecione mais 1 anúncio para comparar lado a lado.";
    const scoreOf = (it: EnrichedListing) =>
      it.estimatedResale.netProfit - it.scam.score * 15 - it.defectsAndFinancing.estimatedRepairCost;
    const winner = scoreOf(left) >= scoreOf(right) ? left : right;
    return `Pela relação entre lucro líquido estimado, reparos e risco de golpe, "${winner.title}" apresenta melhor equilíbrio estimado (sempre valide presencialmente).`;
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Comparação lado a lado de dois anúncios"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#D4AF37]/40 bg-[#080D15] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-[#F3C969]" />
            <h2 className="font-display text-xl font-semibold text-white">
              Comparação Lado a Lado
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar comparação lado a lado"
            className="rounded-lg border border-white/12 p-2 text-[#94A3B8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 rounded-xl border border-[#10E88A]/25 bg-[#0B1418] p-3 text-xs leading-relaxed text-[#CBD5E1]">
          <strong className="text-[#10E88A]">Resumo objetivo:</strong> {recommendation}
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {[left, right].map((item, index) => (
            <div
              key={item ? item.id : `empty-${index}`}
              className="rounded-xl border border-white/10 bg-[#0B121D] p-4"
            >
              {item ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[#F3C969]">
                        {item.marketplace} · {item.city}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-semibold text-white">
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-[#94A3B8]">
                        {item.isExample ? "Dado de exemplo" : item.sourceLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="text-xs text-[#94A3B8] hover:text-red-400"
                    >
                      Remover
                    </button>
                  </div>

                  <dl className="divide-y divide-white/8">
                    <div className="flex justify-between py-2">
                      <dt className="text-[#94A3B8]">Preço anunciado</dt>
                      <dd className="font-mono text-sm font-bold tabular-nums text-white">
                        {formatBRL(item.price)}
                      </dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-[#94A3B8]">Desconto vs mediana</dt>
                      <dd className="font-mono font-semibold tabular-nums text-[#10E88A]">
                        {item.discountVsMedianPct > 0
                          ? `-${item.discountVsMedianPct}%`
                          : `+${Math.abs(item.discountVsMedianPct)}%`}
                      </dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-[#94A3B8]">Risco de golpe</dt>
                      <dd
                        className={`font-semibold ${
                          item.scam.level === "Crítico" || item.scam.level === "Alto"
                            ? "text-red-400"
                            : item.scam.level === "Moderado"
                              ? "text-[#F3C969]"
                              : "text-[#10E88A]"
                        }`}
                      >
                        {item.scam.level}
                      </dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-[#94A3B8]">Reparo estimado</dt>
                      <dd className="font-mono tabular-nums text-amber-300">
                        {formatBRL(item.defectsAndFinancing.estimatedRepairCost)}
                      </dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-[#94A3B8]">Custo total estimado</dt>
                      <dd className="font-mono tabular-nums text-white">
                        {formatBRL(item.estimatedResale.totalCost)}
                      </dd>
                    </div>
                    <div className="flex justify-between py-2">
                      <dt className="text-[#94A3B8]">Lucro líquido est. (sem garantia)</dt>
                      <dd
                        className={`font-mono font-bold tabular-nums ${
                          item.estimatedResale.netProfit >= 0 ? "text-[#10E88A]" : "text-red-400"
                        }`}
                      >
                        {formatBRL(item.estimatedResale.netProfit)} ({item.estimatedResale.roiPct}%)
                      </dd>
                    </div>
                    <div className="py-2">
                      <dt className="text-[#94A3B8]">Alertas e sinais</dt>
                      <dd className="mt-1 space-y-1 text-[#CBD5E1]">
                        {item.scam.reasons.slice(0, 2).map((r) => (
                          <p key={r}>• {r}</p>
                        ))}
                        {item.defectsAndFinancing.defects.map((d) => (
                          <p key={d} className="text-amber-300">
                            • {d}
                          </p>
                        ))}
                        {item.defectsAndFinancing.financingFlags.map((f) => (
                          <p key={f} className="text-orange-300">
                            • {f}
                          </p>
                        ))}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="flex h-full min-h-[220px] items-center justify-center text-center text-xs text-[#94A3B8]">
                  Clique em <strong className="mx-1 text-white">Comparar</strong> em um segundo anúncio para completar a comparação lado a lado.
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
