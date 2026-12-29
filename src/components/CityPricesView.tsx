import React, { useMemo, useState } from "react";
import { ArrowRight, ExternalLink, MapPin, TrendingDown } from "lucide-react";
import type { CategoryId, EnrichedListing } from "../types/radar";
import { buildCityBenchmarks } from "../data/exampleCatalog";
import {
  ALL_MARKETPLACES,
  buildMarketplaceSearchUrls,
  calculatePriceStats,
  formatBRL,
} from "../utils/radarEngine";

interface CityPricesViewProps {
  query: string;
  selectedCategory: CategoryId;
  activeCity: string;
  listings: EnrichedListing[];
  onSelectCityForRadar: (city: string) => void;
}

export const CityPricesView: React.FC<CityPricesViewProps> = ({
  query,
  selectedCategory,
  activeCity,
  listings,
  onSelectCityForRadar,
}) => {
  const stats = useMemo(
    () => calculatePriceStats(listings.map((l) => l.price)),
    [listings],
  );

  const cityBenchmarks = useMemo(
    () => buildCityBenchmarks(stats.median || 2400, selectedCategory),
    [stats.median, selectedCategory],
  );

  const [buyCity, setBuyCity] = useState(cityBenchmarks[1]?.city || "Campinas - SP");
  const [sellCity, setSellCity] = useState(cityBenchmarks[cityBenchmarks.length - 1]?.city || "Salvador - BA");

  const marketplaceBreakdown = useMemo(() => {
    return ALL_MARKETPLACES.map((mp) => {
      const subset = listings.filter((l) => l.marketplace === mp);
      const mpStats = calculatePriceStats(subset.map((l) => l.price));
      return {
        marketplace: mp,
        ...mpStats,
      };
    });
  }, [listings]);

  const maxHigh = Math.max(...cityBenchmarks.map((c) => c.highestPrice), 1);

  const buyRow = cityBenchmarks.find((c) => c.city === buyCity) || cityBenchmarks[0];
  const sellRow = cityBenchmarks.find((c) => c.city === sellCity) || cityBenchmarks[cityBenchmarks.length - 1];
  const estimatedShipping = Math.max(45, buyRow.estimatedShippingToSP + sellRow.estimatedShippingToSP);
  const arbitrageSpread = sellRow.medianPrice - buyRow.lowestPrice - estimatedShipping;

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <section className="rounded-2xl border border-[#D4AF37]/25 bg-[#080D15] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#D4AF37]">
              Comparativo regional de exemplo · {selectedCategory} · Estimativas de mercado
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Preços por Cidade — {query || selectedCategory}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#A8B3C4]">
              Compare faixas médias, medianas e menores preços entre capitais e polos regionais. Os valores abaixo são <strong className="text-white">dados ilustrativos de exemplo</strong> calibrados à mediana atual; clique em qualquer cidade para abrir a busca real nos marketplaces.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0D1420] px-4 py-3 text-right">
            <p className="text-xs text-[#94A3B8]">Mediana base analisada</p>
            <p className="font-mono text-xl font-bold tabular-nums text-[#10E88A]">
              {formatBRL(stats.median || 2400)}
            </p>
          </div>
        </div>
      </section>

      {/* Visual City Price Range Bars */}
      <section className="rounded-2xl border border-white/10 bg-[#080D15] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-white">
            Distribuição de preços por cidade (menor · mediana · maior)
          </h2>
          <span className="text-xs text-[#94A3B8]">Dados de exemplo para comparação</span>
        </div>

        <div className="mt-5 space-y-4">
          {cityBenchmarks.map((row) => {
            const leftPct = Math.round((row.lowestPrice / maxHigh) * 100);
            const widthPct = Math.max(8, Math.round(((row.highestPrice - row.lowestPrice) / maxHigh) * 100));
            const medianPct = Math.round((row.medianPrice / maxHigh) * 100);
            const isSelected = row.city === activeCity;
            const urls = buildMarketplaceSearchUrls(query || selectedCategory, row.city, row.medianPrice);

            return (
              <div
                key={row.city}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isSelected
                    ? "border-[#10E88A]/50 bg-[#0A1614]"
                    : "border-white/8 bg-[#0B121D]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span className="font-semibold text-white">{row.city}</span>
                    <span className="text-[#94A3B8]">· Liquidez {row.liquidityLabel}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#10E88A]">Menor {formatBRL(row.lowestPrice)}</span>
                    <span className="text-[#F3C969]">Mediana {formatBRL(row.medianPrice)}</span>
                    <span className="text-[#94A3B8]">Maior {formatBRL(row.highestPrice)}</span>
                  </div>
                </div>

                {/* Range bar */}
                <div className="relative mt-3 h-2.5 w-full rounded-full bg-[#152030]">
                  <div
                    className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-[#10E88A]/70 via-[#D4AF37]/75 to-[#D4AF37]/40"
                    style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-1/2 h-4 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_#fff]"
                    style={{ left: `${medianPct}%` }}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onSelectCityForRadar(row.city)}
                    className="font-semibold text-[#10E88A] hover:underline"
                  >
                    Focar Radar em {row.city} →
                  </button>
                  <div className="flex items-center gap-3 text-[#94A3B8]">
                    <a
                      href={urls.OLX}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[#F3C969]"
                    >
                      OLX <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={urls["Mercado Livre"]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[#F3C969]"
                    >
                      Mercado Livre <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={urls["Facebook Marketplace"]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[#F3C969]"
                    >
                      Facebook <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Regional Arbitrage + Marketplace Comparison Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Arbitrage Simulator */}
        <section className="rounded-2xl border border-[#10E88A]/20 bg-[#080D15] p-5 sm:p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-semibold text-white">
            Simulador de Arbitragem entre Cidades
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Estimativa de diferença ao comprar pelo menor preço em uma cidade e revender pela mediana em outra (sem garantia de venda ou lucro).
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Cidade de compra</span>
              <select
                value={buyCity}
                onChange={(e) => setBuyCity(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white focus:border-[#10E88A] focus:outline-none"
              >
                {cityBenchmarks.map((c) => (
                  <option key={c.city} value={c.city}>
                    {c.city}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Cidade de revenda</span>
              <select
                value={sellCity}
                onChange={(e) => setSellCity(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white focus:border-[#10E88A] focus:outline-none"
              >
                {cityBenchmarks.map((c) => (
                  <option key={c.city} value={c.city}>
                    {c.city}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B121D] p-4 text-xs">
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span className="text-white">{formatBRL(buyRow.lowestPrice)}</span>
              <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
              <span className="text-[#F3C969]">{formatBRL(sellRow.medianPrice)}</span>
            </div>
            <div className="text-right">
              <p className="text-[#94A3B8]">
                Frete est.: <span className="font-mono text-white">{formatBRL(estimatedShipping)}</span>
              </p>
              <p
                className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                  arbitrageSpread > 0 ? "text-[#10E88A]" : "text-red-400"
                }`}
              >
                Spread est.: {formatBRL(arbitrageSpread)}
              </p>
            </div>
          </div>
        </section>

        {/* Marketplace Breakdown Table */}
        <section className="rounded-2xl border border-white/10 bg-[#080D15] p-5 sm:p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-semibold text-white">
            Comparativo por Marketplace (amostra atual)
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Resumo dos itens atualmente carregados no radar por canal.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#94A3B8]">
                  <th className="pb-2.5 font-medium">Marketplace</th>
                  <th className="pb-2.5 text-right font-medium">Itens</th>
                  <th className="pb-2.5 text-right font-medium">Menor</th>
                  <th className="pb-2.5 text-right font-medium">Mediana</th>
                  <th className="pb-2.5 text-right font-medium">Maior</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 font-mono tabular-nums">
                {marketplaceBreakdown.map((row) => (
                  <tr key={row.marketplace} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 font-sans font-medium text-white">
                      {row.marketplace}
                    </td>
                    <td className="py-2.5 text-right text-[#94A3B8]">{row.count}</td>
                    <td className="py-2.5 text-right text-[#10E88A]">
                      {row.count > 0 ? formatBRL(row.min) : "—"}
                    </td>
                    <td className="py-2.5 text-right text-[#F3C969]">
                      {row.count > 0 ? formatBRL(row.median) : "—"}
                    </td>
                    <td className="py-2.5 text-right text-[#CBD5E1]">
                      {row.count > 0 ? formatBRL(row.max) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <TrendingDown className="h-3.5 w-3.5 text-[#10E88A]" />
            Dica: OLX e Facebook costumam concentrar negociações diretas abaixo da mediana; Mercado Livre e Shopee servem como teto de referência.
          </p>
        </section>
      </div>
    </div>
  );
};
