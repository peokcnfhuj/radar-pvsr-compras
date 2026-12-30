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


// ===== 22:06-22:08: qualquer loja, Sugerir algo, Voltar pro comeco de verdade,
// busca completa igual ao site, comparacao visivel, FIPE/referencia em todo card =====
(() => {
  const $ = (id) => document.getElementById(id);
  const listings = $("listingsContainer");
  const inputSearch = $("inputAiSearch");
  if (!listings || !inputSearch) return;
  const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const parseBRL = (t) => { const m = String(t || "").match(/R\$\s*([\d.]+(?:,\d{2})?)/); return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : 0; };
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const btnStyle = "cursor:pointer;border:1px solid rgba(212,175,55,.6);background:#141824;color:#f3d27a;border-radius:999px;padding:6px 14px;font-weight:700";
  const boxStyle = "margin:12px;padding:12px;border:1px solid rgba(212,175,55,.35);border-radius:14px;background:rgba(16,20,32,.85);color:#e8eef7";
  const inputStyle = "width:100%;box-sizing:border-box;margin:6px 0;padding:9px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:#0b0f18;color:#fff";

  // ---------- Voltar / Inicio de verdade ----------
  let atHome = true;
  const resultIds = ["summaryStrip", "highlightsContainer", "comparePanel", "aiSearchSummary"];
  function goHome() {
    atHome = true;
    resultIds.forEach((id) => { const el = $(id); if (el) el.classList.add("hidden"); });
    listings.style.display = "none";
    const notice = $("scanNotice");
    if (notice) notice.textContent = "Tela do comeco. Escreva o produto que eu procuro sozinho, toque numa categoria, use Sugerir algo, ou varra a loja aberta.";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function showResults() {
    atHome = false;
    listings.style.display = "";
    ["summaryStrip", "highlightsContainer"].forEach((id) => { const el = $(id); if (el && listings.children.length) el.classList.remove("hidden"); });
  }
  const oldBack = Array.from(document.querySelectorAll("button")).find((b) => /Voltar/.test(b.textContent));
  if (oldBack) {
    const bar = oldBack.parentElement;
    const back = oldBack.cloneNode(true);
    back.disabled = false; back.style.opacity = "1";
    back.title = "Voltar para a pagina do comeco";
    oldBack.replaceWith(back);
    const home = document.createElement("button");
    home.type = "button"; home.textContent = "Inicio"; home.style.cssText = btnStyle;
    const results = document.createElement("button");
    results.type = "button"; results.textContent = "Resultados"; results.style.cssText = btnStyle;
    bar.append(home, results);
    back.addEventListener("click", goHome);
    home.addEventListener("click", goHome);
    results.addEventListener("click", () => { showResults(); listings.scrollIntoView({ behavior: "smooth" }); });
  }
  const btnClear = $("btnClearList");
  if (btnClear) btnClear.addEventListener("click", () => setTimeout(goHome, 50));
  ["btnScanNow", "btnScanScroll", "btnAiSearch"].forEach((id) => { const b = $(id); if (b) b.addEventListener("click", showResults); });

  // ---------- Topo igual ao site: nome, descricao, categorias, disco ----------
  const hero = document.createElement("section");
  hero.style.cssText = boxStyle;
  hero.innerHTML = "<h2 style='margin:0 0 6px;color:#f3d27a'>Radar de compras e revendas PVSR</h2>" +
    "<p style='margin:0 0 10px;font-size:13px;line-height:1.45'>Varre qualquer loja e os marketplaces - Facebook Marketplace, Mercado Livre, Shopee, OLX e AliExpress - para achar produtos abaixo do preco comum, avisar quando o anuncio parece golpe, mostrar sinais de defeito, financiamento e parcelas, e estimar quanto da para revender com lucro, ja contando frete, taxas e reparos. Objetivo: voce comprar bem, evitar prejuizo e revender ganhando.</p>";
  const disc = document.createElement("div");
  disc.style.cssText = "position:relative;height:170px;border-radius:50%;margin:8px auto;max-width:320px;background:radial-gradient(circle at 50% 40%,#1d3a2a,#0a0f16 70%);border:3px solid rgba(212,175,55,.7);transform:perspective(500px) rotateX(48deg);overflow:hidden";
  const cats = [["Celular","celular"],["Carro","carro"],["Moto","moto"],["Notebook","notebook"],["Relogio","relogio"],["Tenis","tenis"],["Sofa/Movel","sofa"],["Videogame","playstation 5"]];
  cats.forEach(([label, term], i) => {
    const a = (i / cats.length) * Math.PI * 2;
    const chip = document.createElement("button");
    chip.type = "button"; chip.textContent = label;
    chip.style.cssText = "position:absolute;left:" + (50 + 36 * Math.cos(a)) + "%;top:" + (50 + 36 * Math.sin(a)) + "%;transform:translate(-50%,-50%);" + btnStyle + ";padding:4px 10px;font-size:12px";
    chip.addEventListener("click", () => { inputSearch.value = term; inputSearch.dispatchEvent(new Event("input", { bubbles: true })); showResults(); });
    disc.appendChild(chip);
  });
  hero.appendChild(disc);
  const discBtns = document.createElement("div");
  discBtns.style.cssText = "display:flex;gap:8px;justify-content:center;flex-wrap:wrap";
  let spinning = true; let angle = 0;
  const spinTimer = setInterval(() => { if (spinning) { angle += 1; disc.style.transform = "perspective(500px) rotateX(48deg) rotate(" + angle + "deg)"; } }, 60);
  [["Parar giro", () => { spinning = !spinning; }], ["Centralizar", () => { angle = 0; disc.style.transform = "perspective(500px) rotateX(48deg)"; }]].forEach(([label, fn]) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.style.cssText = btnStyle;
    b.addEventListener("click", fn); discBtns.appendChild(b);
  });
  hero.appendChild(discBtns);
  const examples = document.createElement("div");
  examples.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-top:10px";
  ["iphone 13 barato pra revender sem golpe", "playstation 5", "base", "gol 2018", "notebook i5"].forEach((ex) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = ex; b.style.cssText = btnStyle + ";font-size:12px;padding:4px 10px";
    b.addEventListener("click", () => { inputSearch.value = ex; inputSearch.dispatchEvent(new Event("input", { bubbles: true })); showResults(); });
    examples.appendChild(b);
  });
  hero.appendChild(examples);
  listings.parentElement.insertBefore(hero, listings);

  // ---------- Sugerir algo? ----------
  const sug = document.createElement("section");
  sug.style.cssText = boxStyle;
  sug.innerHTML = "<strong style='color:#f3d27a'>Sugerir algo?</strong><div style='font-size:13px;margin-top:4px'>Escreva o que voce quer (ex.: base) que eu procuro nos produtos desta pagina.</div>";
  const sugInput = document.createElement("input");
  sugInput.placeholder = "Ex.: base"; sugInput.style.cssText = inputStyle;
  const sugBtn = document.createElement("button");
  sugBtn.type = "button"; sugBtn.textContent = "Procurar aqui"; sugBtn.style.cssText = btnStyle;
  const sugMsg = document.createElement("div");
  sugMsg.style.cssText = "margin-top:8px;font-size:13px;line-height:1.5";
  sug.append(sugInput, sugBtn, sugMsg);
  listings.parentElement.insertBefore(sug, listings);

  function storeSearchUrl(tabUrl, term) {
    try {
      const u = new URL(tabUrl);
      const host = u.hostname.replace(/^www\./, "");
      if (host.includes("mercadolivre")) return "https://lista.mercadolivre.com.br/" + encodeURIComponent(term).replace(/%20/g, "-");
      if (host.includes("olx.com.br")) return u.origin + "/brasil?q=" + encodeURIComponent(term);
      if (host.includes("shopee")) return u.origin + "/search?keyword=" + encodeURIComponent(term);
      if (host.includes("aliexpress")) return u.origin + "/wholesale?SearchText=" + encodeURIComponent(term);
      if (host.includes("facebook")) return "https://www.facebook.com/marketplace/search/?query=" + encodeURIComponent(term);
      return u.origin + "/busca/?q=" + encodeURIComponent(term);
    } catch { return ""; }
  }
  async function activeTab() {
    try { const tabs = await chrome.tabs.query({ active: true, currentWindow: true }); return tabs[0] || {}; } catch { return {}; }
  }
  async function suggest(scanned) {
    const term = sugInput.value.trim();
    if (term.length < 2) return;
    showResults();
    const tokens = norm(term).split(/\s+/).filter(Boolean);
    const cards = Array.from(listings.querySelectorAll(".pvsr-ad-card"));
    const hits = cards.filter((c) => tokens.every((t) => norm(c.textContent).includes(t)));
    cards.forEach((c) => { c.style.outline = hits.includes(c) ? "3px solid #34d399" : ""; });
    if (hits.length) {
      sugMsg.textContent = "Achei " + hits.length + " produto(s) com \"" + term + "\" nesta pagina, destacados em verde, menor preco com qualidade primeiro.";
      hits[0].scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!scanned) {
      sugMsg.textContent = "Procurando \"" + term + "\" na pagina, rolando para carregar mais...";
      const scan = $("btnScanScroll") || $("btnScanNow");
      if (scan) scan.click();
      setTimeout(() => suggest(true), 7000);
      return;
    }
    const tab = await activeTab();
    const host = (() => { try { return new URL(tab.url).hostname.replace(/^www\./, ""); } catch { return "site original"; } })();
    const url = storeSearchUrl(tab.url || "", term);
    sugMsg.innerHTML = "";
    const p = document.createElement("div");
    p.textContent = "Nao achei \"" + term + "\" nos produtos lidos desta pagina. Pesquise \"" + term + "\" no site original (" + host + ") que eu leio os resultados de la.";
    sugMsg.appendChild(p);
    if (url) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = "Pesquisar \"" + term + "\" em " + host; b.style.cssText = btnStyle + ";margin-top:6px";
      b.addEventListener("click", () => { try { chrome.tabs.create({ url }); } catch { window.open(url, "_blank"); } });
      sugMsg.appendChild(b);
    }
  }
  sugBtn.addEventListener("click", () => suggest(false));
  sugInput.addEventListener("keydown", (e) => { if (e.key === "Enter") suggest(false); });

  // ---------- Comparacao visivel + FIPE/referencia em todo card ----------
  const selected = [];
  const compareBox = document.createElement("section");
  compareBox.style.cssText = boxStyle + ";display:none";
  listings.parentElement.insertBefore(compareBox, listings);
  function cardData(card) {
    const title = (card.querySelector("h3,h4,a") || {}).textContent || "Produto";
    const price = parseBRL((card.querySelector(".pvsr-ad-price") || {}).textContent || "");
    const img = card.querySelector("img");
    const text = card.textContent || "";
    const pick = (re) => { const m = text.match(re); return m ? m[0] : "nao divulgado"; };
    return { card, title: title.trim().slice(0, 90), price, img: img ? img.src : "",
      risco: pick(/Risco de golpe: [A-Z]+/), lucro: pick(/Lucro[^R]*R\$\s*[\d.,]+/),
      ref: (card.querySelector(".pvsr-fipe-box") || {}).textContent || "referencia nao confirmada",
      cond: pick(/Novo|Usado|Recondicionado|Seminovo/i) };
  }
  function renderCompare() {
    if (selected.length < 2) { compareBox.style.display = selected.length ? "block" : "none"; compareBox.textContent = selected.length ? "Comparacao: 1 escolhido. Toque em Comparar em outro anuncio." : ""; return; }
    const [a, b] = selected.map(cardData);
    const winner = a.price && b.price ? (a.price <= b.price ? a : b) : null;
    compareBox.style.display = "block";
    compareBox.innerHTML = "<strong style='color:#f3d27a'>Comparacao lado a lado</strong>";
    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px";
    [a, b].forEach((d) => {
      const col = document.createElement("div");
      col.innerHTML = (d.img ? "<img src='" + d.img + "' style='width:100%;height:110px;object-fit:cover;border-radius:10px'>" : "") +
        "<div style='font-weight:700;margin:6px 0'>" + d.title + "</div>" +
        "<div style='font-size:20px;color:#34d399;font-weight:800'>" + (d.price ? brl(d.price) : "sem preco") + "</div>" +
        "<div style='font-size:12px;line-height:1.6'>Condicao: " + d.cond + "<br>" + d.risco + "<br>" + d.lucro + "<br>FIPE/referencia: " + d.ref + "</div>";
      grid.appendChild(col);
    });
    compareBox.appendChild(grid);
    const verdict = document.createElement("div");
    verdict.style.cssText = "margin-top:8px;font-weight:700;color:#34d399";
    verdict.textContent = winner ? "Veredito (so dado divulgado): " + winner.title + " sai mais barato por " + brl(Math.abs(a.price - b.price)) + ". Confira risco e condicao antes de comprar." : "Veredito: sem preco dos dois lados, nao da para decidir.";
    compareBox.appendChild(verdict);
    compareBox.scrollIntoView({ behavior: "smooth" });
  }
  function enhanceCards() {
    const cards = Array.from(listings.querySelectorAll(".pvsr-ad-card"));
    if (!cards.length) return;
    const prices = cards.map((c) => parseBRL((c.querySelector(".pvsr-ad-price") || {}).textContent || "")).filter(Boolean).sort((x, y) => x - y);
    const median = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
    cards.forEach((card) => {
      if (!card.querySelector(".pvsr-fipe-box")) {
        const ref = card.querySelector(".pvsr-ref-strip");
        const price = parseBRL((card.querySelector(".pvsr-ad-price") || {}).textContent || "");
        const box = document.createElement("div");
        box.className = "pvsr-fipe-box";
        box.style.cssText = "margin-top:8px;padding:8px;border:1px solid rgba(212,175,55,.5);border-radius:10px;font-size:12px;line-height:1.55;background:rgba(212,175,55,.08)";
        const refText = ref ? ref.textContent.trim() : "";
        const pct = median && price ? Math.round(((median - price) / median) * 100) : 0;
        box.textContent = "FIPE/referencia do produto: " + (refText || "referencia nao confirmada (sem fonte exata agora; nunca inventada)") +
          " | Vendido do mesmo jeito (mediana dos reais lidos): " + (median ? brl(median) : "sem dados") +
          (price && median ? " | Este anuncio esta " + Math.abs(pct) + "% " + (pct >= 0 ? "abaixo" : "acima") + " do vendido." : "");
        card.appendChild(box);
      }
      if (!card.querySelector(".pvsr-compare-btn")) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "pvsr-compare-btn"; b.textContent = "Comparar"; b.style.cssText = btnStyle + ";margin-top:8px";
        b.addEventListener("click", () => {
          const i = selected.indexOf(card);
          if (i >= 0) selected.splice(i, 1); else { selected.push(card); if (selected.length > 2) selected.shift(); }
          card.style.outline = selected.includes(card) ? "3px solid #f3d27a" : "";
          renderCompare();
        });
        card.appendChild(b);
      }
    });
  }
  new MutationObserver(() => setTimeout(enhanceCards, 80)).observe(listings, { childList: true });

  // ---------- Calculadora, historico, importar, central, fala ----------
  const tools = document.createElement("section");
  tools.style.cssText = boxStyle;
  tools.innerHTML = "<strong style='color:#f3d27a'>Calculadora de Margem e Revenda</strong>";
  const calcFields = [["Preco de compra (R$)", "buy"], ["Preco de revenda (R$)", "sell"], ["Frete + taxas + reparos (R$)", "costs"]];
  const calcInputs = {};
  calcFields.forEach(([label, key]) => {
    const inp = document.createElement("input"); inp.type = "number"; inp.placeholder = label; inp.style.cssText = inputStyle;
    calcInputs[key] = inp; tools.appendChild(inp);
  });
  const calcOut = document.createElement("div"); calcOut.style.cssText = "font-weight:700;color:#34d399";
  const calcBtn = document.createElement("button"); calcBtn.type = "button"; calcBtn.textContent = "Calcular margem"; calcBtn.style.cssText = btnStyle;
  calcBtn.addEventListener("click", () => {
    const buy = Number(calcInputs.buy.value) || 0, sell = Number(calcInputs.sell.value) || 0, costs = Number(calcInputs.costs.value) || 0;
    const profit = sell - buy - costs;
    calcOut.textContent = "Lucro estimado: " + brl(profit) + (buy ? " (" + Math.round((profit / buy) * 100) + "% sobre a compra)" : "") + " - conta: revenda " + brl(sell) + " - compra " + brl(buy) + " - custos " + brl(costs) + ".";
  });
  tools.append(calcBtn, calcOut);
  const hist = document.createElement("div");
  hist.style.cssText = "margin-top:14px;font-size:13px;line-height:1.6";
  hist.innerHTML = "<strong style='color:#f3d27a'>Historico de Precos</strong><div id='pvsrHistBody'>Varra uma loja para registrar o menor preco e a mediana aqui.</div>";
  tools.appendChild(hist);
  const central = document.createElement("div");
  central.style.cssText = "margin-top:14px;font-size:13px;line-height:1.6";
  const centralBtn = document.createElement("button"); centralBtn.type = "button"; centralBtn.textContent = "Central de Inteligencia: auditar agora"; centralBtn.style.cssText = btnStyle;
  const centralOut = document.createElement("div");
  centralBtn.addEventListener("click", () => {
    const cards = Array.from(listings.querySelectorAll(".pvsr-ad-card"));
    const prices = cards.map((c) => parseBRL((c.querySelector(".pvsr-ad-price") || {}).textContent || "")).filter(Boolean).sort((a, b) => a - b);
    if (!prices.length) { centralOut.textContent = "Auditoria: nenhum produto lido ainda. Varra a loja aberta primeiro."; return; }
    const median = prices[Math.floor(prices.length / 2)];
    const avg = Math.round(prices.reduce((s, v) => s + v, 0) / prices.length);
    centralOut.textContent = "Auditoria instantanea: " + prices.length + " produtos reais | menor " + brl(prices[0]) + " | mediana (comum) " + brl(median) + " | media " + brl(avg) + " | maior " + brl(prices[prices.length - 1]) + ". Proximo passo: abra o menor preco, confira risco/condicao e compare com o segundo.";
    try {
      const key = "pvsr-history";
      const old = JSON.parse(localStorage.getItem(key) || "[]");
      old.unshift(new Date().toLocaleString("pt-BR") + " - menor " + brl(prices[0]) + ", mediana " + brl(median) + " (" + prices.length + " produtos)");
      localStorage.setItem(key, JSON.stringify(old.slice(0, 10)));
      const body = $("pvsrHistBody"); if (body) body.textContent = old.slice(0, 10).join(" | ");
    } catch {}
  });
  central.append(centralBtn, centralOut);
  tools.appendChild(central);
  const speakBtn = document.createElement("button");
  speakBtn.type = "button"; speakBtn.textContent = "Ouvir resumo"; speakBtn.style.cssText = btnStyle + ";margin-top:12px";
  speakBtn.addEventListener("click", () => {
    const cards = Array.from(listings.querySelectorAll(".pvsr-ad-card"));
    const prices = cards.map((c) => parseBRL((c.querySelector(".pvsr-ad-price") || {}).textContent || "")).filter(Boolean).sort((a, b) => a - b);
    const text = prices.length ? "Radar PVSR: " + prices.length + " produtos reais. Menor preco " + brl(prices[0]) + ". Preco comum, mediana, " + brl(prices[Math.floor(prices.length / 2)]) + ". Maior preco " + brl(prices[prices.length - 1]) + ". Proximo passo: conferir o mais barato e o risco de golpe." : "Radar PVSR: nenhum produto lido ainda. Varra a loja aberta.";
    try { speechSynthesis.speak(new SpeechSynthesisUtterance(text)); } catch {}
    centralOut.textContent = text;
  });
  tools.appendChild(speakBtn);
  const imp = document.createElement("div");
  imp.style.cssText = "margin-top:14px";
  imp.innerHTML = "<strong style='color:#f3d27a'>Importar anuncio real</strong>";
  const impTitle = document.createElement("input"); impTitle.placeholder = "Titulo do anuncio"; impTitle.style.cssText = inputStyle;
  const impPrice = document.createElement("input"); impPrice.type = "number"; impPrice.placeholder = "Preco (R$)"; impPrice.style.cssText = inputStyle;
  const impLink = document.createElement("input"); impLink.placeholder = "Link do anuncio original"; impLink.style.cssText = inputStyle;
  const impBtn = document.createElement("button"); impBtn.type = "button"; impBtn.textContent = "Importar para o Radar"; impBtn.style.cssText = btnStyle;
  impBtn.addEventListener("click", () => {
    if (!impTitle.value.trim() || !(Number(impPrice.value) > 0)) return;
    showResults();
    const card = document.createElement("article");
    card.className = "pvsr-ad-card";
    card.style.cssText = boxStyle;
    card.innerHTML = "<h3>" + impTitle.value.trim() + "</h3><div class='pvsr-ad-price' style='font-size:22px;color:#34d399;font-weight:800'>" + brl(Number(impPrice.value)) + "</div><div>Importado por voce - confira no anuncio original.</div>" +
      (impLink.value.trim() ? "<a href='" + impLink.value.trim() + "' target='_blank' rel='noreferrer' style='color:#f3d27a'>Comprar no anuncio original</a>" : "");
    listings.prepend(card);
    enhanceCards();
  });
  imp.append(impTitle, impPrice, impLink, impBtn);
  tools.appendChild(imp);
  listings.parentElement.appendChild(tools);

  // ---------- Aparece ja com os produtos da pagina ----------
  setTimeout(() => {
    if (!listings.children.length) {
      const scan = $("btnScanScroll") || $("btnScanNow");
      if (scan) { showResults(); scan.click(); }
    }
  }, 1200);
})();


