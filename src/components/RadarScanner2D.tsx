import React from "react";
import { Crosshair, ShieldAlert, TrendingDown } from "lucide-react";
import type { EnrichedListing } from "../types/radar";
import { formatBRL } from "../utils/radarEngine";

interface RadarScanner2DProps {
  listings: EnrichedListing[];
  discoveredCount: number;
  isScanning: boolean;
  lockedListingId: string | null;
  onSelectPin: (listing: EnrichedListing) => void;
  radiusKm: number;
  city: string;
}

export const RadarScanner2D: React.FC<RadarScanner2DProps> = ({
  listings,
  discoveredCount,
  isScanning,
  lockedListingId,
  onSelectPin,
  radiusKm,
  city,
}) => {
  const visibleListings = listings.slice(0, discoveredCount);
  const lockedListing =
    visibleListings.find((item) => item.id === lockedListingId) ||
    visibleListings[visibleListings.length - 1] ||
    null;

  return (
    <section
      aria-label="Radar 2D de varredura de anúncios"
      className="flex h-full flex-col justify-between rounded-2xl border border-[#10E88A]/20 bg-[#080D15]/90 p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#10E88A]">
            Varredura 2D · Raio {radiusKm >= 500 ? "Todo o Brasil" : `${radiusKm} km`} · {city}
          </p>
          <h2 className="mt-0.5 font-display text-xl font-semibold tracking-tight text-white">
            Radar de Oportunidades
          </h2>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
          {visibleListings.length}/{listings.length} alvos
        </span>
      </div>

      {/* Concentric 2D Radar Scope */}
      <div
        className="relative mx-auto my-4 aspect-square w-full max-w-[290px] sm:max-w-[310px]"
        data-testid="radar-2d-scope"
        data-scanning={isScanning ? "true" : "false"}
      >
        {/* Radar base plate */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-[#10E88A]/45 shadow-[inset_0_0_48px_rgba(16,232,138,0.16),0_0_32px_rgba(16,232,138,0.08)]"
          style={{
            background:
              "radial-gradient(circle, rgba(16,232,138,0.12) 0%, rgba(7,16,20,0.95) 68%, #05080D 100%)",
          }}
        />

        {/* Concentric distance rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[16%] rounded-full border border-[#10E88A]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[33%] rounded-full border border-[#10E88A]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[50%] rounded-full border border-dashed border-[#D4AF37]/30"
        />

        {/* Crosshair axes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-[#10E88A]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2 right-2 h-px -translate-y-1/2 bg-[#10E88A]/20"
        />

        {/* Cardinal degree ticks */}
        <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1.5 -translate-x-1/2 font-mono text-[9px] text-[#10E88A]/65">
          000°
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[9px] text-[#10E88A]/65">
          090°
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 font-mono text-[9px] text-[#10E88A]/65">
          180°
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[9px] text-[#10E88A]/65">
          270°
        </span>

        {/* Sweeping radar beam */}
        <div
          aria-hidden="true"
          className={`pvsr-radar-beam pointer-events-none absolute inset-0 rounded-full ${
            !isScanning ? "pvsr-paused opacity-35" : "opacity-100"
          }`}
          style={{
            background:
              "conic-gradient(from 0deg, rgba(16,232,138,0.42) 0deg, rgba(16,232,138,0.12) 34deg, transparent 74deg, transparent 360deg)",
          }}
        />

        {/* Center origin dot */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#F3C969] bg-[#10E88A] shadow-[0_0_12px_#10E88A]"
        />

        {/* Discovered Blips / Pins */}
        {visibleListings.map((item) => {
          const rad = ((item.radarAngleDeg - 90) * Math.PI) / 180;
          const dist = Math.min(43, Math.max(13, (item.radarRadiusPct / 100) * 44));
          const left = 50 + Math.cos(rad) * dist;
          const top = 50 + Math.sin(rad) * dist;
          const isLocked = lockedListing?.id === item.id;
          const isRisky = item.scam.level === "Crítico" || item.scam.level === "Alto";
          const pinColor = isRisky
            ? "bg-red-500 border-red-200 shadow-[0_0_12px_rgba(239,68,68,0.9)]"
            : item.isOpportunity
              ? "bg-[#10E88A] border-[#D4AF37] shadow-[0_0_12px_rgba(16,232,138,0.95)]"
              : "bg-[#F3C969] border-white/80 shadow-[0_0_10px_rgba(243,201,105,0.8)]";

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPin(item)}
              aria-label={`Travar mira em ${item.title} por ${formatBRL(item.price)}`}
              style={{ left: `${left}%`, top: `${top}%` }}
              className="group absolute -translate-x-1/2 -translate-y-1/2 p-2 focus-visible:outline-2 focus-visible:outline-[#10E88A]"
            >
              {/* Expanding discovery ping */}
              {isLocked && (
                <span
                  aria-hidden="true"
                  className={`pvsr-blip-ping pointer-events-none absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                    isRisky ? "border-red-400" : "border-[#10E88A]"
                  }`}
                />
              )}

              {/* Target-lock animated corner reticle */}
              {isLocked && (
                <span
                  key={`lock-${item.id}`}
                  aria-hidden="true"
                  className="pvsr-target-lock pointer-events-none absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2"
                >
                  <span className="absolute left-0 top-0 h-2.5 w-2.5 border-l-2 border-t-2 border-[#F3C969]" />
                  <span className="absolute right-0 top-0 h-2.5 w-2.5 border-r-2 border-t-2 border-[#F3C969]" />
                  <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 border-[#F3C969]" />
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b-2 border-r-2 border-[#F3C969]" />
                </span>
              )}

              {/* Core pin dot */}
              <span
                className={`block h-3 w-3 rounded-full border transition-transform group-hover:scale-125 ${pinColor}`}
              />
            </button>
          );
        })}
      </div>

      {/* Locked Target Readout */}
      <div className="rounded-xl border border-white/10 bg-[#0B121D] p-3.5">
        {lockedListing ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#F3C969]">
                <Crosshair className="h-3.5 w-3.5 text-[#10E88A]" />
                Mira travada · {lockedListing.marketplace}
              </span>
              <span className="font-mono text-[11px] text-[#94A3B8]">
                {lockedListing.isExample ? "Dado de exemplo" : lockedListing.sourceLabel}
              </span>
            </div>
            <p className="truncate text-sm font-semibold text-white">
              {lockedListing.title}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-base font-bold tabular-nums text-[#10E88A]">
                {formatBRL(lockedListing.price)}
              </span>
              <span className="inline-flex items-center gap-2 font-mono tabular-nums text-[#CBD5E1]">
                {lockedListing.discountVsMedianPct > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#10E88A]">
                    <TrendingDown className="h-3.5 w-3.5" />
                    -{lockedListing.discountVsMedianPct}% vs mediana
                  </span>
                )}
                {(lockedListing.scam.level === "Alto" || lockedListing.scam.level === "Crítico") && (
                  <span className="inline-flex items-center gap-1 text-red-400">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Risco {lockedListing.scam.level}
                  </span>
                )}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8]">
            Clique em <strong className="text-white">Radar</strong> para iniciar a varredura e travar a mira em cada oportunidade encontrada.
          </p>
        )}
      </div>
    </section>
  );
};
