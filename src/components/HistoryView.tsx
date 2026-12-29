import React, { useState } from "react";
import { Clock, RotateCcw, Trash2 } from "lucide-react";
import type { CategoryId, HistoryEntry } from "../types/radar";

interface HistoryViewProps {
  entries: HistoryEntry[];
  onReopenSearch: (payload: {
    query?: string;
    city?: string;
    category?: CategoryId;
    budget?: number;
  }) => void;
  onClearHistory: () => void;
}

const KIND_LABELS: Record<HistoryEntry["kind"], string> = {
  radar: "Varredura Radar",
  anuncio_colado: "Anúncio importado",
  ia_busca: "Busca livre IA",
  ia_ideias: "Ideias IA",
  fipe: "Tabela FIPE",
  alerta: "Alerta monitor",
  compra: "Compra assistida",
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  entries,
  onReopenSearch,
  onClearHistory,
}) => {
  const [filterKind, setFilterKind] = useState<HistoryEntry["kind"] | "todos">("todos");

  const visible =
    filterKind === "todos"
      ? entries
      : entries.filter((e) => e.kind === filterKind);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#D4AF37]/25 bg-[#080D15] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#D4AF37]">
              Registro local automático · Últimas atividades
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Histórico de Buscas e Análises
            </h1>
          </div>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:border-red-500/40 hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar histórico
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {(
            [
              ["todos", "Todos"],
              ["radar", "Varreduras"],
              ["anuncio_colado", "Importados"],
              ["compra", "Compras"],
              ["ia_busca", "Busca IA"],
              ["fipe", "FIPE"],
              ["alerta", "Alertas"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterKind(id)}
              aria-pressed={filterKind === id}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filterKind === id
                  ? "border-[#10E88A]/60 bg-[#10E88A]/14 text-[#10E88A]"
                  : "border-white/10 bg-[#0D1420] text-[#94A3B8] hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#080D15] p-5 sm:p-6">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/12 py-12 text-center">
            <Clock className="h-7 w-7 text-[#64748B]" />
            <p className="mt-2 text-sm text-[#CBD5E1]">
              Nenhum registro encontrado neste filtro.
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Execute uma busca no Radar, audite um anúncio colado ou consulte a Tabela FIPE.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/8">
            {visible.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#94A3B8]">
                    <span className="font-semibold text-[#F3C969]">
                      {KIND_LABELS[entry.kind]}
                    </span>
                    <span aria-hidden="true" className="mx-1.5">
                      ·
                    </span>
                    <span>{entry.timestamp}</span>
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {entry.title}
                  </p>
                  <p className="text-xs text-[#A8B3C4]">{entry.subtitle}</p>
                </div>

                {entry.payload && (
                  <button
                    type="button"
                    onClick={() => onReopenSearch(entry.payload!)}
                    className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#10E88A]/40 bg-[#10E88A]/10 px-3 py-1.5 text-xs font-semibold text-[#10E88A] hover:bg-[#10E88A]/20 sm:self-center whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reabrir no Radar
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
