import React, { useId } from "react";
import type { RadarObjectId } from "../utils/radarObjectResolver";

interface RadarObjectIllustrationProps {
  objectId: RadarObjectId;
  className?: string;
  /** Compact mode simplifies very fine strokes so mini pins (~24-32px) stay razor-sharp */
  compact?: boolean;
}

export const RadarObjectIllustration: React.FC<RadarObjectIllustrationProps> = ({
  objectId,
  className = "h-24 w-24",
  compact = false,
}) => {
  const uid = useId().replace(/:/g, "");
  const g = (name: string) => `pvsr-${uid}-${name}`;

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={g("gold")} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F0CE75" />
          <stop offset="50%" stopColor="#C89F38" />
          <stop offset="100%" stopColor="#856318" />
        </linearGradient>
        <linearGradient id={g("metal")} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#52657D" />
          <stop offset="50%" stopColor="#2A384B" />
          <stop offset="100%" stopColor="#121A26" />
        </linearGradient>
        <linearGradient id={g("silver")} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C5D2E0" />
          <stop offset="55%" stopColor="#7E90A6" />
          <stop offset="100%" stopColor="#415165" />
        </linearGradient>
        <linearGradient id={g("screen")} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#102C2D" />
          <stop offset="55%" stopColor="#081622" />
          <stop offset="100%" stopColor="#050B14" />
        </linearGradient>
        <linearGradient id={g("emerald")} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3BF5A7" />
          <stop offset="100%" stopColor="#0B9E60" />
        </linearGradient>
        <radialGradient id={g("shadow")} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#02050A" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#02050A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g("wood")} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C98E4B" />
          <stop offset="55%" stopColor="#8E5624" />
          <stop offset="100%" stopColor="#533012" />
        </linearGradient>
        <linearGradient id={g("fabric")} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#4A3F78" />
          <stop offset="60%" stopColor="#2F2752" />
          <stop offset="100%" stopColor="#1D1736" />
        </linearGradient>
      </defs>

      {/* Soft grounded studio shadow */}
      {!compact && <ellipse cx="60" cy="105" rx="38" ry="6.5" fill={`url(#${g("shadow")})`} />}

      {objectId === "celular" && (
        <g>
          {/* Rear camera module peeking behind angled back phone silhouette */}
          <rect
            x="64"
            y="18"
            width="28"
            height="78"
            rx="8"
            fill="#141E2E"
            stroke={`url(#${g("gold")})`}
            strokeWidth="1.6"
            transform="rotate(6 78 57)"
          />
          <rect
            x="68"
            y="24"
            width="16"
            height="22"
            rx="4.5"
            fill="#0A101B"
            stroke="#3B4D63"
            strokeWidth="1"
            transform="rotate(6 76 35)"
          />
          <circle cx="74" cy="30" r="3.4" fill="#060B12" stroke={`url(#${g("gold")})`} strokeWidth="1.1" />
          <circle cx="74" cy="39" r="3.4" fill="#060B12" stroke={`url(#${g("gold")})`} strokeWidth="1.1" />
          <circle cx="81" cy="34.5" r="3.1" fill="#060B12" stroke={`url(#${g("gold")})`} strokeWidth="1.1" />
          <circle cx="74" cy="30" r="1.2" fill="#10E88A" fillOpacity="0.65" />

          {/* Main Titanium Smartphone Body */}
          <rect
            x="28"
            y="14"
            width="48"
            height="88"
            rx="10.5"
            fill={`url(#${g("metal")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="2.1"
          />
          {/* Side hardware buttons */}
          <rect x="25.6" y="30" width="2.2" height="9" rx="1" fill="#C89F38" />
          <rect x="25.6" y="42" width="2.2" height="12" rx="1" fill="#C89F38" />
          <rect x="76.2" y="36" width="2.2" height="14" rx="1" fill="#C89F38" />

          {/* Glossy OLED Screen */}
          <rect x="32" y="18.5" width="40" height="79" rx="7.5" fill={`url(#${g("screen")})`} stroke="#1E2E42" strokeWidth="1" />
          {/* Diagonal glass sheen */}
          <path d="M35 20H54L34 62V23C34 21 34.5 20 35 20Z" fill="#94A3B8" fillOpacity="0.07" />
          {/* Dynamic Island */}
          <rect x="45.5" y="21.5" width="13" height="3.6" rx="1.8" fill="#05080F" />
          <circle cx="55.2" cy="23.3" r="1" fill="#1E3A5F" />

          {/* Subtle Price Radar Display on Screen */}
          <circle cx="52" cy="48" r="12" stroke="#10E88A" strokeOpacity="0.45" strokeWidth="1.2" />
          <circle cx="52" cy="48" r="6" stroke="#D4AF37" strokeOpacity="0.5" strokeWidth="1" />
          <path d="M52 48L60 40" stroke="#10E88A" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="52" cy="48" r="1.8" fill="#10E88A" />
          {/* Bottom offer strip */}
          <rect x="37" y="68" width="30" height="11" rx="3" fill="#0D2420" stroke="#10E88A" strokeOpacity="0.45" strokeWidth="0.9" />
          <rect x="40" y="71.5" width="14" height="2.4" rx="1.2" fill="#F0CE75" />
          <rect x="40" y="75.2" width="21" height="2" rx="1" fill="#10E88A" fillOpacity="0.7" />
          {/* Home bar */}
          <rect x="44" y="92.5" width="16" height="2" rx="1" fill="#94A3B8" fillOpacity="0.55" />
        </g>
      )}

      {objectId === "videogame" && (
        <g>
          {/* Console Pedestal Stand */}
          <ellipse cx="44" cy="96" rx="22" ry="4.5" fill="#0E1726" stroke="#334155" strokeWidth="1.2" />
          {/* Glossy Obsidian Center Core */}
          <path
            d="M34 21C34 18 54 18 54 21L52 94H36L34 21Z"
            fill="#0A111D"
            stroke="#243347"
            strokeWidth="1.2"
          />
          {/* Sculpted Left Wing */}
          <path
            d="M34 16C26 24 27 64 31 94H39C36 66 36 30 39 18L34 16Z"
            fill={`url(#${g("silver")})`}
            stroke="#9FB0C4"
            strokeWidth="1"
          />
          {/* Sculpted Right Wing with Disc Drive Contour */}
          <path
            d="M54 16C62 24 63 60 61 94H50C53 66 53 30 50 18L54 16Z"
            fill={`url(#${g("silver")})`}
            stroke="#9FB0C4"
            strokeWidth="1"
          />
          {/* Signature Curved LED Accent Strip */}
          <path d="M37.5 23C36 44 36.5 68 38 86" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M51 23C52.5 44 52 68 50.5 86" stroke="#10E88A" strokeWidth="1.7" strokeLinecap="round" />
          {/* Disc Slot */}
          <line x1="57" y1="47" x2="57" y2="73" stroke="#1E293B" strokeWidth="1.6" strokeLinecap="round" />

          {/* DualSense Wireless Controller in Foreground */}
          <g transform="translate(8, 6)">
            <path
              d="M48 63C54 58 63 58 68 58C73 58 82 58 88 63C93 67 98 82 95 90C93 95 87 95 84 90L78 81C74 79 62 79 58 81L52 90C49 95 43 95 41 90C38 82 43 67 48 63Z"
              fill={`url(#${g("silver")})`}
              stroke={`url(#${g("gold")})`}
              strokeWidth="1.6"
            />
            {/* Dark Center Handle Bridge */}
            <path d="M54 74H82L78 82C73 80 63 80 58 82L54 74Z" fill="#131D2D" />
            {/* Touchpad */}
            <path d="M59 59.5H77L75.5 69H60.5L59 59.5Z" fill="#0B1320" stroke="#38BDF8" strokeOpacity="0.65" strokeWidth="1" />
            {/* D-Pad */}
            <path d="M49 67H55M52 64V70" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
            {/* Action Buttons */}
            <circle cx="84" cy="64.5" r="1.7" fill="#10E88A" />
            <circle cx="87.5" cy="67.5" r="1.7" fill="#F0CE75" />
            <circle cx="84" cy="70.5" r="1.7" fill="#38BDF8" />
            <circle cx="80.5" cy="67.5" r="1.7" fill="#E2E8F0" />
            {/* Analog Sticks */}
            <circle cx="60" cy="75.5" r="4.2" fill="#0F172A" stroke="#64748B" strokeWidth="1.2" />
            <circle cx="76" cy="75.5" r="4.2" fill="#0F172A" stroke="#64748B" strokeWidth="1.2" />
          </g>
        </g>
      )}

      {objectId === "carro" && (
        <g>
          {/* Sculpted Coupe Bodywork */}
          <path
            d="M12 75C12 67 16 60 25 58L41 44C49 38 69 37 81 44L95 56C104 58 109 64 109 73V79C109 82 106 84 102 84H18C14 84 12 81 12 75Z"
            fill={`url(#${g("metal")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="2"
          />
          {/* Aerodynamic Roof & Tinted Cabin Glass */}
          <path
            d="M32 58L44 46C51 42 66 42 75 46L87 58H32Z"
            fill={`url(#${g("screen")})`}
            stroke="#5E738E"
            strokeWidth="1.3"
          />
          {/* B-pillar & window reflection */}
          <line x1="60" y1="43.5" x2="59" y2="58" stroke="#334155" strokeWidth="2.2" />
          <path d="M44 47L56 46L50 56H37L44 47Z" fill="#94A3B8" fillOpacity="0.14" />
          {/* Side character line */}
          <path d="M23 68H97" stroke={`url(#${g("gold")})`} strokeOpacity="0.6" strokeWidth="1.4" strokeLinecap="round" />
          {/* Door handle & side mirror */}
          <rect x="63" y="62.5" width="7" height="2.2" rx="1.1" fill="#C89F38" />
          <ellipse cx="83" cy="56" rx="4.2" ry="2.6" fill="#2A384B" stroke="#C89F38" strokeWidth="1" />
          {/* Front LED Headlight & Rear Taillight */}
          <path d="M97 64L107 66.5L105 71L96 69.5Z" fill="#F0CE75" />
          <path d="M13 66L22 65L21 70L13 70.5Z" fill="#EF4444" />

          {/* Rear & Front Alloy Wheels */}
          {[33, 88].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="83" r="13.5" fill="#090D14" stroke="#243142" strokeWidth="2" />
              <circle cx={cx} cy="83" r="8.2" fill="#182334" stroke={`url(#${g("gold")})`} strokeWidth="1.8" />
              <circle cx={cx} cy="83" r="3" fill="#C89F38" />
              {!compact && (
                <>
                  <line x1={cx - 7} y1="83" x2={cx + 7} y2="83" stroke="#94A3B8" strokeWidth="1" />
                  <line x1={cx} y1="76" x2={cx} y2="90" stroke="#94A3B8" strokeWidth="1" />
                </>
              )}
            </g>
          ))}
        </g>
      )}

      {objectId === "moto" && (
        <g>
          {/* Rear & Front Wheels with Brake Rotors */}
          {[28, 92].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="82" r="16" fill="#080D14" stroke="#263448" strokeWidth="2.4" />
              <circle cx={cx} cy="82" r="10.2" fill="#111A29" stroke={`url(#${g("gold")})`} strokeWidth="1.7" />
              <circle cx={cx} cy="82" r="3.4" fill="#94A3B8" />
            </g>
          ))}
          {/* Swingarm & Engine Block */}
          <path d="M28 82L54 75L71 58L55 56L45 72" stroke={`url(#${g("gold")})`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="47" y="61" width="21" height="17" rx="4" fill={`url(#${g("metal")})`} stroke="#475569" strokeWidth="1.3" />
          {/* Upswept Brushed Exhaust */}
          <path d="M56 79L34 77L22 65" stroke={`url(#${g("silver")})`} strokeWidth="4.2" strokeLinecap="round" />
          {/* Sport Fuel Tank & Tail Cowl */}
          <path
            d="M44 53C52 44 69 43 79 51L72 60H48L44 53Z"
            fill="#0F4C6C"
            stroke={`url(#${g("gold")})`}
            strokeWidth="1.6"
          />
          <path d="M18 54L44 56L41 62L22 60Z" fill="#1E293B" stroke="#64748B" strokeWidth="1.2" />
          {/* Sculpted Leather Seat */}
          <path d="M31 53C38 55 46 55 52 52" stroke="#0F172A" strokeWidth="5.5" strokeLinecap="round" />
          {/* Inverted Gold Front Forks */}
          <line x1="76" y1="41" x2="92" y2="82" stroke={`url(#${g("gold")})`} strokeWidth="3.6" strokeLinecap="round" />
          {/* Handlebars, Windscreen & LED Headlight */}
          <path d="M70 38L79 41L86 48" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M80 42L90 48L86 56L79 52Z" fill="#0F4C6C" stroke="#38BDF8" strokeWidth="1.2" />
          <circle cx="89" cy="52" r="3.6" fill="#38BDF8" />
        </g>
      )}

      {objectId === "notebook" && (
        <g>
          {/* Aluminum Display Lid */}
          <rect
            x="22"
            y="24"
            width="76"
            height="50"
            rx="5.5"
            fill={`url(#${g("silver")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="1.8"
          />
          {/* Glossy Dark Bezel & OLED Display */}
          <rect x="26" y="28" width="68" height="42" rx="3" fill={`url(#${g("screen")})`} stroke="#1E293B" strokeWidth="1" />
          {/* Webcam dot */}
          <circle cx="60" cy="26.2" r="1.1" fill="#0F172A" />
          {/* Subtle Screen Analytics Graphic */}
          <path d="M33 61L45 52L56 56L72 41L85 45" stroke="#10E88A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="72" cy="41" r="2.6" fill="#F0CE75" />
          <rect x="33" y="34" width="20" height="3.2" rx="1.5" fill="#F0CE75" fillOpacity="0.85" />
          <rect x="33" y="40" width="13" height="2.4" rx="1.2" fill="#94A3B8" fillOpacity="0.45" />

          {/* Hinge */}
          <rect x="40" y="73" width="40" height="3" rx="1.5" fill="#0F172A" />
          {/* Machined Unibody Keyboard Deck in Perspective */}
          <path
            d="M22 76H98L108 92C109 94 107 96 104 96H16C13 96 11 94 12 92L22 76Z"
            fill={`url(#${g("silver")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="1.6"
          />
          {/* Recessed Keyboard Area */}
          <path d="M27 79H93L98 87H22L27 79Z" fill="#131C2B" />
          {/* Trackpad */}
          <rect x="49" y="89.2" width="22" height="4.5" rx="1.5" fill="#2A384B" stroke="#64748B" strokeWidth="0.8" />
        </g>
      )}

      {objectId === "relogio" && (
        <g>
          {/* Upper & Lower Tapered Watch Strap */}
          <path d="M46 14H74L71 35H49L46 14Z" fill="#182232" stroke="#334155" strokeWidth="1.5" />
          <path d="M49 85H71L74 106H46L49 85Z" fill="#182232" stroke="#334155" strokeWidth="1.5" />
          {/* Strap Stitch Accents */}
          <line x1="51" y1="18" x2="52.5" y2="31" stroke="#C89F38" strokeOpacity="0.6" strokeWidth="1" strokeDasharray="2 2" />
          <line x1="69" y1="18" x2="67.5" y2="31" stroke="#C89F38" strokeOpacity="0.6" strokeWidth="1" strokeDasharray="2 2" />

          {/* Knurled Crown & Chrono Pushers */}
          <rect x="86" y="55" width="7" height="10" rx="2.5" fill={`url(#${g("gold")})`} />
          <rect x="82" y="42" width="5" height="6" rx="1.8" fill="#10E88A" transform="rotate(28 84 45)" />

          {/* Brushed Gold Horology Case */}
          <circle cx="60" cy="60" r="28" fill={`url(#${g("gold")})`} />
          <circle cx="60" cy="60" r="23.5" fill={`url(#${g("screen")})`} stroke="#2B3B50" strokeWidth="1.5" />

          {/* Hour Markers */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const major = deg % 90 === 0;
            const r1 = major ? 16.5 : 18.5;
            const r2 = 21;
            return (
              <line
                key={deg}
                x1={60 + Math.cos(rad) * r1}
                y1={60 + Math.sin(rad) * r1}
                x2={60 + Math.cos(rad) * r2}
                y2={60 + Math.sin(rad) * r2}
                stroke={major ? "#10E88A" : "#CBD5E1"}
                strokeWidth={major ? 2.1 : 1.1}
                strokeLinecap="round"
              />
            );
          })}
          {/* Watch Hands */}
          <line x1="60" y1="60" x2="60" y2="45" stroke="#E2E8F0" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="60" y1="60" x2="72" y2="54" stroke="#F0CE75" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="60" y1="60" x2="50" y2="69" stroke="#10E88A" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="60" cy="60" r="2.8" fill="#F0CE75" />
        </g>
      )}

      {objectId === "tenis" && (
        <g>
          {/* Sculpted Sneaker Upper */}
          <path
            d="M17 72L21 44C23 41 28 42 32 47C38 52 47 51 54 44L61 38C65 36 69 40 73 47L88 60C98 63 106 67 107 75H17V72Z"
            fill="#C2410C"
            stroke={`url(#${g("gold")})`}
            strokeWidth="1.8"
          />
          {/* Padded Ankle Collar & Heel Counter */}
          <path d="M21 44C27 49 38 51 45 48" stroke="#1E293B" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M18 72C19 59 26 53 36 56L33 73H18Z" fill="#7C2D12" />
          {/* Shoelaces */}
          <line x1="59" y1="45" x2="67" y2="42" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="65" y1="50" x2="73" y2="47" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="71" y1="55" x2="79" y2="52" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
          {/* Dynamic Gold Side Swoosh */}
          <path d="M35 62C52 67 70 66 89 58C73 69 53 72 34 66Z" fill={`url(#${g("gold")})`} />
          {/* Sculpted Midsole */}
          <path
            d="M14 75H108C108 83 102 88 92 88H22C16 88 13 83 14 75Z"
            fill={`url(#${g("silver")})`}
            stroke="#475569"
            strokeWidth="1.5"
          />
          {/* Emerald Air-Cushion Heel Pod */}
          <rect x="24" y="79" width="22" height="5.5" rx="2.75" fill="#10E88A" stroke="#064E3B" strokeWidth="1" />
          {/* Outsole Tread */}
          <path d="M18 88H100" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      )}

      {objectId === "sofa" && (
        <g>
          {/* Tapered Brushed-Gold Mid-Century Legs */}
          <line x1="25" y1="84" x2="22" y2="96" stroke={`url(#${g("gold")})`} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="95" y1="84" x2="98" y2="96" stroke={`url(#${g("gold")})`} strokeWidth="3.2" strokeLinecap="round" />
          {/* Upholstered Backrest */}
          <rect x="20" y="34" width="80" height="32" rx="10" fill={`url(#${g("fabric")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.6" />
          {/* Backrest Tufting Seam */}
          <line x1="47" y1="36" x2="47" y2="63" stroke="#1E1B3A" strokeWidth="1.5" />
          <line x1="73" y1="36" x2="73" y2="63" stroke="#1E1B3A" strokeWidth="1.5" />
          {/* Accent Throw Pillows */}
          <rect x="26" y="45" width="14" height="14" rx="4" fill={`url(#${g("gold")})`} transform="rotate(-12 33 52)" />
          <rect x="80" y="45" width="14" height="14" rx="4" fill={`url(#${g("emerald")})`} transform="rotate(12 87 52)" />
          {/* Plush Seat Cushions */}
          <rect x="21" y="61" width="26" height="15" rx="5" fill="#4E4282" stroke="#1E1B3A" strokeWidth="1.2" />
          <rect x="47" y="61" width="26" height="15" rx="5" fill="#4E4282" stroke="#1E1B3A" strokeWidth="1.2" />
          <rect x="73" y="61" width="26" height="15" rx="5" fill="#4E4282" stroke="#1E1B3A" strokeWidth="1.2" />
          {/* Rolled Armrests */}
          <rect x="11" y="49" width="14" height="35" rx="7" fill={`url(#${g("fabric")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.5" />
          <rect x="95" y="49" width="14" height="35" rx="7" fill={`url(#${g("fabric")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.5" />
          {/* Base Plinth */}
          <rect x="17" y="75" width="86" height="10" rx="3.5" fill="#221C42" stroke="#C89F38" strokeOpacity="0.6" strokeWidth="1.2" />
        </g>
      )}

      {objectId === "geladeira" && (
        <g>
          {/* Main Stainless Inox Chassis */}
          <rect
            x="33"
            y="14"
            width="54"
            height="86"
            rx="6"
            fill={`url(#${g("silver")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="2"
          />
          {/* Subtle Brushed Steel Reflection */}
          <path d="M36 16H52L42 98H36V16Z" fill="#E2E8F0" fillOpacity="0.14" />
          {/* Freezer / Fridge Horizontal Door Split */}
          <line x1="33" y1="44" x2="87" y2="44" stroke="#1E293B" strokeWidth="2.4" />
          {/* Recessed Metallic Handles */}
          <rect x="78" y="23" width="3.5" height="15" rx="1.7" fill="#1E293B" stroke="#F0CE75" strokeWidth="0.9" />
          <rect x="78" y="51" width="3.5" height="24" rx="1.7" fill="#1E293B" stroke="#F0CE75" strokeWidth="0.9" />
          {/* Digital Ice & Water Dispenser */}
          <rect x="44" y="51" width="19" height="24" rx="3" fill="#0B1320" stroke="#475569" strokeWidth="1.2" />
          <rect x="47" y="54" width="13" height="4.5" rx="1.5" fill="#10E88A" fillOpacity="0.75" />
          <path d="M51 64H56V71H51Z" fill="#38BDF8" fillOpacity="0.35" />
          {/* Feet */}
          <rect x="38" y="100" width="8" height="3.5" rx="1.2" fill="#1E293B" />
          <rect x="74" y="100" width="8" height="3.5" rx="1.2" fill="#1E293B" />
        </g>
      )}

      {objectId === "tv" && (
        <g>
          {/* Ultra-slim 4K Frame */}
          <rect
            x="14"
            y="24"
            width="92"
            height="56"
            rx="5"
            fill="#0A101B"
            stroke={`url(#${g("gold")})`}
            strokeWidth="2.2"
          />
          {/* Rich OLED Display */}
          <rect x="18" y="28" width="84" height="48" rx="2.5" fill={`url(#${g("screen")})`} />
          {/* Subtle Cinematic Horizon Glow */}
          <path d="M18 62C36 52 58 64 78 52C88 46 96 48 102 52V76H18V62Z" fill="#10E88A" fillOpacity="0.16" />
          <circle cx="80" cy="42" r="7" fill="#F0CE75" fillOpacity="0.24" />
          <path d="M22 30H48L30 68H22V30Z" fill="#94A3B8" fillOpacity="0.06" />
          {/* Status LED */}
          <circle cx="60" cy="78.5" r="1.4" fill="#10E88A" />
          {/* Sculpted Pedestal V-Stand */}
          <path d="M52 80H68L72 93H48L52 80Z" fill={`url(#${g("metal")})`} />
          <path d="M36 93H84" stroke={`url(#${g("gold")})`} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}

      {objectId === "fogao" && (
        <g>
          {/* Tempered Glass Back Lid */}
          <rect x="28" y="14" width="64" height="14" rx="3" fill="#152233" stroke="#475569" strokeWidth="1.4" />
          {/* Stove Top Burners */}
          <rect x="24" y="28" width="72" height="8" rx="2" fill={`url(#${g("silver")})`} />
          {[36, 52, 68, 84].map((bx) => (
            <ellipse key={bx} cx={bx} cy="27.5" rx="5.5" ry="2.2" fill="#C89F38" />
          ))}
          {/* Main Stove Body */}
          <rect
            x="26"
            y="36"
            width="68"
            height="62"
            rx="4"
            fill={`url(#${g("metal")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="1.8"
          />
          {/* Control Panel Knobs */}
          <rect x="28" y="38" width="64" height="11" fill="#0B1320" />
          {[38, 49, 60, 71, 82].map((kx) => (
            <circle key={kx} cx={kx} cy="43.5" r="3" fill={`url(#${g("gold")})`} stroke="#0F172A" strokeWidth="1" />
          ))}
          {/* Oven Handle & Dark Glass Door */}
          <rect x="38" y="54" width="44" height="3.2" rx="1.6" fill={`url(#${g("silver")})`} />
          <rect x="34" y="61" width="52" height="30" rx="3.5" fill="#08101C" stroke="#475569" strokeWidth="1.3" />
          <line x1="39" y1="73" x2="81" y2="73" stroke="#FB923C" strokeOpacity="0.45" strokeWidth="1.4" />
          <line x1="39" y1="81" x2="81" y2="81" stroke="#475569" strokeOpacity="0.6" strokeWidth="1.2" />
        </g>
      )}

      {objectId === "bicicleta" && (
        <g>
          {/* Front & Rear Spoked Wheels */}
          {[28, 92].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="78" r="18" fill="none" stroke="#1E293B" strokeWidth="4.2" />
              <circle cx={cx} cy="78" r="15.2" fill="none" stroke={`url(#${g("gold")})`} strokeWidth="1.4" />
              <circle cx={cx} cy="78" r="3" fill="#10E88A" />
              {!compact && (
                <>
                  <line x1={cx - 14} y1="78" x2={cx + 14} y2="78" stroke="#64748B" strokeOpacity="0.55" strokeWidth="1" />
                  <line x1={cx} y1="64" x2={cx} y2="92" stroke="#64748B" strokeOpacity="0.55" strokeWidth="1" />
                </>
              )}
            </g>
          ))}
          {/* Double-Diamond Tubular Frame */}
          <path
            d="M28 78L55 78L78 49L44 49L28 78ZM55 78L44 49"
            stroke="#10E88A"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Front Suspension Fork */}
          <line x1="76" y1="41" x2="92" y2="78" stroke={`url(#${g("gold")})`} strokeWidth="3.2" strokeLinecap="round" />
          {/* Handlebars & Saddle */}
          <path d="M70 39H82L85 43" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="42" y1="40" x2="46" y2="52" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M34 40H50" stroke="#F0CE75" strokeWidth="4" strokeLinecap="round" />
          {/* Crank & Chainring */}
          <circle cx="55" cy="78" r="6" fill="#0F172A" stroke={`url(#${g("gold")})`} strokeWidth="1.6" />
        </g>
      )}

      {objectId === "violao" && (
        <g transform="rotate(-32 60 60)">
          {/* Acoustic Guitar Soundbox (Figure-8 Dreadnought Silhouette) */}
          <path
            d="M44 52C34 55 31 66 37 73C30 81 31 98 46 102C56 104 64 104 74 102C89 98 90 81 83 73C89 66 86 55 76 52C69 50 51 50 44 52Z"
            fill={`url(#${g("wood")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="2"
          />
          {/* Soundhole & Decorative Gold Rosette */}
          <circle cx="60" cy="70" r="8.2" fill="#090D14" stroke={`url(#${g("gold")})`} strokeWidth="1.8" />
          {/* Bridge */}
          <rect x="50" y="86" width="20" height="4.8" rx="1.8" fill="#1E140A" stroke="#C89F38" strokeWidth="0.9" />
          {/* Rosewood Fretboard Neck */}
          <rect x="55.5" y="18" width="9" height="48" rx="1.5" fill="#2A1B10" stroke="#64748B" strokeWidth="0.9" />
          {/* Headstock & Tuning Pegs */}
          <path d="M53 8H67L65.5 20H54.5L53 8Z" fill="#3E2514" stroke={`url(#${g("gold")})`} strokeWidth="1.3" />
          {[11, 14.5, 18].map((py) => (
            <g key={py}>
              <circle cx="51" cy={py} r="1.4" fill="#F0CE75" />
              <circle cx="69" cy={py} r="1.4" fill="#F0CE75" />
            </g>
          ))}
          {/* Fine Strings */}
          <line x1="58" y1="18" x2="58" y2="87" stroke="#E2E8F0" strokeOpacity="0.6" strokeWidth="0.8" />
          <line x1="60" y1="18" x2="60" y2="87" stroke="#E2E8F0" strokeOpacity="0.6" strokeWidth="0.8" />
          <line x1="62" y1="18" x2="62" y2="87" stroke="#E2E8F0" strokeOpacity="0.6" strokeWidth="0.8" />
        </g>
      )}

      {objectId === "camera" && (
        <g>
          {/* Pentaprism Viewfinder Hump */}
          <path d="M44 36L50 25H72L78 36H44Z" fill={`url(#${g("metal")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.7" />
          {/* Hot Shoe & Mode Dial & Shutter */}
          <rect x="55" y="23" width="12" height="3" rx="1" fill="#C89F38" />
          <rect x="81" y="31" width="11" height="5" rx="1.8" fill={`url(#${g("gold")})`} />
          <rect x="26" y="32" width="10" height="4" rx="1.8" fill="#10E88A" />
          {/* Main Camera Body */}
          <rect
            x="17"
            y="36"
            width="86"
            height="54"
            rx="8"
            fill={`url(#${g("metal")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="2"
          />
          {/* Textured Grip */}
          <rect x="19" y="42" width="16" height="43" rx="5" fill="#0E1624" />
          {/* Multi-Element Optical Lens */}
          <circle cx="62" cy="63" r="22" fill="#0D1524" stroke={`url(#${g("gold")})`} strokeWidth="2.4" />
          <circle cx="62" cy="63" r="16.5" fill="#172336" stroke="#475569" strokeWidth="1.4" />
          <circle cx="62" cy="63" r="11" fill={`url(#${g("screen")})`} stroke="#10E88A" strokeOpacity="0.6" strokeWidth="1.2" />
          <circle cx="57" cy="58" r="3.4" fill="#38BDF8" fillOpacity="0.45" />
          <circle cx="66" cy="67" r="1.8" fill="#10E88A" fillOpacity="0.55" />
          {/* AF Assist Lamp */}
          <circle cx="91" cy="46" r="2.8" fill="#F0CE75" />
        </g>
      )}

      {objectId === "fone" && (
        <g>
          {/* Padded Leather Headband Arch */}
          <path
            d="M25 62V54C25 32 40 19 60 19C80 19 95 32 95 54V62"
            stroke={`url(#${g("metal")})`}
            strokeWidth="9.5"
            strokeLinecap="round"
          />
          <path
            d="M31 40C38 27 48 22 60 22C72 22 82 27 89 40"
            stroke={`url(#${g("gold")})`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Left & Right Earcups + Memory Foam Cushions */}
          <rect x="16" y="55" width="16" height="34" rx="7" fill={`url(#${g("metal")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.8" />
          <rect x="30" y="58" width="9" height="28" rx="4.5" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />

          <rect x="88" y="55" width="16" height="34" rx="7" fill={`url(#${g("metal")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.8" />
          <rect x="81" y="58" width="9" height="28" rx="4.5" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />

          {/* Subtle Emerald Acoustic Accent Rings */}
          <line x1="21" y1="64" x2="21" y2="80" stroke="#10E88A" strokeWidth="2" strokeLinecap="round" />
          <line x1="99" y1="64" x2="99" y2="80" stroke="#10E88A" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {objectId === "tablet" && (
        <g>
          {/* Aluminum Tablet Body */}
          <rect
            x="16"
            y="24"
            width="80"
            height="64"
            rx="8"
            fill={`url(#${g("metal")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="2"
          />
          {/* Edge-to-edge Dark Display */}
          <rect x="21" y="29" width="70" height="54" rx="4.5" fill={`url(#${g("screen")})`} stroke="#243448" strokeWidth="1" />
          {/* Layout Cards inside Tablet Screen */}
          <rect x="26" y="35" width="28" height="22" rx="3" fill="#0E2524" stroke="#10E88A" strokeOpacity="0.55" strokeWidth="1" />
          <rect x="58" y="35" width="28" height="10" rx="2.5" fill="#172438" stroke="#C89F38" strokeOpacity="0.5" strokeWidth="0.9" />
          <rect x="58" y="48" width="28" height="9" rx="2.5" fill="#172438" />
          <rect x="26" y="61" width="60" height="16" rx="3" fill="#111C2D" />
          <path d="M31 72L42 66L54 70L68 64L80 68" stroke="#10E88A" strokeWidth="1.8" strokeLinecap="round" />
          {/* Magnetic Stylus Pencil beside Tablet */}
          <g transform="rotate(14 103 58)">
            <rect x="99" y="25" width="6.5" height="60" rx="3.2" fill={`url(#${g("silver")})`} stroke="#C89F38" strokeWidth="1" />
            <path d="M99.3 84L102.2 93L105.2 84H99.3Z" fill="#10E88A" />
          </g>
        </g>
      )}

      {objectId === "pc" && (
        <g>
          {/* Wide Desktop Monitor */}
          <rect x="12" y="28" width="62" height="42" rx="4.5" fill="#0B1320" stroke={`url(#${g("gold")})`} strokeWidth="1.8" />
          <rect x="16" y="32" width="54" height="34" rx="2" fill={`url(#${g("screen")})`} />
          <path d="M21 57L32 47L44 51L56 39L65 43" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
          {/* Monitor Stand */}
          <rect x="39" y="70" width="8" height="14" fill={`url(#${g("metal")})`} />
          <rect x="28" y="84" width="30" height="4" rx="2" fill={`url(#${g("gold")})`} />
          {/* Tempered-Glass PC Tower Case */}
          <rect x="79" y="22" width="29" height="68" rx="4.5" fill={`url(#${g("metal")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.8" />
          <rect x="83" y="27" width="21" height="58" rx="2.5" fill="#070D17" stroke="#334155" strokeWidth="1" />
          {/* Internal Cooling Fans */}
          {[39, 55, 71].map((fy) => (
            <g key={fy}>
              <circle cx="93.5" cy={fy} r="5.6" fill="#0D1E22" stroke="#10E88A" strokeWidth="1.3" />
              <circle cx="93.5" cy={fy} r="1.8" fill="#F0CE75" />
            </g>
          ))}
        </g>
      )}

      {objectId === "mesa" && (
        <g>
          {/* Sleek Table Top */}
          <path d="M14 54L24 44H96L106 54H14Z" fill={`url(#${g("wood")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.6" />
          <rect x="14" y="54" width="92" height="6.5" rx="2" fill="#5D3716" stroke="#C89F38" strokeOpacity="0.6" strokeWidth="1" />
          {/* Tapered Table Legs */}
          <line x1="22" y1="60" x2="18" y2="94" stroke={`url(#${g("metal")})`} strokeWidth="4" strokeLinecap="round" />
          <line x1="98" y1="60" x2="102" y2="94" stroke={`url(#${g("metal")})`} strokeWidth="4" strokeLinecap="round" />
          <line x1="34" y1="60" x2="32" y2="85" stroke="#2A384B" strokeWidth="3" strokeLinecap="round" />
          <line x1="86" y1="60" x2="88" y2="85" stroke="#2A384B" strokeWidth="3" strokeLinecap="round" />
          {/* Foreground Ergonomic Chair */}
          <rect x="47" y="36" width="26" height="22" rx="5" fill={`url(#${g("fabric")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.4" />
          <rect x="44" y="64" width="32" height="7" rx="3" fill="#4E4282" stroke="#C89F38" strokeWidth="1.2" />
          <line x1="50" y1="71" x2="48" y2="94" stroke={`url(#${g("gold")})`} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="70" y1="71" x2="72" y2="94" stroke={`url(#${g("gold")})`} strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}

      {objectId === "cama" && (
        <g>
          {/* Upholstered Tufted Headboard */}
          <rect x="20" y="28" width="80" height="32" rx="7" fill={`url(#${g("fabric")})`} stroke={`url(#${g("gold")})`} strokeWidth="1.8" />
          {/* Plush Pillows */}
          <rect x="27" y="45" width="30" height="14" rx="5" fill={`url(#${g("silver")})`} stroke="#475569" strokeWidth="1.2" />
          <rect x="63" y="45" width="30" height="14" rx="5" fill={`url(#${g("silver")})`} stroke="#475569" strokeWidth="1.2" />
          {/* Folded Duvet & Mattress */}
          <path d="M16 58H104L108 77H12L16 58Z" fill="#3B3166" stroke={`url(#${g("gold")})`} strokeWidth="1.5" />
          <path d="M14 66H106" stroke="#10E88A" strokeOpacity="0.55" strokeWidth="1.8" />
          {/* Bed Box Frame */}
          <rect x="13" y="77" width="94" height="12" rx="3" fill={`url(#${g("metal")})`} stroke="#475569" strokeWidth="1.2" />
          {/* Short Legs */}
          <rect x="19" y="89" width="6" height="7" rx="1.5" fill={`url(#${g("gold")})`} />
          <rect x="95" y="89" width="6" height="7" rx="1.5" fill={`url(#${g("gold")})`} />
        </g>
      )}

      {objectId === "ar_condicionado" && (
        <g>
          {/* Wall-Mounted Split Inverter Unit */}
          <rect
            x="14"
            y="28"
            width="92"
            height="34"
            rx="8"
            fill={`url(#${g("silver")})`}
            stroke={`url(#${g("gold")})`}
            strokeWidth="2"
          />
          {/* Subtle Center Contour Line */}
          <path d="M16 48H104" stroke="#334155" strokeWidth="1.4" />
          {/* Digital Temp Readout */}
          <rect x="76" y="34" width="18" height="9" rx="2.5" fill="#07131D" stroke="#10E88A" strokeOpacity="0.6" strokeWidth="1" />
          <text
            x="85"
            y="40.8"
            textAnchor="middle"
            fill="#10E88A"
            fontSize="6.5"
            fontFamily="ui-monospace, monospace"
            fontWeight="700"
          >
            21°
          </text>
          {/* Motorized Louver Vent */}
          <rect x="22" y="53" width="76" height="5.5" rx="2.5" fill="#0E1726" stroke="#64748B" strokeWidth="1" />
          {/* Smooth Cool Airflow Ribbons */}
          <path d="M32 68C30 76 35 81 31 89" stroke="#67E8F9" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.8" />
          <path d="M52 68C50 76 55 81 51 89" stroke="#10E88A" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.85" />
          <path d="M72 68C70 76 75 81 71 89" stroke="#67E8F9" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.8" />
          <path d="M90 68C88 75 92 80 89 87" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.65" />
        </g>
      )}
    </svg>
  );
};