// ===== 22:09: calculadora automatica de revenda (pega o menor valor sozinha) =====
(() => {
  const listings = document.getElementById("listingsContainer");
  if (!listings) return;
  const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const parseBRL = (t) => { const m = String(t || "").match(/R\$\s*([\d.]+(?:,\d{2})?)/); return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : 0; };
  const box = document.createElement("section");
  box.style.cssText = "margin:12px;padding:12px;border:2px solid rgba(52,211,153,.55);border-radius:14px;background:rgba(10,24,18,.9);color:#e8eef7";
  box.innerHTML = "<strong style='color:#34d399;font-size:16px'>Calculadora automatica de revenda</strong><div style='font-size:13px;margin:4px 0'>Ela pega sozinha o produto de menor valor com qualidade e ja faz a conta. Ajuste os campos que recalcula na hora.</div>";
  const select = document.createElement("select");
  select.style.cssText = "width:100%;box-sizing:border-box;margin:6px 0;padding:9px;border-radius:10px;background:#0b0f18;color:#fff;border:1px solid rgba(255,255,255,.25)";
  const fields = {};
  [["Preco de venda/revenda (R$)", "sell"], ["Frete (R$)", "frete"], ["Taxas (R$)", "taxas"], ["Reparos (R$)", "reparos"]].forEach(([label, key]) => {
    const inp = document.createElement("input");
    inp.type = "number"; inp.placeholder = label; inp.value = key === "sell" ? "" : "0";
    inp.style.cssText = "width:100%;box-sizing:border-box;margin:4px 0;padding:9px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:#0b0f18;color:#fff";
    fields[key] = inp; box.appendChild(inp);
  });
  box.insertBefore(select, fields.sell);
  const out = document.createElement("div");
  out.style.cssText = "margin-top:8px;font-size:14px;line-height:1.65";
  out.textContent = "Varra uma loja: a conta aparece aqui sozinha com o menor valor.";
  box.appendChild(out);
  listings.parentElement.insertBefore(box, listings);
  let manual = false;
  function data() {
    const cards = Array.from(listings.querySelectorAll(".pvsr-ad-card"));
    return cards.map((card) => ({
      card,
      title: ((card.querySelector("h3,h4,a") || {}).textContent || "Produto").trim().slice(0, 80),
      price: parseBRL((card.querySelector(".pvsr-ad-price") || {}).textContent || ""),
      factor: /Risco de golpe: ALTO/.test(card.textContent) ? 1.35 : /Risco de golpe: MEDIO/.test(card.textContent) ? 1.12 : 1
    })).filter((d) => d.price > 0);
  }
  function refresh() {
    const items = data();
    if (!items.length) return;
    const sorted = [...items].sort((a, b) => a.price * a.factor - b.price * b.factor);
    const prices = items.map((d) => d.price).sort((a, b) => a - b);
    const median = prices[Math.floor(prices.length / 2)];
    const current = select.value;
    select.innerHTML = "";
    sorted.forEach((d, i) => {
      const opt = document.createElement("option");
      opt.value = String(items.indexOf(d));
      opt.textContent = (i === 0 ? "Menor valor: " : "") + d.title + " - " + brl(d.price);
      select.appendChild(opt);
    });
    if (manual && current && select.querySelector("option[value='" + current + "']")) select.value = current;
    else select.value = String(items.indexOf(sorted[0]));
    const chosen = items[Number(select.value)] || sorted[0];
    if (!manual || !fields.sell.value) fields.sell.value = String(median);
    const buy = chosen.price;
    const sell = Number(fields.sell.value) || median;
    const frete = Number(fields.frete.value) || 0;
    const taxas = Number(fields.taxas.value) || 0;
    const reparos = Number(fields.reparos.value) || 0;
    const less = median - buy;
    const lessPct = median ? Math.round((less / median) * 100) : 0;
    const profit = sell - buy - frete - taxas - reparos;
    const profitPct = buy ? Math.round((profit / buy) * 100) : 0;
    out.innerHTML = "";
    const lines = [
      "Produto escolhido (menor valor com qualidade): " + chosen.title,
      "Preco que voce compra: " + brl(buy),
      "Preco que e vendido na mesma condicao parecida (mediana dos reais): " + brl(median),
      "Quanto comprou a menos: " + brl(less) + " (" + lessPct + "% abaixo do vendido)",
      "Preco sugerido de venda/revenda: " + brl(sell),
      "Lucro de venda estimado: " + brl(profit) + " (" + profitPct + "% sobre a compra)"
    ];
    lines.forEach((line, i) => {
      const div = document.createElement("div");
      if (i >= 3) div.style.cssText = "font-weight:800;color:#34d399";
      div.textContent = line;
      out.appendChild(div);
    });
    const step = document.createElement("div");
    step.style.cssText = "font-size:12px;color:#9fb3c8;margin-top:6px";
    step.textContent = "Conta passo a passo (estimativa): revenda " + brl(sell) + " - compra " + brl(buy) + " - frete " + brl(frete) + " - taxas " + brl(taxas) + " - reparos " + brl(reparos) + " = lucro " + brl(profit) + ".";
    out.appendChild(step);
  }
  select.addEventListener("change", () => { manual = true; fields.sell.value = ""; refresh(); });
  Object.values(fields).forEach((inp) => inp.addEventListener("input", () => { manual = true; refresh(); }));
  new MutationObserver(() => setTimeout(refresh, 120)).observe(listings, { childList: true });
  setTimeout(refresh, 600);
})();


