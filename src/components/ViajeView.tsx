import React, { useEffect, useState } from 'react';
import {
  BedDouble,
  Calendar,
  Check,
  Download,
  FileText,
  Fuel,
  MapPin,
  Navigation,
  Upload,
  Users,
  Utensils,
} from 'lucide-react';
import {
  RidePhase,
  Rider,
  ROUTE_INFO,
  Waypoint,
  WaypointCategory,
  isRiderOffline,
} from '../data/roadbornData';

interface ViajeViewProps {
  riders: Rider[];
  waypoints: Waypoint[];
  ridePhase: RidePhase;
  onChangeRidePhase: (phase: RidePhase) => void;
  onCheckInSelf: () => void;
  onToggleWaypointDone: (waypointId: string) => void;
  onFocusWaypointOnMap: (waypointId: string) => void;
  onFocusRiderOnMap: (riderId: string) => void;
}

type ToolTaskKey = 'gpx' | 'pdf' | 'offline';

interface ToolTaskState {
  status: 'idle' | 'running' | 'done';
  progress: number;
}

const STOP_ICON: Record<WaypointCategory, React.FC<{ className?: string }>> = {
  hotel: BedDouble,
  combustible: Fuel,
  comida: Utensils,
};

export const ViajeView: React.FC<ViajeViewProps> = ({
  riders,
  waypoints,
  ridePhase,
  onChangeRidePhase,
  onCheckInSelf,
  onToggleWaypointDone,
  onFocusWaypointOnMap,
  onFocusRiderOnMap,
}) => {
  const [tasks, setTasks] = useState<Record<ToolTaskKey, ToolTaskState>>({
    gpx: { status: 'idle', progress: 0 },
    pdf: { status: 'idle', progress: 0 },
    offline: { status: 'idle', progress: 0 },
  });

  useEffect(() => {
    const hasRunning = (Object.values(tasks) as ToolTaskState[]).some(
      (t) => t.status === 'running'
    );
    if (!hasRunning) return;

    const timer = window.setInterval(() => {
      setTasks((prev) => {
        const next = { ...prev };
        (['gpx', 'pdf', 'offline'] as ToolTaskKey[]).forEach((key) => {
          const item = prev[key];
          if (item.status !== 'running') return;
          const step = key === 'offline' ? 9 : 16;
          const p = Math.min(100, item.progress + step);
          next[key] = {
            progress: p,
            status: p >= 100 ? 'done' : 'running',
          };
        });
        return next;
      });
    }, 180);

    return () => window.clearInterval(timer);
  }, [tasks]);

  const startTask = (key: ToolTaskKey) => {
    setTasks((prev) => ({
      ...prev,
      [key]: { status: 'running', progress: 10 },
    }));
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
      {/* Trip Title & Dates */}
      <section className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-5 space-y-4">
        <div>
          <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-white leading-none">
            {ROUTE_INFO.name}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-base font-bold text-[var(--rb-accent)] mt-2">
            <span className="inline-flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              {ROUTE_INFO.dateLabel}
            </span>
            <span aria-hidden="true" className="text-[var(--rb-text-muted)]">
              ·
            </span>
            <span className="font-mono-tabular text-white">
              {ROUTE_INFO.totalKm} km
            </span>
          </div>
        </div>

        {/* 3-Word Max Ride Phase + Check-in */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'en_ruta', label: 'En ruta' },
              { id: 'en_parada', label: 'En parada' },
              { id: 'reagrupando', label: 'Reagrupar' },
            ] as Array<{ id: RidePhase; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeRidePhase(opt.id)}
              className={`glove-btn rounded-2xl border-2 font-extrabold text-base px-2 whitespace-nowrap ${
                ridePhase === opt.id
                  ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                  : 'bg-[var(--rb-surface-elevated)] text-white border-[var(--rb-border-strong)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onCheckInSelf}
          className="glove-btn w-full rounded-2xl bg-[#132A1B] border-2 border-[#22C55E] text-[#4ADE80] font-extrabold text-lg flex items-center justify-center gap-2.5"
        >
          <Check className="w-6 h-6 stroke-[3]" />
          Confirmar posición
        </button>
      </section>

      {/* Integrantes con rango y moto */}
      <section className="space-y-3">
        <div className="flex items-center gap-2.5 px-1">
          <Users className="w-6 h-6 text-[var(--rb-accent)]" />
          <h2 className="font-display text-3xl font-extrabold text-white">
            Integrantes ({riders.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {riders.map((rider) => {
            const offline = isRiderOffline(rider);
            const isCaptain = rider.role === 'Road Captain';
            const isTail = rider.role === 'Tail Gunner';
            return (
              <button
                key={rider.id}
                type="button"
                onClick={() => onFocusRiderOnMap(rider.id)}
                className="glove-btn rounded-2xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-4 flex items-center gap-3.5 text-left hover:border-[var(--rb-accent)]"
              >
                <span
                  className={`w-11 h-11 rounded-full shrink-0 border-2 flex items-center justify-center font-mono-tabular font-extrabold text-base ${
                    offline
                      ? 'bg-[#64748B] border-[#CBD5E1] text-[#0F172A]'
                      : isCaptain
                      ? 'bg-[#FFB800] border-white text-black'
                      : isTail
                      ? 'bg-[#EF4444] border-white text-white'
                      : 'bg-white border-white text-black'
                  }`}
                >
                  {rider.position}
                </span>
                <div className="min-w-0">
                  <div className="font-display text-2xl font-extrabold text-white leading-none truncate">
                    {rider.nickname} ·{' '}
                    <span
                      className={
                        offline
                          ? 'text-[#94A3B8]'
                          : isCaptain
                          ? 'text-[var(--rb-accent)]'
                          : isTail
                          ? 'text-[#FF6B63]'
                          : 'text-[var(--rb-text-secondary)]'
                      }
                    >
                      {rider.role}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[var(--rb-text-secondary)] truncate mt-1">
                    {rider.bike}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Paradas (Hotel, Estación, Comida) + Waze & Google Maps Deep Links */}
      <section className="space-y-3">
        <div className="flex items-center gap-2.5 px-1">
          <MapPin className="w-6 h-6 text-[var(--rb-accent)]" />
          <h2 className="font-display text-3xl font-extrabold text-white">
            Paradas
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {waypoints.map((wp) => {
            const Icon = STOP_ICON[wp.type];
            const wazeUrl = `https://waze.com/ul?ll=${wp.lat},${wp.lng}&navigate=yes`;
            const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${wp.lat},${wp.lng}&travelmode=driving`;

            return (
              <article
                key={wp.id}
                className={`rounded-3xl bg-[var(--rb-surface)] border-2 p-4 sm:p-5 space-y-3.5 ${
                  wp.completed
                    ? 'border-[#22C55E]'
                    : 'border-[var(--rb-border-strong)]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border-strong)] text-[var(--rb-accent)] flex items-center justify-center shrink-0">
                    <Icon className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl font-extrabold text-white leading-tight">
                      {wp.name}
                    </h3>
                    <p className="text-sm font-bold text-[var(--rb-text-secondary)] mt-0.5">
                      {wp.addedByLabel}
                    </p>
                  </div>
                </div>

                {/* Deep Links: Waze & Google Maps */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={wazeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glove-btn rounded-2xl bg-[#0EA5E9] border-2 border-[#7DD3FC] text-black font-extrabold text-base px-3 flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Navigation className="w-5 h-5 stroke-[2.75] shrink-0" />
                    Navegar con Waze
                  </a>

                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glove-btn rounded-2xl bg-[var(--rb-accent)] border-2 border-[#FFD566] text-black font-extrabold text-base px-3 flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <MapPin className="w-5 h-5 stroke-[2.75] shrink-0" />
                    Google Maps
                  </a>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onFocusWaypointOnMap(wp.id)}
                    className="glove-btn rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border)] text-white font-bold text-base flex items-center justify-center gap-2"
                  >
                    <MapPin className="w-5 h-5 text-[var(--rb-accent)]" />
                    Mapa
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWaypointDone(wp.id)}
                    className={`glove-btn rounded-2xl border-2 font-bold text-base flex items-center justify-center gap-2 ${
                      wp.completed
                        ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                        : 'bg-[var(--rb-surface-elevated)] border-[var(--rb-border)] text-white'
                    }`}
                  >
                    <Check className="w-5 h-5" />
                    {wp.completed ? 'Lista' : 'Llegué'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Archivos & Mapa Offline con barra de progreso */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(
          [
            { key: 'gpx' as ToolTaskKey, label: 'Subir GPX', icon: Upload },
            { key: 'pdf' as ToolTaskKey, label: 'Adjuntar PDF', icon: FileText },
            {
              key: 'offline' as ToolTaskKey,
              label: 'Descargar mapa offline',
              icon: Download,
            },
          ]
        ).map((tool) => {
          const st = tasks[tool.key];
          const Icon = tool.icon;
          return (
            <div
              key={tool.key}
              className="rounded-2xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-4 space-y-3"
            >
              <button
                type="button"
                disabled={st.status === 'running'}
                onClick={() => startTask(tool.key)}
                className={`glove-btn w-full rounded-2xl border-2 px-3 font-extrabold text-base flex items-center justify-center gap-2 ${
                  st.status === 'done'
                    ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                    : 'bg-[#08090B] border-[var(--rb-border-strong)] text-white hover:border-[var(--rb-accent)]'
                }`}
              >
                {st.status === 'done' ? (
                  <Check className="w-6 h-6 stroke-[3] shrink-0" />
                ) : (
                  <Icon className="w-6 h-6 text-[var(--rb-accent)] shrink-0" />
                )}
                <span className="truncate">{tool.label}</span>
              </button>

              <div className="space-y-1.5">
                <div className="flex justify-between font-mono-tabular text-xs font-extrabold text-white">
                  <span>
                    {st.status === 'done'
                      ? 'Listo'
                      : st.status === 'running'
                      ? 'Cargando...'
                      : '0%'}
                  </span>
                  <span>{st.progress}%</span>
                </div>
                <div className="h-3 w-full rounded-full bg-[#08090B] overflow-hidden border border-[var(--rb-border)]">
                  <div
                    className={`h-full transition-all duration-150 ${
                      st.status === 'done'
                        ? 'bg-[#22C55E]'
                        : 'bg-[var(--rb-accent)]'
                    }`}
                    style={{ width: `${st.progress}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
