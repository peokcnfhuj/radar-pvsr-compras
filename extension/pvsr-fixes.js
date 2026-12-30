// Radar de compras e revendas PVSR — correções do painel (21:55)
// Voltar, Limpar volta ao começo, procura automática ao escrever,
// menor preço com qualidade primeiro, URL do site já preenchida.
(() => {
  const DEFAULT_SITE = "https://radar-pvsr-compras-nine.vercel.app";
  const $ = (id) => document.getElementById(id);
  const inputSearch = $("inputAiSearch");
  const inputApi = $("inputApiBase");
  const listings = $("listingsContainer");
  if (!inputSearch || !listings) return;
  const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const parseBRL = (t) => { const m = String(t || "").match(/R\$\s*([\d.]+(?:,\d{2})?)/); return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : 0; };

  // URL do site já preenchida
  if (inputApi) {
    inputApi.placeholder = DEFAULT_SITE;
    setTimeout(() => {
      if (!inputApi.value.trim()) {
        inputApi.value = DEFAULT_SITE;
        const save = $("btnSaveSettings"); if (save) save.click();
        const panel = $("settingsPanel"); if (panel) panel.classList.add("hidden");
      }
    }, 700);
  }

  // Botão Voltar (tela a tela, sem perder o que foi lido)
  const stack = ["inicio"];
  const bar = document.createElement("div");
  bar.style.cssText = "position:sticky;top:0;z-index:50;display:flex;gap:8px;align-items:center;padding:8px 12px;background:rgba(8,10,16,.92);border-bottom:1px solid rgba(212,175,55,.35)";
  const btnBack = document.createElement("button");
  btnBack.type = "button"; btnBack.textContent = "\u2190 Voltar";
  btnBack.title = "Voltar para a tela anterior sem perder os anúncios lidos";
  btnBack.style.cssText = "cursor:pointer;border:1px solid rgba(212,175,55,.6);background:#141824;color:#f3d27a;border-radius:999px;padding:6px 16px;font-weight:700";
  const crumb = document.createElement("span");
  crumb.style.cssText = "color:#9fb3c8;font-size:12px"; crumb.textContent = "Início";
  bar.append(btnBack, crumb);
  document.body.insertBefore(bar, document.body.firstChild);
  const names = { inicio: "Início", busca: "Busca", resultados: "Resultados" };
  function refreshCrumb() { crumb.textContent = stack.map((s) => names[s] || s).join(" \u203a "); btnBack.disabled = stack.length <= 1; btnBack.style.opacity = stack.length <= 1 ? ".45" : "1"; }
  function go(screen) { if (stack[stack.length - 1] !== screen) stack.push(screen); refreshCrumb(); }
  function show(screen) {
    if (screen === "resultados") listings.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (screen === "busca") { inputSearch.scrollIntoView({ behavior: "smooth", block: "center" }); inputSearch.focus(); }
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }
  btnBack.addEventListener("click", () => {
    const compare = $("comparePanel");
    if (compare && !compare.classList.contains("hidden") && stack[stack.length - 1] === "resultados") { compare.classList.add("hidden"); return; }
    if (stack.length > 1) stack.pop();
    refreshCrumb(); show(stack[stack.length - 1]);
  });
  refreshCrumb();

  // Limpar volta para o começo
  const btnClear = $("btnClearList");
  if (btnClear) {
    btnClear.title = "Limpar tudo e voltar para o começo";
    btnClear.addEventListener("click", () => {
      inputSearch.value = ""; inputSearch.dispatchEvent(new Event("input", { bubbles: true }));
      const budget = $("inputMaxBudget"); if (budget) { budget.value = ""; budget.dispatchEvent(new Event("input", { bubbles: true })); }
      const cond = $("selectCondition"); if (cond) { cond.value = "Todas"; cond.dispatchEvent(new Event("change", { bubbles: true })); }
      const risk = $("checkNoHighRisk"); if (risk && risk.checked) { risk.checked = false; risk.dispatchEvent(new Event("change", { bubbles: true })); }
      ["summaryStrip", "highlightsContainer", "comparePanel", "aiSearchSummary", "aiBanner"].forEach((id) => { const el = $(id); if (el) el.classList.add("hidden"); });
      const pins = $("radarPinsLayer"); if (pins) pins.textContent = "";
      const count = $("radarTargetCount"); if (count) count.textContent = "0/0 alvos";
      const notice = $("scanNotice");
      if (notice) notice.textContent = "Tela inicial pronta. Escreva o produto (ex.: iphone 13) que eu procuro sozinho, ou abra um marketplace e clique em Varrer página atual.";
      stack.length = 0; stack.push("inicio"); refreshCrumb();
      window.scrollTo({ top: 0, behavior: "smooth" }); inputSearch.focus();
    });
  }

  // Procura automática ao escrever (preço/caixa é opcional)
  inputSearch.placeholder = "Ex.: iphone 13 (procura sozinho; caixa é opcional)";
  const label = document.querySelector('label[for="inputAiSearch"]');
  if (label) label.textContent = "Procurar produto — procura sozinho ao escrever (preço/caixa opcional)";
  let timer = null; let lastQuery = "";
  inputSearch.addEventListener("input", () => {
    clearTimeout(timer);
    const q = inputSearch.value.trim();
    if (q.length < 3) return;
    timer = setTimeout(() => {
      if (q === lastQuery) return;
      lastQuery = q; go("busca");
      const analyze = $("btnAiSearch");
      if (listings.children.length > 0) { if (analyze) analyze.click(); go("resultados"); return; }
      const scan = $("btnScanScroll") || $("btnScanNow");
      if (scan) scan.click();
      let tries = 0;
      const wait = setInterval(() => {
        tries += 1;
        if (listings.children.length > 0) { clearInterval(wait); if (analyze) analyze.click(); go("resultados"); }
        else if (tries > 40) clearInterval(wait);
      }, 500);
    }, 1000);
  });
  ["btnScanNow", "btnScanScroll", "btnAiSearch"].forEach((id) => { const b = $(id); if (b) b.addEventListener("click", () => go("resultados")); });

  // Menor preço com qualidade primeiro + economia vs mesma condição
  let reordering = false;
  function qualitySort() {
    if (reordering) return;
    const cards = Array.from(listings.querySelectorAll(".pvsr-ad-card"));
    if (!cards.length) return;
    const scored = cards.map((card) => {
      const priceEl = card.querySelector(".pvsr-ad-price");
      const price = parseBRL(priceEl ? priceEl.textContent : "");
      const text = card.textContent || "";
      const factor = /Risco de golpe: ALTO/.test(text) ? 1.35 : /Risco de golpe: MEDIO/.test(text) ? 1.12 : 1;
      const ref = card.querySelector(".pvsr-ref-strip");
      if (ref && !card.querySelector(".pvsr-economia")) {
        const soldMatch = ref.textContent.match(/Vendido do mesmo jeito por\s*(R\$\s*[\d.,]+)/);
        const sold = soldMatch ? parseBRL(soldMatch[1]) : 0;
        if (sold > 0 && price > 0) {
          const save = sold - price; const pct = Math.round((save / sold) * 100);
          const div = document.createElement("div");
          div.className = "pvsr-economia";
          div.style.cssText = "margin-top:6px;font-size:13px;font-weight:700;color:" + (save >= 0 ? "#34d399" : "#f87171");
          div.textContent = save >= 0 ? "Você economiza " + brl(save) + " (" + pct + "%) vs vendido na mesma condição (" + brl(sold) + ")" : "Está " + brl(-save) + " acima do vendido na mesma condição (" + brl(sold) + ")";
          ref.insertAdjacentElement("afterend", div);
        }
      }
      return { card, score: price * factor, price };
    });
    const sorted = [...scored].sort((a, b) => a.score - b.score || a.price - b.price);
    if (sorted.every((s, i) => s.card === cards[i])) return;
    reordering = true; sorted.forEach((s) => listings.appendChild(s.card)); reordering = false;
  }
  new MutationObserver(() => setTimeout(qualitySort, 60)).observe(listings, { childList: true });
})();