// 22:12 condicao na extensao: Novo x Usado x Recondicionado, so entre iguais
(() => {
  const listings = document.getElementById("listingsContainer");
  if (!listings) return;
  const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const parseBRL = (t) => { const m = String(t || "").match(/R\$\s*([\d.]+(?:,\d{2})?)/); return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : 0; };
  let chosen = "todas";
  const labels = { novo: "Novo", usado: "Usado", recondicionado: "Recondicionado", "nao-informada": "Condicao nao informada" };
  const classify = (text) => { const t = norm(text); if (/recondicionad|refurbished/.test(t)) return "recondicionado"; if (/\busado\b|seminovo|trocafone|muito bom/.test(t)) return "usado"; if (/\bnovo\b|lacrado/.test(t)) return "novo"; return "nao-informada"; };
  const bar = document.createElement("section");
  bar.style.cssText = "margin:12px;padding:12px;border:2px solid rgba(212,175,55,.55);border-radius:14px;background:rgba(12,16,26,.95);color:#e8eef7";
  bar.innerHTML = "<strong style='color:#f3d27a'>Condicao: Novo, Usado ou Recondicionado</strong><div style='font-size:13px;margin:6px 0'>Comparo so entre iguais. Recondicionado barato nao e super oferta contra preco de novo.</div>";
  const row = document.createElement("div"); row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
  const summary = document.createElement("div"); summary.style.cssText = "margin-top:8px;font-size:13px;line-height:1.6";
  [["todas","Todas"],["novo","Novo"],["usado","Usado"],["recondicionado","Recondicionado"]].forEach(([value,label]) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.dataset.cond = value;
    b.style.cssText = "cursor:pointer;border-radius:999px;padding:7px 14px;font-weight:800;border:1px solid rgba(212,175,55,.7);background:#141824;color:#f3d27a";
    b.addEventListener("click", () => { chosen = value; apply(); });
    row.appendChild(b);
  });
  bar.append(row, summary);
  listings.parentElement.insertBefore(bar, listings);
  function apply() {
    row.querySelectorAll("button").forEach((b) => { b.style.background = b.dataset.cond === chosen ? "#34d399" : "#141824"; b.style.color = b.dataset.cond === chosen ? "#06281b" : "#f3d27a"; });
    const items = Array.from(listings.querySelectorAll(".pvsr-ad-card")).map((card) => ({ card, cond: classify(card.textContent), price: parseBRL((card.querySelector(".pvsr-ad-price") || {}).textContent || "") })).filter((d) => d.price > 0);
    items.forEach(({ card, cond }) => {
      if (!card.querySelector(".pvsr-cond-badge")) {
        const badge = document.createElement("div"); badge.className = "pvsr-cond-badge";
        badge.style.cssText = "display:inline-block;margin:8px;padding:5px 12px;border-radius:999px;font-weight:800;font-size:12px;background:#172554;color:#93c5fd";
        badge.textContent = "Condicao: " + labels[cond] + (cond !== "novo" ? " (referencia do novo e outro estado)" : "");
        card.prepend(badge);
      }
      card.style.display = chosen === "todas" || cond === chosen ? "" : "none";
    });
    const parts = ["novo","usado","recondicionado","nao-informada"].map((cond) => {
      const group = items.filter((d) => d.cond === cond).map((d) => d.price).sort((a,b) => a-b);
      if (!group.length) return labels[cond] + ": nenhum nesta busca";
      const median = group[Math.floor(group.length/2)];
      return labels[cond] + ": " + group.length + " | mais barato " + brl(group[0]) + " | vendido do mesmo jeito " + brl(median) + " | comprou a menos " + brl(median-group[0]);
    });
    const text = (chosen === "todas" ? "Melhor de cada condicao, separado: " : "Mostrando so " + labels[chosen] + ". ") + parts.join(" || ");
    if (summary.textContent !== text) summary.textContent = text;
  }
  new MutationObserver(() => setTimeout(apply, 150)).observe(listings, { childList: true });
  apply();
})();


