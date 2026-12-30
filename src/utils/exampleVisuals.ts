import type { CategoryId } from "../types/radar";

/**
 * Generates clean, self-contained studio vector illustrations for the isolated Example Mode.
 * NEVER used for real listings (real listings show either the genuine ad photo or an honest
 * "Sem foto do anúncio" placeholder with category icon).
 */
function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function getExampleIllustrationUrl(params: {
  category: CategoryId;
  title: string;
  accent?: string;
}): string {
  const { category, title } = params;
  const lower = title.toLowerCase();

  let accent = params.accent || "#10E88A";
  let bodyColor = "#1E293B";
  let secondaryColor = "#334155";
  if (lower.includes("azul")) {
    bodyColor = "#1D4ED8";
    secondaryColor = "#3B82F6";
  } else if (lower.includes("verde")) {
    bodyColor = "#047857";
    secondaryColor = "#10B981";
  } else if (lower.includes("estelar") || lower.includes("branco") || lower.includes("ps5")) {
    bodyColor = "#E2E8F0";
    secondaryColor = "#CBD5E1";
  } else if (lower.includes("vermelho") || lower.includes("jordan")) {
    bodyColor = "#DC2626";
    secondaryColor = "#F8FAFC";
    accent = "#F3C969";
  } else if (lower.includes("makita")) {
    bodyColor = "#0D9488";
    secondaryColor = "#0F172A";
  }

  let artwork = "";

  if (category === "Celulares") {
    artwork = `
      <rect x="235" y="44" width="170" height="312" rx="28" fill="#0F172A" stroke="#D4AF37" stroke-width="3.5"/>
      <rect x="246" y="56" width="148" height="288" rx="20" fill="${bodyColor}"/>
      <rect x="292" y="68" width="56" height="12" rx="6" fill="#05080F"/>
      <rect x="256" y="70" width="52" height="52" rx="14" fill="#0B1220" stroke="#94A3B8" stroke-width="1.5"/>
      <circle cx="272" cy="86" r="10" fill="#1E293B" stroke="${accent}" stroke-width="2"/>
      <circle cx="294" cy="106" r="10" fill="#1E293B" stroke="${accent}" stroke-width="2"/>
      <circle cx="294" cy="84" r="4" fill="#FDE68A"/>
      <rect x="266" y="160" width="108" height="10" rx="5" fill="#FFFFFF" opacity="0.22"/>
      <rect x="266" y="182" width="76" height="8" rx="4" fill="${accent}" opacity="0.75"/>
      <rect x="266" y="294" width="108" height="32" rx="10" fill="#05080F" opacity="0.5"/>
      <circle cx="320" cy="310" r="7" fill="${accent}"/>
    `;
  } else if (category === "Veículos") {
    artwork = `
      <ellipse cx="320" cy="306" rx="205" ry="20" fill="#000000" opacity="0.45"/>
      <path d="M126 246 L168 188 Q186 164 226 162 L390 162 Q430 164 462 194 L516 226 Q532 236 530 264 L524 282 L118 282 L114 260 Q114 250 126 246 Z" fill="${bodyColor}" stroke="#D4AF37" stroke-width="3"/>
      <path d="M188 196 L220 172 L374 172 L426 198 Z" fill="#93C5FD" opacity="0.65"/>
      <line x1="306" y1="172" x2="302" y2="202" stroke="#0F172A" stroke-width="4"/>
      <rect x="492" y="238" width="28" height="14" rx="5" fill="#FEF08A"/>
      <rect x="122" y="242" width="24" height="12" rx="4" fill="#EF4444"/>
      <circle cx="204" cy="284" r="36" fill="#090D14" stroke="#64748B" stroke-width="5"/>
      <circle cx="204" cy="284" r="16" fill="#CBD5E1"/>
      <circle cx="446" cy="284" r="36" fill="#090D14" stroke="#64748B" stroke-width="5"/>
      <circle cx="446" cy="284" r="16" fill="#CBD5E1"/>
    `;
  } else if (category === "Eletrônicos") {
    artwork = `
      <rect x="150" y="76" width="340" height="214" rx="14" fill="#0F172A" stroke="#94A3B8" stroke-width="4"/>
      <rect x="164" y="90" width="312" height="186" rx="6" fill="#0A1926"/>
      <rect x="184" y="116" width="124" height="14" rx="4" fill="${accent}" opacity="0.85"/>
      <rect x="184" y="144" width="240" height="10" rx="4" fill="#CBD5E1" opacity="0.3"/>
      <rect x="184" y="166" width="190" height="10" rx="4" fill="#CBD5E1" opacity="0.22"/>
      <rect x="184" y="206" width="110" height="44" rx="8" fill="#10E88A" opacity="0.16" stroke="#10E88A" stroke-width="1.5"/>
      <rect x="310" y="206" width="144" height="44" rx="8" fill="#D4AF37" opacity="0.14" stroke="#D4AF37" stroke-width="1.5"/>
      <path d="M104 294 L536 294 L512 318 L128 318 Z" fill="#CBD5E1" stroke="#64748B" stroke-width="2"/>
      <rect x="282" y="294" width="76" height="8" rx="4" fill="#475569"/>
    `;
  } else if (category === "Games") {
    artwork = `
      <path d="M244 64 Q320 50 396 64 L388 326 L252 326 Z" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/>
      <rect x="286" y="72" width="68" height="252" rx="10" fill="#0B111C"/>
      <rect x="283" y="84" width="4" height="224" rx="2" fill="#38BDF8"/>
      <rect x="353" y="84" width="4" height="224" rx="2" fill="#38BDF8"/>
      <ellipse cx="320" cy="332" rx="92" ry="12" fill="#1E293B" stroke="#D4AF37" stroke-width="2"/>
      <g transform="translate(390, 236)">
        <rect x="0" y="18" width="112" height="54" rx="24" fill="#F1F5F9" stroke="#334155" stroke-width="2.5"/>
        <circle cx="30" cy="45" r="10" fill="#0F172A"/>
        <circle cx="82" cy="45" r="10" fill="#0F172A"/>
        <circle cx="82" cy="45" r="4" fill="${accent}"/>
      </g>
    `;
  } else if (category === "Móveis") {
    artwork = `
      <rect x="150" y="114" width="340" height="124" rx="24" fill="#7C3AED" stroke="#D4AF37" stroke-width="3"/>
      <rect x="130" y="184" width="380" height="92" rx="20" fill="#6D28D9" stroke="#A78BFA" stroke-width="2"/>
      <rect x="176" y="196" width="136" height="56" rx="12" fill="#8B5CF6"/>
      <rect x="328" y="196" width="136" height="56" rx="12" fill="#8B5CF6"/>
      <rect x="158" y="276" width="22" height="44" rx="6" fill="#D4AF37"/>
      <rect x="460" y="276" width="22" height="44" rx="6" fill="#D4AF37"/>
    `;
  } else if (category === "Moda") {
    artwork = `
      <path d="M138 270 L166 168 L236 168 L290 218 L482 230 Q512 234 510 274 L510 296 L138 296 Z" fill="${bodyColor}" stroke="#F8FAFC" stroke-width="3"/>
      <rect x="134" y="276" width="380" height="30" rx="12" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/>
      <path d="M214 236 L342 236 L388 262 L214 262 Z" fill="${secondaryColor}" opacity="0.88"/>
      <line x1="258" y1="194" x2="288" y2="210" stroke="#F8FAFC" stroke-width="6" stroke-linecap="round"/>
      <line x1="278" y1="208" x2="310" y2="222" stroke="#F8FAFC" stroke-width="6" stroke-linecap="round"/>
    `;
  } else if (category === "Ferramentas") {
    artwork = `
      <rect x="154" y="124" width="234" height="74" rx="18" fill="${bodyColor}" stroke="#D4AF37" stroke-width="3"/>
      <rect x="388" y="140" width="56" height="42" rx="8" fill="#334155"/>
      <rect x="444" y="152" width="64" height="18" rx="4" fill="#CBD5E1"/>
      <path d="M210 198 L266 198 L244 294 L188 294 Z" fill="#0F172A" stroke="#0D9488" stroke-width="3"/>
      <rect x="166" y="286" width="116" height="34" rx="10" fill="#1E293B" stroke="${accent}" stroke-width="2.5"/>
    `;
  } else {
    artwork = `
      <rect x="206" y="88" width="228" height="224" rx="22" fill="#1E293B" stroke="#D4AF37" stroke-width="3"/>
      <rect x="228" y="108" width="184" height="58" rx="12" fill="#0F172A"/>
      <circle cx="272" cy="137" r="14" fill="${accent}"/>
      <circle cx="320" cy="137" r="14" fill="#D4AF37"/>
      <circle cx="368" cy="137" r="14" fill="#94A3B8"/>
      <rect x="272" y="196" width="96" height="78" rx="12" fill="#F8FAFC"/>
      <path d="M368 214 Q396 214 396 236 Q396 258 368 258" fill="none" stroke="#F8FAFC" stroke-width="8"/>
      <rect x="222" y="282" width="196" height="16" rx="6" fill="#64748B"/>
    `;
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
      <defs>
        <radialGradient id="bg" cx="50%" cy="42%" r="65%">
          <stop offset="0%" stop-color="#142334"/>
          <stop offset="65%" stop-color="#0A111C"/>
          <stop offset="100%" stop-color="#060A11"/>
        </radialGradient>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="640" height="400" fill="url(#bg)"/>
      <circle cx="320" cy="200" r="175" fill="url(#glow)"/>
      <circle cx="320" cy="200" r="154" fill="none" stroke="#10E88A" stroke-opacity="0.14" stroke-dasharray="6 8"/>
      ${artwork}
    </svg>
  `;

  return encodeSvg(svg);
}
