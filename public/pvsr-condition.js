// Radar PVSR - condicao: Novo x Usado x Recondicionado (comparar so entre iguais)
(() => {
  const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const parseBRL = (t) => { const m = String(t || "").match(/R\$\s*([\d.]+(?:,\d{2})?)/); return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : 0; };
  let chosen = "todas";
  function classify(text) {
    const t = norm(text);
    if (/recondicionad|refurbished|remanufaturad/.test(t)) return "recondicionado";
    if (/\busado\b|seminovo|semi-novo|segunda mao|trocafone|muito bom|estado: bom/.test(t)) return "usado";
    if (/\bnovo\b|lacrado|na caixa/.test(t)) return "novo";
    return "nao-informada";
  }
  const labels = { novo: "Novo", usado: "Usado", recondicionado: "Recondicionado", "nao-informada": "Condicao nao informada" };
  function cards() {
    const list = document.querySelector("[aria-label='Lista de anuncios analisados']") || document.body;
    return Array.from(list.querySelectorAll("article")).filter((a) => /R\$/.test(a.textContent) && /Comprar|Comparar/.test(a.textContent));
  }
  const bar = document.createElement("section");
  bar.id = "pvsr-condition-bar";
  bar.style.cssText = "margin:14px auto;max-width:1180px;padding:14px;border:2px solid rgba(212,175,55,.55);border-radius:16px;background:rgba(12,16,26,.95);color:#e8eef7;font-family:system-ui";
  bar.innerHTML = "<strong style='color:#f3d27a;font-size:17px'>Condicao do produto: escolha Novo, Usado ou Recondicionado</strong><div style='font-size:13px;margin:6px 0;line-height:1.5'>O Radar sabe a diferenca e compara so entre iguais: usado com usado, recondicionado com recondicionado, novo com novo. Recondicionado barato nao vira super oferta comparado com preco de novo; referencia do novo e outro estado e vem rotulada.</div>";
  const btnRow = document.createElement("div");
  btnRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
  const summary = document.createElement("div");
  summary.style.cssText = "margin-top:10px;font-size:14px;line-height:1.65";
  [["todas", "Todas"], ["novo", "Novo"], ["usado", "Usado"], ["recondicionado", "Recondicionado"]].forEach(([value, label]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.dataset.cond = value;
    b.style.cssText = "cursor:pointer;border-radius:999px;padding:8px 18px;font-weight:800;border:1px solid rgba(212,175,55,.7);background:#141824;color:#f3d27a";
    b.addEventListener("click", () => { chosen = value; apply(); });
    btnRow.appendChild(b);
  });
  bar.append(btnRow, summary);
  function apply() {
    const heading = Array.from(document.querySelectorAll("h2")).find((h) => /Anuncios reais no Radar/.test(norm(h.textContent)));
    if (heading && !document.getElementById("pvsr-condition-bar")) heading.parentElement.insertBefore(bar, heading.nextSibling);
    else if (!document.getElementById("pvsr-condition-bar")) document.body.prepend(bar);
    btnRow.querySelectorAll("button").forEach((b) => { b.style.background = b.dataset.cond === chosen ? "#34d399" : "#141824"; b.style.color = b.dataset.cond === chosen ? "#06281b" : "#f3d27a"; });
    const items = cards().map((card) => ({ card, cond: classify(card.textContent), price: parseBRL(card.textContent) })).filter((d) => d.price > 0);
    items.forEach(({ card, cond }) => {
      card.dataset.pvsrCond = cond;
      if (!card.querySelector(".pvsr-cond-badge")) {
        const badge = document.createElement("div");
        badge.className = "pvsr-cond-badge";
        badge.style.cssText = "display:inline-block;margin:8px;padding:5px 12px;border-radius:999px;font-weight:800;font-size:12px;background:" + (cond === "novo" ? "#14532d;color:#86efac" : cond === "recondicionado" ? "#4a2c00;color:#fbbf24" : cond === "usado" ? "#172554;color:#93c5fd" : "#262626;color:#d4d4d4");
        badge.textContent = "Condicao: " + labels[cond] + (cond !== "novo" ? " (referencia do novo e outro estado)" : "");
        card.prepend(badge);
      }
      card.style.display = chosen === "todas" || cond === chosen ? "" : "none";
    });
    const parts = [];
    ["novo", "usado", "recondicionado", "nao-informada"].forEach((cond) => {
      const group = items.filter((d) => d.cond === cond).map((d) => d.price).sort((a, b) => a - b);
      if (!group.length) { parts.push(labels[cond] + ": nenhum anuncio classificado assim nesta busca"); return; }
      const median = group[Math.floor(group.length / 2)];
      parts.push(labels[cond] + ": " + group.length + " anuncio(s) | mais barato " + brl(group[0]) + " | vendido do mesmo jeito (mediana so de " + labels[cond].toLowerCase() + ") " + brl(median) + " | comprou a menos no mais barato: " + brl(median - group[0]));
    });
    summary.textContent = (chosen === "todas" ? "Melhor de cada condicao, separado: " : "Mostrando so " + labels[chosen] + ". ") + parts.join("  ||  ");
  }
  new MutationObserver(() => setTimeout(apply, 250)).observe(document.body, { childList: true, subtree: true });
  setInterval(apply, 3000);
  apply();
})();
