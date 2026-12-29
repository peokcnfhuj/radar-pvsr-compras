import React, { useMemo, useState } from "react";
import { Calculator, TrendingUp } from "lucide-react";
import type { CategoryId, MarketplaceId, PriceHistoryPoint } from "../types/radar";
import {
  calculateResaleMargin,
  formatBRL,
  MARKETPLACE_FEE_PRESETS,
} from "../utils/radarEngine";

interface MarginCalculatorProps {
  initialPurchasePrice: number;
  initialRepairCost: number;
  initialResalePrice: number;
  initialMarketplace: MarketplaceId;
  activeLabel: string;
  historySeries: PriceHistoryPoint[];
  selectedCategory: CategoryId;
}

export const MarginCalculator: React.FC<MarginCalculatorProps> = ({
  initialPurchasePrice,
  initialRepairCost,
  initialResalePrice,
  initialMarketplace,
  activeLabel,
  historySeries,
  selectedCategory,
}) => {
  const [purchasePrice, setPurchasePrice] = useState(initialPurchasePrice);
  const [purchaseShipping, setPurchaseShipping] = useState(30);
  const [repairCost, setRepairCost] = useState(initialRepairCost);
  const [otherCosts, setOtherCosts] = useState(25);
  const [resalePrice, setResalePrice] = useState(initialResalePrice);
  const [resaleShipping, setResaleShipping] = useState(35);
  const [feePresetKey, setFeePresetKey] = useState<MarketplaceId | "Venda Direta">(
    initialMarketplace,
  );
  const [customFeePct, setCustomFeePct] = useState(
    MARKETPLACE_FEE_PRESETS[initialMarketplace].feePct,
  );
  const [customFixedFee, setCustomFixedFee] = useState(
    MARKETPLACE_FEE_PRESETS[initialMarketplace].fixedFee,
  );
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  // Sync when user clicks "Calcular margem" on another listing
  React.useEffect(() => {
    setPurchasePrice(initialPurchasePrice);
    setRepairCost(initialRepairCost);
    setResalePrice(initialResalePrice);
    setFeePresetKey(initialMarketplace);
    setCustomFeePct(MARKETPLACE_FEE_PRESETS[initialMarketplace].feePct);
    setCustomFixedFee(MARKETPLACE_FEE_PRESETS[initialMarketplace].fixedFee);
  }, [initialPurchasePrice, initialRepairCost, initialResalePrice, initialMarketplace]);

  const result = useMemo(
    () =>
      calculateResaleMargin({
        purchasePrice,
        purchaseShipping,
        repairCost,
        otherCosts,
        resalePrice,
        platformFeePct: customFeePct,
        platformFixedFee: customFixedFee,
        resaleShipping,
      }),
    [
      purchasePrice,
      purchaseShipping,
      repairCost,
      otherCosts,
      resalePrice,
      customFeePct,
      customFixedFee,
      resaleShipping,
    ],
  );

  // Build SVG line paths for Price History chart
  const chartModel = useMemo(() => {
    if (historySeries.length === 0) return null;
    const allValues = historySeries.flatMap((p) => [p.average, p.lowest]);
    const minVal = Math.min(...allValues) * 0.92;
    const maxVal = Math.max(...allValues) * 1.06;
    const range = Math.max(1, maxVal - minVal);
    const width = 440;
    const height = 165;
    const padX = 28;
    const padY = 18;

    const points = historySeries.map((pt, idx) => {
      const x =
        padX + (idx / Math.max(1, historySeries.length - 1)) * (width - padX * 2);
      const yAvg = height - padY - ((pt.average - minVal) / range) * (height - padY * 2);
      const yLow = height - padY - ((pt.lowest - minVal) / range) * (height - padY * 2);
      return { ...pt, x, yAvg, yLow };
    });

    const avgPath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.yAvg.toFixed(1)}`)
      .join(" ");
    const lowPath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.yLow.toFixed(1)}`)
      .join(" ");

    return { width, height, points, avgPath, lowPath };
  }, [historySeries]);

  const activePoint =
    chartModel && hoveredMonthIdx !== null
      ? chartModel.points[hoveredMonthIdx]
      : chartModel?.points[chartModel.points.length - 1];

  return (
    <section
      id="calculadora-margem"
      aria-label="Calculadora de margem de revenda e histórico de preços"
      className="grid gap-6 lg:grid-cols-12"
    >
      {/* Margin Calculator */}
      <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#080D15] p-5 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#D4AF37]">
              Simulação financeira · {activeLabel}
            </p>
            <h3 className="mt-0.5 inline-flex items-center gap-2 font-display text-lg font-semibold text-white">
              <Calculator className="h-4 w-4 text-[#10E88A]" />
              Calculadora de Margem e Revenda
            </h3>
          </div>
          <span className="text-[11px] text-[#94A3B8]">
            Estimativa · sem garantia de lucro
          </span>
        </div>

        {/* Channel fee preset buttons */}
        <div className="mt-4">
          <p className="mb-1.5 text-xs text-[#94A3B8]">Canal planejado de revenda (taxa)</p>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(MARKETPLACE_FEE_PRESETS) as Array<MarketplaceId | "Venda Direta">).map(
              (key) => {
                const active = feePresetKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setFeePresetKey(key);
                      setCustomFeePct(MARKETPLACE_FEE_PRESETS[key].feePct);
                      setCustomFixedFee(MARKETPLACE_FEE_PRESETS[key].fixedFee);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? "border-[#10E88A]/60 bg-[#10E88A]/14 text-[#10E88A]"
                        : "border-white/10 bg-[#0D1420] text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {MARKETPLACE_FEE_PRESETS[key].label}
                  </button>
                );
              },
            )}
          </div>
        </div>

        {/* Numeric Inputs Grid */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="block text-xs text-[#94A3B8]">Preço de compra (R$)</span>
            <input
              type="number"
              min={0}
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-xs text-[#94A3B8]">Frete de compra (R$)</span>
            <input
              type="number"
              min={0}
              value={purchaseShipping}
              onChange={(e) => setPurchaseShipping(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-xs text-[#94A3B8]">Reparos / limpeza (R$)</span>
            <input
              type="number"
              min={0}
              value={repairCost}
              onChange={(e) => setRepairCost(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-xs text-[#94A3B8]">Preço de revenda (R$)</span>
            <input
              type="number"
              min={0}
              value={resalePrice}
              onChange={(e) => setResalePrice(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-[#D4AF37]/40 bg-[#0D1420] px-3 py-2 font-mono text-sm font-semibold tabular-nums text-[#F3C969] focus:border-[#10E88A] focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-xs text-[#94A3B8]">Taxa plataforma (%)</span>
            <input
              type="number"
              min={0}
              max={60}
              step={0.5}
              value={customFeePct}
              onChange={(e) => setCustomFeePct(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-xs text-[#94A3B8]">Frete envio + outros (R$)</span>
            <input
              type="number"
              min={0}
              value={resaleShipping + otherCosts}
              onChange={(e) => {
                setResaleShipping(Number(e.target.value) || 0);
                setOtherCosts(0);
              }}
              className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
            />
          </label>
        </div>

        {/* Results Bar */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 sm:grid-cols-4">
          <div>
            <p className="text-[11px] text-[#94A3B8]">Custo total</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">
              {formatBRL(result.totalCost)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#94A3B8]">Taxas estimadas</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#CBD5E1]">
              {formatBRL(result.platformFeeTotal)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#94A3B8]">Lucro líquido est.</p>
            <p
              className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                result.netProfit >= 0 ? "text-[#10E88A]" : "text-red-400"
              }`}
            >
              {formatBRL(result.netProfit)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#94A3B8]">Margem / ROI est.</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#F3C969]">
              {result.marginPct}% / {result.roiPct}%
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span>
            Preço sugerido de revenda:{" "}
            <strong className="font-mono text-white">
              {formatBRL(result.suggestedConservativePrice)}
            </strong>{" "}
            (conservador) até{" "}
            <strong className="font-mono text-[#F3C969]">
              {formatBRL(result.suggestedTargetPrice)}
            </strong>{" "}
            (alvo)
          </span>
          <button
            type="button"
            onClick={() => setResalePrice(result.suggestedTargetPrice)}
            className="text-xs font-semibold text-[#10E88A] hover:underline"
          >
            Aplicar preço alvo
          </button>
        </div>
      </div>

      {/* Price History Chart */}
      <div className="rounded-2xl border border-white/10 bg-[#080D15] p-5 sm:p-6 lg:col-span-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#10E88A]">
              Série histórica de exemplo · {selectedCategory}
            </p>
            <h3 className="mt-0.5 inline-flex items-center gap-2 font-display text-lg font-semibold text-white">
              <TrendingUp className="h-4 w-4 text-[#D4AF37]" />
              Histórico de Preços (6 meses)
            </h3>
          </div>
          {activePoint && (
            <div className="text-right font-mono text-xs tabular-nums">
              <p className="text-[#F3C969]">{activePoint.month}</p>
              <p className="text-white">Médio {formatBRL(activePoint.average)}</p>
              <p className="text-[#10E88A]">Menor {formatBRL(activePoint.lowest)}</p>
            </div>
          )}
        </div>

        {chartModel && (
          <div className="mt-4">
            <svg
              viewBox={`0 0 ${chartModel.width} ${chartModel.height}`}
              className="h-44 w-full overflow-visible"
              role="img"
              aria-label={`Gráfico de evolução de preço médio e menor preço para ${selectedCategory}`}
            >
              {/* Horizontal reference lines */}
              {[0.2, 0.5, 0.8].map((ratio) => (
                <line
                  key={ratio}
                  x1={24}
                  x2={chartModel.width - 24}
                  y1={chartModel.height * ratio}
                  y2={chartModel.height * ratio}
                  stroke="rgba(148,163,184,0.12)"
                  strokeDasharray="3 4"
                />
              ))}

              {/* Average price line (Gold) */}
              <path
                d={chartModel.avgPath}
                fill="none"
                stroke="#D4AF37"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Lowest opportunity price line (Emerald) */}
              <path
                d={chartModel.lowPath}
                fill="none"
                stroke="#10E88A"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive points */}
              {chartModel.points.map((pt, idx) => (
                <g
                  key={pt.month}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  className="cursor-pointer"
                >
                  <circle cx={pt.x} cy={pt.yAvg} r="4.5" fill="#080D15" stroke="#D4AF37" strokeWidth="2" />
                  <circle cx={pt.x} cy={pt.yLow} r="4.5" fill="#080D15" stroke="#10E88A" strokeWidth="2" />
                  <text
                    x={pt.x}
                    y={chartModel.height - 2}
                    textAnchor="middle"
                    className="fill-[#94A3B8] font-mono text-[10px]"
                  >
                    {pt.month}
                  </text>
                </g>
              ))}
            </svg>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-4 rounded-sm bg-[#D4AF37]" />
                  Preço médio
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-4 rounded-sm bg-[#10E88A]" />
                  Menor oportunidade
                </span>
              </div>
              <span>Dados ilustrativos de tendência</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
