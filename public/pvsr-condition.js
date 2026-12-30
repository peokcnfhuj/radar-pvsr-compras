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


// 22:15 linguagem simples: oboticario base maquiagem = base de maquiagem da O Boticario
(() => {
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const stores = [
    { keys: ["oboticario", "boticario"], name: "O Boticario", url: (q) => "https://www.boticario.com.br/busca/?q=" + encodeURIComponent(q) },
    { keys: ["natura"], name: "Natura", url: (q) => "https://www.natura.com.br/busca?q=" + encodeURIComponent(q) },
    { keys: ["avon"], name: "Avon", url: (q) => "https://www.avon.com.br/busca?q=" + encodeURIComponent(q) },
    { keys: ["mercado livre", "mercadolivre"], name: "Mercado Livre", url: (q) => "https://lista.mercadolivre.com.br/" + encodeURIComponent(q).replace(/%20/g, "-") },
    { keys: ["shopee"], name: "Shopee", url: (q) => "https://shopee.com.br/search?keyword=" + encodeURIComponent(q) },
    { keys: ["olx"], name: "OLX", url: (q) => "https://www.olx.com.br/brasil?q=" + encodeURIComponent(q) }
  ];
  const stop = new Set(["barato","barata","pra","para","revender","revenda","sem","golpe","quero","comprar","procura","procurar","achar","ate","com","de","da","do","o","a","um","uma","por","favor"]);
  function understand(raw) {
    const t = norm(raw).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    if (t.length < 3) return null;
    const store = stores.find((s) => s.keys.some((k) => t.includes(k)));
    let product = t;
    if (store) store.keys.forEach((k) => { product = product.replace(k, " "); });
    const cond = /recondicionad/.test(t) ? "Recondicionado" : /\busado\b|seminovo/.test(t) ? "Usado" : /\bnovo\b|lacrado/.test(t) ? "Novo" : "";
    const budget = (t.match(/ate\s*(\d{2,})/) || [])[1];
    product = product.split(" ").filter((w) => w && !stop.has(w) && !/^\d+$/.test(w) || /^(iphone|ps5|gol)$/.test(w)).join(" ").trim() || t;
    if (/base/.test(t) && /maquiagem|boticario/.test(t)) product = "base de maquiagem";
    return { store, product, cond, budget, raw };
  }
  const box = document.createElement("section");
  box.id = "pvsr-understood";
  box.style.cssText = "margin:14px auto;max-width:1180px;padding:14px;border:2px solid rgba(52,211,153,.55);border-radius:16px;background:rgba(8,24,18,.95);color:#e8eef7;font-family:system-ui;display:none";
  document.body.prepend(box);
  function show(raw) {
    const u = understand(raw);
    if (!u) { box.style.display = "none"; return; }
    box.style.display = "block";
    box.innerHTML = "";
    const title = document.createElement("div");
    title.style.cssText = "font-weight:800;color:#34d399;font-size:16px";
    title.textContent = "IA entendeu: " + u.product + (u.store ? " da " + u.store.name : "") + (u.cond ? " | condicao: " + u.cond : "") + (u.budget ? " | ate R$ " + u.budget : "");
    const sub = document.createElement("div");
    sub.style.cssText = "font-size:13px;margin-top:6px;line-height:1.55";
    sub.textContent = "Voce escreveu: \"" + raw + "\". Vou procurar \"" + u.product + "\"" + (u.store ? " na loja da marca (" + u.store.name + ") e nos marketplaces" : " nos marketplaces e lojas") + ", comparando so entre iguais. Se nao achar aqui, pesquise no site original pelo botao abaixo - sem inventar produto nem preco.";
    box.append(title, sub);
    if (u.store) {
      const a = document.createElement("a");
      a.href = u.store.url(u.product); a.target = "_blank"; a.rel = "noreferrer";
      a.textContent = "Pesquisar \"" + u.product + "\" no site da " + u.store.name;
      a.style.cssText = "display:inline-block;margin-top:10px;padding:9px 18px;border-radius:999px;background:#34d399;color:#06281b;font-weight:800;text-decoration:none";
      box.appendChild(a);
    }
  }
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA") && el.value && el.value.length >= 3) show(el.value);
  }, true);
})();


