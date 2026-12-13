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
} from 'lucide-react';
import {
  AlertCategory,
  OneTapAlertCategory,
  OwnSignalState,
  PackAlert,
} from '../data/roadbornData';

type AlertFilter = 'todas' | 'audios' | 'pendientes';

interface AlertasViewProps {
  alerts: PackAlert[];
  totalRiders: number;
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
    btnClass: string;
  }
> = {
  accidente: {
    label: 'Accidente',
    icon: ShieldAlert,
    accentText: 'text-[#FF5A52]',
    btnClass: 'bg-[#DC2626] text-white border-[#FCA5A5]',
  },
  mecanico: {
    label: 'Mecánico',
    icon: Wrench,
    accentText: 'text-[#FB923C]',
    btnClass: 'bg-[#151922] text-white border-[#F97316]',
  },
  nafta: {
    label: 'Nafta',
    icon: Fuel,
    accentText: 'text-[#38BDF8]',
    btnClass: 'bg-[#151922] text-white border-[#38BDF8]',
  },
  parada: {
    label: 'Parada',
    icon: Coffee,
    accentText: 'text-[#C4B5FD]',
    btnClass: 'bg-[#151922] text-white border-[#A78BFA]',
  },
  control: {
    label: 'Control',
    icon: ShieldCheck,
    accentText: 'text-[var(--rb-accent)]',
    btnClass: 'bg-[#151922] text-white border-[#FFB800]',
  },
  mal_asfalto: {
    label: 'Bache',
    icon: Construction,
    accentText: 'text-[#FDE047]',
    btnClass: 'bg-[#151922] text-white border-[#FACC15]',
  },
  audio: {
    label: 'Audio',
    icon: Mic,
    accentText: 'text-[#4ADE80]',
    btnClass: 'bg-[#151922] text-white border-[#22C55E]',
  },
};

const QUICK_LIST: OneTapAlertCategory[] = [
  'mecanico',
  'nafta',
  'parada',
  'control',
  'mal_asfalto',
  'accidente',
];

