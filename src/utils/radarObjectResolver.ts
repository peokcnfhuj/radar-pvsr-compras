import type { CategoryId } from "../types/radar";
import type { DiskSculptureId } from "./radar3dMath";

export type RadarObjectId =
  | "celular"
  | "videogame"
  | "carro"
  | "moto"
  | "notebook"
  | "relogio"
  | "tenis"
  | "sofa"
  | "geladeira"
  | "tv"
  | "fogao"
  | "bicicleta"
  | "violao"
  | "camera"
  | "fone"
  | "tablet"
  | "pc"
  | "mesa"
  | "cama"
  | "ar_condicionado";

export interface RadarObjectMeta {
  id: RadarObjectId;
  labelPtBr: string;
  shortLabelPtBr: string;
  accentHex: string;
}

export const RADAR_OBJECT_CATALOG: Record<RadarObjectId, RadarObjectMeta> = {
  celular: {
    id: "celular",
    labelPtBr: "Celular / Smartphone",
    shortLabelPtBr: "Celular",
    accentHex: "#10E88A",
  },
  videogame: {
    id: "videogame",
    labelPtBr: "Videogame / Console",
    shortLabelPtBr: "Videogame",
    accentHex: "#38BDF8",
  },
  carro: {
    id: "carro",
    labelPtBr: "Carro / Veículo",
    shortLabelPtBr: "Carro",
    accentHex: "#E5BE5C",
  },
  moto: {
    id: "moto",
    labelPtBr: "Moto / Scooter",
    shortLabelPtBr: "Moto",
    accentHex: "#38BDF8",
  },
  notebook: {
    id: "notebook",
    labelPtBr: "Notebook / Laptop",
    shortLabelPtBr: "Notebook",
    accentHex: "#60A5FA",
  },
  relogio: {
    id: "relogio",
    labelPtBr: "Relógio / Smartwatch",
    shortLabelPtBr: "Relógio",
    accentHex: "#E5BE5C",
  },
  tenis: {
    id: "tenis",
    labelPtBr: "Tênis / Calçado",
    shortLabelPtBr: "Tênis",
    accentHex: "#F59E0B",
  },
  sofa: {
    id: "sofa",
    labelPtBr: "Sofá / Estofado",
    shortLabelPtBr: "Sofá",
    accentHex: "#A78BFA",
  },
  geladeira: {
    id: "geladeira",
    labelPtBr: "Geladeira / Refrigerador",
    shortLabelPtBr: "Geladeira",
    accentHex: "#67E8F9",
  },
  tv: {
    id: "tv",
    labelPtBr: "TV / Smart TV",
    shortLabelPtBr: "Smart TV",
    accentHex: "#38BDF8",
  },
  fogao: {
    id: "fogao",
    labelPtBr: "Fogão / Cooktop",
    shortLabelPtBr: "Fogão",
    accentHex: "#FB923C",
  },
  bicicleta: {
    id: "bicicleta",
    labelPtBr: "Bicicleta / Bike",
    shortLabelPtBr: "Bicicleta",
    accentHex: "#34D399",
  },
  violao: {
    id: "violao",
    labelPtBr: "Violão / Guitarra",
    shortLabelPtBr: "Violão",
    accentHex: "#D4AF37",
  },
  camera: {
    id: "camera",
    labelPtBr: "Câmera Fotográfica",
    shortLabelPtBr: "Câmera",
    accentHex: "#94A3B8",
  },
  fone: {
    id: "fone",
    labelPtBr: "Fone / Headset",
    shortLabelPtBr: "Fone",
    accentHex: "#10E88A",
  },
  tablet: {
    id: "tablet",
    labelPtBr: "Tablet / iPad",
    shortLabelPtBr: "Tablet",
    accentHex: "#60A5FA",
  },
  pc: {
    id: "pc",
    labelPtBr: "PC / Computador",
    shortLabelPtBr: "PC / Monitor",
    accentHex: "#38BDF8",
  },
  mesa: {
    id: "mesa",
    labelPtBr: "Mesa / Cadeira",
    shortLabelPtBr: "Mesa / Cadeira",
    accentHex: "#D4AF37",
  },
  cama: {
    id: "cama",
    labelPtBr: "Cama / Colchão",
    shortLabelPtBr: "Cama",
    accentHex: "#A78BFA",
  },
  ar_condicionado: {
    id: "ar_condicionado",
    labelPtBr: "Ar-condicionado",
    shortLabelPtBr: "Ar-cond.",
    accentHex: "#67E8F9",
  },
};

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Ordered specificity rules: more specific product terms (e.g., "ar condicionado", "apple watch",
 * "playstation", "iphone") match before broader fallbacks.
 */