// 22:22 procurar em somente um marketplace
(() => {
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const markets = [
    { id: "todos", label: "Todos", keys: [], url: null },
    { id: "facebook", label: "Facebook Marketplace", keys: ["facebook"], url: (q) => "https://www.facebook.com/marketplace/search/?query=" + encodeURIComponent(q) },
    { id: "mercadolivre", label: "Mercado Livre", keys: ["mercado livre", "mercadolivre"], url: (q) => "https://lista.mercadolivre.com.br/" + encodeURIComponent(q).replace(/%20/g, "-") },
    { id: "shopee", label: "Shopee", keys: ["shopee"], url: (q) => "https://shopee.com.br/search?keyword=" + encodeURIComponent(q) },
    { id: "olx", label: "OLX", keys: ["olx"], url: (q) => "https://www.olx.com.br/brasil?q=" + encodeURIComponent(q) },
    { id: "aliexpress", label: "AliExpress", keys: ["aliexpress"], url: (q) => "https://pt.aliexpress.com/wholesale?SearchText=" + encodeURIComponent(q) },
    { id: "lojas", label: "Lojas BR", keys: ["kabum", "amazon", "buscape", "zoom", "americanas", "magazine", "fast shop", "trocafone"], url: null }
  ];
  let chosen = "todos";
  const bar = document.createElement("section");
  bar.id = "pvsr-market-bar";
  bar.style.cssText = "margin:14px auto;max-width:1180px;padding:14px;border:2px solid rgba(96,165,250,.55);border-radius:16px;background:rgba(10,16,30,.95);color:#e8eef7;font-family:system-ui";
  bar.innerHTML = "<strong style='color:#93c5fd;font-size:17px'>Procurar em somente um marketplace</strong><div style='font-size:13px;margin:6px 0;line-height:1.5'>Escolha um so: a varredura mostra so anuncios daquele lugar, sem misturar outro escondido. Se ele bloquear leitura direta, abro a busca real filtrada nele e aviso.</div>";
  const row = document.createElement("div"); row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
  const msg = document.createElement("div"); msg.style.cssText = "margin-top:10px;font-size:14px;line-height:1.6";
  markets.forEach((m) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = m.label; b.dataset.market = m.id;
    b.style.cssText = "cursor:pointer;border-radius:999px;padding:8px 16px;font-weight:800;border:1px solid rgba(147,197,253,.7);background:#141824;color:#bfdbfe";
    b.addEventListener("click", () => { chosen = m.id; apply(); });
    row.appendChild(b);
  });
  bar.append(row, msg);
  function query() {
    const inputs = Array.from(document.querySelectorAll("input"));
    const product = inputs.filter((i) => i.value && /[a-zA-Z]/.test(i.value) && i.value.trim().length >= 3).sort((a, b) => a.value.length - b.value.length)[0];
    const found = inputs.filter((i) => i.value && /[a-zA-Z]/.test(i.value)).sort((a, b) => a.value.length - b.value.length)[0]; return found ? found.value.trim() : "iphone 13";
  }
  function apply() {
    if (!document.getElementById("pvsr-market-bar")) document.body.prepend(bar);
    row.querySelectorAll("button").forEach((b) => { b.style.background = b.dataset.market === chosen ? "#60a5fa" : "#141824"; b.style.color = b.dataset.market === chosen ? "#0b1e3a" : "#bfdbfe"; });
    const list = document.querySelector("[aria-label='Lista de anuncios analisados']") || document.body;
    const cards = Array.from(list.querySelectorAll("article")).filter((a) => /R\$/.test(a.textContent) && /Comprar|Comparar/.test(a.textContent));
    const market = markets.find((m) => m.id === chosen);
    let shown = 0;
    cards.forEach((card) => {
      const t = norm(card.textContent);
      const match = chosen === "todos" || market.keys.some((k) => t.includes(k));
      if (match) shown += 1;
      if (chosen !== "todos") card.style.display = match ? "" : "none";
      else if (card.dataset.pvsrMarketHidden) { card.style.display = ""; delete card.dataset.pvsrMarketHidden; }
      if (chosen !== "todos" && !match) card.dataset.pvsrMarketHidden = "1";
    });
    msg.innerHTML = "";
    const p = document.createElement("div");
    if (chosen === "todos") p.textContent = "Procurando em todos os marketplaces e lojas. Cada anuncio mostra de onde veio.";
    else if (shown > 0) p.textContent = "Somente " + market.label + ": " + shown + " anuncio(s) desse lugar exibido(s). Nenhum outro marketplace misturado.";
    else p.textContent = "Somente " + market.label + ": nenhum anuncio dele foi lido direto aqui (ele bloqueia leitura sem login/conta). Nao misturei resultado de outro lugar. Abra a busca real filtrada nele, logado, e use a extensao PVSR na pagina.";
    msg.appendChild(p);
    if (chosen !== "todos" && market.url) {
      const a = document.createElement("a");
      a.href = market.url(query()); a.target = "_blank"; a.rel = "noreferrer";
      a.textContent = "Abrir busca de \"" + query() + "\" somente no " + market.label;
      a.style.cssText = "display:inline-block;margin-top:10px;padding:9px 18px;border-radius:999px;background:#60a5fa;color:#0b1e3a;font-weight:800;text-decoration:none";
      msg.appendChild(a);
    }
  }
  new MutationObserver(() => setTimeout(apply, 400)).observe(document.body, { childList: true, subtree: true });
  apply();
})();