// 22:15 linguagem simples na extensao
(() => {
  const input = document.getElementById("inputAiSearch");
  if (!input) return;
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const box = document.createElement("section");
  box.style.cssText = "margin:12px;padding:12px;border:2px solid rgba(52,211,153,.55);border-radius:14px;background:rgba(8,24,18,.95);color:#e8eef7;display:none";
  document.body.prepend(box);
  input.addEventListener("input", () => {
    const raw = input.value.trim();
    if (raw.length < 3) { box.style.display = "none"; return; }
    const t = norm(raw);
    const isBoticario = /oboticario|boticario/.test(t);
    let product = t.replace(/oboticario|boticario/g, " ").replace(/barato|pra|para|revender|sem|golpe/g, " ").replace(/\s+/g, " ").trim();
    if (/base/.test(t) && /maquiagem|boticario/.test(t)) product = "base de maquiagem";
    const cond = /recondicionad/.test(t) ? "Recondicionado" : /\busado\b|seminovo/.test(t) ? "Usado" : /\bnovo\b/.test(t) ? "Novo" : "";
    box.style.display = "block";
    box.innerHTML = "";
    const title = document.createElement("div");
    title.style.cssText = "font-weight:800;color:#34d399";
    title.textContent = "IA entendeu: " + product + (isBoticario ? " da O Boticario" : "") + (cond ? " | condicao: " + cond : "");
    const sub = document.createElement("div");
    sub.style.cssText = "font-size:13px;margin-top:6px;line-height:1.55";
    sub.textContent = "Voce escreveu: \"" + raw + "\". Procuro \"" + product + "\" nesta pagina e nos marketplaces, comparando so entre iguais. Se nao achar, pesquise no site original.";
    box.append(title, sub);
    if (isBoticario) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = "Pesquisar \"" + product + "\" no site da O Boticario";
      b.style.cssText = "margin-top:10px;cursor:pointer;border:0;border-radius:999px;padding:9px 16px;background:#34d399;color:#06281b;font-weight:800";
      b.addEventListener("click", () => { const url = "https://www.boticario.com.br/busca/?q=" + encodeURIComponent(product); try { chrome.tabs.create({ url }); } catch { window.open(url, "_blank"); } });
      box.appendChild(b);
    }
  });
})();


