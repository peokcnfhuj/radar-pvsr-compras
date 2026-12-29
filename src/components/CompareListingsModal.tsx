import React from "react";
import { CheckCircle2, HelpCircle, Loader2, Scale, Sparkles, X } from "lucide-react";
import type { EnrichedListing } from "../types/radar";
import { formatBRL } from "../utils/radarEngine";

export interface AiCompareVerdict {
  vencedor?: string;
  vereditoDireto?: string;
  motivosComDadosDivulgados?: string[];
  oQueFaltaConfirmar?: string[];
}

interface CompareListingsModalProps {
  items: EnrichedListing[];
  aiVerdict: AiCompareVerdict | null;
  aiLoading: boolean;
  onAskAiVerdict: (left: EnrichedListing, right: EnrichedListing) => void;
  onClose: () => void;
  onRemoveItem: (id: string) => void;
}

function detectMissingFacts(item: EnrichedListing): string[] {
  const missing: string[] = [];
  if (!item.originalUrl) missing.push("Link direto original não informado");
  if (!item.photoUrl) missing.push("Foto real do item não verificada");
  if (!/nota fiscal|nf\b/i.test(item.description)) missing.push("Nota fiscal / procedência");
  if (!/bateria|sa[uú]de|testad|funcionando/i.test(item.description)) {
    missing.push("Estado técnico detalhado");
  }
  if (!/frete|entrega|retirada|m[aã]os/i.test(item.description)) {
    missing.push("Frete exato ou retirada em mãos");
  }
  return missing;
}

export const CompareListingsModal: React.FC<CompareListingsModalProps> = ({
  items,
  aiVerdict,
  aiLoading,
  onAskAiVerdict,
  onClose,
  onRemoveItem,
}) => {
  if (items.length === 0) return null;

  const [left, right] = items;

  const localVerdict = (() => {
    if (!left || !right) return "Selecione mais 1 anúncio para comparar lado a lado.";
    const scoreOf = (it: EnrichedListing) =>
      it.estimatedResale.netProfit -
      it.scam.score * 15 -
      it.defectsAndFinancing.estimatedRepairCost;
    const winner = scoreOf(left) >= scoreOf(right) ? left : right;
    const winnerLabel = winner.id === left.id ? "Anúncio A" : "Anúncio B";
    return `Com base só nos dados divulgados (preço, desconto vs comum, risco de golpe, frete/taxas/reparos e lucro estimado), ${winnerLabel} ("${winner.title}") tem melhor equilíbrio estimado hoje.`;
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Comparação lado a lado de dois anúncios"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#D4AF37]/40 bg-[#080D15] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-[#F3C969]" />
            <h2 className="font-display text-xl font-semibold text-white">
              Comparação Lado a Lado
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {left && right && (
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => onAskAiVerdict(left, right)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#06090F] hover:bg-[#F3C969] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {aiLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Veredito com IA (dados divulgados)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar comparação lado a lado"
              className="rounded-lg border border-white/12 p-2 text-[#94A3B8] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Local deterministic summary (always available immediately) */}
        <p className="mt-4 rounded-xl border border-[#10E88A]/25 bg-[#0B1418] p-3 text-xs leading-relaxed text-[#CBD5E1]">
          <strong className="text-[#10E88A]">Resumo objetivo (dados divulgados):</strong>{" "}
          {localVerdict}
        </p>

        {/* AI Verdict Panel (strictly using disclosed facts + marking what is missing) */}
        {aiVerdict && (
          <div className="mt-3.5 space-y-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#0D131D] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#F3C969]">
                <Sparkles className="h-3.5 w-3.5" />
                Veredito da IA · Somente dados divulgados
              </span>
              {aiVerdict.vencedor && (
                <span className="rounded-md border border-[#10E88A]/45 bg-[#10E88A]/12 px-2 py-0.5 font-mono font-semibold text-[#10E88A]">
                  Melhor equilíbrio: {aiVerdict.vencedor}
                </span>
              )}
            </div>
            {aiVerdict.vereditoDireto && (
              <p className="text-sm leading-relaxed text-white">{aiVerdict.vereditoDireto}</p>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-[#10E88A]/25 bg-[#071612] p-3">
                <p className="inline-flex items-center gap-1 font-semibold text-[#10E88A]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Baseado nos dados divulgados
                </p>
                <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                  {(aiVerdict.motivosComDadosDivulgados || []).map((m) => (
                    <li key={m}>• {m}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-[#D4AF37]/30 bg-[#14110A] p-3">
                <p className="inline-flex items-center gap-1 font-semibold text-[#F3C969]">
                  <HelpCircle className="h-3.5 w-3.5" />
                  O que falta confirmar nos anúncios
                </p>
                <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                  {(aiVerdict.oQueFaltaConfirmar || []).map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {[left, right].map((item, index) => {
            const label = index === 0 ? "Anúncio A" : "Anúncio B";
            const missingList = item ? detectMissingFacts(item) : [];
            return (
              <div
                key={item ? item.id : `empty-${index}`}
                className="rounded-xl border border-white/10 bg-[#0B121D] p-4"
              >
                {item ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[#F3C969]">
                          <strong>{label}</strong> · {item.marketplace}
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
                        className="text-xs text-[#94A3B8] hover:text-red-400 shrink-0"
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
                        <dt className="text-[#94A3B8]">Desconto vs preço comum</dt>
                        <dd className="font-mono font-semibold tabular-nums text-[#10E88A]">
                          {item.discountVsMedianPct > 0
                            ? `-${item.discountVsMedianPct}% abaixo`
                            : `+${Math.abs(item.discountVsMedianPct)}% acima`}
                        </dd>
                      </div>
                      <div className="flex justify-between py-2">
                        <dt className="text-[#94A3B8]">Cidade e distância</dt>
                        <dd className="font-mono tabular-nums text-[#CBD5E1]">
                          {item.city} ({item.distanceKm} km)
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
                        <dt className="text-[#94A3B8]">Taxas + reparo estimados</dt>
                        <dd className="font-mono tabular-nums text-amber-300">
                          {formatBRL(item.estimatedResale.platformFeeTotal)} taxas ·{" "}
                          {formatBRL(item.defectsAndFinancing.estimatedRepairCost)} reparo
                        </dd>
                      </div>
                      <div className="flex justify-between py-2">
                        <dt className="text-[#94A3B8]">Custo total estimado (c/ frete)</dt>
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
                        <dt className="text-[#94A3B8]">Sinais divulgados</dt>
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
                      <div className="py-2">
                        <dt className="font-semibold text-[#F3C969]">
                          O que falta confirmar neste anúncio
                        </dt>
                        <dd className="mt-1 space-y-1 text-[#94A3B8]">
                          {missingList.length > 0 ? (
                            missingList.map((miss) => <p key={miss}>• {miss}</p>)
                          ) : (
                            <p>• Validar funcionamento presencialmente antes de pagar.</p>
                          )}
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
            );
          })}
        </div>
      </div>
    </div>
  );
};
