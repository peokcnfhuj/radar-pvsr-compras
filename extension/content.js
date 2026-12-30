// Radar de compras e revendas PVSR — Leitor somente-leitura dos anúncios visíveis na aba aberta.
// Privacidade garantida:
// - Nunca pede senha nem lê campos de login/formulários.
// - Nunca lê mensagens, bate-papos ou caixas de entrada.
// - Nunca clica em botões de compra, carrinho ou pagamento.

(() => {
  if (window.__PVSR_CONTENT_LOADED__) return;
  window.__PVSR_CONTENT_LOADED__ = true;

  let stopRequested = false;

  function detectMarketplace(hostname) {
    const h = String(hostname || "").toLowerCase();
    if (h.includes("facebook.com")) return "Facebook Marketplace";
    if (h.includes("mercadolivre.com") || h.includes("mercadolibre.com")) {
      return "Mercado Livre";
    }
    if (h.includes("olx.com.br")) return "OLX";
    if (h.includes("shopee.com.br")) return "Shopee";
    if (h.includes("aliexpress.com")) return "AliExpress";
    if (h.includes("buscape.com.br")) return "Lojas BR";
    return h.replace(/^www\./, "") || "Loja aberta";
  }

  function isSafeHttpUrl(raw) {
    if (!raw || typeof raw !== "string") return false;
    try {
      const parsed = new URL(raw, window.location.origin);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }

  function toAbsoluteUrl(raw) {
    if (!raw || typeof raw !== "string") return "";
    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
      return parsed.toString();
    } catch {
      return "";
    }
  }

  function isInsidePrivateOrChatArea(el) {
    if (!el || typeof el.closest !== "function") return false;
    return Boolean(
      el.closest(
        '[aria-label*="Messenger"], [aria-label*="Bate-papo"], [aria-label*="Mensagens"], [data-pagelet*="Chat"], [role="textbox"], form[action*="login"], input[type="password"]'
      )
    );
  }

  function parseBrlPrice(text) {
    if (!text) return 0;
    const match = String(text).match(/por\s*R\$\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]+)(?:,([0-9]{2}))?/i) || String(text).match(/R\$\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]+)(?:,([0-9]{2}))?/i);
    if (!match) return 0;
    const integer = match[1].replace(/\./g, "");
    const cents = match[2] ? `.${match[2]}` : "";
    const parsed = Number.parseFloat(`${integer}${cents}`);
    return Number.isFinite(parsed) && parsed > 0 && parsed < 5000000 ? Math.round(parsed) : 0;
  }

  function cleanText(str) {
    return String(str || "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function inferCondition(text) {
    const low = String(text || "").toLowerCase();
    if (/\b(usado|usada|segunda m[aã]o)\b/.test(low)) return "Usado";
    if (/\b(seminovo|seminova|recondicionado|vitrine|open box)\b/.test(low)) return "Seminovo";
    if (/\b(novo|nova|lacrado|lacrada)\b/.test(low)) return "Novo";
    return "Não informado";
  }

  function extractLocation(lines) {
    for (const line of lines) {
      if (/^[A-Za-zÀ-ÿ\s.-]{2,34},\s*[A-Z]{2}$/.test(line)) {
        return line;
      }
      if (/\b(SP|RJ|MG|PR|SC|RS|BA|PE|CE|DF|GO|ES|AM|PA|RN|PB|AL|SE|MT|MS|MA|PI|TO|RO|AC|AP|RR)\b/.test(line) && line.length <= 42) {
        return line;
      }
    }
    return "Local não informado na lista";
  }

  function extractImageFromElement(el) {
    const imgs = el.querySelectorAll("img");
    for (const img of imgs) {
      const candidate =
        img.currentSrc ||
        img.getAttribute("src") ||
        img.getAttribute("data-src") ||
        img.getAttribute("data-original") ||
        "";
      if (!candidate || candidate.startsWith("data:")) continue;
      const abs = toAbsoluteUrl(candidate);
      if (abs) return abs;
    }
    return "";
  }

  function buildItemFromAnchor(anchor, marketplace) {
    if (!anchor || isInsidePrivateOrChatArea(anchor)) return null;
    const href = toAbsoluteUrl(anchor.getAttribute("href") || "");
    if (!isSafeHttpUrl(href)) return null;

    // Evita links de navegação/perfil/login
    if (/\/(login|signin|signup|help|privacy|terms|messages|notifications)\b/i.test(href)) {
      return null;
    }

    const container =
      anchor.closest(
        "article, li, [data-testid*='card'], [data-testid*='ad'], .ui-search-layout__item, .poly-card, .shopee-search-item-result__item"
      ) || anchor;

    if (isInsidePrivateOrChatArea(container)) return null;

    const rawText = String(container.innerText || anchor.innerText || "");
    const price = parseBrlPrice(rawText);
    if (!price) return null;

    const lines = rawText
      .split(/\n+/)
      .map((l) => cleanText(l))
      .filter((l) => l.length >= 2);

    // Encontra melhor título (linha mais descritiva que não é apenas preço/parcela)
    let title = "";
    const heading = container.querySelector("h1, h2, h3, h4, [class*='title'], [data-testid*='title']");
    if (heading) {
      title = cleanText(heading.textContent);
    }
    if (!title || title.length < 4 || /^R\$\s*\d/i.test(title)) {
      title =
        lines.find(
          (l) =>
            l.length >= 6 &&
            !/^R\$\s*[\d.,]+$/i.test(l) &&
            !/^em\s+\d+x\s+de\s+R\$/i.test(l) &&
            !/^frete\s+gr[aá]tis$/i.test(l) &&
            !/^(patrocinado|an[uú]ncio|destaque|envio nacional)$/i.test(l)
        ) || "";
    }
    if (!title || title.length < 4) return null;

    const photo = extractImageFromElement(container) || extractImageFromElement(anchor);
    const city = extractLocation(lines);
    const condition = inferCondition(`${title} ${rawText.slice(0, 260)}`);
    const freeShipping = /frete\s+gr[aá]tis/i.test(rawText);
    const installmentsMatch = rawText.match(/\b(\d{1,2}x\s+de\s+R\$\s*[\d.,]+(?:\s*sem\s+juros)?)/i);

    return {
      title: title.slice(0, 140),
      price,
      marketplace,
      city,
      condition,
      url: href,
      imageUrl: photo,
      freeShipping,
      installmentsText: installmentsMatch ? cleanText(installmentsMatch[1]) : undefined,
      description: cleanText(rawText).slice(0, 320),
    };
  }

  function scanVisibleListings() {
    const marketplace = detectMarketplace(window.location.hostname);
    let selector = "a[href]";

    if (marketplace === "Facebook Marketplace") {
      selector = 'a[href*="/marketplace/item/"]';
    } else if (marketplace === "Mercado Livre") {
      selector =
        'a.poly-component__title, a.ui-search-link, a[href*="mercadolivre.com.br/MLB"], a[href*="/p/MLB"]';
    } else if (marketplace === "OLX") {
      selector = 'a[data-ds-component="DS-NewAdCard-Link"], a[href*=".olx.com.br/"][href*="-"]';
    } else if (marketplace === "Shopee") {
      selector = 'a[data-sqe="link"], a[href*="-i."]';
    } else if (marketplace === "AliExpress") {
      selector = 'a[href*="/item/"]';
    } else if (marketplace === "Lojas BR") {
      selector = 'a[href*="/lead"], a[data-testid="product-card::card"]';
    }

    let nodes = Array.from(document.querySelectorAll(selector));
    if (nodes.length === 0) {
      nodes = Array.from(document.querySelectorAll("a[href]"));
    }

    const items = [];
    const seenUrls = new Set();

    for (const node of nodes) {
      if (items.length >= 240) break;
      const item = buildItemFromAnchor(node, marketplace);
      if (!item) continue;
      const key = item.url.split("?")[0];
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);
      items.push(item);
    }

    return {
      marketplace,
      pageTitle: cleanText(document.title),
      pageUrl: window.location.href,
      rawCount: nodes.length,
      items,
    };
  }

  async function scrollAndCollect(maxSteps) {
    stopRequested = false;
    const steps = Math.max(1, Math.min(8, Number(maxSteps) || 4));
    const collectedByUrl = new Map();
    let totalRaw = 0;
    const marketplace = detectMarketplace(window.location.hostname);

    for (let step = 1; step <= steps; step++) {
      if (stopRequested) break;
      const snap = scanVisibleListings();
      totalRaw += snap.items.length;
      for (const item of snap.items) {
        const key = item.url.split("?")[0];
        if (!collectedByUrl.has(key)) {
          collectedByUrl.set(key, item);
        }
      }

      try {
        chrome.runtime.sendMessage({
          type: "PVSR_SCAN_STEP_PROGRESS",
          step,
          totalSteps: steps,
          uniqueCount: collectedByUrl.size,
          marketplace,
        });
      } catch {
        // Painel pode ter fechado
      }

      if (step < steps && !stopRequested) {
        window.scrollBy({
          top: Math.round(window.innerHeight * 0.85),
          behavior: "smooth",
        });
        await new Promise((resolve) => setTimeout(resolve, 950));
      }
    }

    return {
      marketplace,
      pageTitle: cleanText(document.title),
      pageUrl: window.location.href,
      rawCount: totalRaw,
      stoppedEarly: stopRequested,
      items: Array.from(collectedByUrl.values()),
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== "string") return false;

    if (message.type === "PVSR_STOP_SCAN") {
      stopRequested = true;
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "PVSR_SCAN_CURRENT") {
      try {
        const data = scanVisibleListings();
        sendResponse({ ok: true, data });
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : "Erro ao ler anúncios da página.",
        });
      }
      return false;
    }

    if (message.type === "PVSR_SCROLL_AND_SCAN") {
      scrollAndCollect(message.maxSteps || 4)
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : "Erro na varredura com rolagem.",
          })
        );
      return true;
    }

    return false;
  });
})();