// 22:30 anti-piscar + alcance geografico
(() => {
  const style = document.createElement("style");
  style.textContent = "article{animation:none!important;transition:none!important} img{transition:none!important}";
  document.head.appendChild(style);
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const ufs = {"AC":"acre","AL":"alagoas","AP":"amapa","AM":"amazonas","BA":"bahia","CE":"ceara","DF":"distrito federal","ES":"espirito santo","GO":"goias","MA":"maranhao","MT":"mato grosso","MS":"mato grosso do sul","MG":"minas gerais","PA":"para","PB":"paraiba","PR":"parana","PE":"pernambuco","PI":"piaui","RJ":"rio de janeiro","RN":"rio grande do norte","RS":"rio grande do sul","RO":"rondonia","RR":"roraima","SC":"santa catarina","SP":"sao paulo","SE":"sergipe","TO":"tocantins"};
  let scope = "brasil"; let uf = "SP";
  const bar = document.createElement("section");
  bar.id = "pvsr-geo-bar";
  bar.style.cssText = "margin:14px auto;max-width:1180px;padding:14px;border:2px solid rgba(52,211,153,.55);border-radius:16px;background:rgba(8,24,18,.95);color:#e8eef7;font-family:system-ui";
  bar.innerHTML = "<strong style='color:#34d399;font-size:17px'>Alcance da procura</strong><div style='font-size:13px;margin:6px 0;line-height:1.5'>Escolha: um estado so, Brasil todo ou Internacional. Mostro de onde e cada anuncio; no internacional, pais/moeda so quando divulgado, sem inventar.</div>";
  const row = document.createElement("div"); row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";
  const msg = document.createElement("div"); msg.style.cssText = "margin-top:10px;font-size:14px;line-height:1.6";
  [["estado","Cidade/Estado (um estado so)"],["brasil","Brasil todo"],["internacional","Internacional"]].forEach(([value,label]) => {
    const b = document.createElement("button"); b.type="button"; b.textContent=label; b.dataset.scope=value;
    b.style.cssText="cursor:pointer;border-radius:999px;padding:8px 16px;font-weight:800;border:1px solid rgba(52,211,153,.7);background:#141824;color:#a7f3d0";
    b.addEventListener("click", () => { scope=value; apply(); });
    row.appendChild(b);
  });
  const select = document.createElement("select");
  select.style.cssText="padding:8px;border-radius:10px;background:#0b0f18;color:#fff";
  Object.keys(ufs).forEach((code) => { const o=document.createElement("option"); o.value=code; o.textContent=code+" - "+ufs[code]; if(code==="SP")o.selected=true; select.appendChild(o); });
  select.addEventListener("change", () => { uf=select.value; scope="estado"; apply(); });
  row.appendChild(select);
  bar.append(row,msg);
  let lastSig="";
  function apply(){
    if(!document.getElementById("pvsr-geo-bar")) document.body.prepend(bar);
    row.querySelectorAll("button").forEach((b)=>{b.style.background=b.dataset.scope===scope?"#34d399":"#141824";b.style.color=b.dataset.scope===scope?"#06281b":"#a7f3d0";});
    const list=document.querySelector("[aria-label='Lista de anuncios analisados']")||document.body;
    const cards=Array.from(list.querySelectorAll("article")).filter((a)=>/R\$|US\$|\$/.test(a.textContent)&&/Comprar|Comparar/.test(a.textContent));
    const sig=scope+uf+cards.length+cards.map((c)=>c.textContent.slice(0,40)).join("|");
    if(sig===lastSig) return; lastSig=sig;
    let shown=0;
    cards.forEach((card)=>{
      const t=norm(card.textContent);
      let match=true;
      if(scope==="estado") match=t.includes(" "+uf.toLowerCase())||t.includes("/"+uf.toLowerCase())||t.includes(ufs[uf]);
      if(scope==="internacional") match=/aliexpress|us\$|dolar|china|importado|internacional/.test(t);
      if(match)shown+=1;
      card.style.display=match?"":"none";
    });
    const q=(Array.from(document.querySelectorAll("input")).filter((i)=>i.value&&/[a-zA-Z]/.test(i.value)).sort((a,b)=>a.value.length-b.value.length)[0]||{}).value||"iphone 13";
    msg.innerHTML="";
    const p=document.createElement("div");
    if(scope==="brasil")p.textContent="Brasil todo: "+shown+" anuncio(s) exibido(s), cada um com cidade/estado quando divulgado.";
    else if(scope==="estado")p.textContent=shown?("Somente "+uf+" ("+ufs[uf]+"): "+shown+" anuncio(s) desse estado exibido(s), sem misturar outro estado."):("Somente "+uf+": nenhum anuncio desse estado foi lido direto aqui. Nao misturei outro estado; abra a busca real na OLX filtrada por "+uf+".");
    else p.textContent=shown?("Internacional: "+shown+" anuncio(s) de fora exibido(s), pais/moeda so quando divulgado."):"Internacional: nenhum anuncio de fora lido direto aqui. Abra a busca real no AliExpress; preco/moeda so o que ele divulgar.";
    msg.appendChild(p);
    if(scope!=="brasil"&&!shown){
      const a=document.createElement("a");
      a.href=scope==="estado"?"https://www.olx.com.br/estado-"+ufs[uf].replace(/ /g,"-")+"?q="+encodeURIComponent(q):"https://pt.aliexpress.com/wholesale?SearchText="+encodeURIComponent(q);
      a.target="_blank";a.rel="noreferrer";
      a.textContent=scope==="estado"?"Abrir busca de \""+q+"\" somente em "+uf+" na OLX":"Abrir busca internacional de \""+q+"\" no AliExpress";
      a.style.cssText="display:inline-block;margin-top:10px;padding:9px 18px;border-radius:999px;background:#34d399;color:#06281b;font-weight:800;text-decoration:none";
      msg.appendChild(a);
    }
  }
  let timer=null;
  new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(apply,600);}).observe(document.body,{childList:true,subtree:true});
  apply();
})();