const OBJECT_MATCH_RULES: Array<{ id: RadarObjectId; pattern: RegExp }> = [
  {
    id: "ar_condicionado",
    pattern:
      /\b(ar\s*-?\s*condicionado|ar\s+split|split\s+inverter|btu|btus|climatizador|condensadora)\b/,
  },
  {
    id: "videogame",
    pattern:
      /\b(ps5|ps4|ps3|playstation|play\s*station|xbox|nintendo|switch|steam\s*deck|videogame|video\s*game|console|dualsense|joystick|atari|megadrive|game\s*boy)\b/,
  },
  {
    id: "relogio",
    pattern:
      /\b(apple\s*watch|galaxy\s*watch|smartwatch|smart\s*watch|relogio|rolex|casio|g-?shock|seiko|garmin|mi\s*band|amazfit|tag\s*heuer|orient|technos|citizen)\b/,
  },
  {
    id: "fone",
    pattern:
      /\b(airpods|air\s*pods|headset|headphone|fone|fones|earbuds|buds|jbl\s*tune|beats|hyperx\s*cloud|wh-?1000|microfone\s*headset)\b/,
  },
  {
    id: "tablet",
    pattern:
      /\b(ipad|tablet|galaxy\s*tab|kindle|mesa\s*digitalizadora|surface\s*go)\b/,
  },
  {
    id: "celular",
    pattern:
      /\b(iphone|smartphone|celular|galaxy\s*s\d+|galaxy\s*a\d+|galaxy\s*z|redmi|xiaomi|poco|motorola|moto\s*g|moto\s*edge|pixel\s*\d|telefone\s*movel|asus\s*rog\s*phone|realme)\b/,
  },
  {
    id: "notebook",
    pattern:
      /\b(macbook|notebook|laptop|ultrabook|thinkpad|ideapad|inspiron|nitro\s*5|acer\s*aspire|dell\s*xps|dell\s*g15|vivobook|zenbook|chromebook)\b/,
  },
  {
    id: "pc",
    pattern:
      /\b(pc\s*gamer|computador|desktop|gabinete|placa\s*de\s*video|rtx\s*\d+|gtx\s*\d+|monitor\s*gamer|monitor\s*\d|imac|mac\s*mini|workstation|setup\s*gamer)\b/,
  },
  {
    id: "tv",
    pattern:
      /\b(smart\s*tv|televisao|televisor|tv\s*4k|tv\s*led|tv\s*oled|tv\s*qled|tv\s*\d{2}|oled\s*\d{2}|qled|\btv\b)\b/,
  },
  {
    id: "geladeira",
    pattern:
      /\b(geladeira|refrigerador|freezer|frigobar|frost\s*free|duplex|inverse|side\s*by\s*side|cervejeira)\b/,
  },
  {
    id: "fogao",
    pattern:
      /\b(fogao|cooktop|forno\s*eletrico|forno\s*embutir|microondas|micro-?ondas|air\s*fryer|airfryer|churrasqueira)\b/,
  },
  {
    id: "bicicleta",
    pattern:
      /\b(bicicleta|bike|mtb|mountain\s*bike|caloi|oggi|specialized|trek|aro\s*29|aro\s*26|speed\s*bike|ergometrica)\b/,
  },
  {
    id: "moto",
    pattern:
      /\b(moto|motocicleta|honda\s*cg|cg\s*160|biz\s*125|pcx|nmax|xmax|yamaha\s*mt|fazer\s*250|cb\s*300|cb\s*500|xre|hornet|xj6|kawasaki|ducati|harley|scooter|pop\s*110|titan\s*160|factor\s*150)\b/,
  },
  {
    id: "carro",
    pattern:
      /\b(carro|veiculo|automovel|civic|corolla|onix|hb20|gol\b|polo\b|compass|renegade|hilux|s10|strada|saveiro|creta|kicks|hr-?v|fit\b|cruze|jetta|golf|bmw\s*\d|audi\s*a\d|mercedes|fusca|uno\b|palio|celta|sandero|kwid|nivus|t-?cross|tracker|suv|sedan|hatch|pickup|caminhonete)\b/,
  },
  {
    id: "violao",
    pattern:
      /\b(violao|guitarra|contrabaixo|baixo\s*eletrico|ukulele|cavaquinho|tagima|fender|gibson|giannin|di\s*giorgio|viola\s*caipira|piano|teclado\s*musical)\b/,
  },
  {
    id: "camera",
    pattern:
      /\b(camera|dslr|mirrorless|gopro|go\s*pro|canon\s*eos|nikon|sony\s*alpha|sony\s*a\d|lente\s*\d+mm|filmadora|drone|dji\s*mini|instax|polaroid)\b/,
  },
  {
    id: "tenis",
    pattern:
      /\b(tenis|sneaker|jordan|air\s*force|air\s*max|dunk|yeezy|nike|adidas|new\s*balance|asics|mizuno|vans|converse|all\s*star|chuteira|sapato|bota|calcado)\b/,
  },
  {
    id: "sofa",
    pattern:
      /\b(sofa|retratil|reclinavel|estofado|poltrona|puff|chaise|recamier|diva)\b/,
  },
  {
    id: "mesa",
    pattern:
      /\b(mesa|cadeira|escrivaninha|bancada|aparador|rack|estante|painel\s*de\s*tv|guarda-?roupa|armario|comoda|criado-?mudo)\b/,
  },
  {
    id: "cama",
    pattern:
      /\b(cama|colchao|box\s*bau|cama\s*box|queen|king\s*size|beliche|cabeceira|travesseiro)\b/,
  },
];

