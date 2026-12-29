import React from "react";
import { Pause, Play } from "lucide-react";
import type { CategoryId } from "../types/radar";
import { ALL_CATEGORIES } from "../utils/radarEngine";

interface CategoryTurntable3DProps {
  selectedCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
  isSpinning: boolean;
  onToggleSpin: () => void;
}

/**
 * Esculturas 3D isométricas vetoriais próprias da marca Radar PVSR,
 * sem caixas de fundo, com iluminação verde-radar e acabamento dourado metálico.
 */
function CategorySculpture3D({
  category,
  active,
}: {
  category: CategoryId;
  active: boolean;
}) {
  const accent = active ? "#10E88A" : "#D4AF37";
  const rim = active ? "#6EE7B7" : "#F3C969";

  switch (category) {
    case "Veículos":
      return (
        <svg viewBox="0 0 64 52" className="h-11 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <ellipse cx="32" cy="45" rx="24" ry="5" fill="rgba(16,232,138,0.16)" />
          <path d="M9 32 L15 21 L27 16 L44 16 L54 24 L56 33 L52 37 L12 37 Z" fill="#131D2B" stroke={accent} strokeWidth="1.6" />
          <path d="M18 22 L27 18 L42 18 L49 24 L18 24 Z" fill="#0B131D" stroke={rim} strokeWidth="1.2" />
          <path d="M10 30 L55 30" stroke={accent} strokeWidth="1" opacity="0.6" />
          <circle cx="20" cy="37" r="5.2" fill="#070B11" stroke={rim} strokeWidth="1.8" />
          <circle cx="20" cy="37" r="1.8" fill={accent} />
          <circle cx="46" cy="37" r="5.2" fill="#070B11" stroke={rim} strokeWidth="1.8" />
          <circle cx="46" cy="37" r="1.8" fill={accent} />
          <rect x="51" y="27" width="4" height="2.4" rx="1" fill="#10E88A" />
        </svg>
      );
    case "Celulares":
      return (
        <svg viewBox="0 0 64 52" className="h-11 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <ellipse cx="32" cy="46" rx="16" ry="4" fill="rgba(16,232,138,0.18)" />
          <path d="M23 7 L43 9 L41 43 L21 41 Z" fill="#0E1724" stroke={accent} strokeWidth="1.7" />
          <path d="M43 9 L46 11 L44 45 L41 43 Z" fill="#293548" stroke={rim} strokeWidth="1" />
          <path d="M25 11 L40 12.5 L38.5 38.5 L23.5 37 Z" fill="#081C19" stroke="#10E88A" strokeWidth="1" opacity="0.85" />
          <line x1="29" y1="13" x2="36" y2="13.7" stroke={rim} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="31" cy="25" r="4.5" fill="none" stroke="#10E88A" strokeWidth="1.2" opacity="0.8" />
          <circle cx="31" cy="25" r="1.6" fill={rim} />
        </svg>
      );
    case "Eletrônicos":
      return (
        <svg viewBox="0 0 64 52" className="h-11 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <ellipse cx="32" cy="45" rx="22" ry="4.5" fill="rgba(16,232,138,0.16)" />
          <path d="M16 11 L46 11 L44 31 L14 31 Z" fill="#0C1722" stroke={accent} strokeWidth="1.6" />
          <path d="M18.5 14 L43 14 L41.5 28.5 L17 28.5 Z" fill="#08201B" stroke="#10E88A" strokeWidth="0.9" />
          <path d="M14 31 L44 31 L54 40 L8 40 Z" fill="#182334" stroke={rim} strokeWidth="1.5" />
          <path d="M25 36.5 L37 36.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M21 23 L27 19 L33 22 L39 17" fill="none" stroke="#10E88A" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "Games":
      return (
        <svg viewBox="0 0 64 52" className="h-11 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <ellipse cx="32" cy="45" rx="21" ry="4.5" fill="rgba(16,232,138,0.16)" />
          <path
            d="M17 20 C12 20 9 28 11 36 C12 40 16 40 19 36 L24 31 L40 31 L45 36 C48 40 52 40 53 36 C55 28 52 20 47 20 L39 18 L25 18 Z"
            fill="#131C2B"
            stroke={accent}
            strokeWidth="1.6"
          />
          <path d="M19 25 H25 M22 22 V28" stroke={rim} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="42" cy="23.5" r="1.5" fill="#10E88A" />
          <circle cx="45.5" cy="26.5" r="1.5" fill={rim} />
          <circle cx="38.5" cy="26.5" r="1.5" fill={rim} />
          <circle cx="42" cy="29" r="1.5" fill="#10E88A" />
        </svg>
      );
    case "Móveis":
      return (
        <svg viewBox="0 0 64 52" className="h-11 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <ellipse cx="32" cy="46" rx="19" ry="4" fill="rgba(212,175,55,0.16)" />
          <path d="M18 13 L46 13 L44 28 L20 28 Z" fill="#151E2E" stroke={accent} strokeWidth="1.6" />
          <path d="M14 27 L50 27 L48 35 L16 35 Z" fill="#1C273A" stroke={rim} strokeWidth="1.5" />
          <path d="M15 21 L19 21 L19 35 L14 35 Z" fill="#0F1724" stroke={accent} strokeWidth="1.2" />
          <path d="M45 21 L49 21 L50 35 L45 35 Z" fill="#0F1724" stroke={accent} strokeWidth="1.2" />
          <path d="M21 35 L18 44 M43 35 L46 44 M32 35 L32 43" stroke={rim} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "Moda":
      return (
        <svg viewBox="0 0 64 52" className="h-11 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <ellipse cx="32" cy="45" rx="22" ry="4.5" fill="rgba(212,175,55,0.16)" />
          <path
            d="M12 34 L17 17 L27 21 L34 19 L42 27 L53 31 C56 32 56 38 52 39 L13 39 Z"
            fill="#141E2D"
            stroke={accent}
            strokeWidth="1.6"
          />
          <path d="M12 35.5 L54 35.5" stroke={rim} strokeWidth="2.1" />
          <path d="M28 22 L33 25 M32 24 L37 27" stroke="#10E88A" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M19 31 L34 27" stroke={rim} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "Ferramentas":
      return (
        <svg viewBox="0 0 64 52" className="h-11 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <ellipse cx="32" cy="45" rx="19" ry="4" fill="rgba(16,232,138,0.16)" />
          <path d="M18 15 L44 15 L44 26 L26 26 L22 40 L14 40 L18 25 Z" fill="#131D2B" stroke={accent} strokeWidth="1.6" />
          <rect x="44" y="17.5" width="7" height="6" rx="1" fill="#233146" stroke={rim} strokeWidth="1.3" />
          <line x1="51" y1="20.5" x2="57" y2="20.5" stroke="#10E88A" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="12" y="38" width="15" height="5" rx="1.5" fill="#1E293B" stroke={rim} strokeWidth="1.3" />
          <line x1="25" y1="20" x2="36" y2="20" stroke="#10E88A" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "Casa":
      return (
        <svg viewBox="0 0 64 52" className="h-11 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <ellipse cx="32" cy="46" rx="19" ry="4" fill="rgba(212,175,55,0.16)" />
          <rect x="17" y="12" width="30" height="30" rx="4" fill="#131D2B" stroke={accent} strokeWidth="1.6" />
          <rect x="21" y="16" width="22" height="7" rx="1.5" fill="#0A1B19" stroke={rim} strokeWidth="1.1" />
          <circle cx="26" cy="19.5" r="1.5" fill="#10E88A" />
          <circle cx="32" cy="19.5" r="1.5" fill={rim} />
          <path d="M25 27 H39 L37 37 H27 Z" fill="#1C293D" stroke={rim} strokeWidth="1.3" />
          <path d="M38 29 C41 29 41 34 38 34" fill="none" stroke={rim} strokeWidth="1.3" />
          <line x1="15" y1="42" x2="49" y2="42" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}

export const CategoryTurntable3D: React.FC<CategoryTurntable3DProps> = ({
  selectedCategory,
  onSelectCategory,
  isSpinning,
  onToggleSpin,
}) => {
  const radiusPercent = 45;

  return (
    <section
      aria-label="Disco 3D de categorias do Radar de compras e revendas PVSR"
      className="relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#080D15]/90 p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium leading-snug text-[#D4AF37]">
            Vitrine 3D de Categorias · Clique em um objeto para focar o radar
          </p>
          <h2 className="mt-0.5 font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
            Disco Orbital — Radar de compras e revendas PVSR
          </h2>
        </div>

        <button
          type="button"
          onClick={onToggleSpin}
          aria-pressed={!isSpinning}
          className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#0F1724] px-3.5 py-2 text-xs font-semibold text-[#F3C969] transition-colors hover:border-[#10E88A]/60 hover:text-[#10E88A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10E88A] whitespace-nowrap shrink-0"
        >
          {isSpinning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {isSpinning ? "Parar giro" : "Retomar giro"}
        </button>
      </div>

      {/* 3D Perspective Stage */}
      <div
        className="relative mx-auto my-2 flex h-[230px] w-full max-w-[660px] items-center justify-center sm:h-[340px]"
        style={{ perspective: "1100px" }}
        data-testid="turntable-3d-stage"
        data-spinning={isSpinning ? "true" : "false"}
      >
        {/* Subtle under-disk emerald/gold ambient reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 bottom-3 h-20 rounded-full blur-2xl"
          style={{
            background:
              "radial-gradient(circle, rgba(16,232,138,0.22) 0%, rgba(212,175,55,0.13) 48%, transparent 75%)",
          }}
        />

        {/* Tilted 3D Disk Plane */}
        <div
          className="relative h-[225px] w-[225px] sm:h-[395px] sm:w-[395px]"
          style={{
            transform: "rotateX(58deg)",
            transformStyle: "preserve-3d",
          }}
        >
          {/* Metallic outer bevel + concentric radar rings */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-[#D4AF37]/70 shadow-[0_22px_48px_rgba(0,0,0,0.85),inset_0_0_48px_rgba(16,232,138,0.18)]"
            style={{
              background:
                "radial-gradient(circle at 50% 45%, #12242B 0%, #0A131C 48%, #06090F 85%, #17130A 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[10%] rounded-full border border-[#10E88A]/30"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[25%] rounded-full border border-dashed border-[#D4AF37]/30"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[40%] rounded-full border border-[#10E88A]/40 bg-[#071514]/80"
          />

          {/* Center Emblem */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-[#D4AF37]/65 bg-[#070C13] text-center shadow-[0_0_24px_rgba(16,232,138,0.28)] sm:h-20 sm:w-20"
          >
            <span className="font-display text-[10px] font-bold tracking-wider text-[#F3C969] sm:text-xs">
              PVSR
            </span>
            <span className="font-mono text-[7px] text-[#10E88A] sm:text-[9px]">RADAR</span>
          </div>

          {/* Rotating Orbit Ring carrying all 8 upright 3D category pedestals */}
          <div
            className={`pvsr-turntable-rotor absolute inset-0 ${!isSpinning ? "pvsr-paused" : ""}`}
          >
            {ALL_CATEGORIES.map((category, idx) => {
              const angleRad = (idx / ALL_CATEGORIES.length) * Math.PI * 2 - Math.PI / 2;
              const leftPct = 50 + Math.cos(angleRad) * radiusPercent;
              const topPct = 50 + Math.sin(angleRad) * radiusPercent;
              const isActive = selectedCategory === category;

              return (
                <div
                  key={category}
                  className="absolute"
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    transform: "translate(-50%, -50%)",
                    transformStyle: "preserve-3d",
                  }}
                >
                  {/* Glowing pedestal ring flush on the disk */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border transition-colors sm:h-12 sm:w-12 ${
                      isActive
                        ? "border-[#10E88A] bg-[#10E88A]/22 shadow-[0_0_20px_rgba(16,232,138,0.6)]"
                        : "border-[#D4AF37]/40 bg-[#D4AF37]/6"
                    }`}
                  />

                  {/* Upright counter-rotated 3D object + golden plaque */}
                  <div
                    className={`pvsr-turntable-billboard ${!isSpinning ? "pvsr-paused" : ""}`}
                    style={{ transformOrigin: "50% 80%" }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCategory(category)}
                      aria-label={`Selecionar categoria ${category}`}
                      aria-pressed={isActive}
                      className="group -translate-y-5 flex flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10E88A] sm:-translate-y-7"
                    >
                      <div
                        className={`scale-75 transition-transform duration-200 group-hover:scale-90 sm:scale-100 sm:group-hover:scale-110 ${
                          isActive ? "scale-90 sm:scale-110" : ""
                        }`}
                      >
                        <CategorySculpture3D category={category} active={isActive} />
                      </div>
                      <span
                        className={`mt-0.5 rounded border px-1.5 py-0.5 font-display text-[9px] font-semibold tracking-tight whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.88)] transition-colors sm:px-2 sm:text-[11px] ${
                          isActive
                            ? "border-[#10E88A] bg-[#071D17] text-[#10E88A]"
                            : "border-[#D4AF37]/55 bg-[#0A0F18]/95 text-[#F3C969] group-hover:border-[#10E88A]/70 group-hover:text-white"
                        }`}
                      >
                        {category}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick accessible horizontal category selector bar */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 border-t border-white/8 pt-3">
        {ALL_CATEGORIES.map((category) => {
          const isActive = selectedCategory === category;
          return (
            <button
              key={`bar-${category}`}
              type="button"
              onClick={() => onSelectCategory(category)}
              aria-pressed={isActive}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-3 ${
                isActive
                  ? "border border-[#10E88A]/60 bg-[#10E88A]/14 text-[#10E88A]"
                  : "border border-white/10 bg-[#0D1420] text-[#A8B3C4] hover:border-[#D4AF37]/40 hover:text-white"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>
    </section>
  );
};