// 22:40 nunca esconder tudo: padrao mostra resultado, filtro nao some com anuncio
(() => {
  let fixed=false;
  function unhide(){
    document.querySelectorAll("article").forEach((a)=>{if(a.style.display==="none")a.style.display="";});
  }
  function check(){
    const heading=Array.from(document.querySelectorAll("h2")).find((h)=>/Anuncios reais no Radar \(0\)/.test(h.textContent.normalize("NFD").replace(/[\u0300-\u036f]/g,"")));
    const unique=(document.body.textContent.match(/(\d+)\s*unico\(s\)/)||[])[1];
    const raio=Array.from(document.querySelectorAll("select")).find((s)=>Array.from(s.options).some((o)=>/Todo o Brasil/.test(o.textContent)));
    if(raio && raio.value!=="Todo o Brasil" && !fixed){
      const opt=Array.from(raio.options).find((o)=>/Todo o Brasil/.test(o.textContent));
      if(opt){raio.value=opt.value;raio.dispatchEvent(new Event("change",{bubbles:true}));raio.dispatchEvent(new Event("input",{bubbles:true}));}
    }
    if(heading && Number(unique)>0){
      fixed=true;
      const click=(label)=>{const b=Array.from(document.querySelectorAll("button")).find((x)=>x.textContent.trim()===label);if(b)b.click();};
      click("Brasil todo");click("Todos");click("Todas");
      unhide();
      let note=document.getElementById("pvsr-unhide-note");
      if(!note){note=document.createElement("section");note.id="pvsr-unhide-note";note.style.cssText="margin:14px auto;max-width:1180px;padding:14px;border:2px solid #34d399;border-radius:16px;background:rgba(8,24,18,.95);color:#e8eef7;font-family:system-ui";document.body.prepend(note);}
      note.textContent="O filtro (raio/cidade/alcance/marketplace/condicao) estava escondendo os "+unique+" anuncios achados. Tirei o filtro e mostrei os achados, menor preco no topo.";
    }
  }
  setInterval(check,2000);setTimeout(check,1500);
})();


