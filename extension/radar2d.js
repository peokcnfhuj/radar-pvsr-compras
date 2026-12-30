// Radar de compras e revendas PVSR — Radar 2D com Desenho do Objeto Buscado (Extensão Chrome)
// Renderização estritamente segura: usa apenas DOMParser sobre templates SVG estáticos e fechados (zero dados externos em SVG).

(() => {
  const OBJECT_CATALOG = {
    celular: { label: "Celular / Smartphone", shortLabel: "Celular" },
    videogame: { label: "Videogame / Console", shortLabel: "Videogame" },
    carro: { label: "Carro / Veículo", shortLabel: "Carro" },
    moto: { label: "Moto / Scooter", shortLabel: "Moto" },
    notebook: { label: "Notebook / Laptop", shortLabel: "Notebook" },
    relogio: { label: "Relógio / Smartwatch", shortLabel: "Relógio" },
    tenis: { label: "Tênis / Calçado", shortLabel: "Tênis" },
    sofa: { label: "Sofá / Estofado", shortLabel: "Sofá" },
    geladeira: { label: "Geladeira / Refrigerador", shortLabel: "Geladeira" },
    tv: { label: "TV / Smart TV", shortLabel: "Smart TV" },
    fogao: { label: "Fogão / Cooktop", shortLabel: "Fogão" },
    bicicleta: { label: "Bicicleta / Bike", shortLabel: "Bicicleta" },
    violao: { label: "Violão / Guitarra", shortLabel: "Violão" },
    camera: { label: "Câmera Fotográfica", shortLabel: "Câmera" },
    fone: { label: "Fone / Headset", shortLabel: "Fone" },
    tablet: { label: "Tablet / iPad", shortLabel: "Tablet" },
    pc: { label: "PC / Computador", shortLabel: "PC / Monitor" },
    mesa: { label: "Mesa / Cadeira", shortLabel: "Mesa / Cadeira" },
    cama: { label: "Cama / Colchão", shortLabel: "Cama" },
    ar_condicionado: { label: "Ar-condicionado", shortLabel: "Ar-cond." },
  };

  const MATCH_RULES = [
    { id: "ar_condicionado", pattern: /\b(ar\s*-?\s*condicionado|ar\s+split|split\s+inverter|btu|btus|climatizador)\b/ },
    { id: "videogame", pattern: /\b(ps5|ps4|ps3|playstation|play\s*station|xbox|nintendo|switch|steam\s*deck|videogame|video\s*game|console|dualsense)\b/ },
    { id: "relogio", pattern: /\b(apple\s*watch|galaxy\s*watch|smartwatch|smart\s*watch|relogio|rolex|casio|g-?shock|seiko|garmin|amazfit)\b/ },
    { id: "fone", pattern: /\b(airpods|air\s*pods|headset|headphone|fone|fones|earbuds|buds|jbl|beats)\b/ },
    { id: "tablet", pattern: /\b(ipad|tablet|galaxy\s*tab|kindle)\b/ },
    { id: "celular", pattern: /\b(iphone|smartphone|celular|galaxy\s*s\d+|galaxy\s*a\d+|redmi|xiaomi|poco|motorola|moto\s*g|pixel\s*\d)\b/ },
    { id: "notebook", pattern: /\b(macbook|notebook|laptop|ultrabook|thinkpad|ideapad|inspiron|nitro\s*5|zenbook)\b/ },
    { id: "pc", pattern: /\b(pc\s*gamer|computador|desktop|gabinete|placa\s*de\s*video|rtx\s*\d+|monitor\s*gamer|imac)\b/ },
    { id: "tv", pattern: /\b(smart\s*tv|televisao|televisor|tv\s*4k|tv\s*oled|tv\s*qled|tv\s*\d{2}|\btv\b)\b/ },
    { id: "geladeira", pattern: /\b(geladeira|refrigerador|freezer|frigobar|frost\s*free|duplex|inverse)\b/ },
    { id: "fogao", pattern: /\b(fogao|cooktop|forno\s*eletrico|microondas|micro-?ondas|air\s*fryer)\b/ },
    { id: "bicicleta", pattern: /\b(bicicleta|bike|mtb|mountain\s*bike|caloi|oggi|specialized|aro\s*29)\b/ },
    { id: "moto", pattern: /\b(moto|motocicleta|honda\s*cg|cg\s*160|biz\s*125|pcx|nmax|yamaha|fazer\s*250|cb\s*300|xre|scooter)\b/ },
    { id: "carro", pattern: /\b(carro|veiculo|automovel|civic|corolla|onix|hb20|gol\b|polo\b|compass|renegade|hilux|strada|creta|kicks|hr-?v|cruze|jetta|golf|suv|sedan)\b/ },
    { id: "violao", pattern: /\b(violao|guitarra|contrabaixo|ukulele|cavaquinho|tagima|fender|gibson)\b/ },
    { id: "camera", pattern: /\b(camera|dslr|mirrorless|gopro|canon\s*eos|nikon|sony\s*alpha|drone|dji)\b/ },
    { id: "tenis", pattern: /\b(tenis|sneaker|jordan|air\s*force|air\s*max|dunk|nike|adidas|new\s*balance|asics|mizuno|vans)\b/ },
    { id: "sofa", pattern: /\b(sofa|retratil|reclinavel|estofado|poltrona|chaise)\b/ },
    { id: "mesa", pattern: /\b(mesa|cadeira|escrivaninha|rack|estante|armario|guarda-?roupa)\b/ },
    { id: "cama", pattern: /\b(cama|colchao|box\s*bau|cama\s*box|queen|king\s*size|beliche)\b/ },
  ];

  // Static handcrafted SVG interiors (viewBox 0 0 120 120) — zero user interpolation
  const STATIC_SVG_BODY = {
    celular:
      '<rect x="64" y="18" width="28" height="78" rx="8" fill="#141E2E" stroke="#C89F38" stroke-width="1.8" transform="rotate(6 78 57)"/>' +
      '<circle cx="74" cy="30" r="3.4" fill="#060B12" stroke="#E5BE5C" stroke-width="1.2"/>' +
      '<circle cx="74" cy="39" r="3.4" fill="#060B12" stroke="#E5BE5C" stroke-width="1.2"/>' +
      '<rect x="28" y="14" width="48" height="88" rx="10.5" fill="#27364A" stroke="#E5BE5C" stroke-width="2.2"/>' +
      '<rect x="32" y="18.5" width="40" height="79" rx="7.5" fill="#081622" stroke="#1E2E42" stroke-width="1"/>' +
      '<rect x="45.5" y="21.5" width="13" height="3.6" rx="1.8" fill="#05080F"/>' +
      '<circle cx="52" cy="48" r="12" stroke="#10E88A" stroke-opacity="0.55" stroke-width="1.4"/>' +
      '<path d="M52 48L60 40" stroke="#10E88A" stroke-width="1.8" stroke-linecap="round"/>' +
      '<rect x="37" y="68" width="30" height="11" rx="3" fill="#0D2420" stroke="#10E88A" stroke-opacity="0.55" stroke-width="1"/>' +
      '<rect x="40" y="72" width="15" height="2.6" rx="1.2" fill="#E5BE5C"/>',
    videogame:
      '<ellipse cx="44" cy="96" rx="22" ry="4.5" fill="#0E1726" stroke="#334155" stroke-width="1.2"/>' +
      '<path d="M34 21C34 18 54 18 54 21L52 94H36L34 21Z" fill="#0A111D" stroke="#243347" stroke-width="1.2"/>' +
      '<path d="M34 16C26 24 27 64 31 94H39C36 66 36 30 39 18L34 16Z" fill="#9FB0C4"/>' +
      '<path d="M54 16C62 24 63 60 61 94H50C53 66 53 30 50 18L54 16Z" fill="#9FB0C4"/>' +
      '<path d="M37.5 23C36 44 36.5 68 38 86" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M51 23C52.5 44 52 68 50.5 86" stroke="#10E88A" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M56 69C62 64 71 64 76 64C81 64 90 64 96 69C101 73 106 88 103 96C101 101 95 101 92 96L86 87C82 85 70 85 66 87L60 96C57 101 51 101 49 96C46 88 51 73 56 69Z" fill="#B5C4D4" stroke="#E5BE5C" stroke-width="1.6"/>' +
      '<path d="M67 66H85L83.5 75H68.5L67 66Z" fill="#0B1320" stroke="#38BDF8" stroke-width="1"/>' +
      '<circle cx="68" cy="81.5" r="4.2" fill="#0F172A" stroke="#64748B" stroke-width="1.2"/>' +
      '<circle cx="84" cy="81.5" r="4.2" fill="#0F172A" stroke="#64748B" stroke-width="1.2"/>',
    carro:
      '<path d="M12 75C12 67 16 60 25 58L41 44C49 38 69 37 81 44L95 56C104 58 109 64 109 73V79C109 82 106 84 102 84H18C14 84 12 81 12 75Z" fill="#2A384B" stroke="#E5BE5C" stroke-width="2.2"/>' +
      '<path d="M32 58L44 46C51 42 66 42 75 46L87 58H32Z" fill="#0B1D26" stroke="#5E738E" stroke-width="1.4"/>' +
      '<path d="M97 64L107 66.5L105 71L96 69.5Z" fill="#F0CE75"/>' +
      '<path d="M13 66L22 65L21 70L13 70.5Z" fill="#EF4444"/>' +
      '<circle cx="33" cy="83" r="13.5" fill="#090D14" stroke="#243142" stroke-width="2"/>' +
      '<circle cx="33" cy="83" r="7.8" fill="#182334" stroke="#E5BE5C" stroke-width="2"/>' +
      '<circle cx="88" cy="83" r="13.5" fill="#090D14" stroke="#243142" stroke-width="2"/>' +
      '<circle cx="88" cy="83" r="7.8" fill="#182334" stroke="#E5BE5C" stroke-width="2"/>',
    moto:
      '<circle cx="28" cy="82" r="16" fill="#080D14" stroke="#263448" stroke-width="2.4"/>' +
      '<circle cx="28" cy="82" r="9.5" fill="#111A29" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<circle cx="92" cy="82" r="16" fill="#080D14" stroke="#263448" stroke-width="2.4"/>' +
      '<circle cx="92" cy="82" r="9.5" fill="#111A29" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<path d="M28 82L54 75L71 58L55 56L45 72" stroke="#E5BE5C" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M44 53C52 44 69 43 79 51L72 60H48L44 53Z" fill="#0F4C6C" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<line x1="76" y1="41" x2="92" y2="82" stroke="#E5BE5C" stroke-width="3.6" stroke-linecap="round"/>' +
      '<circle cx="89" cy="52" r="4" fill="#38BDF8"/>',
    notebook:
      '<rect x="22" y="24" width="76" height="50" rx="5.5" fill="#8A9BB0" stroke="#E5BE5C" stroke-width="2"/>' +
      '<rect x="26" y="28" width="68" height="42" rx="3" fill="#081622"/>' +
      '<path d="M33 61L45 52L56 56L72 41L85 45" stroke="#10E88A" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M22 76H98L108 92C109 94 107 96 104 96H16C13 96 11 94 12 92L22 76Z" fill="#8A9BB0" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<path d="M27 79H93L98 87H22L27 79Z" fill="#131C2B"/>',
    relogio:
      '<path d="M46 14H74L71 35H49L46 14Z" fill="#182232" stroke="#334155" stroke-width="1.5"/>' +
      '<path d="M49 85H71L74 106H46L49 85Z" fill="#182232" stroke="#334155" stroke-width="1.5"/>' +
      '<rect x="86" y="55" width="7" height="10" rx="2.5" fill="#C89F38"/>' +
      '<circle cx="60" cy="60" r="28" fill="#C89F38"/>' +
      '<circle cx="60" cy="60" r="23.5" fill="#081622" stroke="#2B3B50" stroke-width="1.5"/>' +
      '<line x1="60" y1="60" x2="60" y2="44" stroke="#E2E8F0" stroke-width="2.8" stroke-linecap="round"/>' +
      '<line x1="60" y1="60" x2="73" y2="54" stroke="#F0CE75" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="60" cy="60" r="3" fill="#10E88A"/>',
    tenis:
      '<path d="M17 72L21 44C23 41 28 42 32 47C38 52 47 51 54 44L61 38C65 36 69 40 73 47L88 60C98 63 106 67 107 75H17V72Z" fill="#C2410C" stroke="#E5BE5C" stroke-width="2"/>' +
      '<path d="M35 62C52 67 70 66 89 58C73 69 53 72 34 66Z" fill="#E5BE5C"/>' +
      '<path d="M14 75H108C108 83 102 88 92 88H22C16 88 13 83 14 75Z" fill="#9FB0C4" stroke="#475569" stroke-width="1.5"/>' +
      '<rect x="24" y="79" width="22" height="5.5" rx="2.75" fill="#10E88A"/>',
    sofa:
      '<line x1="25" y1="84" x2="22" y2="96" stroke="#E5BE5C" stroke-width="3.2" stroke-linecap="round"/>' +
      '<line x1="95" y1="84" x2="98" y2="96" stroke="#E5BE5C" stroke-width="3.2" stroke-linecap="round"/>' +
      '<rect x="20" y="34" width="80" height="32" rx="10" fill="#3B3166" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<rect x="26" y="45" width="14" height="14" rx="4" fill="#C89F38" transform="rotate(-12 33 52)"/>' +
      '<rect x="80" y="45" width="14" height="14" rx="4" fill="#10E88A" transform="rotate(12 87 52)"/>' +
      '<rect x="21" y="61" width="78" height="15" rx="5" fill="#4E4282" stroke="#1E1B3A" stroke-width="1.2"/>' +
      '<rect x="11" y="49" width="14" height="35" rx="7" fill="#2F2752" stroke="#E5BE5C" stroke-width="1.5"/>' +
      '<rect x="95" y="49" width="14" height="35" rx="7" fill="#2F2752" stroke="#E5BE5C" stroke-width="1.5"/>',
    geladeira:
      '<rect x="33" y="14" width="54" height="86" rx="6" fill="#8E9FB3" stroke="#E5BE5C" stroke-width="2.2"/>' +
      '<line x1="33" y1="44" x2="87" y2="44" stroke="#1E293B" stroke-width="2.5"/>' +
      '<rect x="78" y="23" width="3.5" height="15" rx="1.7" fill="#1E293B" stroke="#E5BE5C" stroke-width="0.9"/>' +
      '<rect x="78" y="51" width="3.5" height="24" rx="1.7" fill="#1E293B" stroke="#E5BE5C" stroke-width="0.9"/>' +
      '<rect x="44" y="51" width="19" height="24" rx="3" fill="#0B1320" stroke="#475569" stroke-width="1.2"/>' +
      '<rect x="47" y="54" width="13" height="4.5" rx="1.5" fill="#10E88A"/>',
    tv:
      '<rect x="14" y="24" width="92" height="56" rx="5" fill="#0A101B" stroke="#E5BE5C" stroke-width="2.4"/>' +
      '<rect x="18" y="28" width="84" height="48" rx="2.5" fill="#0B1F27"/>' +
      '<path d="M18 62C36 52 58 64 78 52C88 46 96 48 102 52V76H18V62Z" fill="#10E88A" fill-opacity="0.22"/>' +
      '<path d="M52 80H68L72 93H48L52 80Z" fill="#2A384B"/>' +
      '<path d="M36 93H84" stroke="#E5BE5C" stroke-width="3.6" stroke-linecap="round"/>',
    fogao:
      '<rect x="28" y="14" width="64" height="14" rx="3" fill="#152233" stroke="#475569" stroke-width="1.4"/>' +
      '<rect x="24" y="28" width="72" height="8" rx="2" fill="#9FB0C4"/>' +
      '<rect x="26" y="36" width="68" height="62" rx="4" fill="#2A384B" stroke="#E5BE5C" stroke-width="2"/>' +
      '<rect x="34" y="61" width="52" height="30" rx="3.5" fill="#08101C" stroke="#475569" stroke-width="1.4"/>' +
      '<line x1="39" y1="74" x2="81" y2="74" stroke="#FB923C" stroke-width="1.6"/>',
    bicicleta:
      '<circle cx="28" cy="78" r="17" fill="none" stroke="#1E293B" stroke-width="4.2"/>' +
      '<circle cx="28" cy="78" r="14" fill="none" stroke="#E5BE5C" stroke-width="1.5"/>' +
      '<circle cx="92" cy="78" r="17" fill="none" stroke="#1E293B" stroke-width="4.2"/>' +
      '<circle cx="92" cy="78" r="14" fill="none" stroke="#E5BE5C" stroke-width="1.5"/>' +
      '<path d="M28 78L55 78L78 49L44 49L28 78ZM55 78L44 49" stroke="#10E88A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<line x1="76" y1="41" x2="92" y2="78" stroke="#E5BE5C" stroke-width="3.2" stroke-linecap="round"/>',
    violao:
      '<g transform="rotate(-32 60 60)">' +
      '<path d="M44 52C34 55 31 66 37 73C30 81 31 98 46 102C56 104 64 104 74 102C89 98 90 81 83 73C89 66 86 55 76 52C69 50 51 50 44 52Z" fill="#9E622B" stroke="#E5BE5C" stroke-width="2.2"/>' +
      '<circle cx="60" cy="70" r="8.2" fill="#090D14" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<rect x="55.5" y="16" width="9" height="48" rx="1.5" fill="#2A1B10"/>' +
      '<path d="M53 8H67L65.5 19H54.5L53 8Z" fill="#3E2514" stroke="#E5BE5C" stroke-width="1.4"/>' +
      '</g>',
    camera:
      '<path d="M44 36L50 25H72L78 36H44Z" fill="#2A384B" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<rect x="17" y="36" width="86" height="54" rx="8" fill="#2A384B" stroke="#E5BE5C" stroke-width="2.2"/>' +
      '<circle cx="62" cy="63" r="21" fill="#0D1524" stroke="#E5BE5C" stroke-width="2.4"/>' +
      '<circle cx="62" cy="63" r="11" fill="#0A2129" stroke="#10E88A" stroke-width="1.4"/>' +
      '<circle cx="57" cy="58" r="3.4" fill="#38BDF8" fill-opacity="0.5"/>',
    fone:
      '<path d="M25 62V54C25 32 40 19 60 19C80 19 95 32 95 54V62" stroke="#2A384B" stroke-width="9.5" stroke-linecap="round"/>' +
      '<path d="M31 40C38 27 48 22 60 22C72 22 82 27 89 40" stroke="#E5BE5C" stroke-width="2.2" stroke-linecap="round"/>' +
      '<rect x="16" y="55" width="16" height="34" rx="7" fill="#2A384B" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<rect x="88" y="55" width="16" height="34" rx="7" fill="#2A384B" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<line x1="21" y1="64" x2="21" y2="80" stroke="#10E88A" stroke-width="2.2" stroke-linecap="round"/>' +
      '<line x1="99" y1="64" x2="99" y2="80" stroke="#10E88A" stroke-width="2.2" stroke-linecap="round"/>',
    tablet:
      '<rect x="16" y="24" width="80" height="64" rx="8" fill="#2A384B" stroke="#E5BE5C" stroke-width="2.2"/>' +
      '<rect x="21" y="29" width="70" height="54" rx="4.5" fill="#081622"/>' +
      '<rect x="26" y="35" width="28" height="22" rx="3" fill="#0E2524" stroke="#10E88A" stroke-width="1.2"/>' +
      '<path d="M31 72L42 66L54 70L68 64L80 68" stroke="#10E88A" stroke-width="2" stroke-linecap="round"/>',
    pc:
      '<rect x="12" y="28" width="62" height="42" rx="4.5" fill="#0B1320" stroke="#E5BE5C" stroke-width="2"/>' +
      '<rect x="16" y="32" width="54" height="34" rx="2" fill="#081622"/>' +
      '<path d="M21 57L32 47L44 51L56 39L65 43" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round"/>' +
      '<rect x="79" y="22" width="29" height="68" rx="4.5" fill="#2A384B" stroke="#E5BE5C" stroke-width="2"/>' +
      '<circle cx="93.5" cy="40" r="5.6" fill="#0D1E22" stroke="#10E88A" stroke-width="1.4"/>' +
      '<circle cx="93.5" cy="56" r="5.6" fill="#0D1E22" stroke="#10E88A" stroke-width="1.4"/>' +
      '<circle cx="93.5" cy="72" r="5.6" fill="#0D1E22" stroke="#10E88A" stroke-width="1.4"/>',
    mesa:
      '<path d="M14 54L24 44H96L106 54H14Z" fill="#9E622B" stroke="#E5BE5C" stroke-width="1.8"/>' +
      '<rect x="14" y="54" width="92" height="6.5" rx="2" fill="#5D3716"/>' +
      '<line x1="22" y1="60" x2="18" y2="94" stroke="#52657D" stroke-width="4" stroke-linecap="round"/>' +
      '<line x1="98" y1="60" x2="102" y2="94" stroke="#52657D" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="47" y="36" width="26" height="22" rx="5" fill="#3B3166" stroke="#E5BE5C" stroke-width="1.5"/>' +
      '<rect x="44" y="64" width="32" height="7" rx="3" fill="#4E4282" stroke="#E5BE5C" stroke-width="1.2"/>',
    cama:
      '<rect x="20" y="28" width="80" height="32" rx="7" fill="#3B3166" stroke="#E5BE5C" stroke-width="2"/>' +
      '<rect x="27" y="45" width="30" height="14" rx="5" fill="#9FB0C4" stroke="#475569" stroke-width="1.2"/>' +
      '<rect x="63" y="45" width="30" height="14" rx="5" fill="#9FB0C4" stroke="#475569" stroke-width="1.2"/>' +
      '<path d="M16 58H104L108 77H12L16 58Z" fill="#4E4282" stroke="#E5BE5C" stroke-width="1.6"/>' +
      '<rect x="13" y="77" width="94" height="12" rx="3" fill="#2A384B"/>',
    ar_condicionado:
      '<rect x="14" y="28" width="92" height="34" rx="8" fill="#9FB0C4" stroke="#E5BE5C" stroke-width="2.2"/>' +
      '<rect x="76" y="34" width="18" height="9" rx="2.5" fill="#07131D" stroke="#10E88A" stroke-width="1"/>' +
      '<rect x="22" y="53" width="76" height="5.5" rx="2.5" fill="#0E1726"/>' +
      '<path d="M32 68C30 76 35 81 31 89" stroke="#67E8F9" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M52 68C50 76 55 81 51 89" stroke="#10E88A" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M72 68C70 76 75 81 71 89" stroke="#67E8F9" stroke-width="2.2" stroke-linecap="round"/>',
  };

  function normalize(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function resolveObject(text) {
    const clean = normalize(text);
    if (clean) {
      for (const rule of MATCH_RULES) {
        if (rule.pattern.test(clean)) {
          return { id: rule.id, ...OBJECT_CATALOG[rule.id] };
        }
      }
    }
    return { id: "celular", ...OBJECT_CATALOG.celular };
  }

  function createSafeSvgElement(objectId, className) {
    const key = Object.prototype.hasOwnProperty.call(STATIC_SVG_BODY, objectId) ? objectId : "celular";
    const markup =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none" aria-hidden="true">' +
      STATIC_SVG_BODY[key] +
      "</svg>";
    const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
    const svg = doc.documentElement;
    if (className) svg.setAttribute("class", className);
    return document.importNode(svg, true);
  }

  function renderRadar2D({
    centerWrap,
    pinsWrap,
    captionEl,
    countEl,
    scopeEl,
    queryText,
    items,
    isScanning,
    onSelectIndex,
  }) {
    if (!centerWrap || !pinsWrap) return;
    const sampleTitle = items && items.length > 0 ? items[0].title : "";
    const resolved = resolveObject(queryText || sampleTitle);

    if (scopeEl) {
      scopeEl.classList.toggle("scanning", Boolean(isScanning));
      scopeEl.setAttribute("data-object-id", resolved.id);
    }

    centerWrap.textContent = "";
    centerWrap.appendChild(createSafeSvgElement(resolved.id, "pvsr-radar-svg"));

    const visibleItems = (items || []).slice(0, 10);
    if (captionEl) {
      captionEl.textContent = isScanning
        ? `Procurando: ${resolved.shortLabel}`
        : visibleItems.length > 0
          ? `${resolved.shortLabel} · ${visibleItems.length} alvo${visibleItems.length === 1 ? "" : "s"}`
          : `Em foco: ${resolved.shortLabel}`;
    }
    if (countEl) {
      countEl.textContent = `${visibleItems.length}/${(items || []).length} alvos`;
    }

    pinsWrap.textContent = "";
    visibleItems.forEach((item, idx) => {
      const pinNum = idx + 1;
      const angleDeg = (idx * 137.5 + 28) % 360;
      const rad = ((angleDeg - 90) * Math.PI) / 180;
      const dist = 29 + (idx % 3) * 5.2;
      const left = 50 + Math.cos(rad) * dist;
      const top = 50 + Math.sin(rad) * dist;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pvsr-radar-pin${item.riskLevel === "alto" ? " risk-high" : idx === 0 ? " top-deal" : ""}`;
      btn.style.left = `${left}%`;
      btn.style.top = `${top}%`;
      btn.title = `#${pinNum} · ${item.title}`;

      const itemObj = resolveObject(`${item.title} ${queryText || ""}`);
      btn.appendChild(createSafeSvgElement(itemObj.id, "pvsr-radar-pin-svg"));

      const num = document.createElement("span");
      num.className = "pvsr-radar-pin-num";
      num.textContent = String(pinNum);
      btn.appendChild(num);

      btn.addEventListener("click", () => {
        if (typeof onSelectIndex === "function") onSelectIndex(idx);
      });
      pinsWrap.appendChild(btn);
    });
  }

  window.PVSRRadar2D = {
    resolveObject,
    renderRadar2D,
  };
})();
