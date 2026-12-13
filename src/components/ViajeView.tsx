import React, { useEffect, useState } from 'react';
import {
  BedDouble,
  Calendar,
  Check,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Fuel,
  MapPin,
  Navigation,
  Upload,
  Utensils,
} from 'lucide-react';
import {
  ASSETS,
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
  resultLabel: string;
}

const STOP_TYPE_META: Record<
  WaypointCategory,
  {
    label: string;
    icon: React.FC<{ className?: string }>;
    accentText: string;
    iconBox: string;
  }
> = {
  hotel: {
    label: 'Hotel',
    icon: BedDouble,
    accentText: 'text-[#C4B5FD]',
    iconBox: 'bg-[#1F1733] border-[#A78BFA] text-[#C4B5FD]',
  },
  combustible: {
    label: 'Estación de servicio',
    icon: Fuel,
    accentText: 'text-[#38BDF8]',
    iconBox: 'bg-[#0C2538] border-[#38BDF8] text-[#38BDF8]',
  },
  comida: {
    label: 'Comida',
    icon: Utensils,
    accentText: 'text-[var(--rb-accent)]',
    iconBox: 'bg-[#291F09] border-[var(--rb-accent)] text-[var(--rb-accent)]',
  },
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
  const [heroImgError, setHeroImgError] = useState(false);

  const [tasks, setTasks] = useState<Record<ToolTaskKey, ToolTaskState>>({
    gpx: {
      status: 'idle',
      progress: 0,
      resultLabel: 'travesia_cordillera_py02.gpx · 176 km',
    },
    pdf: {
      status: 'idle',
      progress: 0,
      resultLabel: 'hoja_de_ruta_widows_sons_py.pdf · 2.4 MB',
    },
    offline: {
      status: 'idle',
      progress: 0,
      resultLabel: 'Mapa Paraguay PY02–PY08 guardado · 48 MB',
    },
  });

  // Progress animation ticker for any active simulated upload/download task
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
          const increment = key === 'offline' ? 9 : 16;
          const nextProg = Math.min(100, item.progress + increment);
          next[key] = {
            ...item,
            progress: nextProg,
            status: nextProg >= 100 ? 'done' : 'running',
          };
        });
        return next;
      });
    }, 180);

    return () => window.clearInterval(timer);
  }, [tasks]);

  const startSimulatedTask = (key: ToolTaskKey) => {
    setTasks((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        status: 'running',
        progress: 8,
      },
    }));
  };

  const currentUser = riders.find((r) => r.isCurrentUser) ?? riders[1];
  const completedCount = waypoints.filter((w) => w.completed).length;
  const checkedInCount = riders.filter((r) => r.checkedIn).length;
  const currentKm = Math.round(currentUser.routeProgress * ROUTE_INFO.totalKm);
  const progressPct = Math.round(currentUser.routeProgress * 100);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6 space-y-6">
      {/* 1. Nombre del viaje y fechas */}
      <section className="relative rounded-3xl overflow-hidden border-2 border-[var(--rb-border-strong)] bg-[#11161F]">
        <div className="relative h-56 sm:h-64 w-full">
          {!heroImgError ? (
            <img
              src={ASSETS.routeHero}
              alt="Ruta del viaje grupal en motocicleta"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#1C2534] via-[#12161E] to-[#08090B] flex items-center justify-center">
              <Compass className="w-16 h-16 text-[var(--rb-accent)] opacity-60" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#08090B] via-[#08090B]/70 to-black/25" />

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
            <p className="text-sm font-bold text-[var(--rb-accent)]">
              {ROUTE_INFO.chapter}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-none mt-1 text-balance">
              {ROUTE_INFO.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:text-base text-[var(--rb-text-secondary)] mt-2.5">
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                <Calendar className="w-4 h-4 text-[var(--rb-accent)]" />
                {ROUTE_INFO.dateLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {ROUTE_INFO.origin} → {ROUTE_INFO.destination}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular font-bold text-white">
                {currentKm} / {ROUTE_INFO.totalKm} km ({progressPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* Route Progress Bar */}
        <div className="h-2.5 w-full bg-[#1C222D]">
          <div
            className="h-full bg-[var(--rb-accent)] transition-all duration-300"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>
      </section>

      {/* Estado del pelotón + Confirmación */}
      <section
        aria-label="Estado y confirmación del viaje"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4"
      >
        <div className="lg:col-span-7 rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-white">
              Estado del pelotón
            </h2>
            <span className="text-xs sm:text-sm text-[var(--rb-text-muted)] font-mono-tabular">
              {ROUTE_INFO.radioChannel}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'en_ruta', label: 'En ruta' },
                { id: 'en_parada', label: 'En parada' },
                { id: 'reagrupando', label: 'Reagrupando' },
              ] as Array<{ id: RidePhase; label: string }>
            ).map((opt) => {
              const active = ridePhase === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeRidePhase(opt.id)}
                  className={`glove-btn rounded-2xl border-2 font-bold text-sm sm:text-base px-2 sm:px-4 whitespace-nowrap truncate ${
                    active
                      ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                      : 'bg-[var(--rb-surface-elevated)] text-white border-[var(--rb-border)] hover:border-[var(--rb-border-strong)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border)] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-white">
              Confirmación de posición
            </h2>
            <span className="font-mono-tabular text-sm font-bold text-[#4ADE80]">
              {checkedInCount}/{riders.length} confirmados
            </span>
          </div>

          <button
            type="button"
            onClick={onCheckInSelf}
            className="glove-btn w-full min-h-[68px] rounded-2xl bg-[var(--rb-accent)] text-black border-2 border-[#FFD566] font-extrabold text-lg px-5 flex items-center justify-center gap-2.5 hover:bg-[var(--rb-accent-hover)] whitespace-nowrap"
          >
            <Check className="w-7 h-7 stroke-[2.75] shrink-0" />
            Confirmar mi posición ({currentUser.lastCheckIn})
          </button>
        </div>
      </section>

      {/* 2. Lista de integrantes con rango y moto */}
      <section aria-label="Integrantes del viaje" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <h2 className="font-display text-3xl font-extrabold text-white">
            Integrantes del viaje
          </h2>
          <span className="text-sm font-mono-tabular text-[var(--rb-text-muted)]">
            {riders.length} motos · formación zigzag
          </span>
        </div>

        <div className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border)] overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0">
          {riders.map((rider) => {
            const isLowFuel = rider.fuelPercent <= 25;
            const offline = isRiderOffline(rider);
            const isCaptain = rider.role === 'Road Captain';
            const isTail = rider.role === 'Tail Gunner';
            return (
              <button
                key={rider.id}
                type="button"
                onClick={() => onFocusRiderOnMap(rider.id)}
                className="glove-btn w-full min-h-[84px] px-4 sm:px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[var(--rb-surface-elevated)] transition-colors border-b border-[var(--rb-border)] lg:odd:border-r"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl font-mono-tabular font-extrabold text-lg flex items-center justify-center shrink-0 border-2 ${
                      offline
                        ? 'bg-[#334155] text-[#CBD5E1] border-[#94A3B8] border-dashed'
                        : isCaptain
                        ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                        : isTail
                        ? 'bg-[#EF4444] text-white border-[#FCA5A5]'
                        : rider.isCurrentUser
                        ? 'bg-white text-black border-white'
                        : 'bg-[var(--rb-surface-elevated)] text-white border-[var(--rb-border-strong)]'
                    }`}
                  >
                    #{rider.position}
                  </div>

                  <div className="min-w-0">
                    <div className="text-lg font-bold text-white leading-tight truncate">
                      <span
                        className={
                          offline
                            ? 'text-[#94A3B8]'
                            : isCaptain
                            ? 'text-[var(--rb-accent)]'
                            : isTail
                            ? 'text-[#FF6B63]'
                            : 'text-white'
                        }
                      >
                        {rider.nickname}
                      </span>
                      {rider.isCurrentUser ? ' (Vos)' : ''} •{' '}
                      <span className="font-semibold text-[var(--rb-text-secondary)]">
                        {rider.role}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-white/90 truncate mt-0.5">
                      {rider.bike}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono-tabular mt-1">
                      {offline ? (
                        <span className="text-[#94A3B8] font-bold">
                          Sin señal · última posición hace{' '}
                          {rider.lastReportMinutesAgo} min
                        </span>
                      ) : (
                        <>
                          <span
                            className={
                              isLowFuel
                                ? 'text-[#38BDF8] font-bold'
                                : 'text-[var(--rb-text-muted)]'
                            }
                          >
                            {isLowFuel ? 'Nafta baja: ' : 'Nafta '}
                            {rider.fuelPercent}% (~{rider.rangeKm} km)
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-[var(--rb-text-muted)]"
                          >
                            ·
                          </span>
                          <span className="text-[var(--rb-text-muted)]">
                            {rider.fullName}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <ChevronRight className="w-6 h-6 text-[var(--rb-text-muted)] shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Paradas del viaje (hotel, estación de servicio, comida) con Waze & Google Maps */}
      <section aria-label="Paradas del viaje" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <h2 className="font-display text-3xl font-extrabold text-white">
            Paradas del viaje
          </h2>
          <span className="font-mono-tabular text-sm text-[var(--rb-text-muted)]">
            {completedCount} de {waypoints.length} completas · Hotel, nafta y comida
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {waypoints.map((wp) => {
            const meta = STOP_TYPE_META[wp.type];
            const Icon = meta.icon;
            const wazeUrl = `https://waze.com/ul?ll=${wp.lat},${wp.lng}&navigate=yes`;
            const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${wp.lat},${wp.lng}&travelmode=driving`;

            return (
              <article
                key={wp.id}
                className={`rounded-3xl bg-[var(--rb-surface)] border-2 p-5 flex flex-col justify-between gap-4 ${
                  wp.completed
                    ? 'border-[#22C55E]/70'
                    : 'border-[var(--rb-border-strong)]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border-2 ${
                          wp.completed
                            ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                            : meta.iconBox
                        }`}
                      >
                        {wp.completed ? (
                          <Check className="w-6 h-6 stroke-[2.75]" />
                        ) : (
                          <Icon className="w-6 h-6 stroke-[2.25]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-mono-tabular font-bold text-[var(--rb-text-muted)]">
                          <span className={meta.accentText}>{meta.label}</span> · Km{' '}
                          {wp.km} · ETA {wp.eta}
                        </p>
                        <h3 className="text-xl font-bold text-white leading-snug mt-0.5">
                          {wp.name}
                        </h3>
                        <p className="text-sm font-bold text-[var(--rb-text-secondary)] mt-1">
                          {wp.addedByLabel}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm sm:text-base text-[var(--rb-text-secondary)] leading-relaxed">
                    {wp.notes}
                  </p>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[var(--rb-border)]">
                  {/* Real Deep Links: Waze & Google Maps (64px glove buttons) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5">
                    <a
                      href={wazeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glove-btn rounded-2xl bg-[#0EA5E9] border-2 border-[#7DD3FC] text-black font-extrabold text-sm sm:text-base px-3.5 flex items-center justify-center gap-2 hover:bg-[#38BDF8] whitespace-nowrap"
                    >
                      <Navigation className="w-5 h-5 stroke-[2.5] shrink-0" />
                      <span>Navegar con Waze</span>
                      <ExternalLink className="w-4 h-4 shrink-0 opacity-75" />
                    </a>

                    <a
                      href={googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glove-btn rounded-2xl bg-[var(--rb-accent)] border-2 border-[#FFD566] text-black font-extrabold text-sm sm:text-base px-3.5 flex items-center justify-center gap-2 hover:bg-[var(--rb-accent-hover)] whitespace-nowrap"
                    >
                      <MapPin className="w-5 h-5 stroke-[2.5] shrink-0" />
                      <span>Navegar con Google Maps</span>
                      <ExternalLink className="w-4 h-4 shrink-0 opacity-75" />
                    </a>
                  </div>

                  {/* Secondary Stop Controls */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onFocusWaypointOnMap(wp.id)}
                      className="glove-btn rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border)] text-white font-bold text-sm sm:text-base px-3 flex items-center justify-center gap-2 hover:border-white whitespace-nowrap"
                    >
                      <MapPin className="w-5 h-5 text-[var(--rb-accent)] shrink-0" />
                      Ver en mapa
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleWaypointDone(wp.id)}
                      className={`glove-btn rounded-2xl border-2 font-bold text-sm sm:text-base px-3 flex items-center justify-center gap-2 whitespace-nowrap ${
                        wp.completed
                          ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                          : 'bg-[var(--rb-surface-elevated)] border-[var(--rb-border)] text-white hover:border-white'
                      }`}
                    >
                      <Check className="w-5 h-5 shrink-0" />
                      {wp.completed ? 'Alcanzada' : 'Marcar llegada'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Archivos de ruta y mapa offline (Subir GPX, Adjuntar PDF, Descargar mapa offline con barra de progreso) */}
      <section
        aria-label="Archivos del viaje y mapa offline"
        className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-5 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-3xl font-extrabold text-white">
            Archivos y mapa sin conexión
          </h2>
          <p className="text-sm sm:text-base text-[var(--rb-text-secondary)] mt-0.5">
            Prepará la ruta GPX, la documentación del viaje y el mapa offline
            antes de salir a ruta.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              {
                key: 'gpx' as ToolTaskKey,
                title: 'Subir GPX',
                runningLabel: 'Subiendo archivo GPX...',
                idleSub: 'Track de ruta para GPS y celular',
                icon: Upload,
              },
              {
                key: 'pdf' as ToolTaskKey,
                title: 'Adjuntar PDF',
                runningLabel: 'Adjuntando PDF...',
                idleSub: 'Reservas de hotel y hoja de ruta',
                icon: FileText,
              },
              {
                key: 'offline' as ToolTaskKey,
                title: 'Descargar mapa offline',
                runningLabel: 'Descargando mapa Paraguay...',
                idleSub: 'Corredor PY02–PY08 (48 MB)',
                icon: Download,
              },
            ]
          ).map((tool) => {
            const state = tasks[tool.key];
            const Icon = tool.icon;
            const isRunning = state.status === 'running';
            const isDone = state.status === 'done';

            return (
              <div
                key={tool.key}
                className="rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border)] p-4 flex flex-col justify-between gap-3.5"
              >
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => startSimulatedTask(tool.key)}
                  className={`glove-btn w-full min-h-[72px] rounded-2xl border-2 px-4 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 whitespace-nowrap ${
                    isDone
                      ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80] hover:bg-[#193824]'
                      : isRunning
                      ? 'bg-[#291F09] border-[var(--rb-accent)] text-[var(--rb-accent)] cursor-wait'
                      : 'bg-[#08090B] border-[var(--rb-border-strong)] text-white hover:border-[var(--rb-accent)]'
                  }`}
                >
                  {isDone ? (
                    <Check className="w-6 h-6 stroke-[2.75] shrink-0" />
                  ) : (
                    <Icon className="w-6 h-6 stroke-[2.5] shrink-0 text-[var(--rb-accent)]" />
                  )}
                  <span className="truncate">
                    {isRunning ? tool.runningLabel : tool.title}
                  </span>
                </button>

                {/* Progress Bar & Status Readout */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span
                      className={
                        isDone
                          ? 'font-bold text-[#4ADE80]'
                          : isRunning
                          ? 'font-bold text-[var(--rb-accent)]'
                          : 'text-[var(--rb-text-muted)]'
                      }
                    >
                      {isDone
                        ? 'Completado'
                        : isRunning
                        ? 'En progreso...'
                        : 'Listo para iniciar'}
                    </span>
                    <span className="font-bold text-white">
                      {state.progress}%
                    </span>
                  </div>

                  <div className="h-3 w-full rounded-full bg-[#08090B] overflow-hidden border border-[var(--rb-border)]">
                    <div
                      className={`h-full transition-all duration-150 ${
                        isDone ? 'bg-[#22C55E]' : 'bg-[var(--rb-accent)]'
                      }`}
                      style={{ width: `${state.progress}%` }}
                    />
                  </div>

                  <p className="text-xs text-[var(--rb-text-secondary)] truncate">
                    {isDone ? state.resultLabel : tool.idleSub}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