export const AlertasView: React.FC<AlertasViewProps> = ({
  alerts,
  totalRiders,
  ownSignal,
  onSendOneTapAlert,
  onAcknowledgeAlert,
  onFocusAlertOnMap,
  onRetryPendingAlert,
}) => {
  const [filter, setFilter] = useState<AlertFilter>('todas');
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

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
    () => alerts.filter((a) => a.pendingSend).length,
    [alerts]
  );

  const filtered = useMemo(() => {
    if (filter === 'audios') return alerts.filter((a) => a.category === 'audio');
    if (filter === 'pendientes') return alerts.filter((a) => a.pendingSend);
    return alerts;
  }, [alerts, filter]);

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
      {/* 6 Bold Icon-First Quick Buttons (<= 3 words each) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {QUICK_LIST.map((cat) => {
          const vis = CATEGORY_VISUALS[cat];
          const Icon = vis.icon;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSendOneTapAlert(cat)}
              className={`glove-btn min-h-[72px] rounded-2xl border-2 px-4 font-display text-2xl font-extrabold flex items-center gap-3 ${vis.btnClass}`}
            >
              <Icon className="w-7 h-7 stroke-[2.5] shrink-0" />
              <span>{vis.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'todas', label: `Todas (${alerts.length})` },
            { id: 'audios', label: `Audios (${audioCount})` },
            { id: 'pendientes', label: `Cola (${pendingCount})` },
          ] as Array<{ id: AlertFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`glove-btn rounded-2xl border-2 font-extrabold text-base px-2 whitespace-nowrap ${
              filter === tab.id
                ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                : 'bg-[var(--rb-surface)] text-white border-[var(--rb-border-strong)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Alert & Audio Feed */}
      <div className="space-y-3">
        {filtered.map((alert) => {
          const vis = CATEGORY_VISUALS[alert.category];
          const Icon = vis.icon;
          const isAudio = alert.category === 'audio';
          const isPlaying = playingAudioId === alert.id;
          const acked = alert.acknowledgedBy.includes('Halcón');

          return (
            <article
              key={alert.id}
              className={`rounded-3xl bg-[var(--rb-surface)] border-2 p-4 sm:p-5 space-y-3.5 ${
                alert.pendingSend
                  ? 'border-[#F97316] border-dashed'
                  : alert.category === 'accidente'
                  ? 'border-[#EF4444]'
                  : isAudio
                  ? 'border-[#22C55E]'
                  : 'border-[var(--rb-border-strong)]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-14 h-14 rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border-strong)] flex items-center justify-center shrink-0 ${vis.accentText}`}
                >
                  <Icon className="w-8 h-8 stroke-[2.5]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-3xl font-extrabold text-white leading-none truncate">
                    {vis.label} · Km {alert.km}
                  </div>
                  <div className="text-sm sm:text-base font-bold text-[var(--rb-text-secondary)] mt-1 truncate">
                    {alert.senderNickname} • {alert.senderRank} •{' '}
                    <span className="font-mono-tabular">{alert.sentTime}</span>
                  </div>
                </div>
              </div>

              {alert.pendingSend && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#2A180D] border border-[#F97316] px-4 py-3">
                  <span className="flex items-center gap-2 font-extrabold text-base text-[#FDBA74]">
                    <WifiOff className="w-5 h-5 shrink-0" />
                    Pendiente de envío
                  </span>
                  {ownSignal !== 'sin_senal' && (
                    <button
                      type="button"
                      onClick={() => onRetryPendingAlert(alert.id)}
                      className="glove-btn min-h-[52px] rounded-xl bg-[var(--rb-accent)] text-black font-extrabold text-sm px-4 flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-4 h-4 stroke-[2.5]" />
                      Enviar
                    </button>
                  )}
                </div>
              )}

              {isAudio && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setPlayingAudioId(isPlaying ? null : alert.id)
                    }
                    className={`glove-btn flex-1 rounded-2xl border-2 px-5 font-extrabold text-lg flex items-center justify-between gap-3 ${
                      isPlaying
                        ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                        : 'bg-[#08090B] border-[var(--rb-border-strong)] text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {isPlaying ? (
                        <Volume2 className="w-6 h-6" />
                      ) : (
                        <Play className="w-6 h-6 fill-current" />
                      )}
                      {isPlaying ? 'Sonando...' : 'Escuchar'}
                    </span>
                    <span className="font-mono-tabular">
                      0:{String(alert.audioDurationSec ?? 3).padStart(2, '0')}
                    </span>
                  </button>

                  <div className="font-mono-tabular text-base font-extrabold text-[#4ADE80] px-2 whitespace-nowrap">
                    {alert.pendingSend ? (
                      <span className="inline-flex items-center gap-1.5 text-[#FDBA74]">
                        <Clock className="w-5 h-5" />
                        Pendiente
                      </span>
                    ) : (
                      `Escuchado por ${alert.listenedByCount ?? 1}`
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onAcknowledgeAlert(alert.id)}
                  className={`glove-btn rounded-2xl border-2 font-extrabold text-base px-4 flex items-center justify-center gap-2 ${
                    acked
                      ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                      : 'bg-[var(--rb-accent)] border-[#FFD566] text-black'
                  }`}
                >
                  <Check className="w-6 h-6 stroke-[2.75]" />
                  {acked
                    ? `${alert.acknowledgedBy.length}/${totalRiders}`
                    : 'OK'}
                </button>

                <button
                  type="button"
                  onClick={() => onFocusAlertOnMap(alert.id)}
                  className="glove-btn rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border-strong)] text-white font-extrabold text-base px-4 flex items-center justify-center gap-2"
                >
                  <MapPin className="w-5 h-5 text-[var(--rb-accent)]" />
                  Mapa
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
