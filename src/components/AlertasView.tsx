import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Coffee,
  Construction,
  Fuel,
  MapPin,
  Mic,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {
  AlertCategory,
  ONE_TAP_ALERT_CONFIG,
  OneTapAlertCategory,
  OwnSignalState,
  PackAlert,
} from '../data/roadbornData';

type AlertFilter = 'todas' | 'audios' | 'pendientes';

interface AlertasViewProps {
  alerts: PackAlert[];
  totalRiders: number;
  currentKm: number;
  ownSignal: OwnSignalState;
  onSendOneTapAlert: (category: OneTapAlertCategory) => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onFocusAlertOnMap: (alertId: string) => void;
  onRetryPendingAlert: (alertId: string) => void;
}

const CATEGORY_VISUALS: Record<
  AlertCategory,
  {
    label: string;
    icon: React.FC<{ className?: string }>;
    accentText: string;
    buttonStyle: string;
  }
> = {
  accidente: {
    label: 'Accidente',
    icon: ShieldAlert,
    accentText: 'text-[#FF5A52]',
    buttonStyle: 'bg-[#DC2626] text-white border-[#FCA5A5] hover:bg-[#EF4444]',
  },
  mecanico: {
    label: 'Mecánico',
    icon: Wrench,
    accentText: 'text-[#FB923C]',
    buttonStyle:
      'bg-[var(--rb-surface-elevated)] text-white border-[#F97316] hover:bg-[#222936]',
  },
  nafta: {
    label: 'Nafta',
    icon: Fuel,
    accentText: 'text-[#38BDF8]',
    buttonStyle:
      'bg-[var(--rb-surface-elevated)] text-white border-[#38BDF8] hover:bg-[#222936]',
  },
  parada: {
    label: 'Pipí/Parada',
    icon: Coffee,
    accentText: 'text-[#C4B5FD]',
    buttonStyle:
      'bg-[var(--rb-surface-elevated)] text-white border-[#A78BFA] hover:bg-[#222936]',
  },
  control: {
    label: 'Control',
    icon: ShieldCheck,
    accentText: 'text-[var(--rb-accent)]',
    buttonStyle:
      'bg-[var(--rb-surface-elevated)] text-white border-[#FFB800] hover:bg-[#222936]',
  },
  mal_asfalto: {
    label: 'Mal asfalto',
    icon: Construction,
    accentText: 'text-[#FDE047]',
    buttonStyle:
      'bg-[var(--rb-surface-elevated)] text-white border-[#FACC15] hover:bg-[#222936]',
  },
  audio: {
    label: 'Audio walkie-talkie',
    icon: Mic,
    accentText: 'text-[#4ADE80]',
    buttonStyle:
      'bg-[var(--rb-surface-elevated)] text-white border-[#22C55E]',
  },
};

const QUICK_CATEGORIES: OneTapAlertCategory[] = [
  'accidente',
  'mecanico',
  'nafta',
  'parada',
  'control',
  'mal_asfalto',
];