const SCULPTURE_TO_OBJECT: Record<DiskSculptureId, RadarObjectId> = {
  celular: "celular",
  carro: "carro",
  moto: "moto",
  notebook: "notebook",
  relogio: "relogio",
  tenis: "tenis",
  sofa: "sofa",
  console: "videogame",
};

const CATEGORY_TO_OBJECT: Record<CategoryId, RadarObjectId> = {
  Celulares: "celular",
  Veículos: "carro",
  Eletrônicos: "notebook",
  Games: "videogame",
  Móveis: "sofa",
  Moda: "tenis",
  Ferramentas: "pc",
  Casa: "geladeira",
};

export function resolveRadarObject(params: {
  query?: string;
  selectedCategory?: CategoryId;
  activeSculptureId?: DiskSculptureId;
}): RadarObjectMeta {
  const normalized = normalizeText(params.query || "");
  if (normalized.length > 0) {
    for (const rule of OBJECT_MATCH_RULES) {
      if (rule.pattern.test(normalized)) {
        return RADAR_OBJECT_CATALOG[rule.id];
      }
    }
  }

  if (params.activeSculptureId && SCULPTURE_TO_OBJECT[params.activeSculptureId]) {
    return RADAR_OBJECT_CATALOG[SCULPTURE_TO_OBJECT[params.activeSculptureId]];
  }

  if (params.selectedCategory && CATEGORY_TO_OBJECT[params.selectedCategory]) {
    return RADAR_OBJECT_CATALOG[CATEGORY_TO_OBJECT[params.selectedCategory]];
  }

  return RADAR_OBJECT_CATALOG.celular;
}