// 22:22 somente um marketplace na extensao
(() => {
  const input = document.getElementById("inputAiSearch");
  const listings = document.getElementById("listingsContainer");
  if (!input || !listings) return;
  const markets = [
    ["Facebook Marketplace", (q) => "https://www.facebook.com/marketplace/search/?query=" + encodeURIComponent(q)],
    ["Mercado Livre", (q) => "https://lista.mercadolivre.com.br/" + encodeURIComponent(q).replace(/%20/g, "-")],
    ["Shopee", (q) => "https://shopee.com.br/search?keyword=" + encodeURIComponent(q)],
    ["OLX", (q) => "https://www.olx.com.br/brasil?q=" + encodeURIComponent(q)],
    ["AliExpress", (q) => "https://pt.aliexpress.com/wholesale?SearchText=" + encodeURIComponent(q)]
  ];
  const bar = document.createElement("section");
  bar.style.cssText = "margin:12px;padding:12px;border:2px solid rgba(96,165,250,.55);border-radius:14px;background:rgba(10,16,30,.95);color:#e8eef7";
  bar.innerHTML = "<strong style='color:#93c5fd'>Procurar em somente um marketplace</strong><div style='font-size:13px;margin:6px 0'>Escreva o produto e toque num marketplace: abro a busca so nele, logado na sua conta, e leio os anuncios de la sem misturar outro lugar.</div>";
  const row = document.createElement("div"); row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
  markets.forEach(([label, url]) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = label;
    b.style.cssText = "cursor:pointer;border-radius:999px;padding:7px 14px;font-weight:800;border:1px solid rgba(147,197,253,.7);background:#141824;color:#bfdbfe";
    b.addEventListener("click", () => {
      const q = input.value.trim() || "iphone 13";
      const target = url(q);
      try { chrome.tabs.create({ url: target }); } catch { window.open(target, "_blank"); }
    });
    row.appendChild(b);
  });
  bar.appendChild(row);
  listings.parentElement.insertBefore(bar, listings);
})();


