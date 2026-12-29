import React, { useEffect, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  MessageSquare,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { RadarBriefing } from "../types/radar";

interface RadarAssistantBarProps {
  briefing: RadarBriefing;
  isScanning: boolean;
}

export const RadarAssistantBar: React.FC<RadarAssistantBarProps> = ({
  briefing,
  isScanning,
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  useEffect(() => {
    setSpeechSupported(
      typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        typeof SpeechSynthesisUtterance !== "undefined",
    );
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Stop previous narration if briefing text changes
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window && isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [briefing.speechText]);

  function handleToggleVoice() {
    if (!speechSupported) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(briefing.speechText);
    utterance.lang = "pt-BR";
    utterance.rate = 1.04;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <section
      aria-label="Assistente Radar de compras e revendas PVSR em português"
      aria-live="polite"
      className="rounded-2xl border border-[#10E88A]/28 bg-[#081018] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span
            aria-hidden="true"
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
              isScanning
                ? "border-[#10E88A] bg-[#10E88A]/18 text-[#10E88A]"
                : "border-[#D4AF37]/45 bg-[#12161E] text-[#F3C969]"
            }`}
          >
            <MessageSquare className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#10E88A]">
              Fala do Radar de compras e revendas PVSR · Leitura direta
            </p>
            <h3 className="mt-0.5 font-display text-base font-semibold leading-snug text-white">
              {briefing.headline}
            </h3>
          </div>
        </div>

        {speechSupported && (
          <button
            type="button"
            onClick={handleToggleVoice}
            aria-pressed={isSpeaking}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isSpeaking
                ? "border-[#10E88A] bg-[#10E88A]/18 text-[#10E88A]"
                : "border-white/12 bg-[#0D1420] text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-[#F3C969]"
            }`}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-3.5 w-3.5" />
                Parar voz
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                Ouvir resumo
              </>
            )}
          </button>
        )}
      </div>

      <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">
        {briefing.statusLine}
      </p>

      {(briefing.bestPick || briefing.avoidPick) && (
        <div className="mt-3 space-y-2 border-t border-white/8 pt-3 text-xs leading-relaxed">
          {briefing.bestPick && (
            <p className="flex items-start gap-2 text-[#10E88A]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{briefing.bestPick}</span>
            </p>
          )}
          {briefing.avoidPick && (
            <p className="flex items-start gap-2 text-red-300">
              <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{briefing.avoidPick}</span>
            </p>
          )}
        </div>
      )}

      <p className="mt-2.5 border-t border-white/8 pt-2.5 text-xs text-[#94A3B8]">
        <strong className="text-[#F3C969]">Próximo passo:</strong> {briefing.nextStep}
      </p>
    </section>
  );
};