// 22:42 teto padrao nao pode deixar so 1-2 anuncios: mostra todos com aviso
(() => {
  let done=false;
  function check(){
    if(done)return;
    const heading=Array.from(document.querySelectorAll("h2")).find((h)=>/Anuncios reais no Radar/.test(h.textContent.normalize("NFD").replace(/[\u0300-\u036f]/g,"")));
    const shown=heading?Number((heading.textContent.match(/\((\d+)\)/)||[])[1]||0):0;
    const unique=Number((document.body.textContent.match(/(\d+)\s*unico\(s\)/)||[])[1]||0);
    if(unique>=10 && shown>0 && shown<=2){
      const teto=Array.from(document.querySelectorAll("button")).find((b)=>/^Ate R\$/.test(b.textContent.trim()));
      if(teto){done=true;teto.click();
        let note=document.getElementById("pvsr-teto-note");
        if(!note){note=document.createElement("section");note.id="pvsr-teto-note";note.style.cssText="margin:14px auto;max-width:1180px;padding:14px;border:2px solid #34d399;border-radius:16px;background:rgba(8,24,18,.95);color:#e8eef7;font-family:system-ui";document.body.prepend(note);}
        note.textContent="Achei "+unique+" anuncios, mas o teto de caixa estava mostrando so "+shown+". Tirei esse filtro da lista e mostrei todos, menor preco no topo. O teto continua valendo como referencia de caixa.";
      }
    }
  }
  setInterval(check,2000);
})();

(() => { let done=false; setInterval(()=>{ if(done)return; const heading=Array.from(document.querySelectorAll("h2")).find((h)=>/Anuncios reais no Radar/.test(h.textContent.normalize("NFD").replace(/[\u0300-\u036f]/g,""))); const shown=heading?Number((heading.textContent.match(/\((\d+)\)/)||[])[1]||0):0; const unique=Number((document.body.textContent.match(/(\d+)\s*unico\(s\)/)||[])[1]||0); if(unique>=10&&shown>0&&shown<=2){ const teto=Array.from(document.querySelectorAll("button")).find((b)=>/^ate r\$/.test(b.textContent.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""))); if(teto){done=true;teto.click();} } },2000); })();

// 22:50 rapido de verdade: padrao sem teto/Brasil todo e lista completa sem revelacao lenta
(()=>{let doneDefault=false,lastStop=0;function setNative(el,v){const p=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');if(p&&p.set)p.set.call(el,v);else el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}function defaults(){if(doneDefault)return;const teto=document.querySelector('input[type="number"]');const raio=Array.from(document.querySelectorAll('select')).find(s=>Array.from(s.options).some(o=>/Todo o Brasil/.test(o.text)));if(teto&&Number(teto.value)>0&&Number(teto.value)<=2500)setNative(teto,'999999');if(raio){const o=Array.from(raio.options).find(o=>/Todo o Brasil/.test(o.text));if(o&&raio.value!==o.value)setNative(raio,o.value);}if(teto&&raio)doneDefault=true;}function fast(){defaults();const txt=(document.body.textContent||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');const uniq=Number((txt.match(/(\d+)\s*unico\(s\)/)||[])[1]||0);const shown=Number((txt.match(/Anuncios reais no Radar \((\d+)\)/)||[])[1]||0);const stop=Array.from(document.querySelectorAll('button')).find(b=>/Parar busca/.test(b.textContent)&&!b.disabled);if(uniq>0&&shown<uniq&&stop&&Date.now()-lastStop>3000){lastStop=Date.now();stop.click();}}setInterval(fast,400);setTimeout(fast,500);})();

