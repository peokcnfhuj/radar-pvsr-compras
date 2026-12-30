import React, { useState } from "react";
import { ClipboardPaste, ImagePlus, Link2, Loader2, PlusCircle, X } from "lucide-react";
import type {
  CategoryId,
  ListingCondition,
  MarketplaceId,
  RadarListing,
} from "../types/radar";
import {
  ALL_MARKETPLACES,
  detectMarketplaceFromUrl,
  parsePastedAdText,
  upgradeMercadoLivrePhotoUrl,
} from "../utils/radarEngine";
import { tryImportPublicAdUrl } from "../utils/liveMarketClient";

interface QuickImportRealAdProps {
  defaultCity: string;
  defaultCategory: CategoryId;
  onImportRealListing: (listing: RadarListing) => void;
}

export const QuickImportRealAd: React.FC<QuickImportRealAdProps> = ({
  defaultCity,
  defaultCategory,
  onImportRealListing,
}) => {
  const [adUrl, setAdUrl] = useState("");
  const [adText, setAdText] = useState("");
  const [adPrice, setAdPrice] = useState("");
  const [photoUrlInput, setPhotoUrlInput] = useState("");
  const [photoPreviewFailed, setPhotoPreviewFailed] = useState(false);
  const [condition, setCondition] = useState<ListingCondition | "">("");
  const [marketplace, setMarketplace] = useState<MarketplaceId>("OLX");
  const [urlReading, setUrlReading] = useState(false);
  const [urlFeedback, setUrlFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function handleUrlChange(val: string) {
    setAdUrl(val);
    const detected = detectMarketplaceFromUrl(val);
    if (detected) {
      setMarketplace(detected);
    }
  }

  async function handleReadLink() {
    if (!adUrl.trim() || !/^https?:\/\//i.test(adUrl.trim())) {
      setUrlFeedback("Cole um link completo começando com https:// para ler título, preço e foto (og:image).");
      return;
    }
    setUrlReading(true);
    setUrlFeedback(null);
    setFormError(null);
    try {
      const res = await tryImportPublicAdUrl(adUrl.trim());
      if (res.readable && res.data) {
        if (res.data.title) {
          setAdText((prev) =>
            prev.trim()
              ? prev
              : `${res.data!.title}\n${res.data!.description || ""}`.trim(),
          );
        }
        if (res.data.price > 0) {
          setAdPrice(String(Math.round(res.data.price)));
        }
        if (res.data.photoUrl) {
          setPhotoUrlInput(res.data.photoUrl);
          setPhotoPreviewFailed(false);
        }
        if (res.data.condition) {
          setCondition(res.data.condition);
        }
        setUrlFeedback(
          res.data.photoUrl
            ? "Foto principal (og:image) e dados públicos lidos com sucesso. Revise e clique em Adicionar ao Radar."
            : "Metadados lidos, mas a plataforma não expôs a foto pública. Você pode colar a URL da foto abaixo.",
        );
      } else {
        setUrlFeedback(
          res.reason ||
            "A plataforma bloqueou leitura automática. Cole o texto, o preço e a URL da foto do anúncio abaixo.",
        );
      }
    } finally {
      setUrlReading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!adText.trim() && !adUrl.trim()) {
      setFormError("Cole o texto do anúncio ou o link original para colocar no Radar Real.");
      return;
    }

    const manualPriceNum = Number(adPrice.replace(/[^\d]/g, "")) || 0;
    const parsed = parsePastedAdText({
      rawText: adText,
      rawUrl: adUrl,
      fallbackCity: defaultCity,
      fallbackCategory: defaultCategory,
      fallbackMarketplace: marketplace,
      manualPrice: manualPriceNum,
    });

    if (parsed.price <= 0) {
      setFormError(
        "Não achei o preço no texto colado. Preencha o campo Preço (R$) — nunca inventamos preço.",
      );
      return;
    }

    const cleanPhotoUrl = upgradeMercadoLivrePhotoUrl(photoUrlInput);

    const listing: RadarListing = {
      id: `real-user-${Date.now()}`,
      title: parsed.title,
      category: defaultCategory,
      marketplace: parsed.marketplace,
      city: parsed.city,
      distanceKm: 5,
      price: parsed.price,
      condition: condition || undefined,
      description: parsed.description,
      photoUrl: cleanPhotoUrl,
      originalUrl: parsed.originalUrl,
      sellerAccountAgeDays: 180,
      sellerCompletedSales: 2,
      isExample: false,
      sourceLabel: `Anúncio real importado · ${parsed.marketplace}`,
      radarAngleDeg: Math.floor(Math.random() * 330) + 15,
      radarRadiusPct: 32 + Math.floor(Math.random() * 44),
      postedLabel: "Importado agora",
    };

    onImportRealListing(listing);
    setAdUrl("");
    setAdText("");
    setAdPrice("");
    setPhotoUrlInput("");
    setPhotoPreviewFailed(false);
    setCondition("");
    setUrlFeedback(null);
  }

  const validPreviewPhoto =
    photoUrlInput.trim() && /^https?:\/\//i.test(photoUrlInput.trim()) && !photoPreviewFailed
      ? photoUrlInput.trim()
      : null;

  return (
    <section
      id="importar-anuncio-real"
      aria-label="Importar anúncio real copiado de marketplace"
      className="rounded-2xl border border-[#10E88A]/30 bg-[#080F17] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardPaste className="h-4 w-4 text-[#10E88A]" />
          <h3 className="font-display text-base font-semibold text-white">
            Importar anúncio real no Radar (com foto, preço e link)
          </h3>
        </div>
        <span className="text-xs text-[#94A3B8]">
          Lê og:image do link ou aceita a URL direta da foto — entra ordenado pelo menor preço
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-3.5 space-y-3">
        {/* Row 1: Original Ad URL + Ler link + Marketplace + Price */}
        <div className="grid gap-2.5 md:grid-cols-12">
          <div className="flex gap-2 md:col-span-6">
            <label className="sr-only" htmlFor="quick-import-url">
              Link original do anúncio
            </label>
            <input
              id="quick-import-url"
              type="url"
              value={adUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="Cole o link do anúncio (OLX, Mercado Livre, Facebook, Shopee, AliExpress)..."
              className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
            />
            <button
              type="button"
              disabled={urlReading}
              onClick={handleReadLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0F1724] px-3 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#10E88A]/60 hover:text-[#10E88A] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {urlReading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              Ler link
            </button>
          </div>

          <label className="md:col-span-2">
            <span className="sr-only">Marketplace</span>
            <select
              aria-label="Marketplace do anúncio importado"
              value={marketplace}
              onChange={(e) => setMarketplace(e.target.value as MarketplaceId)}
              className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-2.5 py-2 text-xs text-white focus:border-[#10E88A] focus:outline-none"
            >
              {ALL_MARKETPLACES.map((mp) => (
                <option key={mp} value={mp}>
                  {mp}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-2">
            <span className="sr-only">Condição divulgada</span>
            <select
              aria-label="Condição divulgada do produto"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition | "")}
              className="w-full rounded-lg border border-white/12 bg-[#0D1420] px-2.5 py-2 text-xs text-white focus:border-[#10E88A] focus:outline-none"
            >
              <option value="">Condição (auto)</option>
              <option value="Novo">Novo</option>
              <option value="Seminovo">Seminovo</option>
              <option value="Usado">Usado</option>
              <option value="Recondicionado">Recondicionado</option>
            </select>
          </label>

          <label className="md:col-span-2">
            <span className="sr-only">Preço em reais</span>
            <input
              type="number"
              min={0}
              value={adPrice}
              onChange={(e) => setAdPrice(e.target.value)}
              placeholder="Preço R$ *"
              className="w-full rounded-lg border border-[#D4AF37]/40 bg-[#0D1420] px-3 py-2 font-mono text-xs font-semibold tabular-nums text-[#F3C969] placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
            />
          </label>
        </div>

        {/* Row 2: Direct Photo URL (auto-filled by og:image or manually pasted) + Instant Preview */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex min-w-0 flex-1 items-center">
            <ImagePlus className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#10E88A]" />
            <label className="sr-only" htmlFor="quick-import-photo-url">
              URL da foto real do anúncio (opcional)
            </label>
            <input
              id="quick-import-photo-url"
              type="url"
              value={photoUrlInput}
              onChange={(e) => {
                setPhotoUrlInput(e.target.value);
                setPhotoPreviewFailed(false);
              }}
              placeholder="URL da foto real do anúncio (preenche sozinho via og:image ou cole aqui o endereço da imagem)..."
              className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#0D1420] py-2 pl-9 pr-8 text-xs text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
            />
            {photoUrlInput && (
              <button
                type="button"
                aria-label="Limpar URL da foto"
                onClick={() => {
                  setPhotoUrlInput("");
                  setPhotoPreviewFailed(false);
                }}
                className="absolute right-2.5 text-[#94A3B8] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {validPreviewPhoto && (
            <div className="flex items-center gap-2 rounded-lg border border-[#10E88A]/35 bg-[#0A131E] px-2 py-1 text-[11px] text-[#10E88A] shrink-0">
              <img
                src={validPreviewPhoto}
                alt="Prévia da foto real do anúncio"
                referrerPolicy="no-referrer"
                onError={() => setPhotoPreviewFailed(true)}
                className="h-8 w-10 rounded object-cover"
              />
              <span>Foto real pronta</span>
            </div>
          )}
        </div>

        {/* Row 3: Ad text + Submit */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <label className="sr-only" htmlFor="quick-import-text">
            Texto copiado do anúncio real
          </label>
          <textarea
            id="quick-import-text"
            rows={2}
            value={adText}
            onChange={(e) => setAdText(e.target.value)}
            placeholder="Cole aqui o título, preço e descrição copiados da aba do marketplace (ex.: iPhone 13 128GB azul usado R$ 1.850, bateria 88%, entrego em mãos em São Paulo - SP)..."
            className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#0D1420] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#10E88A] focus:outline-none"
          />

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#10E88A] px-4 py-2.5 text-xs font-semibold text-[#04110B] transition-colors hover:bg-[#34F5A0] sm:self-end whitespace-nowrap shrink-0"
          >
            <PlusCircle className="h-4 w-4" />
            Adicionar ao Radar Real
          </button>
        </div>

        {urlFeedback && (
          <p role="status" className="text-xs text-[#F3C969]">
            {urlFeedback}
          </p>
        )}
        {formError && (
          <p role="alert" className="text-xs font-medium text-red-400">
            {formError}
          </p>
        )}
      </form>
    </section>
  );
};
