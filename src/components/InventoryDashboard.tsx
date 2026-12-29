import React, { useMemo, useState } from "react";
import { Check, Package, Plus, Trash2 } from "lucide-react";
import type {
  CategoryId,
  InventoryItem,
  InventoryStatus,
  MarketplaceId,
} from "../types/radar";
import {
  ALL_CATEGORIES,
  ALL_MARKETPLACES,
  calculateInventorySummary,
  formatBRL,
} from "../utils/radarEngine";

interface InventoryDashboardProps {
  items: InventoryItem[];
  defaultCity: string;
  onAddItem: (item: Omit<InventoryItem, "id">) => void;
  onUpdateItem: (id: string, patch: Partial<InventoryItem>) => void;
  onDeleteItem: (id: string) => void;
}

const ALL_STATUSES: InventoryStatus[] = [
  "Comprado",
  "Em reparo",
  "Anunciado",
  "Vendido",
];

export const InventoryDashboard: React.FC<InventoryDashboardProps> = ({
  items,
  defaultCity,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
}) => {
  const [statusFilter, setStatusFilter] = useState<InventoryStatus | "Todos">("Todos");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryId>("Celulares");
  const [marketplace, setMarketplace] = useState<MarketplaceId>("OLX");
  const [city, setCity] = useState(defaultCity);
  const [status, setStatus] = useState<InventoryStatus>("Comprado");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [repairAndShippingCost, setRepairAndShippingCost] = useState("0");
  const [listedPrice, setListedPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [sellingItemId, setSellingItemId] = useState<string | null>(null);
  const [sellPriceInput, setSellPriceInput] = useState("");
  const [sellFeeInput, setSellFeeInput] = useState("0");

  const summary = useMemo(() => calculateInventorySummary(items), [items]);

  const filteredItems = useMemo(
    () =>
      statusFilter === "Todos"
        ? items
        : items.filter((it) => it.status === statusFilter),
    [items, statusFilter],
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const buyVal = Number(purchasePrice);
    const repairVal = Math.max(0, Number(repairAndShippingCost) || 0);
    const listVal = Number(listedPrice);

    if (!trimmedTitle) {
      setFormError("Informe o nome do produto comprado.");
      return;
    }
    if (!Number.isFinite(buyVal) || buyVal <= 0) {
      setFormError("Informe um custo de compra válido maior que zero.");
      return;
    }
    if (!Number.isFinite(listVal) || listVal <= 0) {
      setFormError("Informe o preço pretendido ou anunciado de venda.");
      return;
    }

    setFormError(null);
    onAddItem({
      title: trimmedTitle,
      category,
      marketplace,
      city: city.trim() || defaultCity,
      status,
      purchasePrice: buyVal,
      repairAndShippingCost: repairVal,
      listedPrice: listVal,
      soldPrice: status === "Vendido" ? listVal : null,
      sellingFees: 0,
      dateAdded: new Date().toISOString().slice(0, 10),
      notes: notes.trim(),
      isExample: false,
    });

    setTitle("");
    setPurchasePrice("");
    setRepairAndShippingCost("0");
    setListedPrice("");
    setNotes("");
  }

  function handleConfirmSale(item: InventoryItem) {
    const sold = Number(sellPriceInput);
    const fees = Math.max(0, Number(sellFeeInput) || 0);
    if (!Number.isFinite(sold) || sold <= 0) return;
    onUpdateItem(item.id, {
      status: "Vendido",
      soldPrice: sold,
      sellingFees: fees,
    });
    setSellingItemId(null);
  }

  return (
    <div className="space-y-6">
      {/* Header + KPI Row */}
      <section className="rounded-2xl border border-[#D4AF37]/25 bg-[#080D15] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#10E88A]">
              Gestão de revendas · Salvo automaticamente neste navegador
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Dashboard de Compras e Estoque
            </h1>
          </div>
          <p className="text-xs text-[#94A3B8]">
            {summary.counts.Comprado} comprados · {summary.counts["Em reparo"]} em reparo ·{" "}
            {summary.counts.Anunciado} anunciados · {summary.counts.Vendido} vendidos
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 lg:grid-cols-4">
          <div className="rounded-xl border border-white/8 bg-[#0B121D] p-4">
            <p className="text-xs text-[#94A3B8]">Capital em estoque</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
              {formatBRL(summary.investedInStock)}
            </p>
          </div>
          <div className="rounded-xl border border-white/8 bg-[#0B121D] p-4">
            <p className="text-xs text-[#94A3B8]">Valor anunciado em estoque</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#F3C969]">
              {formatBRL(summary.potentialStockValue)}
            </p>
          </div>
          <div className="rounded-xl border border-white/8 bg-[#0B121D] p-4">
            <p className="text-xs text-[#94A3B8]">Lucro líquido realizado</p>
            <p
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                summary.realizedProfit >= 0 ? "text-[#10E88A]" : "text-red-400"
              }`}
            >
              {formatBRL(summary.realizedProfit)}
            </p>
          </div>
          <div className="rounded-xl border border-white/8 bg-[#0B121D] p-4">
            <p className="text-xs text-[#94A3B8]">Receita / ROI realizado</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
              {formatBRL(summary.realizedRevenue)}{" "}
              <span className="text-sm text-[#10E88A]">({summary.realizedRoiPct}%)</span>
            </p>
          </div>
        </div>
      </section>

      {/* Add new purchase form */}
      <section className="rounded-2xl border border-white/10 bg-[#080D15] p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-white">
          Registrar nova compra no estoque
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-4">
            <label className="space-y-1 md:col-span-2">
              <span className="block text-xs text-[#94A3B8]">Produto</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: iPhone 13 128GB Meia-Noite"
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Categoria</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white focus:border-[#10E88A] focus:outline-none"
              >
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Status inicial</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InventoryStatus)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white focus:border-[#10E88A] focus:outline-none"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Custo de compra (R$)</span>
              <input
                type="number"
                min={0}
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="1900"
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Reparo / frete (R$)</span>
              <input
                type="number"
                min={0}
                value={repairAndShippingCost}
                onChange={(e) => setRepairAndShippingCost(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Preço alvo / venda (R$)</span>
              <input
                type="number"
                min={0}
                value={listedPrice}
                onChange={(e) => setListedPrice(e.target.value)}
                placeholder="2550"
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#10E88A] focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Origem</span>
              <select
                value={marketplace}
                onChange={(e) => setMarketplace(e.target.value as MarketplaceId)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white focus:border-[#10E88A] focus:outline-none"
              >
                {ALL_MARKETPLACES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs text-[#94A3B8]">Cidade</span>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white focus:border-[#10E88A] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 space-y-1">
              <span className="block text-xs text-[#94A3B8]">Observações (opcional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: bateria 89%, falta película, combinado retirada em mãos"
                className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-sm text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
              />
            </label>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#10E88A] px-4 py-2.5 text-xs font-semibold text-[#04110B] transition-colors hover:bg-[#34F5A0] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Adicionar ao estoque
            </button>
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {formError}
            </p>
          )}
        </form>
      </section>

      {/* Inventory Table / List */}
      <section className="rounded-2xl border border-white/10 bg-[#080D15] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-white">
            Controle de Estoque ({filteredItems.length})
          </h2>

          <div className="flex flex-wrap gap-1.5">
            {(["Todos", ...ALL_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                aria-pressed={statusFilter === st}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? "border-[#10E88A]/60 bg-[#10E88A]/14 text-[#10E88A]"
                    : "border-white/10 bg-[#0D1420] text-[#94A3B8] hover:text-white"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-white/12 py-10 text-center">
            <Package className="h-7 w-7 text-[#64748B]" />
            <p className="mt-2 text-sm text-[#CBD5E1]">Nenhum item neste status.</p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Registre uma compra acima ou clique em &quot;Registrar compra&quot; em qualquer card do Radar.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredItems.map((item) => {
              const totalCost = item.purchasePrice + item.repairAndShippingCost;
              const profit =
                item.status === "Vendido" && item.soldPrice !== null
                  ? item.soldPrice - item.sellingFees - totalCost
                  : item.listedPrice - totalCost;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-[#0B121D] p-4"
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                        <span className="font-semibold text-[#F3C969]">{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.marketplace}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.city}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.dateAdded}</span>
                        {item.isExample && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#CBD5E1]">Dado de exemplo</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-white">
                        {item.title}
                      </h3>
                      {item.notes && (
                        <p className="mt-0.5 text-xs text-[#94A3B8]">{item.notes}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-4 font-mono text-xs tabular-nums sm:shrink-0">
                      <div>
                        <span className="block font-sans text-[11px] text-[#94A3B8]">
                          Custo total
                        </span>
                        <span className="text-sm font-semibold text-white">
                          {formatBRL(totalCost)}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[#94A3B8]">
                          {item.status === "Vendido" ? "Vendido por" : "Preço alvo"}
                        </span>
                        <span className="text-sm font-semibold text-[#F3C969]">
                          {formatBRL(
                            item.status === "Vendido" && item.soldPrice !== null
                              ? item.soldPrice
                              : item.listedPrice,
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[11px] text-[#94A3B8]">
                          {item.status === "Vendido" ? "Lucro real" : "Lucro est."}
                        </span>
                        <span
                          className={`text-sm font-bold ${
                            profit >= 0 ? "text-[#10E88A]" : "text-red-400"
                          }`}
                        >
                          {formatBRL(profit)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status controls + inline sell bar */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ALL_STATUSES.map((st) => {
                        const active = item.status === st;
                        return (
                          <button
                            key={`${item.id}-${st}`}
                            type="button"
                            onClick={() => {
                              if (st === "Vendido" && item.status !== "Vendido") {
                                setSellingItemId(item.id);
                                setSellPriceInput(String(item.listedPrice));
                                setSellFeeInput(String(item.sellingFees || 0));
                              } else {
                                onUpdateItem(item.id, {
                                  status: st,
                                  soldPrice: st === "Vendido" ? item.soldPrice ?? item.listedPrice : null,
                                });
                              }
                            }}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                              active
                                ? st === "Vendido"
                                  ? "border-[#10E88A] bg-[#10E88A]/18 text-[#10E88A]"
                                  : "border-[#D4AF37] bg-[#D4AF37]/16 text-[#F3C969]"
                                : "border-white/10 text-[#94A3B8] hover:text-white"
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Excluir ${item.title} do estoque`}
                      className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir
                    </button>
                  </div>

                  {sellingItemId === item.id && (
                    <div className="mt-3 flex flex-wrap items-end gap-2.5 rounded-lg border border-[#10E88A]/35 bg-[#081312] p-3 text-xs">
                      <label className="space-y-1">
                        <span className="block text-[#CBD5E1]">Preço final vendido (R$)</span>
                        <input
                          type="number"
                          min={0}
                          value={sellPriceInput}
                          onChange={(e) => setSellPriceInput(e.target.value)}
                          className="w-36 rounded-md border border-white/15 bg-[#0D1420] px-2.5 py-1.5 font-mono text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[#CBD5E1]">Taxas / frete de venda (R$)</span>
                        <input
                          type="number"
                          min={0}
                          value={sellFeeInput}
                          onChange={(e) => setSellFeeInput(e.target.value)}
                          className="w-36 rounded-md border border-white/15 bg-[#0D1420] px-2.5 py-1.5 font-mono text-white"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleConfirmSale(item)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#10E88A] px-3 py-1.5 font-semibold text-[#04110B]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Confirmar venda
                      </button>
                      <button
                        type="button"
                        onClick={() => setSellingItemId(null)}
                        className="px-2 py-1.5 text-[#94A3B8] hover:text-white"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
