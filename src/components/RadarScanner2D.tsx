import React, { useEffect, useRef, useState } from "react";
import { ArrowDownRight, Crosshair, ShieldAlert, TrendingDown } from "lucide-react";
import type { EnrichedListing } from "../types/radar";
import { formatBRL } from "../utils/radarEngine";
import { isBeamPassingTarget } from "../utils/radar3dMath";

interface RadarScanner2DProps {
  listings: EnrichedListing[];
  discoveredCount: number;
  isScanning: boolean;
  lockedListingId: string | null;
  onSelectPin: (listing: EnrichedListing) => void;
  radiusKm: number;
  city: string;
}

const COMPASS_TICKS: Array<{
  angleDeg: number;
  cardinal?: string;
  degreeLabel: string;
}> = [
  { angleDeg: 0, cardinal: "N", degreeLabel: "000°" },
  { angleDeg: 45, degreeLabel: "045°" },
  { angleDeg: 90, cardinal: "L", degreeLabel: "090°" },
  { angleDeg: 135, degreeLabel: "135°" },
  { angleDeg: 180, cardinal: "S", degreeLabel: "180°" },
  { angleDeg: 225, degreeLabel: "225°" },
  { angleDeg: 270, cardinal: "O", degreeLabel: "270°" },
  { angleDeg: 315, degreeLabel: "315°" },
];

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
  const lockedIndex = visibleListings.findIndex((item) => item.id === lockedListingId);
  const effectiveLockedIdx =
    lockedIndex >= 0 ? lockedIndex : visibleListings.length > 0 ? visibleListings.length - 1 : -1;
  const lockedListing = effectiveLockedIdx >= 0 ? visibleListings[effectiveLockedIdx] : null;

  const scopeRef = useRef<HTMLDivElement | null>(null);
  const [beamAngleDeg, setBeamAngleDeg] = useState<number>(36);
  const isScanningRef = useRef(isScanning);
  isScanningRef.current = isScanning;

  // Live azimuth sweep shared between presentation (calm) and active search (fast)
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    let inViewport = true;
    let lastTs = performance.now();
    let angle = 36;
    let lastCommit = 0;

    const el = scopeRef.current;
    const io =
      el && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inViewport = entries[0]?.isIntersecting ?? true;
              if (inViewport) lastTs = performance.now();
            },
            { threshold: 0.05 },
          )
        : null;
    if (io && el) io.observe(el);

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (!inViewport || document.hidden) {
        lastTs = now;
        return;
      }
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const degPerSec = isScanningRef.current ? 155 : 54;
      angle = (angle + degPerSec * dt) % 360;

      // Throttle React state updates to ~30fps for zero jank on mobile while keeping CSS beam fluid
      if (now - lastCommit >= 32) {
        lastCommit = now;
        setBeamAngleDeg(angle);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      io?.disconnect();
    };
  }, []);

  const formattedAzimuth = `${String(Math.floor(beamAngleDeg)).padStart(3, "0")}°`;

  return (
    <section
      aria-label="Radar 2D de varredura de anúncios"
      className="flex h-full flex-col justify-between rounded-2xl border border-[#10E88A]/25 bg-[#080D15]/95 p-5 sm:p-6"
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
        <div className="text-right font-mono text-xs tabular-nums">
          <div className="text-[#F3C969]">AZ {formattedAzimuth}</div>
          <div className="text-[#94A3B8]">
            {visibleListings.length}/{listings.length} alvos
          </div>
        </div>
      </div>

      {/* Concentric 2D Radar Scope with Cardinal Points, Degrees, Sonar Echoes & Live Beam Lock */}
      <div
        ref={scopeRef}
        className="relative mx-auto my-5 aspect-square w-full max-w-[300px] sm:max-w-[324px]"
        data-testid="radar-2d-scope"
        data-scanning={isScanning ? "true" : "false"}
      >
        {/* Outer gold-emerald bezel */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-[#D4AF37]/45 shadow-[inset_0_0_52px_rgba(16,232,138,0.18),0_0_34px_rgba(16,232,138,0.12)]"
          style={{
            background:
              "radial-gradient(circle, rgba(16,232,138,0.15) 0%, rgba(7,17,22,0.96) 66%, #05080D 100%)",
          }}
        />

        {/* Inner compass ring */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[9%] rounded-full border border-[#10E88A]/30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[24%] rounded-full border border-[#10E88A]/22"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[40%] rounded-full border border-dashed border-[#D4AF37]/30"
        />

        {/* Cardinal & diagonal crosshair axes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[9%] bottom-[9%] w-px -translate-x-1/2 bg-[#10E88A]/22"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-[9%] right-[9%] h-px -translate-y-1/2 bg-[#10E88A]/22"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[12%] bottom-[12%] w-px -translate-x-1/2 rotate-45 bg-[#10E88A]/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[12%] bottom-[12%] w-px -translate-x-1/2 -rotate-45 bg-[#10E88A]/10"
        />

        {/* Expanding Sonar Echoes (active in both presentation and live search) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[9%] rounded-full border border-[#10E88A]/55 ${
            isScanning ? "pvsr-sonar-echo-fast" : "pvsr-sonar-echo"
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[9%] rounded-full border border-[#D4AF37]/40 ${
            isScanning ? "pvsr-sonar-echo-fast" : "pvsr-sonar-echo"
          }`}
          style={{ animationDelay: isScanning ? "1.05s" : "1.8s" }}
        />

        {/* Cardinal Points (N, L, S, O) & 8 Degree Markers (000°..315°) */}
        {COMPASS_TICKS.map((tick) => {
          const rad = ((tick.angleDeg - 90) * Math.PI) / 180;
          const labelDist = tick.cardinal ? 45.2 : 45.4;
          const left = 50 + Math.cos(rad) * labelDist;
          const top = 50 + Math.sin(rad) * labelDist;

          return (
            <span
              key={tick.degreeLabel}
              aria-hidden="true"
              style={{ left: `${left}%`, top: `${top}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 select-none text-center leading-none"
            >
              {tick.cardinal ? (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#05080D]/90 px-1 py-0.5 font-mono text-[9px] font-bold tracking-tight">
                  <span className="text-[#F3C969]">{tick.cardinal}</span>
                  <span className="text-[#10E88A]/75">{tick.degreeLabel}</span>
                </span>
              ) : (
                <span className="font-mono text-[8px] text-[#10E88A]/55">
                  {tick.degreeLabel}
                </span>
              )}
            </span>
          );
        })}

        {/* Live Sweeping Radar Beam synced to beamAngleDeg */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[9%] rounded-full"
          style={{
            transform: `rotate(${beamAngleDeg}deg)`,
            background: isScanning
              ? "conic-gradient(from -58deg, transparent 0deg, rgba(16,232,138,0.06) 24deg, rgba(16,232,138,0.28) 50deg, rgba(16,232,138,0.68) 58deg, transparent 60deg, transparent 360deg)"
              : "conic-gradient(from -48deg, transparent 0deg, rgba(16,232,138,0.04) 20deg, rgba(16,232,138,0.2) 44deg, rgba(16,232,138,0.5) 48deg, transparent 50deg, transparent 360deg)",
          }}
        >
          {/* Crisp leading sweep needle at 0deg (top) */}
          <div
            className="absolute left-1/2 top-0 h-1/2 w-[1.5px] -translate-x-1/2"
            style={{
              background:
                "linear-gradient(to top, rgba(16,232,138,0.2), #10E88A 70%, #F3C969 100%)",
              boxShadow: "0 0 8px rgba(16,232,138,0.9)",
            }}
          />
        </div>

        {/* Center origin beacon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#F3C969] bg-[#10E88A] shadow-[0_0_14px_#10E88A]"
        />

        {/* Discovered Numbered Pins (matching 3D disk pin numbers #1, #2, #3...) */}
        {visibleListings.map((item, idx) => {
          const pinNum = idx + 1;
          const rad = ((item.radarAngleDeg - 90) * Math.PI) / 180;
          const dist = Math.min(37, Math.max(12, (item.radarRadiusPct / 100) * 37));
          const left = 50 + Math.cos(rad) * dist;
          const top = 50 + Math.sin(rad) * dist;

          const isLocked = lockedListing?.id === item.id;
          const isBeamHit = isBeamPassingTarget(beamAngleDeg, item.radarAngleDeg, 22);
          const isRisky = item.scam.level === "Crítico" || item.scam.level === "Alto";

          const pinBadgeClass = isRisky
            ? "bg-red-500 text-white border-red-200 shadow-[0_0_12px_rgba(239,68,68,0.95)]"
            : item.isOpportunity
              ? "bg-[#10E88A] text-[#04110B] border-[#F3C969] shadow-[0_0_14px_rgba(16,232,138,0.95)]"
              : "bg-[#F3C969] text-[#05080D] border-white/90 shadow-[0_0_12px_rgba(243,201,105,0.85)]";

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPin(item)}
              aria-label={`Pino ${pinNum}: abrir ${item.title} por ${formatBRL(item.price)}`}
              style={{ left: `${left}%`, top: `${top}%` }}
              className="group absolute -translate-x-1/2 -translate-y-1/2 p-1.5 focus-visible:outline-2 focus-visible:outline-[#10E88A]"
            >
              {/* Expanding discovery/beam-hit ping */}
              {(isLocked || isBeamHit) && (
                <span
                  aria-hidden="true"
                  className={`pvsr-blip-ping pointer-events-none absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                    isRisky ? "border-red-400" : "border-[#10E88A]"
                  }`}
                />
              )}

              {/* Target-lock reticle: snaps cleanly on locked target OR flashes as beam sweeps past */}
              {(isLocked || isBeamHit) && (
                <span
                  key={isLocked ? `lock-${item.id}` : `sweep-${item.id}`}
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${
                    isLocked ? "pvsr-target-lock h-10 w-10" : "h-8 w-8 opacity-85"
                  }`}
                >
                  <span
                    className={`absolute left-0 top-0 h-2.5 w-2.5 border-l-2 border-t-2 ${
                      isLocked ? "border-[#F3C969]" : "border-[#10E88A]"
                    }`}
                  />
                  <span
                    className={`absolute right-0 top-0 h-2.5 w-2.5 border-r-2 border-t-2 ${
                      isLocked ? "border-[#F3C969]" : "border-[#10E88A]"
                    }`}
                  />
                  <span
                    className={`absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 ${
                      isLocked ? "border-[#F3C969]" : "border-[#10E88A]"
                    }`}
                  />
                  <span
                    className={`absolute bottom-0 right-0 h-2.5 w-2.5 border-b-2 border-r-2 ${
                      isLocked ? "border-[#F3C969]" : "border-[#10E88A]"
                    }`}
                  />
                </span>
              )}

              {/* Numbered pin core */}
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[10px] font-bold transition-transform group-hover:scale-125 ${
                  isBeamHit ? "scale-115" : ""
                } ${pinBadgeClass}`}
              >
                {pinNum}
              </span>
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
                Pino #{effectiveLockedIdx + 1} travado · {lockedListing.marketplace}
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
              <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-[#CBD5E1]">
                {lockedListing.discountVsMedianPct > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#10E88A]">
                    <TrendingDown className="h-3.5 w-3.5" />
                    -{lockedListing.discountVsMedianPct}% vs mediana
                  </span>
                )}
                {(lockedListing.scam.level === "Alto" ||
                  lockedListing.scam.level === "Crítico") && (
                  <span className="inline-flex items-center gap-1 text-red-400">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Risco {lockedListing.scam.level}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onSelectPin(lockedListing)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#10E88A]/40 bg-[#10E88A]/12 px-2 py-0.5 font-sans text-[11px] font-semibold text-[#10E88A] hover:bg-[#10E88A]/25"
                >
                  Ver card
                  <ArrowDownRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8]">
            Clique em <strong className="text-white">Radar</strong> para varrer os marketplaces. Cada alvo achado aparece numerado aqui e em 3D sobre o disco acima.
          </p>
        )}
      </div>
    </section>
  );
};