// Nunca "0 exibidos" tendo lido anúncios: filtro não esconde tudo em silêncio.
(() => {
  const $ = (id) => document.getElementById(id);
  let fixing = false;
  function check() {
    if (fixing) return;
    const counts = $("summaryCounts");
    const listings = $("listingsContainer");
    if (!counts || !listings) return;
    const m = counts.textContent.match(/^\s*0 exibido\(s\) de (\d+) único/);
    if (!m || Number(m[1]) === 0 || listings.children.length > 0) return;
    fixing = true;
    const budget = $("inputMaxBudget");
    if (budget && budget.value) { budget.value = ""; budget.dispatchEvent(new Event("input", { bubbles: true })); }
    const cond = $("selectCondition");
    if (cond && cond.value !== "Todas") { cond.value = "Todas"; cond.dispatchEvent(new Event("change", { bubbles: true })); }
    const risk = $("checkNoHighRisk");
    if (risk && risk.checked) { risk.checked = false; risk.dispatchEvent(new Event("change", { bubbles: true })); }
    if (listings.children.length === 0 && budget) { budget.value = ""; budget.dispatchEvent(new Event("input", { bubbles: true })); }
    const notice = $("scanNotice");
    if (notice) notice.textContent = "O filtro (caixa/condição/risco) estava escondendo todos os " + m[1] + " anúncios lidos. Tirei o filtro e mostrei todos, do menor preço com qualidade ao maior. Caixa e condição são opcionais.";
    setTimeout(() => { fixing = false; }, 800);
  }
  const counts = $("summaryCounts");
  if (counts) new MutationObserver(() => setTimeout(check, 80)).observe(counts, { childList: true, characterData: true, subtree: true });
  setInterval(check, 1500);
})();


// Teto absurdo (ex.: IA leu "iphone 13" como caixa de R$ 13) nao pode esconder tudo.
(() => {
  const budget = document.getElementById("inputMaxBudget");
  if (!budget) return;
  budget.addEventListener("input", () => {
    const v = Number(budget.value) || 0;
    if (v > 0 && v < 100) {
      budget.value = "";
      budget.dispatchEvent(new Event("input", { bubbles: true }));
      const notice = document.getElementById("scanNotice");
      if (notice) notice.textContent = "Ignorei um teto de caixa muito baixo (provavelmente o numero do modelo, ex.: iphone 13). Sem teto: mostrando todos os anuncios lidos.";
    }
  });
})();
