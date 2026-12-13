import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Map as MapIcon,
  Phone,
  Route,
  Sun,
  UserSquare2,
  X,
} from 'lucide-react';
import {
  ASSETS,
  INITIAL_ALERTS,
  INITIAL_PROFILE,
  INITIAL_RIDERS,
  INITIAL_WAYPOINTS,
  ONE_TAP_ALERT_CONFIG,
  OneTapAlertCategory,
  OwnSignalState,
  PackAlert,
  RidePhase,
  Rider,
  RiderProfile,
  ROUTE_INFO,
  TabId,
  Waypoint,
  formatCurrentTimeHHMM,
  getLatLngAtProgress,
  isRiderOffline,
} from './data/roadbornData';
import { MapaView, MapSelection } from './components/MapaView';
import { ViajeView } from './components/ViajeView';
import { AlertasView } from './components/AlertasView';
import { FichaView } from './components/FichaView';
import { FallDetectionModal } from './components/FallDetectionModal';

const PROFILE_STORAGE_KEY = 'roadborn_rider_profile_py_v3';

function loadSavedProfile(): RiderProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return INITIAL_PROFILE;
    const parsed = JSON.parse(raw) as Partial<RiderProfile>;
    return {
      ...INITIAL_PROFILE,
      ...parsed,
      emergencyContacts:
        Array.isArray(parsed.emergencyContacts) &&
        parsed.emergencyContacts.length === 3
          ? parsed.emergencyContacts
          : INITIAL_PROFILE.emergencyContacts,
    };
  } catch {
    return INITIAL_PROFILE;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('mapa');
  const [riders, setRiders] = useState<Rider[]>(INITIAL_RIDERS);
  const [waypoints, setWaypoints] = useState<Waypoint[]>(INITIAL_WAYPOINTS);
  const [alerts, setAlerts] = useState<PackAlert[]>(INITIAL_ALERTS);
  const [profile, setProfile] = useState<RiderProfile>(loadSavedProfile);
  const [ridePhase, setRidePhase] = useState<RidePhase>('en_ruta');
  const [ownSignal, setOwnSignal] = useState<OwnSignalState>('fuerte');
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [extremeSunlight, setExtremeSunlight] = useState<boolean>(false);
  const [soundAlerts, setSoundAlerts] = useState<boolean>(true);
  const [mapSelection, setMapSelection] = useState<MapSelection>(null);
  const [fallModalOpen, setFallModalOpen] = useState<boolean>(false);
  const [emblemError, setEmblemError] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeCall, setActiveCall] = useState<{
    name: string;
    phone: string;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-sunlight',
      extremeSunlight ? 'extreme' : 'standard'
    );
  }, [extremeSunlight]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage errors in restricted frames
    }
  }, [profile]);

  // Gentle live pack movement simulation along Ruta PY02-PY08 (offline riders stay at last known position)
  useEffect(() => {
    if (!isSimulating || ridePhase === 'en_parada') return;
    const interval = window.setInterval(() => {
      setRiders((prev) =>
        prev.map((rider, index) => {
          if (isRiderOffline(rider)) {
            return rider;
          }
          const step = ridePhase === 'reagrupando' ? 0.0007 : 0.0014;
          let nextProgress = rider.routeProgress + step;
          if (nextProgress > 0.94) {
            nextProgress = 0.25 + (prev.length - index) * 0.025;
          }
          const baseSpeed = ridePhase === 'reagrupando' ? 72 : 92;
          const jitter = ((index * 7 + Math.round(nextProgress * 1000)) % 5) - 2;
          return {
            ...rider,
            routeProgress: nextProgress,
            speedKmh: Math.max(58, baseSpeed + jitter),
          };
        })
      );
    }, 1800);
    return () => window.clearInterval(interval);
  }, [isSimulating, ridePhase]);

  const currentUser = useMemo(
    () => riders.find((r) => r.isCurrentUser) ?? riders[1],
    [riders]
  );

  const connectedRidersCount = useMemo(
    () => riders.filter((r) => !isRiderOffline(r)).length,
    [riders]
  );

  const currentKm = Math.round(currentUser.routeProgress * ROUTE_INFO.totalKm);
  const currentCoords = useMemo(
    () => getLatLngAtProgress(currentUser.routeProgress),
    [currentUser.routeProgress]
  );

  const unacknowledgedAlertsCount = useMemo(
    () =>
      alerts.filter(
        (a) => a.pendingSend || !a.acknowledgedBy.includes('Halcón')
      ).length,
    [alerts]
  );

  const simulateAudioListeners = useCallback(
    (alertId: string, maxListeners: number) => {
      const targetMax = Math.max(1, maxListeners);
      [1600, 3400, 5600].forEach((delay, stepIdx) => {
        window.setTimeout(() => {
          setAlerts((prev) =>
            prev.map((a) => {
              if (a.id !== alertId || a.pendingSend) return a;
              const nextCount = Math.min(
                targetMax,
                Math.max(a.listenedByCount ?? 1, stepIdx * 2 + 2)
              );
              return { ...a, listenedByCount: nextCount };
            })
          );
        }, delay);
      });
    },
    []
  );

  const handleSendOneTapAlert = useCallback(
    (category: OneTapAlertCategory) => {
      const cfg = ONE_TAP_ALERT_CONFIG[category];
      const sentTime = formatCurrentTimeHHMM();
      const isOffline = ownSignal === 'sin_senal';
      const newAlert: PackAlert = {
        id: `al-${Date.now()}`,
        category,
        title: cfg.defaultTitle,
        detail: cfg.defaultDetail,
        senderNickname: profile.nickname,
        senderRank: profile.role,
        sentTime,
        km: currentKm,
        routeProgress: currentUser.routeProgress,
        acknowledgedBy: [profile.nickname],
        pendingSend: isOffline,
      };
      setAlerts((prev) => [newAlert, ...prev]);
      setMapSelection({ type: 'alert', id: newAlert.id });
      showToast(
        isOffline
          ? `Sin señal: "${cfg.label}" quedó Pendiente de envío (${profile.nickname} • ${profile.role} • ${sentTime})`
          : `Alerta "${cfg.label}" enviada · ${profile.nickname} • ${profile.role} • ${sentTime}`
      );
    },
    [
      ownSignal,
      profile.nickname,
      profile.role,
      currentKm,
      currentUser.routeProgress,
      showToast,
    ]
  );

  const handleSendAudio = useCallback(
    (durationSec: number) => {
      const sentTime = formatCurrentTimeHHMM();
      const isOffline = ownSignal === 'sin_senal';
      const id = `al-audio-${Date.now()}`;
      const newAudio: PackAlert = {
        id,
        category: 'audio',
        title: `Audio walkie-talkie (0:${String(durationSec).padStart(2, '0')})`,
        detail: `Mensaje de voz grupal enviado desde el Km ${currentKm}.`,
        senderNickname: profile.nickname,
        senderRank: profile.role,
        sentTime,
        km: currentKm,
        routeProgress: currentUser.routeProgress,
        acknowledgedBy: [profile.nickname],
        pendingSend: isOffline,
        audioDurationSec: durationSec,
        listenedByCount: isOffline ? 0 : 1,
      };
      setAlerts((prev) => [newAudio, ...prev]);

      if (isOffline) {
        showToast(
          `Sin señal: audio (0:${String(durationSec).padStart(
            2,
            '0'
          )}) guardado como Pendiente de envío`
        );
      } else {
        showToast(
          `Audio enviado al grupo (0:${String(durationSec).padStart(
            2,
            '0'
          )}) · Escuchado por 1`
        );
        simulateAudioListeners(id, connectedRidersCount);
      }
    },
    [
      ownSignal,
      currentKm,
      profile.nickname,
      profile.role,
      currentUser.routeProgress,
      connectedRidersCount,
      showToast,
      simulateAudioListeners,
    ]
  );

  const handleRetryPendingAlert = useCallback(
    (alertId: string) => {
      if (ownSignal === 'sin_senal') {
        showToast('Todavía sin señal: tocá "Señal propia" en Mapa para reconectar');
        return;
      }
      const sentTime = formatCurrentTimeHHMM();
      const target = alerts.find((a) => a.id === alertId);
      setAlerts((prev) =>
        prev.map((a) =>
          a.id === alertId
            ? {
                ...a,
                pendingSend: false,
                sentTime,
                listenedByCount: a.category === 'audio' ? 1 : a.listenedByCount,
              }
            : a
        )
      );
      if (target?.category === 'audio') {
        simulateAudioListeners(alertId, connectedRidersCount);
      }
      showToast('Envío completado al recuperar señal');
    },
    [
      ownSignal,
      alerts,
      connectedRidersCount,
      showToast,
      simulateAudioListeners,
    ]
  );

  const handleDispatchFallCrashAlert = useCallback(
    (reason: 'timeout' | 'not_false_alarm') => {
      const sentTime = formatCurrentTimeHHMM();
      const isOffline = ownSignal === 'sin_senal';
      const coordLabel = `${currentCoords[0].toFixed(4)}, ${currentCoords[1].toFixed(4)}`;
      const newAlert: PackAlert = {
        id: `al-fall-${Date.now()}`,
        category: 'accidente',
        title:
          reason === 'timeout'
            ? 'Caída detectada · Alerta automática enviada'
            : 'Caída confirmada · Asistencia inmediata',
        detail: `Ubicación enviada al grupo: Km ${currentKm} (${ROUTE_INFO.highway} · GPS ${coordLabel}). Ficha médica visible en pantalla.`,
        senderNickname: profile.nickname,
        senderRank: profile.role,
        sentTime,
        km: currentKm,
        routeProgress: currentUser.routeProgress,
        acknowledgedBy: [profile.nickname],
        pendingSend: isOffline,
      };
      setAlerts((prev) => [newAlert, ...prev]);
      setMapSelection({ type: 'alert', id: newAlert.id });
    },
    [
      ownSignal,
      currentCoords,
      currentKm,
      profile.nickname,
      profile.role,
      currentUser.routeProgress,
    ]
  );

  const handleFalseAlarmConfirmed = useCallback(() => {
    showToast('Falsa alarma registrada · No se envió alerta al grupo');
  }, [showToast]);

  const handleAcknowledgeAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => {
        if (a.id !== alertId) return a;
        const already = a.acknowledgedBy.includes('Halcón');
        return {
          ...a,
          acknowledgedBy: already
            ? a.acknowledgedBy.filter((n) => n !== 'Halcón')
            : [...a.acknowledgedBy, 'Halcón'],
        };
      })
    );
  };

  const handleTriggerRegroup = () => {
    setRidePhase('reagrupando');
    showToast('Señal de reagrupe enviada a los 8 integrantes del pelotón');
  };

  const handleChangeRidePhase = (phase: RidePhase) => {
    setRidePhase(phase);
    const label =
      phase === 'en_ruta'
        ? 'Pelotón en ruta'
        : phase === 'en_parada'
        ? 'Pelotón en parada'
        : 'Reagrupando formación';
    showToast(`Estado actualizado: ${label}`);
  };

  const handleCheckInSelf = () => {
    const timeStr = formatCurrentTimeHHMM();
    setRiders((prev) =>
      prev.map((r) =>
        r.isCurrentUser ? { ...r, checkedIn: true, lastCheckIn: timeStr } : r
      )
    );
    showToast(`Posición confirmada en Km ${currentKm} (${timeStr})`);
  };

  const handleToggleWaypointDone = (waypointId: string) => {
    setWaypoints((prev) =>
      prev.map((w) =>
        w.id === waypointId ? { ...w, completed: !w.completed } : w
      )
    );
  };

  const handleUpdateProfile = (next: RiderProfile) => {
    setProfile(next);
    setRiders((prev) =>
      prev.map((r) =>
        r.isCurrentUser
          ? {
              ...r,
              fullName: next.fullName,
              nickname: next.nickname,
              bike: next.bikeModel,
              plate: next.plate,
              bloodType: next.bloodType,
              iceName: next.emergencyContacts[0].name,
              icePhone: next.emergencyContacts[0].phone,
            }
          : r
      )
    );
    showToast('Ficha personal y código QR guardados');
  };

  const handleAdjustFuel = (delta: number) => {
    setProfile((prev) => {
      const nextFuel = Math.max(5, Math.min(100, prev.fuelPercent + delta));
      const nextRange = Math.round((nextFuel / 100) * 310);
      setRiders((prevRiders) =>
        prevRiders.map((r) =>
          r.isCurrentUser
            ? {
                ...r,
                fuelPercent: nextFuel,
                rangeKm: nextRange,
                status: nextFuel <= 25 ? 'combustible_bajo' : 'en_ruta',
              }
            : r
        )
      );
      return { ...prev, fuelPercent: nextFuel };
    });
  };

  const handleFocusOnMap = (sel: MapSelection) => {
    setMapSelection(sel);
    setActiveTab('mapa');
  };

  const handleNotifyRider = (rider: Rider) => {
    showToast(`Señal de intercom enviada a ${rider.nickname} (#${rider.position})`);
  };

  const handleCycleOwnSignal = () => {
    setOwnSignal((prev) => {
      const next: OwnSignalState =
        prev === 'fuerte'
          ? 'media'
          : prev === 'media'
          ? 'debil'
          : prev === 'debil'
          ? 'sin_senal'
          : 'fuerte';
      const label =
        next === 'fuerte'
          ? '4G Fuerte'
          : next === 'media'
          ? '3G Media'
          : next === 'debil'
          ? 'Débil · solo GPS'
          : 'Sin señal (los envíos quedan Pendiente de envío)';
      showToast(`Señal propia: ${label}`);
      return next;
    });
  };

  const handleReconnectRider = (riderId: string) => {
    const target = riders.find((r) => r.id === riderId);
    setRiders((prev) =>
      prev.map((r) =>
        r.id === riderId
          ? {
              ...r,
              lastReportMinutesAgo: 0,
              speedKmh: 91,
              checkedIn: true,
              lastCheckIn: 'Ahora',
            }
          : r
      )
    );
    if (target) {
      showToast(`${target.nickname} recuperó señal en vivo`);
    }
  };

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'mapa', label: 'Mapa', icon: MapIcon },
    { id: 'viaje', label: 'Viaje', icon: Route },
    {
      id: 'alertas',
      label:
        unacknowledgedAlertsCount > 0
          ? `Alertas (${unacknowledgedAlertsCount})`
          : 'Alertas',
      icon: AlertTriangle,
    },
    { id: 'ficha', label: 'Mi ficha', icon: UserSquare2 },
  ];

  return (
    <div className="min-h-screen bg-[var(--rb-bg)] text-[var(--rb-text-primary)] flex flex-col">
      {/* Compact Non-Sticky Header */}
      <header className="w-full border-b-2 border-[var(--rb-border)] bg-[var(--rb-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('mapa')}
            className="flex items-center gap-3 text-left min-h-[52px] shrink-0"
          >
            <div className="w-11 h-11 rounded-xl overflow-hidden border border-[var(--rb-accent)] bg-black flex items-center justify-center shrink-0">
              {!emblemError ? (
                <img
                  src={ASSETS.emblem}
                  alt="Emblema Roadborn Widows Sons"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-lg font-extrabold text-[var(--rb-accent)]">
                  RB
                </span>
              )}
            </div>
            <span className="font-display text-3xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              Roadborn
            </span>
          </button>

          <div className="hidden md:flex items-center gap-2.5 text-sm text-[var(--rb-text-secondary)] truncate">
            <span className="font-bold text-white whitespace-nowrap">
              {ROUTE_INFO.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">Widows Sons Paraguay</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular font-bold text-[var(--rb-accent)] whitespace-nowrap">
              Km {currentKm} / {ROUTE_INFO.totalKm}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setExtremeSunlight((v) => !v)}
            aria-pressed={extremeSunlight}
            className={`glove-btn rounded-2xl border-2 px-4 sm:px-5 font-bold text-sm sm:text-base flex items-center gap-2 whitespace-nowrap shrink-0 ${
              extremeSunlight
                ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                : 'bg-[var(--rb-surface-elevated)] text-white border-[var(--rb-border-strong)] hover:border-[var(--rb-accent)]'
            }`}
          >
            <Sun className="w-5 h-5 stroke-[2.5] shrink-0" />
            <span>{extremeSunlight ? 'Modo sol: Alto' : 'Modo sol'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 pb-24">
        {activeTab === 'mapa' && (
          <MapaView
            riders={riders}
            waypoints={waypoints}
            alerts={alerts}
            ridePhase={ridePhase}
            ownSignal={ownSignal}
            isSimulating={isSimulating}
            selection={mapSelection}
            onSelect={setMapSelection}
            onToggleSimulating={() => setIsSimulating((s) => !s)}
            onCycleOwnSignal={handleCycleOwnSignal}
            onSendOneTapAlert={handleSendOneTapAlert}
            onSendAudio={handleSendAudio}
            onTriggerRegroup={handleTriggerRegroup}
            onSimulateFall={() => setFallModalOpen(true)}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onToggleWaypointDone={handleToggleWaypointDone}
            onNotifyRider={handleNotifyRider}
            onReconnectRider={handleReconnectRider}
          />
        )}

        {activeTab === 'viaje' && (
          <ViajeView
            riders={riders}
            waypoints={waypoints}
            ridePhase={ridePhase}
            onChangeRidePhase={handleChangeRidePhase}
            onCheckInSelf={handleCheckInSelf}
            onToggleWaypointDone={handleToggleWaypointDone}
            onFocusWaypointOnMap={(id) =>
              handleFocusOnMap({ type: 'waypoint', id })
            }
            onFocusRiderOnMap={(id) => handleFocusOnMap({ type: 'rider', id })}
          />
        )}

        {activeTab === 'alertas' && (
          <AlertasView
            alerts={alerts}
            totalRiders={riders.length}
            currentKm={currentKm}
            ownSignal={ownSignal}
            onSendOneTapAlert={handleSendOneTapAlert}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onFocusAlertOnMap={(id) => handleFocusOnMap({ type: 'alert', id })}
            onRetryPendingAlert={handleRetryPendingAlert}
          />
        )}

        {activeTab === 'ficha' && (
          <FichaView
            profile={profile}
            extremeSunlight={extremeSunlight}
            soundAlerts={soundAlerts}
            onUpdateProfile={handleUpdateProfile}
            onAdjustFuel={handleAdjustFuel}
            onToggleSunlight={() => setExtremeSunlight((v) => !v)}
            onToggleSound={() => {
              setSoundAlerts((v) => !v);
              showToast(
                !soundAlerts
                  ? 'Avisos por intercom activados'
                  : 'Avisos por intercom silenciados'
              );
            }}
            onSimulateCall={(name, phone) => setActiveCall({ name, phone })}
            onSimulateFall={() => setFallModalOpen(true)}
          />
        )}
      </main>

      {/* High-Contrast Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[600] w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-[#12151B] border-2 border-[var(--rb-accent)] px-4 py-3.5 shadow-2xl flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[var(--rb-accent)] text-black flex items-center justify-center shrink-0">
              <Check className="w-5 h-5 stroke-[3]" />
            </span>
            <p className="text-sm sm:text-base font-bold text-white leading-snug">
              {toastMessage}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="min-w-[44px] min-h-[44px] rounded-xl text-[var(--rb-text-secondary)] hover:text-white flex items-center justify-center shrink-0"
            aria-label="Cerrar aviso"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Simulated Emergency Call Overlay */}
      {activeCall && (
        <div
          className="fixed inset-0 z-[700] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Llamada en curso simulada"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#12151B] border-2 border-[#22C55E] p-6 text-center space-y-5">
            <div className="w-20 h-20 rounded-full bg-[#132A1B] border-2 border-[#22C55E] text-[#4ADE80] mx-auto flex items-center justify-center">
              <Phone className="w-10 h-10 stroke-[2.5]" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#4ADE80]">
                Llamando a contacto ICE (prototipo)
              </p>
              <h2 className="font-display text-3xl font-extrabold text-white mt-1">
                {activeCall.name}
              </h2>
              <p className="font-mono-tabular text-lg text-[var(--rb-text-secondary)] mt-1">
                {activeCall.phone}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveCall(null)}
              className="glove-btn w-full min-h-[72px] rounded-2xl bg-[#DC2626] border-2 border-[#FCA5A5] text-white font-extrabold text-lg"
            >
              Cortar llamada
            </button>
          </div>
        </div>
      )}

      {/* Full-Screen Fall Detection Simulator Modal */}
      <FallDetectionModal
        isOpen={fallModalOpen}
        profile={profile}
        currentKm={currentKm}
        coordinates={currentCoords}
        ownSignal={ownSignal}
        soundEnabled={soundAlerts}
        onClose={() => setFallModalOpen(false)}
        onDispatchCrashAlert={handleDispatchFallCrashAlert}
        onFalseAlarmConfirmed={handleFalseAlarmConfirmed}
        onSimulateCall={(name, phone) => setActiveCall({ name, phone })}
      />

      {/* Fixed 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 left-0 right-0 z-[600] bg-[#0A0C10]/95 backdrop-blur-md border-t-2 border-[var(--rb-border-strong)] pb-safe"
      >
        <div className="max-w-5xl mx-auto grid grid-cols-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[68px] px-1 py-2 flex flex-col items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[var(--rb-accent)] bg-[#151922]'
                    : 'text-[var(--rb-text-secondary)] hover:text-white'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-1 rounded-b-full bg-[var(--rb-accent)]"
                  />
                )}
                <Icon
                  className={`w-6 h-6 shrink-0 ${
                    active ? 'stroke-[2.75]' : 'stroke-[2]'
                  }`}
                />
                <span className="text-xs sm:text-sm font-bold tracking-tight truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
