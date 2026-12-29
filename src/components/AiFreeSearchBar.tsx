import React, { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Loader2,
  Radar,
  Sparkles,
} from "lucide-react";
import type { CategoryId } from "../types/radar";
import { extractQuickSearchIntent } from "../utils/aiClient";
import { formatBRL } from "../utils/radarEngine";

export interface AiFreeSearchPayload {
  entendimentoResumo?: string;
  produtoNormalizado?: string;
  categoriaSugerida?: CategoryId;
  cidadeInterpretada?: string;
  tetoCompraSugerido?: number;
  intencao?: string;
  sinonimos?: string[];
  confirmado?: string[];
  naoConfirmado?: string[];
  recomendacaoComDadosConfirmados?: string;
  faixaMercadoEstimada?: { minimo: number; mediana: number; maximo: number };
  faixaRevendaEstimada?: { conservadora: number; otimista: number };
  resumoEstrategico?: string;
  alertasDeGolpe?: string[];
  checklistInspecao?: string[];
  termosBuscaOtimizados?: string[];
  avisoHonestidade?: string;
}

export interface AiCitationLink {
  url: string;
  title: string;
}

interface AiFreeSearchBarProps {
  city: string;
  budget: number;
  isBusy: boolean;
  result: AiFreeSearchPayload | null;
  sources: AiCitationLink[];
  onSubmitFreeSearch: (params: {
    rawPrompt: string;
    quickIntent: { productQuery: string; maxPrice: number; city: string };
  }) => void;
  onApplyRefinedToRadar: (params: {
    query: string;
    category?: CategoryId;
    city?: string;
    budget?: number;
  }) => void;
}

const EXAMPLE_PROMPTS = [
  "iphone 13 barato pra revender sem golpe",
  "ps5 slim até 2500 para revender",
  "notebook gamer usado barato com margem",
];