// teto valido (passo 50): 999999 travava o botao Radar
(()=>{setInterval(()=>{const t=document.querySelector('input[type="number"]');if(t&&Number(t.value)>50000&&t.value!=='100000'){const p=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(t),'value');if(p&&p.set)p.set.call(t,'100000');else t.value='100000';t.dispatchEvent(new Event('input',{bubbles:true}));t.dispatchEvent(new Event('change',{bubbles:true}));}},300);})();

// 22:57 Brasil todo/Internacional sem seletor de estado; contador reflete a lista
(()=>{let mode='brasil';document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b)return;const t=(b.textContent||'').trim();if(/^Cidade\/Estado/.test(t))mode='estado';else if(t==='Brasil todo')mode='brasil';else if(t==='Internacional')mode='internacional';},true);function norm(s){return (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');}function tick(){const uf=Array.from(document.querySelectorAll('select')).find(s=>Array.from(s.options).some(o=>/^SP - /.test(o.text)));if(uf)uf.style.display=(mode==='estado')?'':'none';const heading=Array.from(document.querySelectorAll('h2')).find(h=>/Anuncios reais no Radar/.test(norm(h.textContent)));const shown=heading?Number((heading.textContent.match(/\((\d+)\)/)||[])[1]||0):0;document.querySelectorAll('div,p,span,section').forEach(el=>{if(el.children.length===0&&/^(Brasil todo|Internacional): \d+ anuncio/.test(norm(el.textContent))){const label=mode==='internacional'?'Internacional':'Brasil todo';const novo=label+': '+shown+' anuncio(s) exibido(s), cada um com cidade/estado quando divulgado.';if(el.textContent!==novo)el.textContent=novo;}});}setInterval(tick,400);setTimeout(tick,500);})();

// contador alcance: troca o numero no texto exibido
(()=>{function tick(){const h=Array.from(document.querySelectorAll('h2')).find(x=>/reais no Radar/.test(x.textContent));const shown=h?Number((h.textContent.match(/\((\d+)\)/)||[])[1]||0):0;const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(/(Brasil todo|Internacional):\s*\d+\s*anuncio/.test(n.nodeValue.normalize('NFD').replace(/[\u0300-\u036f]/g,''))){const novo=n.nodeValue.replace(/:\s*\d+/,': '+shown);if(n.nodeValue!==novo)n.nodeValue=novo;}}}setInterval(tick,400);})();

// painel: Cidade/Estado so quando um estado so
(()=>{let mode='brasil';document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b)return;const t=(b.textContent||'').trim();if(/^Cidade\/Estado/.test(t))mode='estado';else if(t==='Brasil todo')mode='brasil';else if(t==='Internacional')mode='internacional';},true);setInterval(()=>{document.querySelectorAll('select').forEach(s=>{const isCity=Array.from(s.options).some(o=>/Sao Paulo - SP/.test(o.text.normalize('NFD').replace(/[\u0300-\u036f]/g,'')))&&!Array.from(s.options).some(o=>/Todo o Brasil/.test(o.text));if(isCity&&s.parentElement)s.parentElement.style.display=(mode==='estado')?'':'none';});},400);})();

