// Radar de compras e revendas PVSR — Lógica do Painel Lateral (Side Panel)
// Renderização segura: usa exclusivamente createElement/textContent (sem innerHTML com dados externos).

(() => {
  const STORAGE_KEY_API = "pvsr_api_base_url";

  const state = {
    apiBase: "",
    rawCount: 0,
    marketplace: "",
    listings: [],
    referenceInfo: null,
    selectedCompareIds: [],
    maxBudget: 0,
    conditionFilter: "Todas",
    noHighRisk: false,
    abortController: null,
    timerHandle: null,
    startedAt: 0,
    activeTabId: null,
    activeTabTitle: "",
    isScanning: false,
  };

  const els = {
    radar2dScope: document.getElementById("radar2dScope"),
    radarCenterObj: document.getElementById("radarCenterObj"),
    radarCenterCaption: document.getElementById("radarCenterCaption"),
    radarTargetCount: document.getElementById("radarTargetCount"),
    radarPinsLayer: document.getElementById("radarPinsLayer"),
    btnToggleSettings: document.getElementById("btnToggleSettings"),
    settingsPanel: document.getElementById("settingsPanel"),
    inputApiBase: document.getElementById("inputApiBase"),
    btnSaveSettings: document.getElementById("btnSaveSettings"),
    aiBanner: document.getElementById("aiBanner"),
    aiPulse: document.getElementById("aiPulse"),
    aiBannerTitle: document.getElementById("aiBannerTitle"),
    aiBannerTimer: document.getElementById("aiBannerTimer"),
    aiBannerStage: document.getElementById("aiBannerStage"),
    aiProgressBar: document.getElementById("aiProgressBar"),
    aiReassurance: document.getElementById("aiReassurance"),
    btnCancelWork: document.getElementById("btnCancelWork"),
    btnScanNow: document.getElementById("btnScanNow"),
    btnScanScroll: document.getElementById("btnScanScroll"),
    btnStopScan: document.getElementById("btnStopScan"),
    btnClearList: document.getElementById("btnClearList"),
    scanNotice: document.getElementById("scanNotice"),
    inputAiSearch: document.getElementById("inputAiSearch"),
    btnAiSearch: document.getElementById("btnAiSearch"),
    aiSearchSummary: document.getElementById("aiSearchSummary"),
    inputMaxBudget: document.getElementById("inputMaxBudget"),
    selectCondition: document.getElementById("selectCondition"),
    checkNoHighRisk: document.getElementById("checkNoHighRisk"),
    summaryStrip: document.getElementById("summaryStrip"),
    summaryCounts: document.getElementById("summaryCounts"),
    summaryReference: document.getElementById("summaryReference"),
    highlightsContainer: document.getElementById("highlightsContainer"),
    comparePanel: document.getElementById("comparePanel"),
    listingsContainer: document.getElementById("listingsContainer"),
  };

  function syncSidepanelRadar(items) {
    if (!window.PVSRRadar2D || !els.radarCenterObj) return;
    const list = Array.isArray(items) ? items : state.listings;
    const queryText =
      (els.inputAiSearch && els.inputAiSearch.value.trim()) ||
      (list[0] && list[0].title) ||
      state.activeTabTitle ||
      "";
    window.PVSRRadar2D.renderRadar2D({
      scopeEl: els.radar2dScope,
      centerWrap: els.radarCenterObj,
      pinsWrap: els.radarPinsLayer,
      captionEl: els.radarCenterCaption,
      countEl: els.radarTargetCount,
      queryText,
      items: list,
      isScanning: state.isScanning,
      onSelectIndex: (idx) => {
        const card = document.getElementById(`pvsr-ad-card-${idx + 1}`);
        if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
      },
    });
  }

  function formatBRL(value) {
    const num = Number(value) || 0;
    return num.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
    });
  }

  function isSafeHttpUrl(url) {
    if (!url || typeof url !== "string") return false;
    try {
      const u = new URL(url);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }

  function computeMedian(values) {
    const clean = values.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
    if (!clean.length) return 0;
    const mid = Math.floor(clean.length / 2);
    return clean.length % 2 === 0
      ? Math.round((clean[mid - 1] + clean[mid]) / 2)
      : Math.round(clean[mid]);
  }

  function analyzeScamAndProfit(item, medianPrice) {
    const text = `${item.title} ${item.description || ""}`.toLowerCase();
    const signals = [];
    let riskScore = 10;

    if (medianPrice > 0 && item.price < medianPrice * 0.52) {
      riskScore += 42;
      signals.push("Preço muito abaixo da mediana dos anúncios lidos");
    }
    if (/(pix adiantado|sinal antecipado|chama no zap|whats\s*\d|transfer[êe]ncia antes|só pix)/i.test(text)) {
      riskScore += 35;
      signals.push("Sinal de pagamento fora da plataforma");
    }
    if (/(icloud bloqueado|tela trincada|não liga|com defeito|para retirada de pe[çc]as|sinistro|leil[aã]o|alienado)/i.test(text)) {
      riskScore += 28;
      signals.push("Sinal de defeito, bloqueio ou restrição no texto");
    }

    const riskLevel = riskScore >= 60 ? "alto" : riskScore >= 32 ? "medio" : "baixo";
    const feeRate = item.marketplace === "Mercado Livre" ? 0.14 : item.marketplace === "Shopee" ? 0.16 : 0.05;
    const estResale = medianPrice > item.price ? medianPrice : Math.round(item.price * 1.12);
    const estFees = Math.round(estResale * feeRate);
    const estShipping = item.freeShipping ? 0 : 45;
    const estProfit = Math.round(estResale - item.price - estFees - estShipping);

    return {
      riskScore: Math.min(100, riskScore),
      riskLevel,
      signals,
      estResale,
      estProfit,
    };
  }

  function deduplicateItems(items) {
    const seen = new Set();
    const out = [];
    for (const raw of items) {
      if (!raw || !raw.title || !raw.price || !isSafeHttpUrl(raw.url)) continue;
      const key = `${raw.url.split("?")[0]}::${raw.price}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        ...raw,
        id: `ext-${out.length + 1}-${Math.abs(hashString(key))}`,
      });
    }
    return out;
  }

  function hashString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h << 5) - h + str.charCodeAt(i);
      h |= 0;
    }
    return h;
  }

  function startWorkBanner(title, stage, progressPct) {
    if (state.timerHandle) clearInterval(state.timerHandle);
    state.startedAt = Date.now();
    els.aiBanner.classList.remove("hidden");
    els.aiPulse.classList.remove("hidden");
    els.btnCancelWork.classList.remove("hidden");
    els.aiBannerTitle.textContent = title;
    els.aiBannerStage.textContent = stage;
    els.aiBannerTimer.textContent = "0s";
    els.aiProgressBar.style.width = `${progressPct || 18}%`;
    els.aiReassurance.classList.add("hidden");
    els.aiReassurance.textContent = "";

    state.timerHandle = setInterval(() => {
      const sec = Math.floor((Date.now() - state.startedAt) / 1000);
      els.aiBannerTimer.textContent = `${sec}s`;
      if (sec >= 20) {
        els.aiReassurance.textContent = "Ainda trabalhando, não travou. Você pode cancelar mantendo o que já achou.";
        els.aiReassurance.classList.remove("hidden");
      } else if (sec >= 8) {
        els.aiReassurance.textContent = "Ainda trabalhando...";
        els.aiReassurance.classList.remove("hidden");
      }
    }, 500);
  }

  function updateWorkBanner(stage, progressPct) {
    els.aiBannerStage.textContent = stage;
    if (typeof progressPct === "number") {
      els.aiProgressBar.style.width = `${Math.min(100, Math.max(5, progressPct))}%`;
    }
  }

  function finishWorkBanner(message, isError) {
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
    const elapsed = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
    els.aiPulse.classList.add("hidden");
    els.btnCancelWork.classList.add("hidden");
    els.aiReassurance.classList.add("hidden");
    els.aiBannerTitle.textContent = isError ? "AVISO" : `IA TERMINOU em ${elapsed}s`;
    els.aiBannerStage.textContent = message;
    els.aiProgressBar.style.width = isError ? "100%" : "100%";
  }

  async function getActiveTab() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs[0] || null;
  }

  async function sendToTab(tabId, payload) {
    try {
      return await chrome.tabs.sendMessage(tabId, payload);
    } catch {
      const injected = await chrome.runtime.sendMessage({
        type: "PVSR_ENSURE_CONTENT_SCRIPT",
        tabId,
      });
      if (!injected || !injected.ok) {
        throw new Error(
          (injected && injected.error) ||
            "Abra uma página de busca de marketplace (Facebook Marketplace, Mercado Livre, OLX, Shopee ou AliExpress)."
        );
      }
      return await chrome.tabs.sendMessage(tabId, payload);
    }
  }

  async function fetchLiveReferenceIfConfigured(queryText) {
    if (!state.apiBase || !queryText) return null;
    try {
      const cleanBase = state.apiBase.replace(/\/+$/, "");
      const res = await fetch(
        `${cleanBase}/api/radar/reference-price?q=${encodeURIComponent(queryText)}`,
        { signal: state.abortController ? state.abortController.signal : undefined }
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  async function runTabScan(withScroll) {
    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      els.scanNotice.textContent = "Nenhuma aba ativa encontrada.";
      return;
    }
    state.activeTabId = tab.id;
    state.abortController = new AbortController();
    els.btnStopScan.classList.remove("hidden");

    startWorkBanner(
      "IA TRABALHANDO",
      withScroll
        ? "Varrendo anúncios visíveis e rolando a página (etapa 1 de 4)..."
        : "Lendo anúncios visíveis na aba aberta...",
      22
    );

    state.activeTabTitle = tab.title || state.activeTabTitle;
    state.isScanning = true;
    syncSidepanelRadar();

    try {
      const response = await sendToTab(
        tab.id,
        withScroll
          ? { type: "PVSR_SCROLL_AND_SCAN", maxSteps: 4 }
          : { type: "PVSR_SCAN_CURRENT" }
      );

      if (!response || !response.ok) {
        throw new Error((response && response.error) || "Não foi possível ler a página.");
      }

      const data = response.data;
      const merged = deduplicateItems([...state.listings, ...(data.items || [])]);
      state.listings = merged;
      state.rawCount = (data.rawCount || 0) + state.rawCount;
      state.marketplace = data.marketplace || state.marketplace;

      updateWorkBanner("Calculando preço comum, alertas de golpe e lucro...", 75);

      // Consulta referência/FIPE ao vivo se a URL do site PVSR estiver configurada
      const inferredQuery =
        els.inputAiSearch.value.trim() ||
        (merged[0] ? merged[0].title.split(/\s+/).slice(0, 4).join(" ") : "");
      if (state.apiBase && inferredQuery) {
        updateWorkBanner("Consultando referência/FIPE ao vivo...", 88);
        state.referenceInfo = await fetchLiveReferenceIfConfigured(inferredQuery);
      }

      state.isScanning = false;
      renderAll();

      if (merged.length === 0) {
        els.scanNotice.textContent =
          "Nenhum card com preço em R$ encontrado nesta tela. Abra uma busca de produtos no marketplace e tente novamente.";
        finishWorkBanner("Nenhum anúncio com preço encontrado nesta aba.", true);
      } else {
        els.scanNotice.textContent = `${merged.length} anúncio(s) único(s) lido(s) de ${state.marketplace}.`;
        finishWorkBanner(
          `${merged.length} anúncio(s) reais organizados do menor para o maior preço.`,
          false
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao varrer a página.";
      els.scanNotice.textContent = msg;
      finishWorkBanner(msg, true);
    } finally {
      state.isScanning = false;
      els.btnStopScan.classList.add("hidden");
      syncSidepanelRadar();
    }
  }

  function getFilteredAndEnriched() {
    const allPrices = state.listings.map((l) => l.price);
    const overallMedian = computeMedian(allPrices);

    const byCondition = new Map();
    for (const item of state.listings) {
      const cond = item.condition || "Não informado";
      if (!byCondition.has(cond)) byCondition.set(cond, []);
      byCondition.get(cond).push(item.price);
    }

    const enriched = state.listings.map((item) => {
      const condPrices = byCondition.get(item.condition || "Não informado") || allPrices;
      const condMedian = computeMedian(condPrices) || overallMedian;
      const analysis = analyzeScamAndProfit(item, overallMedian);
      const discountPct =
        overallMedian > 0 ? Math.round(((overallMedian - item.price) / overallMedian) * 100) : 0;
      return {
        ...item,
        overallMedian,
        condMedian,
        condMin: Math.min(...condPrices),
        condMax: Math.max(...condPrices),
        condCount: condPrices.length,
        discountPct,
        ...analysis,
      };
    });

    const filtered = enriched.filter((item) => {
      if (state.maxBudget > 0 && item.price > state.maxBudget) return false;
      if (state.conditionFilter === "Novo" && item.condition !== "Novo") return false;
      if (
        state.conditionFilter === "Usado" &&
        item.condition !== "Usado" &&
        item.condition !== "Seminovo"
      ) {
        return false;
      }
      if (state.noHighRisk && item.riskLevel === "alto") return false;
      return true;
    });

    filtered.sort((a, b) => a.price - b.price);
    return { filtered, overallMedian };
  }

  function pickHighlights(filtered) {
    if (!filtered.length) return { cheapest: null, bestCondition: null };
    const cheapest = filtered[0];

    let best = filtered[0];
    let bestScore = -Infinity;
    for (const item of filtered) {
      const priceScore =
        item.overallMedian > 0 ? ((item.overallMedian - item.price) / item.overallMedian) * 40 : 0;
      const riskPenalty = item.riskLevel === "alto" ? -50 : item.riskLevel === "medio" ? -15 : 18;
      const condBonus = item.condition === "Novo" ? 16 : item.condition === "Seminovo" ? 8 : 0;
      const shippingBonus = item.freeShipping ? 8 : 0;
      const profitBonus = item.estProfit > 0 ? Math.min(18, item.estProfit / 120) : -8;
      const score = priceScore + riskPenalty + condBonus + shippingBonus + profitBonus;
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }

    const cheapestReason =
      cheapest.discountPct > 0
        ? `Menor preço lido (${formatBRL(cheapest.price)}), ${cheapest.discountPct}% abaixo da mediana dos anúncios.`
        : `Menor preço confirmado entre os anúncios visíveis (${formatBRL(cheapest.price)}).`;

    const bestParts = [];
    if (best.condition !== "Não informado") bestParts.push(best.condition);
    bestParts.push(best.riskLevel === "baixo" ? "risco baixo" : `risco ${best.riskLevel}`);
    if (best.freeShipping) bestParts.push("frete grátis");
    if (best.estProfit > 0) bestParts.push(`lucro est. ${formatBRL(best.estProfit)}`);

    return {
      cheapest: { item: cheapest, reason: cheapestReason },
      bestCondition: {
        item: best,
        reason: `Melhor equilíbrio confirmado: ${bestParts.join(" · ")}.`,
      },
    };
  }

  function renderHighlights(highlights) {
    els.highlightsContainer.textContent = "";
    if (!highlights.cheapest) {
      els.highlightsContainer.classList.add("hidden");
      return;
    }
    els.highlightsContainer.classList.remove("hidden");

    const entries = [
      { cls: "cheapest", label: "Mais barato", data: highlights.cheapest },
      { cls: "best", label: "Melhor condição para você", data: highlights.bestCondition },
    ];

    for (const entry of entries) {
      if (!entry.data) continue;
      const box = document.createElement("div");
      box.className = `pvsr-highlight-box ${entry.cls}`;

      const kicker = document.createElement("div");
      kicker.className = "pvsr-highlight-kicker";
      kicker.textContent = entry.label;

      const title = document.createElement("div");
      title.className = "pvsr-highlight-title";
      title.textContent = entry.data.item.title;

      const price = document.createElement("div");
      price.className = "pvsr-highlight-price";
      price.textContent = formatBRL(entry.data.item.price);

      const reason = document.createElement("div");
      reason.className = "pvsr-highlight-reason";
      reason.textContent = entry.data.reason;

      box.append(kicker, title, price, reason);
      els.highlightsContainer.appendChild(box);
    }
  }

  function renderComparePanel(filtered) {
    const selected = filtered.filter((i) => state.selectedCompareIds.includes(i.id));
    els.comparePanel.textContent = "";
    if (selected.length < 2) {
      els.comparePanel.classList.add("hidden");
      return;
    }
    els.comparePanel.classList.remove("hidden");

    const heading = document.createElement("div");
    heading.className = "pvsr-section-title";
    heading.textContent = "Comparação lado a lado (2 selecionados)";

    const [a, b] = selected;
    const diff = Math.abs(a.price - b.price);
    const cheaper = a.price <= b.price ? a : b;

    const summary = document.createElement("div");
    summary.className = "pvsr-ad-meta";
    summary.textContent = `A: ${a.title.slice(0, 42)} (${formatBRL(a.price)} · risco ${a.riskLevel}) vs B: ${b.title.slice(0, 42)} (${formatBRL(b.price)} · risco ${b.riskLevel}). Diferença: ${formatBRL(diff)} a favor de "${cheaper.title.slice(0, 32)}".`;

    const actions = document.createElement("div");
    actions.className = "pvsr-ad-actions";

    const btnClear = document.createElement("button");
    btnClear.type = "button";
    btnClear.className = "pvsr-btn-ghost";
    btnClear.textContent = "Limpar comparação";
    btnClear.addEventListener("click", () => {
      state.selectedCompareIds = [];
      renderAll();
    });

    actions.appendChild(btnClear);

    if (state.apiBase) {
      const btnAiCompare = document.createElement("button");
      btnAiCompare.type = "button";
      btnAiCompare.className = "pvsr-btn-gold";
      btnAiCompare.textContent = "Comparar com IA";
      const aiOut = document.createElement("div");
      aiOut.className = "pvsr-ai-result hidden";

      btnAiCompare.addEventListener("click", async () => {
        state.abortController = new AbortController();
        startWorkBanner("IA TRABALHANDO", "Comparando os 2 anúncios selecionados...", 35);
        try {
          const res = await fetch(`${state.apiBase.replace(/\/+$/, "")}/api/ai/compare`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: state.abortController.signal,
            body: JSON.stringify({ listingA: a, listingB: b }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Falha ao comparar com IA.");
          aiOut.textContent = data.recommendation || data.summary || "Comparação concluída.";
          aiOut.classList.remove("hidden");
          finishWorkBanner("Comparação com IA concluída.", false);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Erro ao chamar IA.";
          aiOut.textContent = msg;
          aiOut.classList.remove("hidden");
          finishWorkBanner(msg, true);
        }
      });

      actions.appendChild(btnAiCompare);
      els.comparePanel.append(heading, summary, actions, aiOut);
      return;
    }

    els.comparePanel.append(heading, summary, actions);
  }

  function renderAll() {
    const { filtered, overallMedian } = getFilteredAndEnriched();
    const highlights = pickHighlights(filtered);

    if (state.listings.length > 0) {
      els.summaryStrip.classList.remove("hidden");
      els.summaryCounts.textContent = `${filtered.length} exibido(s) de ${state.listings.length} único(s) · Preço comum: ${formatBRL(overallMedian)}`;

      if (state.referenceInfo && state.referenceInfo.status === "confirmed" && state.referenceInfo.referencePrice) {
        els.summaryReference.textContent = `${state.referenceInfo.label}: ${formatBRL(state.referenceInfo.referencePrice)} · Fonte: ${state.referenceInfo.source} (${state.referenceInfo.consultedAt})`;
      } else {
        els.summaryReference.textContent =
          "Referência/FIPE não confirmada · Comparando com a mediana dos anúncios reais lidos nesta página.";
      }
    } else {
      els.summaryStrip.classList.add("hidden");
    }

    renderHighlights(highlights);
    renderComparePanel(filtered);
    syncSidepanelRadar(filtered);

    els.listingsContainer.textContent = "";
    if (filtered.length === 0) {
      return;
    }

    filtered.forEach((item, index) => {
      const card = document.createElement("article");
      card.id = `pvsr-ad-card-${index + 1}`;
      card.className = `pvsr-ad-card${index === 0 ? " top-cheapest" : ""}`;

      // Foto grande no topo
      const photoWrap = document.createElement("div");
      photoWrap.className = "pvsr-ad-photo-wrap";

      if (item.imageUrl && isSafeHttpUrl(item.imageUrl)) {
        const img = document.createElement("img");
        img.className = "pvsr-ad-photo";
        img.src = item.imageUrl;
        img.alt = item.title;
        img.loading = "lazy";
        photoWrap.appendChild(img);
      } else {
        const empty = document.createElement("div");
        empty.className = "pvsr-ad-photo-empty";
        empty.textContent = "Sem foto carregada no card";
        photoWrap.appendChild(empty);
      }

      const badges = document.createElement("div");
      badges.className = "pvsr-badge-row";
      if (index === 0) {
        const b = document.createElement("span");
        b.className = "pvsr-badge emerald";
        b.textContent = "MENOR PREÇO";
        badges.appendChild(b);
      }
      if (highlights.bestCondition && highlights.bestCondition.item.id === item.id) {
        const b = document.createElement("span");
        b.className = "pvsr-badge gold";
        b.textContent = "MELHOR CONDIÇÃO";
        badges.appendChild(b);
      }
      const mktBadge = document.createElement("span");
      mktBadge.className = "pvsr-badge";
      mktBadge.textContent = item.marketplace;
      badges.appendChild(mktBadge);

      photoWrap.appendChild(badges);

      // Corpo
      const body = document.createElement("div");
      body.className = "pvsr-ad-body";

      const titleEl = document.createElement("div");
      titleEl.className = "pvsr-ad-title";
      titleEl.textContent = item.title;

      const priceEl = document.createElement("div");
      priceEl.className = "pvsr-ad-price";
      priceEl.textContent = formatBRL(item.price);

      const metaEl = document.createElement("div");
      metaEl.className = "pvsr-ad-meta";
      const metaParts = [item.city, item.condition];
      if (item.freeShipping) metaParts.push("Frete grátis");
      if (item.installmentsText) metaParts.push(item.installmentsText);
      if (item.discountPct > 0) metaParts.push(`${item.discountPct}% abaixo do comum`);
      metaEl.textContent = metaParts.join(" · ");

      // Faixa de referência + vendido do mesmo jeito
      const refStrip = document.createElement("div");
      refStrip.className = "pvsr-ref-strip";
      const refText =
        state.referenceInfo && state.referenceInfo.status === "confirmed" && state.referenceInfo.referencePrice
          ? `Ref.: ${formatBRL(state.referenceInfo.referencePrice)} (${state.referenceInfo.source})`
          : "Referência não confirmada";
      refStrip.textContent = `Anúncio ${formatBRL(item.price)} · ${refText} · Vendido do mesmo jeito por ${formatBRL(item.condMedian)}`;

      // Risco e lucro
      const riskProfit = document.createElement("div");
      riskProfit.className = "pvsr-risk-profit";

      const riskSpan = document.createElement("span");
      riskSpan.className =
        item.riskLevel === "alto"
          ? "pvsr-risk-high"
          : item.riskLevel === "medio"
          ? "pvsr-risk-med"
          : "pvsr-risk-low";
      riskSpan.textContent = `Risco de golpe: ${item.riskLevel.toUpperCase()}`;

      const profitSpan = document.createElement("span");
      profitSpan.textContent = `Lucro est.: ${formatBRL(item.estProfit)}`;
      riskProfit.append(riskSpan, profitSpan);

      // Ações
      const actions = document.createElement("div");
      actions.className = "pvsr-ad-actions";

      const btnBuy = document.createElement("button");
      btnBuy.type = "button";
      btnBuy.className = "pvsr-btn-emerald";
      btnBuy.textContent = "Abrir original (Comprar)";
      btnBuy.addEventListener("click", () => {
        if (isSafeHttpUrl(item.url)) {
          chrome.tabs.create({ url: item.url });
        }
      });

      const isCompared = state.selectedCompareIds.includes(item.id);
      const btnCompare = document.createElement("button");
      btnCompare.type = "button";
      btnCompare.className = isCompared ? "pvsr-btn-gold" : "pvsr-btn-ghost";
      btnCompare.textContent = isCompared ? "Comparando ✓" : "Comparar";
      btnCompare.addEventListener("click", () => {
        if (state.selectedCompareIds.includes(item.id)) {
          state.selectedCompareIds = state.selectedCompareIds.filter((id) => id !== item.id);
        } else {
          state.selectedCompareIds = [...state.selectedCompareIds.slice(-1), item.id];
        }
        renderAll();
      });

      const btnIdeas = document.createElement("button");
      btnIdeas.type = "button";
      btnIdeas.className = "pvsr-btn-ghost";
      btnIdeas.textContent = "Ideias IA";

      const ideasBox = document.createElement("div");
      ideasBox.className = "pvsr-ideas-box hidden";

      const ideasInput = document.createElement("input");
      ideasInput.type = "text";
      ideasInput.placeholder = "Ex.: o que conferir antes de comprar? como revender?";

      const ideasSend = document.createElement("button");
      ideasSend.type = "button";
      ideasSend.className = "pvsr-btn-gold";
      ideasSend.textContent = "Perguntar";

      const ideasOut = document.createElement("div");
      ideasOut.className = "pvsr-ai-result hidden";

      btnIdeas.addEventListener("click", () => {
        ideasBox.classList.toggle("hidden");
      });

      ideasSend.addEventListener("click", async () => {
        const question = ideasInput.value.trim() || "O que conferir antes de comprar e como revender melhor?";
        if (!state.apiBase) {
          ideasOut.textContent =
            `Checklist rápido (modo local):\n` +
            `• Confirmar nota fiscal, número de série e estado real antes de pagar.\n` +
            `• Evitar pagamento fora da plataforma.\n` +
            `• Mediana semelhante: ${formatBRL(item.condMedian)} · Lucro estimado: ${formatBRL(item.estProfit)}.\n` +
            `Configure a URL do site PVSR (⚙) para respostas avançadas da IA.`;
          ideasOut.classList.remove("hidden");
          return;
        }

        state.abortController = new AbortController();
        startWorkBanner("IA TRABALHANDO", "Montando ideias e checklist para este anúncio...", 40);
        try {
          const res = await fetch(`${state.apiBase.replace(/\/+$/, "")}/api/ai/listing-ideas`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: state.abortController.signal,
            body: JSON.stringify({ listing: item, question }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Erro ao consultar ideias com IA.");
          ideasOut.textContent = data.answer || "Análise concluída.";
          ideasOut.classList.remove("hidden");
          finishWorkBanner("Ideias geradas com base nos dados confirmados.", false);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Erro ao consultar IA.";
          ideasOut.textContent = msg;
          ideasOut.classList.remove("hidden");
          finishWorkBanner(msg, true);
        }
      });

      ideasBox.append(ideasInput, ideasSend, ideasOut);
      actions.append(btnBuy, btnCompare, btnIdeas);
      body.append(titleEl, priceEl, metaEl, refStrip, riskProfit, actions, ideasBox);
      card.append(photoWrap, body);
      els.listingsContainer.appendChild(card);
    });
  }

  async function runAiFreeSearch() {
    const query = els.inputAiSearch.value.trim();
    if (!query) return;

    // Extrai teto numérico se usuário escreveu "ate 2500"
    const budgetMatch = query.match(/at[ée]\s*(?:r\$\s*)?([\d.]+)/i);
    if (budgetMatch) {
      const val = Number.parseInt(budgetMatch[1].replace(/\./g, ""), 10);
      if (Number.isFinite(val) && val > 0) {
        state.maxBudget = val;
        els.inputMaxBudget.value = String(val);
      }
    }
    if (/sem golpe|seguro/i.test(query)) {
      state.noHighRisk = true;
      els.checkNoHighRisk.checked = true;
    }

    if (!state.apiBase) {
      els.aiSearchSummary.textContent =
        `Filtro aplicado localmente para "${query}"${state.maxBudget ? ` · Teto: ${formatBRL(state.maxBudget)}` : ""}${state.noHighRisk ? " · Sem risco alto" : ""}.\nPara interpretação completa com IA, informe a URL do site PVSR em ⚙.`;
      els.aiSearchSummary.classList.remove("hidden");
      renderAll();
      return;
    }

    state.abortController = new AbortController();
    startWorkBanner("IA TRABALHANDO", "Entendendo o pedido e cruzando com anúncios reais...", 35);
    try {
      const res = await fetch(`${state.apiBase.replace(/\/+$/, "")}/api/ai/interpret-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: state.abortController.signal,
        body: JSON.stringify({ prompt: query }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao interpretar busca com IA.");
      if (data.maxBudget && Number(data.maxBudget) > 0) {
        state.maxBudget = Number(data.maxBudget);
        els.inputMaxBudget.value = String(state.maxBudget);
      }
      els.aiSearchSummary.textContent = `IA entendeu: ${data.summary || data.product || query}`;
      els.aiSearchSummary.classList.remove("hidden");
      renderAll();
      finishWorkBanner("Busca livre com IA aplicada.", false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro na busca livre com IA.";
      els.aiSearchSummary.textContent = msg;
      els.aiSearchSummary.classList.remove("hidden");
      finishWorkBanner(msg, true);
    }
  }

  // Listeners
  els.btnToggleSettings.addEventListener("click", () => {
    els.settingsPanel.classList.toggle("hidden");
  });

  els.btnSaveSettings.addEventListener("click", () => {
    const val = els.inputApiBase.value.trim();
    if (val && !isSafeHttpUrl(val)) {
      els.scanNotice.textContent = "Informe uma URL válida começando com https:// ou http://.";
      return;
    }
    state.apiBase = val;
    chrome.storage.local.set({ [STORAGE_KEY_API]: val });
    els.settingsPanel.classList.add("hidden");
    els.scanNotice.textContent = val
      ? `Conectado ao site PVSR (${val}).`
      : "Modo local ativado (sem URL externa).";
  });

  els.btnScanNow.addEventListener("click", () => runTabScan(false));
  els.btnScanScroll.addEventListener("click", () => runTabScan(true));

  els.btnStopScan.addEventListener("click", async () => {
    if (state.abortController) state.abortController.abort();
    if (state.activeTabId) {
      try {
        await chrome.tabs.sendMessage(state.activeTabId, { type: "PVSR_STOP_SCAN" });
      } catch {
        // Ignora
      }
    }
    els.btnStopScan.classList.add("hidden");
    finishWorkBanner("Varredura interrompida. Os anúncios já lidos foram mantidos.", false);
  });

  els.btnCancelWork.addEventListener("click", () => {
    els.btnStopScan.click();
  });

  els.btnClearList.addEventListener("click", () => {
    state.listings = [];
    state.rawCount = 0;
    state.selectedCompareIds = [];
    state.referenceInfo = null;
    els.aiSearchSummary.classList.add("hidden");
    renderAll();
    els.scanNotice.textContent = "Lista limpa. Pronto para nova varredura.";
  });

  els.btnAiSearch.addEventListener("click", runAiFreeSearch);
  els.inputAiSearch.addEventListener("input", () => {
    syncSidepanelRadar();
  });
  els.inputAiSearch.addEventListener("keydown", (e) => {
    if (e.key === "Enter") runAiFreeSearch();
  });

  els.inputMaxBudget.addEventListener("input", () => {
    state.maxBudget = Math.max(0, Number(els.inputMaxBudget.value) || 0);
    renderAll();
  });

  els.selectCondition.addEventListener("change", () => {
    state.conditionFilter = els.selectCondition.value;
    renderAll();
  });

  els.checkNoHighRisk.addEventListener("change", () => {
    state.noHighRisk = els.checkNoHighRisk.checked;
    renderAll();
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === "PVSR_SCAN_STEP_PROGRESS") {
      const pct = Math.round((message.step / message.totalSteps) * 70) + 10;
      updateWorkBanner(
        `Varrendo ${message.marketplace} · etapa ${message.step} de ${message.totalSteps} (${message.uniqueCount} únicos)...`,
        pct
      );
    }
  });

  // Restaura URL configurada e detecta produto na aba ativa para o Radar 2D inicial
  chrome.storage.local.get([STORAGE_KEY_API], (result) => {
    if (result && typeof result[STORAGE_KEY_API] === "string") {
      state.apiBase = result[STORAGE_KEY_API];
      els.inputApiBase.value = state.apiBase;
    }
  });

  if (chrome.tabs && typeof chrome.tabs.query === "function") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs[0] && tabs[0].title) {
        state.activeTabTitle = tabs[0].title;
      }
      syncSidepanelRadar();
    });
  } else {
    syncSidepanelRadar();
  }
})();