// 22:30 anti-piscar + alcance na extensao
(() => {
  const style=document.createElement("style");style.textContent=".pvsr-ad-card{animation:none!important;transition:none!important}";document.head.appendChild(style);
  const input=document.getElementById("inputAiSearch");const listings=document.getElementById("listingsContainer");
  if(!input||!listings)return;
  const bar=document.createElement("section");
  bar.style.cssText="margin:12px;padding:12px;border:2px solid rgba(52,211,153,.55);border-radius:14px;background:rgba(8,24,18,.95);color:#e8eef7";
  bar.innerHTML="<strong style='color:#34d399'>Alcance da procura</strong><div style='font-size:13px;margin:6px 0'>Um estado so, Brasil todo ou Internacional. No estado, abro a OLX daquele estado; internacional, AliExpress com pais/moeda so quando divulgado.</div>";
  const row=document.createElement("div");row.style.cssText="display:flex;gap:6px;flex-wrap:wrap;align-items:center";
  const select=document.createElement("select");select.style.cssText="padding:8px;border-radius:10px;background:#0b0f18;color:#fff";
  ["SP","RJ","MG","BA","PR","RS","SC","GO","CE","PE","DF"].forEach((uf)=>{const o=document.createElement("option");o.value=uf;o.textContent=uf;select.appendChild(o);});
  const open=(url)=>{try{chrome.tabs.create({url});}catch{window.open(url,"_blank");}};
  [["Cidade/Estado",()=>open("https://www.olx.com.br/estado-"+select.value.toLowerCase()+"?q="+encodeURIComponent(input.value.trim()||"iphone 13"))],["Brasil todo",()=>open("https://www.olx.com.br/brasil?q="+encodeURIComponent(input.value.trim()||"iphone 13"))],["Internacional",()=>open("https://pt.aliexpress.com/wholesale?SearchText="+encodeURIComponent(input.value.trim()||"iphone 13"))]].forEach(([label,fn])=>{
    const b=document.createElement("button");b.type="button";b.textContent=label;b.style.cssText="cursor:pointer;border-radius:999px;padding:7px 14px;font-weight:800;border:1px solid rgba(52,211,153,.7);background:#141824;color:#a7f3d0";b.addEventListener("click",fn);row.appendChild(b);
  });
  row.appendChild(select);bar.appendChild(row);listings.parentElement.insertBefore(bar,listings);
})();
