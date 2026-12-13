import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Map as MapIcon,
  Menu,
  Phone,
  Route,
  ShieldAlert,
  Sun,
  UserSquare2,
  X,
} from 'lucide-react';
import {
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
  haversineKm,
  isRiderOffline,
} from './data/roadbornData';
import { MapaView, MapSelection, TopAlertBanner } from './components/MapaView';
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
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [riders, setRiders] = useState<Rider[]>(INITIAL_RIDERS);
  const [waypoints, setWaypoints] = useState<Waypoint[]>(INITIAL_WAYPOINTS);
  const [alerts, setAlerts] = useState<PackAlert[]>(INITIAL_ALERTS);
  const [profile, setProfile] = useState<RiderProfile>(loadSavedProfile);
  const [ridePhase, setRidePhase] = useState<RidePhase>('en_ruta');
  const [ownSignal, setOwnSignal] = useState<OwnSignalState>('fuerte');
  const [extremeSunlight, setExtremeSunlight] = useState<boolean>(false);
  const [soundAlerts, setSoundAlerts] = useState<boolean>(true);
  const [mapSelection, setMapSelection] = useState<MapSelection>(null);
  const [fallModalOpen, setFallModalOpen] = useState<boolean>(false);
  const [activeBanner, setActiveBanner] = useState<TopAlertBanner | null>(null);
  const [sentFeedback, setSentFeedback] = useState<string | null>(null);
  const [activeCall, setActiveCall] = useState<{
    name: string;
    phone: string;
  } | null>(null);

  const bannerTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const triggerTopBanner = useCallback((banner: TopAlertBanner) => {
    setActiveBanner(banner);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    // Rule 5: Visible for exactly 5 seconds then disappears automatically
    bannerTimerRef.current = window.setTimeout(() => {
      setActiveBanner(null);
      bannerTimerRef.current = null;
    }, 5000);
  }, []);

  const flashSentFeedback = useCallback((label: string) => {
    setSentFeedback(label);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSentFeedback(null);
      feedbackTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Demo incoming alert shortly after launch so the 5s single-line banner is visible in action
  useEffect(() => {
    const timer = window.setTimeout(() => {
      triggerTopBanner({
        id: 'demo-in-1',
        category: 'mal_asfalto',
        roadName: 'Toro',
        distanceKm: '2.4',
      });
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [triggerTopBanner]);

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
      // ignore storage restrictions
    }
  }, [profile]);

  // Live gentle movement for connected motorcycles along Paraguay route
  useEffect(() => {
    if (ridePhase === 'en_parada') return;
    const interval = window.setInterval(() => {
      setRiders((prev) =>
        prev.map((rider, index) => {
          if (isRiderOffline(rider)) return rider;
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
  }, [ridePhase]);

  const currentUser = useMemo(
    () => riders.find((r) => r.isCurrentUser) ?? riders[1],
    [riders]
  );

  const connectedRidersCount = useMemo(
    () => riders.filter((r) => !isRiderOffline(r)).length,
    [riders]
  );

  const currentKm = Math.round(currentUser.routeProgress * ROUTE_INFO.totalKm);

  const unreadAlertsCount = useMemo(
    () =>
      alerts.filter(
        (a) => a.pendingSend || !a.acknowledgedBy.includes(profile.nickname)
      ).length,
    [alerts, profile.nickname]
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
        title: cfg.label,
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
      flashSentFeedback(isOffline ? 'Pendiente' : 'Enviado');

      if (!isOffline) {
        triggerTopBanner({
          id: newAlert.id,
          category,
          roadName: profile.nickname,
          distanceKm: '0.0',
        });
      }
    },
    [
      ownSignal,
      profile.nickname,
      profile.role,
      currentKm,
      currentUser.routeProgress,
      flashSentFeedback,
      triggerTopBanner,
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
        title: `Audio 0:${String(durationSec).padStart(2, '0')}`,
        detail: `Km ${currentKm}`,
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
      flashSentFeedback(isOffline ? 'Pendiente' : 'Enviado');
      if (!isOffline) {
        simulateAudioListeners(id, connectedRidersCount);
        triggerTopBanner({
          id,
          category: 'audio',
          roadName: profile.nickname,
          distanceKm: '0.0',
        });
      }
    },
    [
      ownSignal,
      currentKm,
      profile.nickname,
      profile.role,
      currentUser.routeProgress,
      connectedRidersCount,
      flashSentFeedback,
      simulateAudioListeners,
      triggerTopBanner,
    ]
  );

  const handleRetryPendingAlert = useCallback(
    (alertId: string) => {
      if (ownSignal === 'sin_senal') {
        flashSentFeedback('Sin señal');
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
      flashSentFeedback('Enviado');
    },
    [
      ownSignal,
      alerts,
      connectedRidersCount,
      flashSentFeedback,
      simulateAudioListeners,
    ]
  );

  const handleDispatchFallCrashAlert = useCallback(() => {
    const sentTime = formatCurrentTimeHHMM();
    const isOffline = ownSignal === 'sin_senal';
    const newAlert: PackAlert = {
      id: `al-fall-${Date.now()}`,
      category: 'accidente',
      title: 'Caída detectada',
      detail: `Km ${currentKm}`,
      senderNickname: profile.nickname,
      senderRank: profile.role,
      sentTime,
      km: currentKm,
      routeProgress: currentUser.routeProgress,
      acknowledgedBy: [profile.nickname],
      pendingSend: isOffline,
    };
    setAlerts((prev) => [newAlert, ...prev]);
  }, [ownSignal, currentKm, profile.nickname, profile.role, currentUser.routeProgress]);

  const handleAcknowledgeAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => {
        if (a.id !== alertId) return a;
        const already = a.acknowledgedBy.includes(profile.nickname);
        return {
          ...a,
          acknowledgedBy: already
            ? a.acknowledgedBy.filter((n) => n !== profile.nickname)
            : [...a.acknowledgedBy, profile.nickname],
        };
      })
    );
  };

  const handleCheckInSelf = () => {
    const timeStr = formatCurrentTimeHHMM();
    setRiders((prev) =>
      prev.map((r) =>
        r.isCurrentUser ? { ...r, checkedIn: true, lastCheckIn: timeStr } : r
      )
    );
    flashSentFeedback('Confirmado');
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
    flashSentFeedback('Guardado');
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

  const handleCycleOwnSignal = () => {
    setOwnSignal((prev) =>
      prev === 'fuerte'
        ? 'media'
        : prev === 'media'
        ? 'debil'
        : prev === 'debil'
        ? 'sin_senal'
        : 'fuerte'
    );
  };

  const handleReconnectRider = (riderId: string) => {
    setRiders((prev) =>
      prev.map((r) =>
        r.id === riderId
          ? {
              ...r,
              lastReportMinutesAgo: 0,
              speedKmh: 91,
              checkedIn: true,
              lastCheckIn: formatCurrentTimeHHMM(),
            }
          : r
      )
    );
  };

  const handleFocusOnMap = (sel: MapSelection) => {
    setMapSelection(sel);
    setActiveTab('mapa');
    if (sel?.type === 'alert') {
      const al = alerts.find((a) => a.id === sel.id);
      if (al) {
        const dist = haversineKm(
          getLatLngAtProgress(currentUser.routeProgress),
          getLatLngAtProgress(al.routeProgress)
        ).toFixed(1);
        triggerTopBanner({
          id: al.id,
          category: al.category,
          roadName: al.senderNickname,
          distanceKm: dist,
        });
      }
    }
  };

  const openSection = (tab: TabId) => {
    setActiveTab(tab);
    setMenuOpen(false);
  };

  const screenTitle =
    activeTab === 'viaje'
      ? 'Viaje'
      : activeTab === 'alertas'
      ? 'Alertas'
      : 'Mi ficha';

  return (
    <div className="min-h-screen bg-[var(--rb-bg)] text-[var(--rb-text-primary)]">
      {/* Rule 1 & Rule 6: 100% Fullscreen Map with NO Bottom Tab Bar */}
      {activeTab === 'mapa' ? (
        <MapaView
          riders={riders}
          ownSignal={ownSignal}
          selection={mapSelection}
          activeBanner={activeBanner}
          sentFeedback={sentFeedback}
          onSelect={setMapSelection}
          onCycleOwnSignal={handleCycleOwnSignal}
          onOpenMenu={() => setMenuOpen(true)}
          onSendOneTapAlert={handleSendOneTapAlert}
          onSendAudio={handleSendAudio}
          onReconnectRider={handleReconnectRider}
        />
      ) : (
        <div className="min-h-screen flex flex-col">
          {/* Minimalist Sub-Screen Header (Back to Map + Bold Title + Menu) */}
          <header className="sticky top-0 z-30 h-16 px-3 sm:px-6 bg-[#08090B]/95 backdrop-blur-md border-b-2 border-[var(--rb-border-strong)] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('mapa')}
              className="glove-btn min-h-[52px] px-4 rounded-2xl bg-[var(--rb-accent)] text-black font-extrabold text-lg flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-6 h-6 stroke-[3]" />
              Mapa
            </button>

            <h1 className="font-display text-3xl font-extrabold text-white truncate">
              {screenTitle}
            </h1>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menú"
              className="w-12 h-12 rounded-xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border-strong)] text-white flex items-center justify-center shrink-0"
            >
              <Menu className="w-6 h-6 stroke-[2.5]" />
            </button>
          </header>

          <main className="flex-1 pb-10">
            {activeTab === 'viaje' && (
              <ViajeView
                riders={riders}
                waypoints={waypoints}
                ridePhase={ridePhase}
                onChangeRidePhase={setRidePhase}
                onCheckInSelf={handleCheckInSelf}
                onToggleWaypointDone={handleToggleWaypointDone}
                onFocusWaypointOnMap={(id) =>
                  handleFocusOnMap({ type: 'waypoint', id })
                }
                onFocusRiderOnMap={(id) =>
                  handleFocusOnMap({ type: 'rider', id })
                }
              />
            )}

            {activeTab === 'alertas' && (
              <AlertasView
                alerts={alerts}
                totalRiders={riders.length}
                ownSignal={ownSignal}
                onSendOneTapAlert={handleSendOneTapAlert}
                onAcknowledgeAlert={handleAcknowledgeAlert}
                onFocusAlertOnMap={(id) =>
                  handleFocusOnMap({ type: 'alert', id })
                }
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
                onToggleSound={() => setSoundAlerts((v) => !v)}
                onSimulateCall={(name, phone) => setActiveCall({ name, phone })}
                onSimulateFall={() => setFallModalOpen(true)}
              />
            )}
          </main>
        </div>
      )}

      {/* Rule 6: Compact Glove-Friendly Navigation Menu Drawer */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menú Roadborn"
          className="fixed inset-0 z-[700] bg-black/80 backdrop-blur-sm flex justify-end"
          onClick={() => setMenuOpen(false)}
        >
          <nav
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs h-full bg-[#0C0F14] border-l-2 border-[var(--rb-border-strong)] p-5 flex flex-col justify-between gap-4 overflow-y-auto"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--rb-border)]">
                <span className="font-display text-3xl font-extrabold text-[var(--rb-accent)]">
                  Roadborn
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Cerrar menú"
                  className="glove-btn w-16 h-16 rounded-2xl bg-[#1A1F28] border-2 border-[var(--rb-border-strong)] text-white flex items-center justify-center"
                >
                  <X className="w-7 h-7 stroke-[2.75]" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => openSection('mapa')}
                className={`glove-btn w-full min-h-[72px] rounded-2xl border-2 px-5 font-extrabold text-xl flex items-center gap-4 ${
                  activeTab === 'mapa'
                    ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                    : 'bg-[#151922] text-white border-[var(--rb-border-strong)]'
                }`}
              >
                <MapIcon className="w-7 h-7 stroke-[2.5] shrink-0" />
                Mapa
              </button>

              <button
                type="button"
                onClick={() => openSection('viaje')}
                className={`glove-btn w-full min-h-[72px] rounded-2xl border-2 px-5 font-extrabold text-xl flex items-center gap-4 ${
                  activeTab === 'viaje'
                    ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                    : 'bg-[#151922] text-white border-[var(--rb-border-strong)]'
                }`}
              >
                <Route className="w-7 h-7 stroke-[2.5] shrink-0" />
                Viaje
              </button>

              <button
                type="button"
                onClick={() => openSection('alertas')}
                className={`glove-btn w-full min-h-[72px] rounded-2xl border-2 px-5 font-extrabold text-xl flex items-center justify-between gap-3 ${
                  activeTab === 'alertas'
                    ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                    : 'bg-[#151922] text-white border-[var(--rb-border-strong)]'
                }`}
              >
                <span className="flex items-center gap-4">
                  <AlertTriangle className="w-7 h-7 stroke-[2.5] shrink-0" />
                  Alertas
                </span>
                {unreadAlertsCount > 0 && (
                  <span className="font-mono-tabular text-lg font-extrabold">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => openSection('ficha')}
                className={`glove-btn w-full min-h-[72px] rounded-2xl border-2 px-5 font-extrabold text-xl flex items-center gap-4 ${
                  activeTab === 'ficha'
                    ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                    : 'bg-[#151922] text-white border-[var(--rb-border-strong)]'
                }`}
              >
                <UserSquare2 className="w-7 h-7 stroke-[2.5] shrink-0" />
                Mi ficha
              </button>
            </div>

            <div className="space-y-3 pt-4 border-t border-[var(--rb-border)]">
              <button
                type="button"
                onClick={() => setExtremeSunlight((v) => !v)}
                className={`glove-btn w-full min-h-[68px] rounded-2xl border-2 px-5 font-extrabold text-lg flex items-center justify-between gap-3 ${
                  extremeSunlight
                    ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                    : 'bg-[#151922] text-white border-[var(--rb-border-strong)]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Sun className="w-6 h-6 stroke-[2.5]" />
                  Modo sol
                </span>
                <span className="font-mono-tabular text-sm">
                  {extremeSunlight ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setFallModalOpen(true);
                }}
                className="glove-btn w-full min-h-[72px] rounded-2xl bg-[#DC2626] border-2 border-[#FCA5A5] text-white font-extrabold text-xl px-5 flex items-center gap-3"
              >
                <ShieldAlert className="w-7 h-7 stroke-[2.5] shrink-0" />
                Simular caída
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Simulated Emergency Call Overlay */}
      {activeCall && (
        <div
          className="fixed inset-0 z-[950] bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Llamada simulada"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#12151B] border-2 border-[#22C55E] p-6 text-center space-y-5">
            <div className="w-20 h-20 rounded-full bg-[#132A1B] border-2 border-[#22C55E] text-[#4ADE80] mx-auto flex items-center justify-center">
              <Phone className="w-10 h-10 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-display text-4xl font-extrabold text-white">
                {activeCall.name}
              </h2>
              <p className="font-mono-tabular text-xl text-[var(--rb-text-secondary)] mt-1">
                {activeCall.phone}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveCall(null)}
              className="glove-btn w-full min-h-[76px] rounded-2xl bg-[#DC2626] border-2 border-[#FCA5A5] text-white font-extrabold text-xl"
            >
              Cortar
            </button>
          </div>
        </div>
      )}

      {/* Rule 7: Minimalist Fall Detection Screen */}
      <FallDetectionModal
        isOpen={fallModalOpen}
        profile={profile}
        soundEnabled={soundAlerts}
        onClose={() => setFallModalOpen(false)}
        onDispatchCrashAlert={handleDispatchFallCrashAlert}
        onSimulateCall={(name, phone) => setActiveCall({ name, phone })}
      />
    </div>
  );
}
