import React from "react";
import {
  CheckCircle2,
  Chrome,
  Download,
  ExternalLink,
  Lock,
  PanelRightOpen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export function ExtensionSection() {
  return (
    <section
      id="extensao-chrome"
      aria-label="Extensão Chrome — Radar de compras e revendas PVSR"
      className="rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#07111C] via-[#091322] to-[#071915] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl space-y-2.5">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#10E88A]/35 bg-[#10E88A]/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#10E88A]">
            <Chrome className="h-3.5 w-3.5" />
            Extensão Oficial Chrome · Painel Lateral (Side Panel)
          </div>
          <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
            Extensão Chrome — Radar de compras e revendas PVSR
          </h2>
          <p className="text-sm leading-relaxed text-[#CBD5E1]">
            Quando Facebook Marketplace, OLX, Shopee ou Mercado Livre exigem login no servidor, a
            extensão abre como <strong className="text-white">painel lateral no seu Chrome</strong>{" "}
            enquanto você navega já logado na sua conta — lê os anúncios visíveis na tela (foto,
            título, preço, cidade e link), aplica a mesma análise de menor preço,{" "}
            <strong className="text-[#F3C969]">Melhor condição para você</strong>, FIPE/referência,
            alerta de golpe, lucro de revenda e IA.
          </p>

          <div className="grid gap-2 pt-1 sm:grid-cols-3">
            <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#05080F]/75 p-3">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#10E88A]" />
              <p className="text-xs text-[#CBD5E1]">
                <strong className="block text-white">Nunca pede senha</strong>
                Usa apenas o que já carregou na aba aberta.
              </p>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#05080F]/75 p-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F3C969]" />
              <p className="text-xs text-[#CBD5E1]">
                <strong className="block text-white">Não lê mensagens</strong>
                Ignora chats, Messenger e campos de login.
              </p>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#05080F]/75 p-3">
              <PanelRightOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#10E88A]" />
              <p className="text-xs text-[#CBD5E1]">
                <strong className="block text-white">Compra assistida</strong>
                Nunca compra sozinha; apenas abre o link original.
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 rounded-xl border border-[#D4AF37]/35 bg-[#05080F]/90 p-4 lg:w-80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F3C969]">
              Pacote Manifest V3 pronto
            </span>
            <span className="rounded bg-[#10E88A]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#10E88A]">
              v1.0.0 · ZIP
            </span>
          </div>

          <a
            href="/downloads/radar-pvsr-chrome-extension.zip"
            download="radar-pvsr-chrome-extension.zip"
            data-testid="download-extension-zip"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10E88A] px-4 py-3 text-sm font-bold text-[#04110B] shadow-[0_0_24px_rgba(16,232,138,0.22)] transition-colors hover:bg-[#34F5A0]"
          >
            <Download className="h-4 w-4" />
            Baixar Extensão Chrome (.ZIP)
          </a>

          <p className="text-[11px] leading-relaxed text-[#94A3B8]">
            Funciona direto no Chrome via Modo do desenvolvedor (sem custo) e já vem estruturada
            para envio futuro à Chrome Web Store.
          </p>
        </div>
      </div>

      {/* Passo a passo de instalação */}
      <div className="mt-5 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            step: "1",
            title: "Baixe e descompacte",
            desc: "Clique em Baixar Extensão Chrome (.ZIP) e extraia o conteúdo em uma pasta no seu PC.",
          },
          {
            step: "2",
            title: "Abra chrome://extensions",
            desc: "No Google Chrome, digite chrome://extensions na barra de endereços e ative o Modo do desenvolvedor.",
          },
          {
            step: "3",
            title: "Carregar sem compactação",
            desc: "Clique em Carregar sem compactação (Load unpacked) e escolha a pasta extraída com o manifest.json.",
          },
          {
            step: "4",
            title: "Varra qualquer marketplace",
            desc: "Abra Facebook Marketplace, OLX, Shopee, Mercado Livre ou AliExpress e clique no ícone PVSR para abrir o painel lateral.",
          },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-xl border border-white/10 bg-[#05080F]/70 p-3.5"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D4AF37]/60 bg-[#D4AF37]/15 font-mono text-xs font-bold text-[#F3C969]">
                {item.step}
              </span>
              <h3 className="text-xs font-bold text-white">{item.title}</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#A8B3C4]">{item.desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#05080F]/60 px-3.5 py-2.5 text-[11px] text-[#94A3B8]">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#F3C969]" />
          Inclui na extensão: varredura da tela + rolagem controlada, Mais barato, Melhor condição,
          alerta de golpe, lucro estimado, Comparar 2 anúncios, Busca livre IA e Ideias IA.
        </span>
        <span className="inline-flex items-center gap-1 text-[#10E88A]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Pasta fonte em <code className="font-mono text-white">/extension</code>
          <ExternalLink className="h-3 w-3 opacity-60" />
        </span>
      </div>
    </section>
  );
}