export const AlertasView: React.FC<AlertasViewProps> = ({
  alerts,
  totalRiders,
  currentKm,
  ownSignal,
  onSendOneTapAlert,
  onAcknowledgeAlert,
  onFocusAlertOnMap,
  onRetryPendingAlert,
}) => {
  const [filter, setFilter] = useState<AlertFilter>('todas');
  const [pendingCountdown, setPendingCountdown] = useState<{
    category: OneTapAlertCategory;
    remainingMs: number;
  } | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

  // 3-second cancellable confirmation countdown
  useEffect(() => {
    if (!pendingCountdown) return;
    if (pendingCountdown.remainingMs <= 0) {
      const cat = pendingCountdown.category;
      setPendingCountdown(null);
      onSendOneTapAlert(cat);
      return;
    }
    const timer = window.setTimeout(() => {
      setPendingCountdown((prev) =>
        prev
          ? { ...prev, remainingMs: Math.max(0, prev.remainingMs - 50) }
          : null
      );
    }, 50);
    return () => window.clearTimeout(timer);
  }, [pendingCountdown, onSendOneTapAlert]);

  // Simulated audio playback timeout
  useEffect(() => {
    if (!playingAudioId) return;
    const target = alerts.find((a) => a.id === playingAudioId);
    const ms = Math.max(1500, (target?.audioDurationSec ?? 3) * 1000);
    const timer = window.setTimeout(() => setPlayingAudioId(null), ms);
    return () => window.clearTimeout(timer);
  }, [playingAudioId, alerts]);

  const audioCount = useMemo(
    () => alerts.filter((a) => a.category === 'audio').length,
    [alerts]
  );

  const pendingCount = useMemo(
    () =>
      alerts.filter(
        (a) => a.pendingSend || !a.acknowledgedBy.includes('Halcón')
      ).length,
    [alerts]
  );

  const filteredAlerts = useMemo(() => {
    if (filter === 'audios') {
      return alerts.filter((a) => a.category === 'audio');
    }
    if (filter === 'pendientes') {
      return alerts.filter(
        (a) => a.pendingSend || !a.acknowledgedBy.includes('Halcón')
      );
    }
    return alerts;
  }, [alerts, filter]);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6 space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-white leading-none">
            Alertas y audios
          </h1>
          <p className="text-base text-[var(--rb-text-secondary)] mt-1.5">
            Envío de un toque con cancelación de 3 segundos en Km{' '}
            <span className="font-mono-tabular font-bold text-white">
              {currentKm}
            </span>
            .
          </p>
        </div>
        <p className="text-sm font-mono-tabular text-[var(--rb-text-muted)]">
          {ownSignal === 'sin_senal'
            ? 'Sin señal · Los envíos quedan en cola'
            : `${alerts.length} registros · ${audioCount} audios`}
        </p>
      </div>

      {/* Main Split: Left = 6 One-Tap Glove Buttons, Right = Live Alerts & Voice Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Envío rápido de un toque"
          className="lg:col-span-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            {QUICK_CATEGORIES.map((cat) => {
              const vis = CATEGORY_VISUALS[cat];
              const Icon = vis.icon;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setPendingCountdown({ category: cat, remainingMs: 3000 })
                  }
                  className={`glove-btn min-h-[84px] rounded-2xl border-2 px-4 py-3 flex items-center gap-3 text-left ${vis.buttonStyle}`}
                >
                  <Icon className="w-7 h-7 shrink-0 stroke-[2.5]" />
                  <span className="font-display text-2xl font-extrabold leading-tight">
                    {vis.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 3-Second Cancellable Confirmation Panel */}
          {pendingCountdown && (
            <div
              role="alertdialog"
              aria-live="assertive"
              className={`rounded-3xl bg-[var(--rb-surface)] border-2 p-5 space-y-4 ${
                pendingCountdown.category === 'accidente'
                  ? 'border-[#EF4444]'
                  : 'border-[var(--rb-accent)]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-mono-tabular font-bold text-[var(--rb-accent)]">
                    Enviando en{' '}
                    {Math.max(1, Math.ceil(pendingCountdown.remainingMs / 1000))}{' '}
                    s...
                  </p>
                  <h2 className="font-display text-3xl font-extrabold text-white">
                    {ONE_TAP_ALERT_CONFIG[pendingCountdown.category].label}
                  </h2>
                </div>
                <span
                  className={`w-14 h-14 rounded-2xl font-mono-tabular text-2xl font-extrabold flex items-center justify-center shrink-0 ${
                    pendingCountdown.category === 'accidente'
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[var(--rb-accent)] text-black'
                  }`}
                >
                  {Math.max(1, Math.ceil(pendingCountdown.remainingMs / 1000))}
                </span>
              </div>

              <div className="h-3 w-full rounded-full bg-[#08090B] overflow-hidden border border-[var(--rb-border-strong)]">
                <div
                  className={`h-full transition-all duration-75 ${
                    pendingCountdown.category === 'accidente'
                      ? 'bg-[#EF4444]'
                      : 'bg-[var(--rb-accent)]'
                  }`}
                  style={{
                    width: `${Math.max(
                      0,
                      (pendingCountdown.remainingMs / 3000) * 100
                    )}%`,
                  }}
                />
              </div>

              {ownSignal === 'sin_senal' && (
                <p className="text-sm font-bold text-[#FDBA74]">
                  Sin señal: se guardará como &ldquo;Pendiente de envío&rdquo;.
                </p>
              )}

              <button
                type="button"
                onClick={() => setPendingCountdown(null)}
                className="glove-btn w-full min-h-[68px] rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-white text-white font-extrabold text-lg flex items-center justify-center gap-2"
              >
                <X className="w-6 h-6 stroke-[2.75]" />
                Cancelar envío
              </button>
            </div>
          )}
        </section>

        {/* Active Alerts & Audio Feed */}
        <section
          aria-label="Feed de alertas y audios"
          className="lg:col-span-7 space-y-4"
        >
          {/* Functional Filter Bar (64px glove buttons) */}
          <div className="grid grid-cols-3 gap-2.5" role="tablist">
            {(
              [
                { id: 'todas', label: `Todas (${alerts.length})` },
                { id: 'audios', label: `Audios (${audioCount})` },
                { id: 'pendientes', label: `Pendientes (${pendingCount})` },
              ] as Array<{ id: AlertFilter; label: string }>
            ).map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.id)}
                  className={`glove-btn rounded-2xl border-2 font-bold text-sm sm:text-base px-2 sm:px-4 whitespace-nowrap truncate ${
                    active
                      ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                      : 'bg-[var(--rb-surface)] text-white border-[var(--rb-border)] hover:border-[var(--rb-border-strong)]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {filteredAlerts.length === 0 ? (
            <div className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border)] p-8 text-center space-y-2">
              <Check className="w-10 h-10 text-[#4ADE80] mx-auto" />
              <h2 className="font-display text-2xl font-bold text-white">
                Sin elementos en esta vista
              </h2>
              <p className="text-base text-[var(--rb-text-secondary)]">
                Todas las alertas y audios están al día.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredAlerts.map((alert) => {
                const vis = CATEGORY_VISUALS[alert.category];
                const Icon = vis.icon;
                const acknowledged = alert.acknowledgedBy.includes('Halcón');
                const isAudio = alert.category === 'audio';
                const isPlaying = playingAudioId === alert.id;

                return (
                  <article
                    key={alert.id}
                    className={`rounded-3xl bg-[var(--rb-surface)] border-2 p-5 space-y-4 ${
                      alert.pendingSend
                        ? 'border-[#F97316] border-dashed'
                        : alert.category === 'accidente'
                        ? 'border-[#EF4444]'
                        : isAudio
                        ? 'border-[#22C55E]/70'
                        : !acknowledged
                        ? 'border-[var(--rb-accent)]'
                        : 'border-[var(--rb-border)]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-12 h-12 rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border-strong)] flex items-center justify-center shrink-0 ${vis.accentText}`}
                      >
                        <Icon className="w-7 h-7 stroke-[2.5]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        {/* Exact requested signature: "Road Name • Rango • hora" */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                          <span className="font-extrabold text-white">
                            {alert.senderNickname} • {alert.senderRank} •{' '}
                            <span className="font-mono-tabular">
                              {alert.sentTime}
                            </span>
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-[var(--rb-text-muted)]"
                          >
                            ·
                          </span>
                          <span className={`font-bold ${vis.accentText}`}>
                            {vis.label}
                          </span>
                        </div>

                        <h3 className="text-xl font-bold text-white leading-snug mt-1">
                          {alert.title}
                        </h3>
                        <p className="text-base text-[var(--rb-text-secondary)] mt-1 leading-relaxed">
                          {alert.detail}
                        </p>
                      </div>
                    </div>

                    {/* Offline "Pendiente de envío" banner */}
                    {alert.pendingSend && (
                      <div className="rounded-2xl bg-[#2A180D] border border-[#F97316] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-sm font-extrabold text-[#FDBA74]">
                          <WifiOff className="w-5 h-5 shrink-0" />
                          <span>Pendiente de envío</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-normal text-[#FED7AA]">
                            Se enviará al recuperar señal
                          </span>
                        </div>
                        {ownSignal !== 'sin_senal' && (
                          <button
                            type="button"
                            onClick={() => onRetryPendingAlert(alert.id)}
                            className="glove-btn rounded-xl bg-[var(--rb-accent)] text-black font-extrabold text-sm px-4 flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                          >
                            <RefreshCw className="w-4 h-4 stroke-[2.5]" />
                            Enviar ahora
                          </button>
                        )}
                      </div>
                    )}

                    {/* Walkie-Talkie Audio Player + "Escuchado por X" */}
                    {isAudio && (
                      <div className="rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border-strong)] p-3.5 space-y-3">
                        <button
                          type="button"
                          onClick={() =>
                            setPlayingAudioId(isPlaying ? null : alert.id)
                          }
                          className={`glove-btn w-full min-h-[64px] rounded-xl border-2 px-4 flex items-center justify-between gap-4 ${
                            isPlaying
                              ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                              : 'bg-[#08090B] border-[var(--rb-border-strong)] text-white hover:border-[#22C55E]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {isPlaying ? (
                              <Volume2 className="w-6 h-6 shrink-0" />
                            ) : (
                              <Play className="w-6 h-6 fill-current shrink-0" />
                            )}
                            <span className="font-bold text-base">
                              {isPlaying
                                ? 'Reproduciendo audio...'
                                : 'Reproducir audio'}
                            </span>
                          </div>
                          <span className="font-mono-tabular text-base font-extrabold">
                            0:
                            {String(alert.audioDurationSec ?? 3).padStart(
                              2,
                              '0'
                            )}
                          </span>
                        </button>

                        <div className="flex items-center justify-between text-sm font-mono-tabular px-1">
                          <span className="font-bold text-[#4ADE80]">
                            {alert.pendingSend
                              ? 'Pendiente de envío'
                              : `Escuchado por ${alert.listenedByCount ?? 1}`}
                          </span>
                          <span className="text-[var(--rb-text-muted)]">
                            Km {alert.km}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Footer telemetry for non-audio alerts */}
                    {!isAudio && (
                      <div className="flex items-center justify-between text-sm font-mono-tabular text-[var(--rb-text-muted)] border-t border-[var(--rb-border)] pt-3">
                        <span>
                          Km {alert.km} · Confirmaron{' '}
                          {alert.acknowledgedBy.length} de {totalRiders}
                        </span>
                        <span>
                          {alert.pendingSend ? (
                            <span className="inline-flex items-center gap-1 font-bold text-[#FDBA74]">
                              <Clock className="w-4 h-4" />
                              Pendiente de envío
                            </span>
                          ) : acknowledged ? (
                            'Confirmada por vos'
                          ) : (
                            'Pendiente de lectura'
                          )}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className={`glove-btn rounded-2xl border-2 font-extrabold text-base px-4 flex items-center justify-center gap-2 whitespace-nowrap ${
                          acknowledged
                            ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                            : 'bg-[var(--rb-accent)] border-[#FFD566] text-black hover:bg-[var(--rb-accent-hover)]'
                        }`}
                      >
                        <Check className="w-6 h-6 stroke-[2.75] shrink-0" />
                        {acknowledged ? 'Confirmado' : 'Entendido'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onFocusAlertOnMap(alert.id)}
                        className="glove-btn rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border-strong)] text-white font-bold text-base px-4 flex items-center justify-center gap-2 hover:border-white whitespace-nowrap"
                      >
                        <MapPin className="w-5 h-5 text-[var(--rb-accent)] shrink-0" />
                        Ver en mapa
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
