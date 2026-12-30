// Radar de compras e revendas PVSR — Service Worker (Manifest V3)
// Abre o painel lateral ao clicar no ícone e garante injeção sob demanda do leitor de página.

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {
        // Ignora silenciosamente se o navegador não suportar setPanelBehavior
      });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== "PVSR_ENSURE_CONTENT_SCRIPT") {
    return false;
  }

  const tabId = Number(message.tabId);
  if (!Number.isInteger(tabId) || tabId <= 0) {
    sendResponse({ ok: false, error: "Aba ativa inválida." });
    return false;
  }

  chrome.scripting
    .executeScript({
      target: { tabId },
      files: ["content.js"],
    })
    .then(() => sendResponse({ ok: true }))
    .catch((err) =>
      sendResponse({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível ler esta aba. Abra um marketplace compatível.",
      })
    );

  return true;
});
