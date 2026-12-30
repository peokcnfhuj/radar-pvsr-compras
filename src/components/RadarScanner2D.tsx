import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownRight, Crosshair, ShieldAlert, TrendingDown } from "lucide-react";
import type { CategoryId, EnrichedListing } from "../types/radar";
import type { DiskSculptureId } from "../utils/radar3dMath";
import { formatBRL } from "../utils/radarEngine";
import { isBeamPassingTarget } from "../utils/radar3dMath";
import { resolveRadarObject } from "../utils/radarObjectResolver";
import { RadarObjectIllustration } from "./RadarObjectIllustrations";

interface RadarScanner2DProps {
  listings: EnrichedListing[];
  discoveredCount: number;
  isScanning: boolean;
  lockedListingId: string | null;
  onSelectPin: (listing: EnrichedListing) => void;
  radiusKm: number;
  city: string;
  query: string;
  selectedCategory: CategoryId;
  activeSculptureId: DiskSculptureId;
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
  query,
  selectedCategory,
  activeSculptureId,
}) => {
  const visibleListings = listings.slice(0, discoveredCount);
  const lockedIndex = visibleListings.findIndex((item) => item.id === lockedListingId);
  const effectiveLockedIdx =
    lockedIndex >= 0 ? lockedIndex : visibleListings.length > 0 ? visibleListings.length - 1 : -1;
  const lockedListing = effectiveLockedIdx >= 0 ? visibleListings[effectiveLockedIdx] : null;

  const targetObject = useMemo(
    () =>
      resolveRadarObject({
        query,
        selectedCategory,
        activeSculptureId,
      }),
    [query, selectedCategory, activeSculptureId],
  );

  const scopeRef = useRef<HTMLDivElement | null>(null);
  const [beamAngleDeg, setBeamAngleDeg] = useState<number>(36);
  const isScanningRef = useRef(isScanning);
  isScanningRef.current = isScanning;

  // Live azimuth sweep shared between standby (calm) and active search (fast)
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
      const degPerSec = isScanningRef.current ? 160 : 52;
      angle = (angle + degPerSec * dt) % 360;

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
  const hasVisibleTargets = visibleListings.length > 0;
  const searchLabel = query.trim() || targetObject.shortLabelPtBr;

  return (
    <section
      aria-label="Radar 2D de varredura de anúncios"
      className="flex h-full flex-col justify-between rounded-2xl border border-[#10E88A]/25 bg-[#070C14]/95 p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#10E88A]">
            Varredura 2D · Raio {radiusKm >= 500 ? "Todo o Brasil" : `${radiusKm} km`} · {city}
          </p>
          <h2 className="mt-0.5 font-display text-xl font-semibold tracking-tight text-white">
            Radar de Oportunidades
          </h2>
        </div>
        <div className="shrink-0 text-right font-mono text-xs tabular-nums">
          <div className="text-[#E5BE5C]">AZ {formattedAzimuth}</div>
          <div className="text-[#94A3B8]">
            {visibleListings.length}/{listings.length} alvos
          </div>
        </div>
      </div>

      {/* Concentric 2D Radar Scope with Center 2D Object Illustration, Cardinal Points, Degrees, Sonar Echoes & Live Object Pins */}
      <div
        ref={scopeRef}
        className="relative mx-auto my-5 aspect-square w-full max-w-[320px] sm:max-w-[356px]"
        data-testid="radar-2d-scope"
        data-scanning={isScanning ? "true" : "false"}
        data-radar-object={targetObject.id}
      >
        {/* Outer brushed-gold & deep obsidian bezel */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-[#C89F38]/50 shadow-[inset_0_0_54px_rgba(16,232,138,0.14),0_0_32px_rgba(16,232,138,0.1)]"
          style={{
            background:
              "radial-gradient(circle, rgba(16,232,138,0.13) 0%, rgba(7,16,22,0.97) 64%, #05080F 100%)",
          }}
        />

        {/* Fine concentric distance rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[8.5%] rounded-full border border-[#10E88A]/28"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[22%] rounded-full border border-[#10E88A]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[35%] rounded-full border border-dashed border-[#C89F38]/32"
        />

        {/* Cardinal & diagonal crosshair axes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[8.5%] bottom-[8.5%] w-px -translate-x-1/2 bg-[#10E88A]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-[8.5%] right-[8.5%] h-px -translate-y-1/2 bg-[#10E88A]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[12%] bottom-[12%] w-px -translate-x-1/2 rotate-45 bg-[#10E88A]/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[12%] bottom-[12%] w-px -translate-x-1/2 -rotate-45 bg-[#10E88A]/10"
        />

        {/* Expanding Sonar Echoes (always alive in standby and faster during active search) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[8.5%] rounded-full border border-[#10E88A]/50 ${
            isScanning ? "pvsr-sonar-echo-fast" : "pvsr-sonar-echo"
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[8.5%] rounded-full border border-[#C89F38]/38 ${
            isScanning ? "pvsr-sonar-echo-fast" : "pvsr-sonar-echo"
          }`}
          style={{ animationDelay: isScanning ? "1.05s" : "1.8s" }}
        />

        {/* Cardinal Points (N, L, S, O) & 8 Degree Markers (000°..315°) */}
        {COMPASS_TICKS.map((tick) => {
          const rad = ((tick.angleDeg - 90) * Math.PI) / 180;
          const labelDist = tick.cardinal ? 45.2 : 45.5;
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
                <span className="inline-flex items-center gap-0.5 rounded bg-[#05080F]/90 px-1 py-0.5 font-mono text-[9px] font-bold tracking-tight">
                  <span className="text-[#E5BE5C]">{tick.cardinal}</span>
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
          className="pointer-events-none absolute inset-[8.5%] rounded-full"
          style={{
            transform: `rotate(${beamAngleDeg}deg)`,
            background: isScanning
              ? "conic-gradient(from -58deg, transparent 0deg, rgba(16,232,138,0.05) 24deg, rgba(16,232,138,0.24) 50deg, rgba(16,232,138,0.58) 58deg, transparent 60deg, transparent 360deg)"
              : "conic-gradient(from -48deg, transparent 0deg, rgba(16,232,138,0.03) 20deg, rgba(16,232,138,0.16) 44deg, rgba(16,232,138,0.42) 48deg, transparent 50deg, transparent 360deg)",
          }}
        >
          <div
            className="absolute left-1/2 top-0 h-1/2 w-[1.5px] -translate-x-1/2"
            style={{
              background:
                "linear-gradient(to top, rgba(16,232,138,0.18), #10E88A 70%, #E5BE5C 100%)",
              boxShadow: "0 0 8px rgba(16,232,138,0.8)",
            }}
          />
        </div>

        {/* Center Handcrafted 2D Object Showcase — NEVER EMPTY (standby, active scan, and orbiting results) */}
        <div
          data-testid="radar-2d-center-object"
          data-object-id={targetObject.id}
          className={`pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center transition-all duration-300 ${
            hasVisibleTargets ? "z-10 scale-[0.76]" : "z-10 scale-100"
          }`}
        >
          {/* Precision reticle brackets framing the searched 2D object */}
          <div
            className={`relative flex items-center justify-center rounded-full border transition-all duration-300 ${
              isScanning
                ? "h-[118px] w-[118px] border-[#10E88A]/65 bg-[#061318]/88 shadow-[0_0_28px_rgba(16,232,138,0.22)]"
                : "h-[112px] w-[112px] border-[#C89F38]/45 bg-[#060E16]/86 shadow-[0_0_20px_rgba(200,159,56,0.14)]"
            }`}
          >
            {/* Corner lock ticks */}
            <span className="absolute -left-1 -top-1 h-3 w-3 rounded-tl border-l-2 border-t-2 border-[#E5BE5C]" />
            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-tr border-r-2 border-t-2 border-[#E5BE5C]" />
            <span className="absolute -bottom-1 -left-1 h-3 w-3 rounded-bl border-b-2 border-l-2 border-[#E5BE5C]" />
            <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-br border-b-2 border-r-2 border-[#E5BE5C]" />

            <RadarObjectIllustration
              objectId={targetObject.id}
              className={`h-[88px] w-[88px] drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)] transition-transform duration-300 ${
                isScanning ? "scale-105" : "scale-100"
              }`}
            />
          </div>

          {/* Crisp object caption directly under the center drawing */}
          <div className="mt-1.5 max-w-[168px] truncate rounded-md border border-[#C89F38]/40 bg-[#050911]/94 px-2 py-0.5 text-center font-mono text-[10px] font-semibold text-[#E5BE5C] shadow-md">
            {isScanning
              ? `Procurando: ${targetObject.shortLabelPtBr}`
              : hasVisibleTargets
                ? `${targetObject.shortLabelPtBr} · ${visibleListings.length} alvo${visibleListings.length === 1 ? "" : "s"}`
                : `Em foco: ${targetObject.shortLabelPtBr}`}
          </div>
        </div>

        {/* Discovered Targets: Top 16 2D Object Drawings + Numbered Pins (#1..#16) evenly distributed around the scope */}
        {visibleListings.slice(0, 16).map((item, idx, arr) => {
          const pinNum = idx + 1;
          // Distribute pins cleanly around 360° using golden-angle spacing + dual concentric orbits to prevent overlap
          const baseAngle = arr.length <= 6
            ? item.radarAngleDeg
            : (idx * (360 / arr.length) + 18) % 360;
          const rad = ((baseAngle - 90) * Math.PI) / 180;
          const orbitTier = idx % 2 === 0 ? 37.5 : 29.5;
          const left = 50 + Math.cos(rad) * orbitTier;
          const top = 50 + Math.sin(rad) * orbitTier;

          const isLocked = lockedListing?.id === item.id;
          const isBeamHit = isBeamPassingTarget(beamAngleDeg, baseAngle, 22);
          const isRisky = item.scam.level === "Crítico" || item.scam.level === "Alto";

          const pinObject = resolveRadarObject({
            query: `${item.title} ${query}`,
            selectedCategory: item.category,
            activeSculptureId,
          });

          const frameClass = isRisky
            ? "border-red-400/90 bg-[#1B0A0D]/95 shadow-[0_0_14px_rgba(239,68,68,0.55)]"
            : isLocked
              ? "border-[#E5BE5C] bg-[#071A17]/96 shadow-[0_0_18px_rgba(229,190,92,0.55)]"
              : item.isOpportunity
                ? "border-[#10E88A]/85 bg-[#061813]/94 shadow-[0_0_14px_rgba(16,232,138,0.45)]"
                : "border-[#C89F38]/70 bg-[#0A111D]/94 shadow-[0_0_10px_rgba(200,159,56,0.3)]";

          const numberBadgeClass = isRisky
            ? "bg-red-500 text-white"
            : item.isOpportunity
              ? "bg-[#10E88A] text-[#04110B]"
              : "bg-[#E5BE5C] text-[#05080F]";

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPin(item)}
              data-testid={`radar-2d-pin-${pinNum}`}
              data-pin-object={pinObject.id}
              title={`#${pinNum} · ${item.title} — ${formatBRL(item.price)} (${item.marketplace})`}
              aria-label={`Pino ${pinNum}: abrir ${item.title} por ${formatBRL(item.price)}`}
              style={{ left: `${left}%`, top: `${top}%` }}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 p-1 transition-transform focus-visible:outline-2 focus-visible:outline-[#10E88A] ${
                isLocked ? "z-30 scale-110" : isBeamHit ? "z-25 scale-105" : "z-20 hover:z-30 hover:scale-115"
              }`}
            >
              {/* Expanding discovery/beam-hit sonar echo */}
              {(isLocked || isBeamHit) && (
                <span
                  aria-hidden="true"
                  className={`pvsr-blip-ping pointer-events-none absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                    isRisky ? "border-red-400" : "border-[#10E88A]"
                  }`}
                />
              )}

              {/* Target-lock corner reticle snapping cleanly on locked target or beam sweep */}
              {(isLocked || isBeamHit) && (
                <span
                  key={isLocked ? `lock-${item.id}` : `sweep-${item.id}`}
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${
                    isLocked ? "pvsr-target-lock h-12 w-12" : "h-10 w-10 opacity-85"
                  }`}
                >
                  <span
                    className={`absolute left-0 top-0 h-2.5 w-2.5 border-l-2 border-t-2 ${
                      isLocked ? "border-[#E5BE5C]" : "border-[#10E88A]"
                    }`}
                  />
                  <span
                    className={`absolute right-0 top-0 h-2.5 w-2.5 border-r-2 border-t-2 ${
                      isLocked ? "border-[#E5BE5C]" : "border-[#10E88A]"
                    }`}
                  />
                  <span
                    className={`absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 ${
                      isLocked ? "border-[#E5BE5C]" : "border-[#10E88A]"
                    }`}
                  />
                  <span
                    className={`absolute bottom-0 right-0 h-2.5 w-2.5 border-b-2 border-r-2 ${
                      isLocked ? "border-[#E5BE5C]" : "border-[#10E88A]"
                    }`}
                  />
                </span>
              )}

              {/* 2D Object Token + Numbered Pin Badge */}
              <span
                className={`relative flex h-8 w-8 items-center justify-center rounded-full border transition-all ${frameClass}`}
              >
                <RadarObjectIllustration
                  objectId={pinObject.id}
                  compact
                  className="h-6 w-6"
                />
                <span
                  className={`absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#05080F] px-0.5 font-mono text-[9px] font-extrabold leading-none ${numberBadgeClass}`}
                >
                  {pinNum}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Locked Target Readout OR Active Search Target Summary */}
      <div className="rounded-xl border border-white/10 bg-[#0A111C] p-3.5">
        {lockedListing ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#E5BE5C]">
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
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#C89F38]/35 bg-[#060D16]">
              <RadarObjectIllustration objectId={targetObject.id} compact className="h-8 w-8" />
            </div>
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              {isScanning ? (
                <>
                  Varrendo fontes reais atrás de{" "}
                  <strong className="text-[#10E88A]">{searchLabel}</strong> ({targetObject.labelPtBr}). Os alvos travam aqui um a um com número e preço.
                </>
              ) : (
                <>
                  Alvo pronto no radar:{" "}
                  <strong className="text-[#E5BE5C]">{targetObject.labelPtBr}</strong>. Clique em{" "}
                  <strong className="text-white">Radar</strong> para varrer os marketplaces e travar cada oferta numerada aqui e no disco 3D.
                </>
              )}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
