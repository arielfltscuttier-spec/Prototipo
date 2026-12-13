import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  Coffee,
  Construction,
  Fuel,
  Menu,
  Mic,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Signal,
  SignalHigh,
  SignalLow,
  Users,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {
  AlertCategory,
  OneTapAlertCategory,
  OwnSignalState,
  PackAlert,
  Rider,
  ROUTE_INFO,
  ROUTE_LATLNG_POINTS,
  getLatLngAtProgress,
  haversineKm,
  isRiderOffline,
} from '../data/roadbornData';

export type MapSelection =
  | { type: 'rider'; id: string }
  | { type: 'alert'; id: string }
  | { type: 'waypoint'; id: string }
  | null;

export interface TopAlertBanner {
  id: string;
  category: AlertCategory;
  roadName: string;
  distanceKm: string;
}

interface MapaViewProps {
  riders: Rider[];
  ownSignal: OwnSignalState;
  selection: MapSelection;
  activeBanner: TopAlertBanner | null;
  sentFeedback: string | null;
  onSelect: (sel: MapSelection) => void;
  onCycleOwnSignal: () => void;
  onOpenMenu: () => void;
  onSendOneTapAlert: (category: OneTapAlertCategory) => void;
  onSendAudio: (durationSec: number) => void;
  onReconnectRider: (riderId: string) => void;
}

const FAN_ALERTS: Array<{
  id: Exclude<OneTapAlertCategory, 'accidente'>;
  label: string;
  icon: React.FC<{ className?: string }>;
  borderColor: string;
  iconColor: string;
  arcOffset: string;
}> = [
  {
    id: 'mecanico',
    label: 'Mecánico',
    icon: Wrench,
    borderColor: 'border-[#F97316]',
    iconColor: 'text-[#FB923C]',
    arcOffset: 'translate-y-4',
  },
  {
    id: 'nafta',
    label: 'Nafta',
    icon: Fuel,
    borderColor: 'border-[#38BDF8]',
    iconColor: 'text-[#38BDF8]',
    arcOffset: 'translate-y-1',
  },
  {
    id: 'parada',
    label: 'Parada',
    icon: Coffee,
    borderColor: 'border-[#A78BFA]',
    iconColor: 'text-[#C4B5FD]',
    arcOffset: 'translate-y-0',
  },
  {
    id: 'control',
    label: 'Control',
    icon: ShieldCheck,
    borderColor: 'border-[#FFB800]',
    iconColor: 'text-[#FFB800]',
    arcOffset: 'translate-y-1',
  },
  {
    id: 'mal_asfalto',
    label: 'Bache',
    icon: Construction,
    borderColor: 'border-[#FACC15]',
    iconColor: 'text-[#FDE047]',
    arcOffset: 'translate-y-4',
  },
];

/**
 * Minimalist icon-only marker HTML:
 * - Road Captain (punta): Gold (#FFB800)
 * - Tail Gunner (cierre): Red (#EF4444)
 * - Offline (>3 min): Grey (#64748B)
 * - Rest: White (#FFFFFF)
 * No text on the map; name appears ONLY when tapped.
 */
