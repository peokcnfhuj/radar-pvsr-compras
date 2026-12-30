import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  OctagonX,
  X,
} from "lucide-react";
import {
  AI_PIPELINE_STAGES,
  computeAiProgressStage,
  type AiJobBannerState,
} from "../utils/aiClient";

export interface RadarScanBannerProgress {
  active: boolean;
  query: string;
  currentPage: number;
  totalPages: number;
  stageLabel: string;
  elapsedSec: number;
}

interface AiWorkingBannerProps {
  job: AiJobBannerState;
  scanProgress?: RadarScanBannerProgress | null;
  onCancel: () => void;
  onCancelScan?: () => void;
  onDismiss: () => void;
}

export const AiWorkingBanner: React.FC<AiWorkingBannerProps> = ({
  job,
  scanProgress = null,
  onCancel,
  onCancelScan,
  onDismiss,
}) => {
  const isScanOnly = job.status === "idle" && Boolean(scanProgress?.active);
  if (job.status === "idle" && !isScanOnly) return null;

  if (isScanOnly && scanProgress) {
    const pct = Math.min(
      95,
      Math.max(12, Math.round((scanProgress.currentPage / Math.max(1, scanProgress.totalPages)) * 100)),
    );
    const formattedScanTime = `${scanProgress.elapsedSec.toFixed(1)}s`;
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="ai-working-banner"
        className="sticky top-[62px] z-30 border-b border-[#10E88A]/45 bg-[#061314]/96 shadow-[0_8px_32px_rgba(0,0,0,0.65)] backdrop-blur-md md:top-[57px]"
      >
        <div className="mx-auto max-w-[1320px] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10E88A] opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-[#10E88A]" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono text-xs font-bold tracking-wider text-[#10E88A]">
                    IA TRABALHANDO
                  </span>
                  <span className="text-xs font-medium text-white truncate">
                    Varrendo “{scanProgress.query}” · página {scanProgress.currentPage} de{" "}
                    {scanProgress.totalPages}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#F3C969]">
                    <Clock className="h-3 w-3" />
                    {formattedScanTime}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">{scanProgress.stageLabel}</p>
              </div>
            </div>
            {onCancelScan && (
              <button
                type="button"
                onClick={onCancelScan}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/50 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/25 whitespace-nowrap shrink-0"
              >
                <OctagonX className="h-3.5 w-3.5" />
                Cancelar
              </button>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#10E88A] to-[#F3C969] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  const progress = computeAiProgressStage(job.elapsedSec, AI_PIPELINE_STAGES);
  const formattedTime = `${job.elapsedSec.toFixed(1)}s`;

  if (job.status === "working") {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="ai-working-banner"
        className="sticky top-[62px] z-30 border-b border-[#10E88A]/45 bg-[#061314]/96 shadow-[0_8px_32px_rgba(0,0,0,0.65)] backdrop-blur-md md:top-[57px]"
      >
        <div className="mx-auto max-w-[1320px] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10E88A] opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-[#10E88A]" />
              </span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono text-xs font-bold tracking-wider text-[#10E88A]">
                    IA TRABALHANDO
                  </span>
                  <span className="text-xs font-medium text-white truncate">
                    {job.taskLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#F3C969]">
                    <Clock className="h-3 w-3" />
                    {formattedTime}
                  </span>
                  {progress.slowNotice && (
                    <span className="rounded bg-[#D4AF37]/20 px-1.5 py-0.5 text-[11px] font-semibold text-[#F3C969]">
                      {progress.slowNotice}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/50 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/25 whitespace-nowrap shrink-0"
            >
              <OctagonX className="h-3.5 w-3.5" />
              Cancelar
            </button>
          </div>

          {/* Progress Bar */}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#10E88A] to-[#F3C969] transition-all duration-300"
              style={{ width: `${progress.progressPct}%` }}
            />
          </div>

          {/* Live 5-Stage Pipeline */}
          <ol className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
            {AI_PIPELINE_STAGES.map((stage, idx) => {
              const isCurrent = idx === progress.stageIndex;
              const isPast = idx < progress.stageIndex;
              return (
                <li
                  key={stage}
                  className={`inline-flex items-center gap-1 ${
                    isCurrent
                      ? "font-semibold text-[#10E88A]"
                      : isPast
                        ? "text-[#CBD5E1]"
                        : "text-[#64748B]"
                  }`}
                >
                  <span aria-hidden="true">{isPast ? "✓" : isCurrent ? "●" : "○"}</span>
                  <span>{stage}</span>
                  {idx < AI_PIPELINE_STAGES.length - 1 && (
                    <span aria-hidden="true" className="ml-1 text-[#475569]">
                      →
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    );
  }

  if (job.status === "done") {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="ai-working-banner"
        className="sticky top-[62px] z-30 border-b border-[#10E88A]/40 bg-[#061813]/96 backdrop-blur-md md:top-[57px]"
      >
        <div className="mx-auto flex max-w-[1320px] items-start justify-between gap-2 px-4 py-2.5 text-xs sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[#10E88A]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <strong className="font-mono">IA TERMINOU em {formattedTime}</strong>
            <span className="text-[#CBD5E1]">· {job.taskLabel}</span>
            {job.providerLabel && (
              <span className="inline-flex items-center gap-1 text-[#94A3B8]">
                <Cpu className="h-3 w-3" />
                {job.providerLabel}
                {job.fromCache ? " (cache 10 min)" : ""}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar aviso da IA"
            className="rounded-md p-1 text-[#94A3B8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (job.status === "cancelled") {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="ai-working-banner"
        className="sticky top-[62px] z-30 border-b border-[#D4AF37]/40 bg-[#15120A]/96 backdrop-blur-md md:top-[57px]"
      >
        <div className="mx-auto flex max-w-[1320px] items-start justify-between gap-2 px-4 py-2.5 text-xs sm:px-6">
          <div className="flex min-w-0 items-start gap-2 text-[#F3C969]">
            <OctagonX className="h-4 w-4 shrink-0" />
            <span>
              <strong>IA cancelada em {formattedTime}</strong> — os links e resultados já encontrados foram mantidos.
            </span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar aviso de cancelamento"
            className="rounded-md p-1 text-[#94A3B8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Error state (never wipes lists or results!)
  return (
    <div
      role="alert"
      data-testid="ai-working-banner"
      className="sticky top-[62px] z-30 border-b border-red-500/45 bg-[#1B0C0E]/96 backdrop-blur-md md:top-[57px]"
    >
      <div className="mx-auto flex max-w-[1320px] items-start justify-between gap-3 px-4 py-2.5 text-xs sm:px-6">
        <div className="flex items-start gap-2 text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <div>
            <strong className="text-red-300">
              Erro na IA ({formattedTime}) — sua lista e seus links foram mantidos:
            </strong>{" "}
            <span>{job.detailMessage || "Não foi possível completar a chamada de IA."}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar erro da IA"
          className="rounded-md p-1 text-[#94A3B8] hover:text-white shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