// 23:07 layout cirurgico: ferramentas na busca, menu 3 risquinhos, alinhamento
(()=>{const css=document.createElement('style');css.textContent='h1{font-size:clamp(26px,6vw,54px)!important;line-height:1.08!important;word-break:normal!important;overflow-wrap:break-word!important}body{overflow-x:hidden}button{white-space:normal}';document.head.appendChild(css);function norm(s){return (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');}function findBar(re){return Array.from(document.querySelectorAll('section,div')).filter(el=>re.test(norm(el.textContent).slice(0,80))&&el.querySelector('button')).sort((a,b)=>a.textContent.length-b.textContent.length)[0];}function moveTools(){const h=Array.from(document.querySelectorAll('h2')).find(x=>/Buscar ofertas reais/.test(x.textContent));if(!h)return;const anchor=h.closest('section')||h.parentElement;[/Alcance da procura/,/Procurar em somente um marketplace/,/Condicao do produto/,/IA entendeu/].forEach(re=>{const bar=findBar(re);if(bar&&anchor&&!anchor.contains(bar)){bar.style.margin='10px auto';anchor.parentElement.insertBefore(bar,anchor);}});}function menu(){if(document.getElementById('pvsr-menu-btn'))return;const btn=document.createElement('button');btn.id='pvsr-menu-btn';btn.textContent='\u2630';btn.setAttribute('aria-label','Menu');btn.style.cssText='position:fixed;top:12px;right:12px;z-index:99999;width:48px;height:48px;border-radius:14px;border:1px solid #d4af37;background:#0b1220;color:#f5d76e;font-size:24px';const panel=document.createElement('nav');panel.id='pvsr-menu-panel';panel.style.cssText='position:fixed;top:68px;right:12px;z-index:99999;width:min(300px,88vw);display:none;background:#0b1220;border:1px solid #d4af37;border-radius:16px;padding:14px;color:#fff;box-shadow:0 18px 50px rgba(0,0,0,.55)';panel.innerHTML='<strong style="color:#f5d76e">Menu</strong><div id="pvsr-menu-links" style="display:grid;gap:8px;margin:10px 0"></div><strong style="color:#f5d76e">Configuracao</strong><div style="display:grid;gap:8px;margin-top:10px"><button data-cfg="Brasil todo">Alcance: Brasil todo</button><button data-cfg="Todos">Marketplace: Todos</button><button data-cfg="Todas">Condicao: Todas</button></div>';panel.querySelectorAll('button').forEach(b=>{b.style.cssText='text-align:left;padding:10px 12px;border-radius:10px;border:1px solid #334155;background:#111827;color:#fff'});btn.onclick=()=>{panel.style.display=panel.style.display==='none'?'block':'none';const links=panel.querySelector('#pvsr-menu-links');links.innerHTML='';['Analisar','Precos por cidade','Dashboard','Historico','Extensao Chrome','Importar anuncio'].forEach(label=>{const b=document.createElement('button');b.textContent=label;b.style.cssText='text-align:left;padding:10px 12px;border-radius:10px;border:1px solid #334155;background:#111827;color:#fff';b.onclick=()=>{const orig=Array.from(document.querySelectorAll('button')).find(x=>norm(x.textContent).trim()===label&&x!==b);if(orig)orig.click();panel.style.display='none';};links.appendChild(b);});};panel.addEventListener('click',e=>{const c=e.target.closest('[data-cfg]');if(!c)return;const orig=Array.from(document.querySelectorAll('button')).find(x=>norm(x.textContent).trim()===c.dataset.cfg&&!panel.contains(x));if(orig)orig.click();});document.body.appendChild(btn);document.body.appendChild(panel);}setInterval(()=>{menu();moveTools();},700);setTimeout(()=>{menu();moveTools();},600);})();

// IA entendeu so numero (teto) nao aparece no topo
(()=>{setInterval(()=>{document.querySelectorAll('section,div').forEach(el=>{if(/^IA entendeu:\s*\d+\s/.test(el.textContent.trim())&&el.textContent.length<300)el.style.display='none';});},500);})();

// ferramentas na busca sem sobrepor: largura total da grade
(()=>{function norm(s){return (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');}setInterval(()=>{document.querySelectorAll('section,div').forEach(el=>{const t=norm(el.textContent).slice(0,60);if(/^(Alcance da procura|Procurar em somente um marketplace|Condicao do produto)/.test(t)&&el.querySelector('button')&&el.textContent.length<900){el.style.gridColumn='1 / -1';el.style.width='min(1100px,94vw)';el.style.maxWidth='94vw';el.style.margin='10px auto';el.style.position='relative';el.style.zIndex='1';}});},600);})();