function buildMinimalRiderMarkerHtml(rider: Rider, isSelected: boolean): string {
  const offline = isRiderOffline(rider);
  const isCaptain = rider.role === 'Road Captain';
  const isTail = rider.role === 'Tail Gunner';

  let size = 38;
  let bg = '#FFFFFF';
  let border = '#08090B';
  let borderStyle = 'solid';
  let innerSvg = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#08090B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="5.5" cy="17.5" r="3"></circle>
      <circle cx="18.5" cy="17.5" r="3"></circle>
      <path d="M15 6h3l2 5h-5l-3 4H8l-2-4h6"></path>
    </svg>`;

  if (offline) {
    bg = '#64748B';
    border = '#CBD5E1';
    borderStyle = 'dashed';
    innerSvg = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F172A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <line x1="2" y1="2" x2="22" y2="22"></line>
        <path d="M8.5 16.5a5 5 0 0 1 7 0"></path>
        <path d="M5 12.859a10 10 0 0 1 5.17-2.69"></path>
        <line x1="12" y1="20" x2="12.01" y2="20"></line>
      </svg>`;
  } else if (isCaptain) {
    size = 46;
    bg = '#FFB800';
    border = '#FFFFFF';
    innerSvg = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="#08090B" stroke="#08090B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="12 2 19 21 12 17 5 21 12 2"></polygon>
      </svg>`;
  } else if (isTail) {
    size = 46;
    bg = '#EF4444';
    border = '#FFFFFF';
    innerSvg = `
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="#7F1D1D"></path>
        <path d="M9 12l2 2 4-4"></path>
      </svg>`;
  }

  const shadow = isSelected
    ? '0 0 0 5px #FFB800, 0 8px 20px rgba(0,0,0,0.9)'
    : '0 6px 14px rgba(0,0,0,0.85)';

  return `
    <div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${bg};
      border:3px ${borderStyle} ${border};
      display:flex;
      align-items:center;
      justify-content:center;
      transform:translate(-50%, -50%);
      box-shadow:${shadow};
      cursor:pointer;
    ">
      ${innerSvg}
    </div>
  `;
}

function getBannerIcon(category: AlertCategory): React.FC<{ className?: string }> {
  switch (category) {
    case 'accidente':
      return ShieldAlert;
    case 'mecanico':
      return Wrench;
    case 'nafta':
      return Fuel;
    case 'parada':
      return Coffee;
    case 'control':
      return ShieldCheck;
    case 'mal_asfalto':
      return Construction;
    case 'audio':
      return Mic;
  }
}

function getBannerAccent(category: AlertCategory): string {
  switch (category) {
    case 'accidente':
      return 'border-[#EF4444] bg-[#2A0B0B]/95 text-[#FF6B63]';
    case 'nafta':
      return 'border-[#38BDF8] bg-[#0B1C2A]/95 text-[#38BDF8]';
    case 'mecanico':
      return 'border-[#F97316] bg-[#2A1508]/95 text-[#FB923C]';
    case 'parada':
      return 'border-[#A78BFA] bg-[#1A122B]/95 text-[#C4B5FD]';
    case 'audio':
      return 'border-[#22C55E] bg-[#0D2315]/95 text-[#4ADE80]';
    default:
      return 'border-[#FFB800] bg-[#241B06]/95 text-[#FFB800]';
  }
}

export const MapaView: React.FC<MapaViewProps> = ({
  riders,
  ownSignal,
  selection,
  activeBanner,
  sentFeedback,
  onSelect,
  onCycleOwnSignal,
  onOpenMenu,
  onSendOneTapAlert,
  onSendAudio,
  onReconnectRider,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  // Left button 5-icon radial fan state
  const [fanOpen, setFanOpen] = useState(false);

  // Center Walkie-Talkie PTT state
  const [isRecordingPtt, setIsRecordingPtt] = useState(false);
  const pttStartRef = useRef<number | null>(null);

  // Right SOS 2-second hold state
  const [sosHoldProgress, setSosHoldProgress] = useState(0); // 0..100
  const sosHoldTimerRef = useRef<number | null>(null);
  const sosStartRef = useRef<number | null>(null);
  const sosTriggeredRef = useRef<boolean>(false);

  const roadCaptain = useMemo(
    () => riders.find((r) => r.role === 'Road Captain') ?? riders[0],
    [riders]
  );

  const tailGunner = useMemo(
    () =>
      riders.find((r) => r.role === 'Tail Gunner') ?? riders[riders.length - 1],
    [riders]
  );

  const connectedCount = useMemo(
    () => riders.filter((r) => !isRiderOffline(r)).length,
    [riders]
  );

  const puntaToCierreKm = useMemo(() => {
    const captainPos = getLatLngAtProgress(roadCaptain.routeProgress);
    const tailPos = getLatLngAtProgress(tailGunner.routeProgress);
    const straightKm = haversineKm(captainPos, tailPos);
    const routeDeltaKm =
      Math.abs(roadCaptain.routeProgress - tailGunner.routeProgress) *
      ROUTE_INFO.totalKm;
    return Math.max(straightKm, routeDeltaKm).toFixed(1);
  }, [roadCaptain.routeProgress, tailGunner.routeProgress]);

  const completedLatLngs = useMemo(() => {
    const leadProgress = roadCaptain.routeProgress;
    const totalSegments = ROUTE_LATLNG_POINTS.length - 1;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= totalSegments; i++) {
      if (i / totalSegments <= leadProgress) {
        pts.push(ROUTE_LATLNG_POINTS[i]);
      }
    }
    pts.push(getLatLngAtProgress(leadProgress));
    return pts;
  }, [roadCaptain.routeProgress]);

  // Initialize 100% fullscreen Leaflet OpenStreetMap map centered on Paraguay
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: ROUTE_INFO.defaultCenter,
      zoom: ROUTE_INFO.defaultZoom,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      minZoom: 6,
    }).addTo(map);

    map.on('click', () => {
      onSelect(null);
      setFanOpen(false);
    });

    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const riderCoords = riders.map((r) => getLatLngAtProgress(r.routeProgress));
    map.fitBounds(L.latLngBounds(riderCoords), {
      paddingTopLeft: [48, 86],
      paddingBottomRight: [48, 150],
      maxZoom: 11,
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      routeLayerRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draw route polyline
  useEffect(() => {
    const group = routeLayerRef.current;
    if (!group) return;
    group.clearLayers();

    L.polyline(ROUTE_LATLNG_POINTS, {
      color: '#000000',
      weight: 12,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(group);

    L.polyline(ROUTE_LATLNG_POINTS, {
      color: '#FFB800',
      weight: 6,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(group);

    if (completedLatLngs.length >= 2) {
      L.polyline(completedLatLngs, {
        color: '#64748B',
        weight: 6,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
    }
  }, [completedLatLngs]);

  // Draw ONLY colored motorcycle icon markers (no permanent text)
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    riders.forEach((rider) => {
      const pos = getLatLngAtProgress(rider.routeProgress);
      const isSelected =
        selection?.type === 'rider' && selection.id === rider.id;
      const icon = L.divIcon({
        className: 'roadborn-marker-icon',
        html: buildMinimalRiderMarkerHtml(rider, isSelected),
        iconSize: [0, 0],
      });

      const zOffset = isSelected
        ? 900
        : rider.role === 'Road Captain'
        ? 700
        : rider.role === 'Tail Gunner'
        ? 680
        : isRiderOffline(rider)
        ? 400
        : 520;

      const marker = L.marker(pos, { icon, zIndexOffset: zOffset });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        setFanOpen(false);
        onSelect({ type: 'rider', id: rider.id });
      });
      marker.addTo(group);
    });
  }, [riders, selection, onSelect]);

  // Pan to selected rider/waypoint/alert when navigated from Menu screens
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selection) return;
    if (selection.type === 'rider') {
      const target = riders.find((r) => r.id === selection.id);
      if (target) {
        map.panTo(getLatLngAtProgress(target.routeProgress), { animate: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection]);

  // Cleanup SOS interval on unmount
  useEffect(() => {
    return () => {
      if (sosHoldTimerRef.current !== null) {
        window.clearInterval(sosHoldTimerRef.current);
      }
    };
  }, []);

  // PTT handlers
  const startPtt = () => {
    if (isRecordingPtt) return;
    setFanOpen(false);
    pttStartRef.current = Date.now();
    setIsRecordingPtt(true);
  };

  const stopPtt = () => {
    if (!isRecordingPtt) return;
    const elapsedMs =
      pttStartRef.current !== null ? Date.now() - pttStartRef.current : 1000;
    pttStartRef.current = null;
    setIsRecordingPtt(false);
    const sec = Math.max(1, Math.min(30, Math.round(elapsedMs / 1000)));
    onSendAudio(sec);
  };

  // SOS 2-second hold handlers (no countdown after 2s -> instant crash dispatch)
  const startSosHold = () => {
    if (sosHoldTimerRef.current !== null) return;
    setFanOpen(false);
    sosTriggeredRef.current = false;
    sosStartRef.current = Date.now();
    setSosHoldProgress(4);

    sosHoldTimerRef.current = window.setInterval(() => {
      if (sosStartRef.current === null) return;
      const elapsed = Date.now() - sosStartRef.current;
      const pct = Math.min(100, (elapsed / 2000) * 100);
      setSosHoldProgress(pct);
      if (elapsed >= 2000 && !sosTriggeredRef.current) {
        sosTriggeredRef.current = true;
        if (sosHoldTimerRef.current !== null) {
          window.clearInterval(sosHoldTimerRef.current);
          sosHoldTimerRef.current = null;
        }
        sosStartRef.current = null;
        setSosHoldProgress(0);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate([250, 100, 250]);
          } catch {
            // ignore
          }
        }
        onSendOneTapAlert('accidente');
      }
    }, 30);
  };

  const cancelSosHold = () => {
    if (sosHoldTimerRef.current !== null) {
      window.clearInterval(sosHoldTimerRef.current);
      sosHoldTimerRef.current = null;
    }
    sosStartRef.current = null;
    setSosHoldProgress(0);
  };

  const selectedRider =
    selection?.type === 'rider'
      ? riders.find((r) => r.id === selection.id) ?? null
      : null;

  const SignalIcon =
    ownSignal === 'fuerte'
      ? SignalHigh
      : ownSignal === 'media'
      ? Signal
      : ownSignal === 'debil'
      ? SignalLow
      : WifiOff;

  const signalColorClass =
    ownSignal === 'fuerte'
      ? 'text-[#4ADE80]'
      : ownSignal === 'media'
      ? 'text-[#FFB800]'
      : ownSignal === 'debil'
      ? 'text-[#FB923C]'
      : 'text-[#FF5A52]';

  const BannerIcon = activeBanner ? getBannerIcon(activeBanner.category) : null;

  // SVG ring math for 2-second SOS hold indicator
  const sosRadius = 33;
  const sosCircumference = 2 * Math.PI * sosRadius;
  const sosDashOffset =
    sosCircumference - (sosHoldProgress / 100) * sosCircumference;

  return (
    <div className="fixed inset-0 w-screen h-[100dvh] overflow-hidden bg-[#08090B] select-none">
      {/* 100% Fullscreen Leaflet OpenStreetMap Canvas */}
      <div
        ref={mapContainerRef}
        className="roadborn-leaflet-map absolute inset-0 w-full h-full z-0"
        aria-label="Mapa de ruta en vivo"
      />

      {/* Rule 2 & Rule 6: Single Slim Translucent Top Bar (Signal Icon · X/8 · Distance · Small Menu Icon) */}
      <header className="absolute top-0 inset-x-0 z-[450] h-14 px-3 bg-black/72 backdrop-blur-md border-b border-white/15 flex items-center justify-between gap-2">
        <div className="flex items-center gap-4 sm:gap-6">
          {/* Signal Icon (tappable to test signal levels including Sin señal) */}
          <button
            type="button"
            onClick={onCycleOwnSignal}
            aria-label="Cambiar señal propia"
            className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-white/10 active:scale-95 transition-transform"
          >
            <SignalIcon className={`w-6 h-6 stroke-[2.5] ${signalColorClass}`} />
          </button>

          {/* Connected Motorcycles Ratio (e.g. 6/8) */}
          <div className="flex items-center gap-1.5 font-mono-tabular text-lg font-extrabold text-white">
            <Users className="w-5 h-5 text-[#FFB800] shrink-0" />
            <span>
              {connectedCount}/{riders.length}
            </span>
          </div>

          {/* Punta to Cierre Distance */}
          <div className="flex items-center gap-1.5 font-mono-tabular text-lg font-extrabold text-white">
            <ArrowLeftRight className="w-5 h-5 text-[#98A4B8] shrink-0" />
            <span>{puntaToCierreKm} km</span>
          </div>
        </div>

        {/* Rule 6: Small Menu Icon Top-Right for Viaje, Alertas, Mi ficha */}
        <button
          type="button"
          onClick={() => {
            setFanOpen(false);
            onOpenMenu();
          }}
          aria-label="Abrir menú"
          className="w-11 h-11 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center hover:bg-white/20 active:scale-95 transition-transform shrink-0"
        >
          <Menu className="w-6 h-6 stroke-[2.5]" />
        </button>
      </header>

      {/* Rule 5: Received Alert Single-Line Banner (5 seconds auto-dismiss: Icon + Road Name + Distance) */}
      {activeBanner && BannerIcon && (
        <div
          role="status"
          aria-live="assertive"
          className={`absolute top-16 inset-x-3 z-[470] max-w-xl mx-auto min-h-[64px] rounded-2xl border-2 px-5 py-3 shadow-2xl flex items-center justify-between gap-4 backdrop-blur-md ${getBannerAccent(
            activeBanner.category
          )}`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <BannerIcon className="w-8 h-8 stroke-[2.6] shrink-0" />
            <span className="font-display text-3xl font-extrabold text-white truncate">
              {activeBanner.roadName}
            </span>
          </div>
          <span className="font-mono-tabular text-2xl font-extrabold text-white whitespace-nowrap shrink-0">
            {activeBanner.distanceKm} km
          </span>
        </div>
      )}

      {/* Rule 3: Minimal Rider Name Chip — Appears ONLY when tapping a motorcycle */}
      {selectedRider && (
        <div className="absolute bottom-[132px] inset-x-4 z-[460] flex justify-center pointer-events-none">
          <div className="pointer-events-auto rounded-2xl bg-[#0A0C10]/95 backdrop-blur-md border-2 border-white/30 px-4 py-3 shadow-2xl flex items-center gap-3.5 max-w-full">
            <span
              className={`w-4 h-4 rounded-full shrink-0 ${
                isRiderOffline(selectedRider)
                  ? 'bg-[#64748B]'
                  : selectedRider.role === 'Road Captain'
                  ? 'bg-[#FFB800]'
                  : selectedRider.role === 'Tail Gunner'
                  ? 'bg-[#EF4444]'
                  : 'bg-white'
              }`}
            />
            <div className="min-w-0">
              <div className="font-display text-2xl font-extrabold text-white leading-none truncate">
                {selectedRider.nickname}
              </div>
              <div className="text-xs font-bold text-[#D4DBE6] mt-0.5 truncate">
                {isRiderOffline(selectedRider)
                  ? `Sin señal · ${selectedRider.lastReportMinutesAgo} min`
                  : selectedRider.role}
              </div>
            </div>

            {isRiderOffline(selectedRider) && (
              <button
                type="button"
                onClick={() => onReconnectRider(selectedRider.id)}
                aria-label="Reconectar señal"
                className="w-11 h-11 rounded-xl bg-[#1A1F28] border border-[#FFB800] text-[#FFB800] flex items-center justify-center shrink-0"
              >
                <Radio className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelect(null)}
              aria-label="Cerrar"
              className="w-11 h-11 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Small Brief "Enviado" / "Pendiente" Feedback Indicator */}
      {sentFeedback && !fanOpen && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-[134px] left-1/2 -translate-x-1/2 z-[465] rounded-2xl bg-[#0A0C10]/95 border-2 border-[#22C55E] px-5 py-2.5 shadow-2xl flex items-center gap-2 whitespace-nowrap"
        >
          <Check className="w-5 h-5 text-[#4ADE80] stroke-[3]" />
          <span className="font-display text-2xl font-extrabold text-white">
            {sentFeedback}
          </span>
        </div>
      )}

      {/* Rule 4: 5-Icon Radial Fan (Opens from Left Alert "!" Button) */}
      {fanOpen && (
        <div
          role="group"
          aria-label="Alertas rápidas"
          className="absolute bottom-[126px] inset-x-0 z-[465] flex items-end justify-center gap-2 sm:gap-3 px-2"
        >
          {FAN_ALERTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                title={item.label}
                onClick={() => {
                  setFanOpen(false);
                  onSendOneTapAlert(item.id);
                }}
                className={`w-[64px] h-[64px] sm:w-[72px] sm:h-[72px] rounded-full bg-[#0A0C10]/95 border-[3px] ${item.borderColor} ${item.iconColor} ${item.arcOffset} flex items-center justify-center shadow-2xl active:scale-90 transition-transform`}
              >
                <Icon className="w-8 h-8 stroke-[2.5]" />
              </button>
            );
          })}
        </div>
      )}

      {/* Rule 4: Bottom ONLY 3 Floating Round Buttons, NO Text */}
      <div className="absolute bottom-6 inset-x-0 z-[450] flex items-center justify-center gap-7 sm:gap-10 px-4 pointer-events-none pb-safe">
        {/* Left: Alert Fan Button ("!") */}
        <button
          type="button"
          onClick={() => {
            onSelect(null);
            setFanOpen((v) => !v);
          }}
          aria-label="Abrir alertas"
          aria-expanded={fanOpen}
          className={`pointer-events-auto w-[72px] h-[72px] rounded-full border-[3px] flex items-center justify-center shadow-2xl active:scale-95 transition-transform ${
            fanOpen
              ? 'bg-[#FFB800] border-white text-black'
              : 'bg-[#12151B]/95 border-[#FFB800] text-[#FFB800]'
          }`}
        >
          {fanOpen ? (
            <X className="w-9 h-9 stroke-[3]" />
          ) : (
            <AlertCircle className="w-9 h-9 stroke-[2.75]" />
          )}
        </button>

        {/* Center (Largest): Walkie-Talkie Hold-To-Talk Microphone */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            startPtt();
          }}
          onPointerUp={() => stopPtt()}
          onPointerCancel={() => stopPtt()}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              startPtt();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              stopPtt();
            }
          }}
          aria-label="Walkie-talkie: mantener apretado para hablar"
          className={`pointer-events-auto w-[96px] h-[96px] rounded-full border-4 flex items-center justify-center shadow-2xl touch-none transition-transform ${
            isRecordingPtt
              ? 'bg-[#DC2626] border-white text-white scale-110'
              : 'bg-[#FFB800] border-[#08090B] text-black active:scale-95'
          }`}
        >
          <Mic className="w-11 h-11 stroke-[2.75]" />
        </button>

        {/* Right: Red SOS Button (Hold 2 seconds -> Instant Crash Alert, No Countdown) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            startSosHold();
          }}
          onPointerUp={() => cancelSosHold()}
          onPointerCancel={() => cancelSosHold()}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              startSosHold();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              cancelSosHold();
            }
          }}
          aria-label="SOS: mantener apretado 2 segundos para enviar accidente"
          className={`pointer-events-auto relative w-[72px] h-[72px] rounded-full bg-[#DC2626] border-[3px] border-[#FCA5A5] text-white flex items-center justify-center shadow-2xl touch-none transition-transform ${
            sosHoldProgress > 0 ? 'scale-110' : 'active:scale-95'
          }`}
        >
          {/* 2-second circular progress ring */}
          {sosHoldProgress > 0 && (
            <svg
              className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
              viewBox="0 0 72 72"
            >
              <circle
                cx="36"
                cy="36"
                r={sosRadius}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeDasharray={sosCircumference}
                strokeDashoffset={sosDashOffset}
                strokeLinecap="round"
              />
            </svg>
          )}
          <ShieldAlert className="w-9 h-9 stroke-[2.75]" />
        </button>
      </div>
    </div>
  );
};