export const AiFreeSearchBar: React.FC<AiFreeSearchBarProps> = ({
  city,
  budget,
  isBusy,
  result,
  sources,
  onSubmitFreeSearch,
  onApplyRefinedToRadar,
}) => {
  const [prompt, setPrompt] = useState("");
  const [localHint, setLocalHint] = useState<string | null>(null);

  function triggerSearch(text: string) {
    const clean = text.trim();
    if (!clean) {
      setLocalHint("Escreva do seu jeito o que você procura para a IA entender e varrer os marketplaces.");
      return;
    }
    setLocalHint(null);
    const quickIntent = extractQuickSearchIntent(clean, city, budget);
    onSubmitFreeSearch({ rawPrompt: clean, quickIntent });
  }

  return (
    <section
      id="busca-livre-ia-topo"
      aria-label="Busca livre com IA integrada à varredura real"
      className="rounded-2xl border border-[#10E88A]/35 bg-[#081018] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#10E88A]" />
          <h2 className="font-display text-base font-semibold text-white">
            Busca livre com IA + Varredura real em paralelo
          </h2>
        </div>
        <span className="text-xs text-[#94A3B8]">
          Os links e anúncios reais aparecem na hora, antes da IA terminar
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          triggerSearch(prompt);
        }}
        className="mt-3 flex flex-col gap-2.5 sm:flex-row"
      >
        <label className="sr-only" htmlFor="top-ai-free-search">
          Escreva do seu jeito o que você quer comprar ou revender
        </label>
        <input
          id="top-ai-free-search"
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder='Escreva do seu jeito: ex. "iphone 13 barato pra revender sem golpe até 2000"'
          className="min-w-0 flex-1 rounded-xl border border-white/14 bg-[#0D1420] px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isBusy}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#06090F] shadow-[0_0_20px_rgba(212,175,55,0.22)] transition-colors hover:bg-[#F3C969] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Entender com IA + Varrer
        </button>
      </form>

      {/* Quick example prompts */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-[#94A3B8]">Exemplos:</span>
        {EXAMPLE_PROMPTS.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              setPrompt(ex);
              triggerSearch(ex);
            }}
            className="rounded-md border border-white/10 bg-[#0D1420] px-2 py-1 text-[#CBD5E1] transition-colors hover:border-[#10E88A]/50 hover:text-[#10E88A]"
          >
            &ldquo;{ex}&rdquo;
          </button>
        ))}
      </div>

      {localHint && (
        <p role="alert" className="mt-2 text-xs text-amber-300">
          {localHint}
        </p>
      )}

      {/* Structured "IA entendeu: ..." Result with strict Confirmado × Não confirmado */}
      {result && (
        <div
          data-testid="ai-understood-panel"
          className="mt-4 space-y-3.5 rounded-xl border border-[#D4AF37]/35 bg-[#0B121D] p-4 text-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F3C969]">
                IA entendeu:
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">
                {result.entendimentoResumo ||
                  `${result.produtoNormalizado || "Produto"} · ${result.intencao || "compra e revenda"}`}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[#CBD5E1]">
                <span>
                  <strong className="text-[#94A3B8]">Produto:</strong>{" "}
                  {result.produtoNormalizado || "—"}
                </span>
                <span>
                  <strong className="text-[#94A3B8]">Teto:</strong>{" "}
                  <span className="font-mono font-semibold text-[#10E88A]">
                    {result.tetoCompraSugerido ? formatBRL(result.tetoCompraSugerido) : formatBRL(budget)}
                  </span>
                </span>
                <span>
                  <strong className="text-[#94A3B8]">Cidade:</strong>{" "}
                  {result.cidadeInterpretada || city}
                </span>
                {result.intencao && (
                  <span>
                    <strong className="text-[#94A3B8]">Intenção:</strong> {result.intencao}
                  </span>
                )}
              </div>
              {result.sinonimos && result.sinonimos.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[#94A3B8]">Sinônimos / buscas úteis:</span>
                  {result.sinonimos.slice(0, 5).map((syn) => (
                    <button
                      key={syn}
                      type="button"
                      onClick={() =>
                        onApplyRefinedToRadar({
                          query: syn,
                          category: result.categoriaSugerida,
                          city: result.cidadeInterpretada || city,
                          budget: result.tetoCompraSugerido || budget,
                        })
                      }
                      className="rounded border border-[#10E88A]/35 bg-[#10E88A]/10 px-2 py-0.5 text-[11px] font-medium text-[#10E88A] hover:bg-[#10E88A]/20"
                    >
                      {syn}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                onApplyRefinedToRadar({
                  query: result.produtoNormalizado || prompt,
                  category: result.categoriaSugerida,
                  city: result.cidadeInterpretada || city,
                  budget: result.tetoCompraSugerido || budget,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10E88A] px-3 py-1.5 text-xs font-semibold text-[#04110B] hover:bg-[#34F5A0] whitespace-nowrap shrink-0"
            >
              <Radar className="h-3.5 w-3.5" />
              Revarrer com este ajuste
            </button>
          </div>

          {result.recomendacaoComDadosConfirmados && (
            <p className="rounded-lg border border-white/10 bg-[#080E17] p-3 text-xs leading-relaxed text-[#E2E8F0]">
              <strong className="text-[#10E88A]">Recomendação (só com dados confirmados):</strong>{" "}
              {result.recomendacaoComDadosConfirmados}
            </p>
          )}

          {/* STRICT SEPARATION: Confirmado × Não confirmado */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-[#10E88A]/30 bg-[#071612] p-3">
              <p className="inline-flex items-center gap-1.5 font-semibold text-[#10E88A]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirmado (dados reais / informados)
              </p>
              <ul className="mt-1.5 space-y-1 text-[#CBD5E1]">
                {(result.confirmado && result.confirmado.length > 0
                  ? result.confirmado
                  : [
                      `Pedido analisado para ${result.produtoNormalizado || "seu item"} em ${result.cidadeInterpretada || city}.`,
                    ]
                ).map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-[#D4AF37]/30 bg-[#14110A] p-3">
              <p className="inline-flex items-center gap-1.5 font-semibold text-[#F3C969]">
                <HelpCircle className="h-3.5 w-3.5" />
                Não confirmado (estimativas e o que validar)
              </p>
              <ul className="mt-1.5 space-y-1 text-[#CBD5E1]">
                {(result.naoConfirmado && result.naoConfirmado.length > 0
                  ? result.naoConfirmado
                  : [
                      "Disponibilidade atual, preço final e estado real nos marketplaces precisam ser conferidos nos links oficiais.",
                    ]
                ).map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>

          {result.faixaMercadoEstimada && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-white/8 pt-2.5 text-[11px] text-[#94A3B8]">
              <span>
                Faixa de mercado (estimativa):{" "}
                <strong className="font-mono text-white">
                  {formatBRL(result.faixaMercadoEstimada.minimo)} –{" "}
                  {formatBRL(result.faixaMercadoEstimada.maximo)}
                </strong>
              </span>
              {result.faixaRevendaEstimada && (
                <span>
                  Revenda estimada (sem garantia):{" "}
                  <strong className="font-mono text-[#F3C969]">
                    {formatBRL(result.faixaRevendaEstimada.conservadora)} –{" "}
                    {formatBRL(result.faixaRevendaEstimada.otimista)}
                  </strong>
                </span>
              )}
            </div>
          )}

          {sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 border-t border-white/8 pt-2 text-[11px] text-[#94A3B8]">
              <span>Fontes públicas consultadas:</span>
              {sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#10E88A] hover:underline"
                >
                  {src.title.slice(0, 34)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
