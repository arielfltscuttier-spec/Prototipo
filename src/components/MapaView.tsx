import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Check,
  Clock,
  Coffee,
  Construction,
  Flag,
  Fuel,
  LocateFixed,
  Mic,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Signal,
  SignalHigh,
  SignalLow,
  Users,
  Volume2,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {
  ONE_TAP_ALERT_CONFIG,
  OneTapAlertCategory,
  OwnSignalState,
  PackAlert,
  RidePhase,
  Rider,
  ROUTE_INFO,
  ROUTE_LATLNG_POINTS,
  Waypoint,
  getLatLngAtProgress,
  haversineKm,
  isRiderOffline,
} from '../data/roadbornData';

type MapLayerFilter = 'todos' | 'motos' | 'alertas' | 'paradas';

export type MapSelection =
  | { type: 'rider'; id: string }
  | { type: 'alert'; id: string }
  | { type: 'waypoint'; id: string }
  | null;

interface MapaViewProps {
  riders: Rider[];
  waypoints: Waypoint[];
  alerts: PackAlert[];
  ridePhase: RidePhase;
  ownSignal: OwnSignalState;
  isSimulating: boolean;
  selection: MapSelection;
  onSelect: (sel: MapSelection) => void;
  onToggleSimulating: () => void;
  onCycleOwnSignal: () => void;
  onSendOneTapAlert: (category: OneTapAlertCategory) => void;
  onSendAudio: (durationSec: number) => void;
  onTriggerRegroup: () => void;
  onSimulateFall: () => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onToggleWaypointDone: (waypointId: string) => void;
  onNotifyRider: (rider: Rider) => void;
  onReconnectRider: (riderId: string) => void;
}

const ONE_TAP_BUTTONS: Array<{
  id: OneTapAlertCategory;
  label: string;
  icon: React.FC<{ className?: string }>;
  className: string;
}> = [
  {
    id: 'accidente',
    label: 'Accidente',
    icon: ShieldAlert,
    className:
      'bg-[#DC2626] text-white border-[#FCA5A5] hover:bg-[#EF4444]',
  },
  {
    id: 'mecanico',
    label: 'Mecánico',
    icon: Wrench,
    className:
      'bg-[#12161E]/95 text-white border-[#F97316] hover:bg-[#1E2430]',
  },
  {
    id: 'nafta',
    label: 'Nafta',
    icon: Fuel,
    className:
      'bg-[#12161E]/95 text-white border-[#38BDF8] hover:bg-[#1E2430]',
  },
  {
    id: 'parada',
    label: 'Pipí/Parada',
    icon: Coffee,
    className:
      'bg-[#12161E]/95 text-white border-[#A78BFA] hover:bg-[#1E2430]',
  },
  {
    id: 'control',
    label: 'Control',
    icon: ShieldCheck,
    className:
      'bg-[#12161E]/95 text-white border-[#FFB800] hover:bg-[#1E2430]',
  },
  {
    id: 'mal_asfalto',
    label: 'Mal asfalto',
    icon: Construction,
    className:
      'bg-[#12161E]/95 text-white border-[#FACC15] hover:bg-[#1E2430]',
  },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildRiderMarkerHtml(
  rider: Rider,
  isSelected: boolean,
  labelBelow: boolean
): string {
  const offline = isRiderOffline(rider);
  const isCaptain = rider.role === 'Road Captain';
  const isTail = rider.role === 'Tail Gunner';
  const isUser = Boolean(rider.isCurrentUser);

  const safeName = escapeHtml(rider.nickname);
  const safeRank = escapeHtml(rider.role);

  let iconSvg = '';
  let badgeBg = '#141923';
  let badgeBorder = isUser ? '#FFFFFF' : '#E2E8F0';
  let badgeSize = 36;
  let accentColor = '#FFFFFF';
  let labelBorder = isSelected ? '#FFB800' : '#434E61';
  let labelBg = 'rgba(10, 12, 16, 0.94)';

  if (offline) {
    badgeBg = '#334155';
    badgeBorder = '#94A3B8';
    accentColor = '#CBD5E1';
    labelBorder = isSelected ? '#FFFFFF' : '#64748B';
    labelBg = 'rgba(15, 23, 42, 0.94)';
    iconSvg = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <line x1="2" y1="2" x2="22" y2="22"></line>
        <path d="M8.5 16.5a5 5 0 0 1 7 0"></path>
        <path d="M5 12.859a10 10 0 0 1 5.17-2.69"></path>
        <path d="M19 12.859a10 10 0 0 0-2.007-1.523"></path>
        <line x1="12" y1="20" x2="12.01" y2="20"></line>
      </svg>`;
  } else if (isCaptain) {
    badgeBg = '#FFB800';
    badgeBorder = '#FFFFFF';
    badgeSize = 44;
    accentColor = '#FFB800';
    labelBorder = '#FFB800';
    iconSvg = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#08090B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="12 2 19 21 12 17 5 21 12 2" fill="#08090B"></polygon>
      </svg>`;
  } else if (isTail) {
    badgeBg = '#EF4444';
    badgeBorder = '#FFFFFF';
    badgeSize = 44;
    accentColor = '#FF6B63';
    labelBorder = '#EF4444';
    iconSvg = `
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="#7F1D1D"></path>
        <path d="M9 12l2 2 4-4"></path>
      </svg>`;
  } else {
    badgeBg = isUser ? '#1E293B' : '#12151B';
    badgeBorder = isUser ? '#FFB800' : '#FFFFFF';
    accentColor = isUser ? '#FFB800' : '#FFFFFF';
    labelBorder = isSelected || isUser ? '#FFB800' : '#434E61';
    iconSvg = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${
        isUser ? '#FFB800' : '#FFFFFF'
      }" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="5.5" cy="17.5" r="3"></circle>
        <circle cx="18.5" cy="17.5" r="3"></circle>
        <path d="M15 6h3l2 5h-5l-3 4H8l-2-4h6"></path>
      </svg>`;
  }

  const ringStyle = isSelected
    ? 'box-shadow: 0 0 0 4px #FFB800, 0 8px 18px rgba(0,0,0,0.85);'
    : 'box-shadow: 0 6px 14px rgba(0,0,0,0.8);';

  const offlineLine = offline
    ? `<div style="margin-top:2px;font-size:10px;font-weight:700;color:#CBD5E1;font-family:'JetBrains Mono',monospace;white-space:nowrap;">Sin señal · última posición hace ${rider.lastReportMinutesAgo} min</div>`
    : '';

  const tagPrefix = isCaptain
    ? 'PUNTA · '
    : isTail
    ? 'CIERRE · '
    : isUser
    ? 'VOS · '
    : '';

  const labelHtml = `
    <div style="
      background:${labelBg};
      border:1.8px solid ${labelBorder};
      border-radius:10px;
      padding:4px 8px;
      text-align:center;
      box-shadow:0 4px 12px rgba(0,0,0,0.85);
      pointer-events:auto;
      opacity:${offline ? '0.94' : '1'};
    ">
      <div style="font-size:12px;font-weight:800;line-height:1.15;color:${
        offline ? '#E2E8F0' : '#FFFFFF'
      };white-space:nowrap;">
        ${safeName}${isUser ? ' (Vos)' : ''}
      </div>
      <div style="font-size:10px;font-weight:700;line-height:1.15;color:${
        offline ? '#94A3B8' : accentColor
      };white-space:nowrap;margin-top:1px;">
        ${tagPrefix}${safeRank}
      </div>
      ${offlineLine}
    </div>
  `;

  const pinHtml = `
    <div style="
      width:${badgeSize}px;
      height:${badgeSize}px;
      border-radius:${isCaptain ? '14px' : isTail ? '12px' : '9999px'};
      background:${badgeBg};
      border:2.5px ${offline ? 'dashed' : 'solid'} ${badgeBorder};
      display:flex;
      align-items:center;
      justify-content:center;
      ${ringStyle}
    ">
      ${iconSvg}
    </div>
  `;

  return `
    <div style="
      display:flex;
      flex-direction:${labelBelow ? 'column' : 'column-reverse'};
      align-items:center;
      gap:4px;
      transform:translate(-50%, ${labelBelow ? '-20px' : 'calc(-100% + 20px)'});
      cursor:pointer;
    ">
      ${pinHtml}
      ${labelHtml}
    </div>
  `;
}

function buildWaypointMarkerHtml(wp: Waypoint, isSelected: boolean): string {
  const safeName = escapeHtml(wp.name.replace(/^[^·]+·\s*/, ''));
  const border = isSelected
    ? '#FFB800'
    : wp.completed
    ? '#22C55E'
    : wp.type === 'combustible'
    ? '#38BDF8'
    : wp.type === 'hotel'
    ? '#C4B5FD'
    : '#FFB800';
  const code =
    wp.type === 'combustible'
      ? 'NAFTA'
      : wp.type === 'hotel'
      ? 'HOTEL'
      : 'COMIDA';

  return `
    <div style="
      display:flex;
      align-items:center;
      gap:6px;
      transform:translate(-14px, -50%);
      cursor:pointer;
    ">
      <div style="
        min-width:28px;
        height:28px;
        padding:0 6px;
        border-radius:8px;
        background:#08090B;
        border:2px solid ${border};
        color:${border};
        font-family:'JetBrains Mono',monospace;
        font-size:10px;
        font-weight:800;
        display:flex;
        align-items:center;
        justify-content:center;
        box-shadow:0 4px 10px rgba(0,0,0,0.85);
      ">${code}</div>
      <div style="
        background:rgba(8,9,11,0.9);
        border:1px solid #434E61;
        border-radius:7px;
        padding:2px 6px;
        color:#E2E8F0;
        font-size:10.5px;
        font-weight:700;
        white-space:nowrap;
      ">${safeName}</div>
    </div>
  `;
}

function buildAlertMarkerHtml(alert: PackAlert, isSelected: boolean): string {
  const bg = alert.pendingSend
    ? '#475569'
    : alert.category === 'accidente'
    ? '#DC2626'
    : alert.category === 'nafta'
    ? '#0EA5E9'
    : alert.category === 'mecanico'
    ? '#F97316'
    : alert.category === 'parada'
    ? '#8B5CF6'
    : alert.category === 'audio'
    ? '#22C55E'
    : '#FFB800';
  const fg =
    alert.pendingSend ||
    alert.category === 'accidente' ||
    alert.category === 'parada'
      ? '#FFFFFF'
      : '#08090B';
  const symbol = alert.category === 'audio' ? '♫' : '!';

  return `
    <div style="
      width:34px;
      height:34px;
      border-radius:10px;
      background:${bg};
      border:2.5px ${alert.pendingSend ? 'dashed' : 'solid'} ${
    isSelected ? '#FFFFFF' : '#08090B'
  };
      color:${fg};
      font-family:'JetBrains Mono',monospace;
      font-weight:900;
      font-size:16px;
      display:flex;
      align-items:center;
      justify-content:center;
      transform:translate(-50%, -50%);
      box-shadow:0 6px 14px rgba(0,0,0,0.85);
      cursor:pointer;
    ">${symbol}</div>
  `;
}

export const MapaView: React.FC<MapaViewProps> = ({
  riders,
  waypoints,
  alerts,
  ridePhase,
  ownSignal,
  isSimulating,
  selection,
  onSelect,
  onToggleSimulating,
  onCycleOwnSignal,
  onSendOneTapAlert,
  onSendAudio,
  onTriggerRegroup,
  onSimulateFall,
  onAcknowledgeAlert,
  onToggleWaypointDone,
  onNotifyRider,
  onReconnectRider,
}) => {
  const [layer, setLayer] = useState<MapLayerFilter>('todos');
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  // 3-second cancellable confirmation state for 1-tap alert bar
  const [pendingAlert, setPendingAlert] = useState<{
    category: OneTapAlertCategory;
    remainingMs: number;
  } | null>(null);

  // Walkie-Talkie Push-To-Talk recording state
  const [isRecordingPtt, setIsRecordingPtt] = useState(false);
  const [pttElapsedMs, setPttElapsedMs] = useState(0);
  const pttStartRef = useRef<number | null>(null);
  const [playingLatestAudio, setPlayingLatestAudio] = useState(false);

  const currentUser = useMemo(
    () => riders.find((r) => r.isCurrentUser) ?? riders[1],
    [riders]
  );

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
  const offlineCount = riders.length - connectedCount;

  const latestAudioAlert = useMemo(
    () => alerts.find((a) => a.category === 'audio') ?? null,
    [alerts]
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

  const currentKm = Math.round(currentUser.routeProgress * ROUTE_INFO.totalKm);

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

  // 3-second countdown ticker for one-tap alert confirmation
  useEffect(() => {
    if (!pendingAlert) return;
    if (pendingAlert.remainingMs <= 0) {
      const cat = pendingAlert.category;
      setPendingAlert(null);
      onSendOneTapAlert(cat);
      return;
    }
    const timer = window.setTimeout(() => {
      setPendingAlert((prev) =>
        prev ? { ...prev, remainingMs: Math.max(0, prev.remainingMs - 50) } : null
      );
    }, 50);
    return () => window.clearTimeout(timer);
  }, [pendingAlert, onSendOneTapAlert]);

  // Walkie-talkie live duration ticker while held down
  useEffect(() => {
    if (!isRecordingPtt) return;
    const interval = window.setInterval(() => {
      if (pttStartRef.current !== null) {
        setPttElapsedMs(Date.now() - pttStartRef.current);
      }
    }, 80);
    return () => window.clearInterval(interval);
  }, [isRecordingPtt]);

  // Auto-stop simulated audio playback chip
  useEffect(() => {
    if (!playingLatestAudio || !latestAudioAlert) return;
    const ms = Math.max(1500, (latestAudioAlert.audioDurationSec ?? 3) * 1000);
    const timer = window.setTimeout(() => setPlayingLatestAudio(false), ms);
    return () => window.clearTimeout(timer);
  }, [playingLatestAudio, latestAudioAlert]);

  const startPttRecording = () => {
    if (isRecordingPtt) return;
    pttStartRef.current = Date.now();
    setPttElapsedMs(0);
    setIsRecordingPtt(true);
  };

  const stopAndSendPtt = () => {
    if (!isRecordingPtt) return;
    const elapsedMs =
      pttStartRef.current !== null ? Date.now() - pttStartRef.current : 1000;
    pttStartRef.current = null;
    setIsRecordingPtt(false);
    setPttElapsedMs(0);
    const durationSec = Math.max(1, Math.min(30, Math.round(elapsedMs / 1000)));
    onSendAudio(durationSec);
  };

  // Initialize Leaflet map centered on Paraguay with OpenStreetMap tiles
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: ROUTE_INFO.defaultCenter,
      zoom: ROUTE_INFO.defaultZoom,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      minZoom: 6,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const riderCoords = riders.map((r) => getLatLngAtProgress(r.routeProgress));
    const bounds = L.latLngBounds(riderCoords);
    map.fitBounds(bounds, {
      paddingTopLeft: [50, 70],
      paddingBottomRight: [90, 175],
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

  // Draw route polylines on Leaflet map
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

  // Render interactive Leaflet markers for Waypoints, Alerts, and 8 Riders
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    const showWaypoints = layer === 'todos' || layer === 'paradas';
    const showAlerts = layer === 'todos' || layer === 'alertas';
    const showRiders = layer === 'todos' || layer === 'motos';

    if (showWaypoints) {
      waypoints.forEach((wp) => {
        const pos = getLatLngAtProgress(wp.routeProgress);
        const isSelected =
          selection?.type === 'waypoint' && selection.id === wp.id;
        const icon = L.divIcon({
          className: 'roadborn-marker-icon',
          html: buildWaypointMarkerHtml(wp, isSelected),
          iconSize: [0, 0],
        });
        const marker = L.marker(pos, { icon, zIndexOffset: 100 });
        marker.on('click', () => onSelect({ type: 'waypoint', id: wp.id }));
        marker.addTo(group);
      });
    }

    if (showAlerts) {
      alerts.forEach((al) => {
        const [lat, lng] = getLatLngAtProgress(al.routeProgress);
        const isSelected =
          selection?.type === 'alert' && selection.id === al.id;
        const icon = L.divIcon({
          className: 'roadborn-marker-icon',
          html: buildAlertMarkerHtml(al, isSelected),
          iconSize: [0, 0],
        });
        const marker = L.marker([lat - 0.012, lng], {
          icon,
          zIndexOffset: 250,
        });
        marker.on('click', () => onSelect({ type: 'alert', id: al.id }));
        marker.addTo(group);
      });
    }

    if (showRiders) {
      riders.forEach((rider, index) => {
        const pos = getLatLngAtProgress(rider.routeProgress);
        const isSelected =
          selection?.type === 'rider' && selection.id === rider.id;
        const isPriority =
          rider.role === 'Road Captain' ||
          rider.role === 'Tail Gunner' ||
          Boolean(rider.isCurrentUser);
        const labelBelow = index % 2 === 1;

        const icon = L.divIcon({
          className: 'roadborn-marker-icon',
          html: buildRiderMarkerHtml(rider, isSelected, labelBelow),
          iconSize: [0, 0],
        });

        const zOffset = isSelected
          ? 900
          : rider.role === 'Road Captain'
          ? 700
          : rider.role === 'Tail Gunner'
          ? 680
          : isPriority
          ? 600
          : isRiderOffline(rider)
          ? 420
          : 500;

        const marker = L.marker(pos, { icon, zIndexOffset: zOffset });
        marker.on('click', () => onSelect({ type: 'rider', id: rider.id }));
        marker.addTo(group);
      });
    }
  }, [riders, waypoints, alerts, layer, selection, onSelect]);

  // Smoothly pan map when selecting a specific pin
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selection) return;
    if (selection.type === 'rider') {
      const target = riders.find((r) => r.id === selection.id);
      if (target) {
        map.panTo(getLatLngAtProgress(target.routeProgress), { animate: true });
      }
    } else if (selection.type === 'waypoint') {
      const target = waypoints.find((w) => w.id === selection.id);
      if (target) {
        map.panTo(getLatLngAtProgress(target.routeProgress), { animate: true });
      }
    } else if (selection.type === 'alert') {
      const target = alerts.find((a) => a.id === selection.id);
      if (target) {
        map.panTo(getLatLngAtProgress(target.routeProgress), { animate: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection]);

  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();

  const handleCenterOnPack = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const coords = riders.map((r) => getLatLngAtProgress(r.routeProgress));
    map.fitBounds(L.latLngBounds(coords), {
      paddingTopLeft: [50, 70],
      paddingBottomRight: [90, 175],
      maxZoom: 11,
      animate: true,
    });
  };

  const selectedRider =
    selection?.type === 'rider'
      ? riders.find((r) => r.id === selection.id) ?? null
      : null;
  const selectedAlert =
    selection?.type === 'alert'
      ? alerts.find((a) => a.id === selection.id) ?? null
      : null;
  const selectedWaypoint =
    selection?.type === 'waypoint'
      ? waypoints.find((w) => w.id === selection.id) ?? null
      : null;

  const signalMeta =
    ownSignal === 'fuerte'
      ? {
          label: '4G · Fuerte',
          sub: `Paraguay · Km ${currentKm} · Tocá para simular`,
          textClass: 'text-[#4ADE80]',
          borderClass: 'border-[var(--rb-border)]',
          Icon: SignalHigh,
        }
      : ownSignal === 'media'
      ? {
          label: '3G · Media',
          sub: `Paraguay · Km ${currentKm} · Tocá para simular`,
          textClass: 'text-[var(--rb-accent)]',
          borderClass: 'border-[var(--rb-accent)]',
          Icon: Signal,
        }
      : ownSignal === 'debil'
      ? {
          label: 'Débil · GPS',
          sub: `Paraguay · Km ${currentKm} · Tocá para simular`,
          textClass: 'text-[#FB923C]',
          borderClass: 'border-[#F97316]',
          Icon: SignalLow,
        }
      : {
          label: 'Sin señal',
          sub: 'Envíos quedan Pendiente de envío',
          textClass: 'text-[#FF5A52]',
          borderClass: 'border-[#EF4444]',
          Icon: WifiOff,
        };
  const SignalIcon = signalMeta.Icon;

  const phaseText =
    ridePhase === 'reagrupando'
      ? 'Reagrupando'
      : ridePhase === 'en_parada'
      ? 'En parada'
      : 'En formación';

  const pttSecondsDisplay = Math.floor(pttElapsedMs / 1000);
  const pttFormatted = `0:${String(pttSecondsDisplay).padStart(2, '0')}`;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6 space-y-4">
      {/* Top Status Bar: Motos conectadas · Distancia punta a cierre · Señal propia */}
      <section
        aria-label="Estado del pelotón y señal"
        className="rounded-2xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-3.5 sm:p-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {/* 1. Cantidad de motos conectadas */}
          <div className="rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border)] px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[var(--rb-text-muted)]">
                Motos conectadas
              </div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-white mt-0.5 leading-none">
                <span className="text-[#4ADE80]">{connectedCount}</span>
                <span className="text-[var(--rb-text-muted)] text-xl">
                  /{riders.length}
                </span>
              </div>
              <div className="text-xs font-semibold text-[var(--rb-text-secondary)] mt-1">
                {offlineCount > 0
                  ? `${offlineCount} sin señal (> 3 min)`
                  : 'Todo el grupo en línea'}
              </div>
            </div>
            <Users className="w-7 h-7 text-[#4ADE80] shrink-0" />
          </div>

          {/* 2. Distancia entre punta (Road Captain) y cierre (Tail Gunner) */}
          <div className="rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border)] px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[var(--rb-text-muted)]">
                Punta a cierre
              </div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-[var(--rb-accent)] mt-0.5 leading-none">
                {puntaToCierreKm}
                <span className="text-base font-bold text-white ml-1">km</span>
              </div>
              <div className="text-xs font-semibold text-[var(--rb-text-secondary)] mt-1">
                {roadCaptain.nickname} a {tailGunner.nickname} · {phaseText}
              </div>
            </div>
            <div className="flex flex-col items-center gap-1 shrink-0 text-[10px] font-mono-tabular font-extrabold">
              <span className="text-[var(--rb-accent)]">P1</span>
              <span className="w-0.5 h-3 bg-[var(--rb-border-strong)]" />
              <span className="text-[#EF4444]">C8</span>
            </div>
          </div>

          {/* 3. Indicador de señal propia (clickable to simulate 4G -> 3G -> Débil -> Sin señal) */}
          <button
            type="button"
            onClick={onCycleOwnSignal}
            className={`glove-btn rounded-2xl bg-[var(--rb-surface-elevated)] border-2 ${signalMeta.borderClass} hover:border-[var(--rb-accent)] px-4 py-3 flex items-center justify-between gap-3 text-left`}
            title="Tocá para cambiar estado de señal propia (incluye Sin señal)"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--rb-text-muted)]">
                Señal propia
              </div>
              <div
                className={`font-display text-2xl sm:text-3xl font-extrabold mt-0.5 leading-none ${signalMeta.textClass}`}
              >
                {signalMeta.label}
              </div>
              <div className="text-xs font-mono-tabular text-[var(--rb-text-secondary)] mt-1 truncate">
                {signalMeta.sub}
              </div>
            </div>
            <SignalIcon className={`w-8 h-8 shrink-0 ${signalMeta.textClass}`} />
          </button>
        </div>
      </section>

      {/* Main Responsive Layout: Leaflet Map with Overlaid 1-Tap Bar + PTT + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Interactive Map Filter Controls (64px glove buttons) */}
          <div
            className="grid grid-cols-4 gap-2"
            role="tablist"
            aria-label="Capas del mapa"
          >
            {(
              [
                { id: 'todos', label: 'Todo' },
                { id: 'motos', label: `Motos (${riders.length})` },
                { id: 'alertas', label: `Alertas (${alerts.length})` },
                { id: 'paradas', label: 'Paradas' },
              ] as Array<{ id: MapLayerFilter; label: string }>
            ).map((tab) => {
              const active = layer === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLayer(tab.id)}
                  className={`glove-btn rounded-2xl px-2 sm:px-4 font-bold text-sm sm:text-base border-2 whitespace-nowrap truncate ${
                    active
                      ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                      : 'bg-[var(--rb-surface)] text-white border-[var(--rb-border)] hover:border-[var(--rb-border-strong)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Real Leaflet OpenStreetMap Container with Fixed 1-Tap Bar & Round Walkie-Talkie */}
          <div className="relative rounded-3xl bg-[#0B0F15] border-2 border-[var(--rb-border-strong)] overflow-hidden h-[580px] sm:h-[630px]">
            <div
              ref={mapContainerRef}
              className="roadborn-leaflet-map w-full h-full z-0"
              aria-label="Mapa OpenStreetMap de Paraguay con la ruta y las 8 motos del club"
            />

            {/* Top-Left Compact Role Legend */}
            <div className="absolute top-3 left-3 z-[400] pointer-events-none bg-[#08090B]/92 border border-[var(--rb-border-strong)] rounded-xl px-3.5 py-2 text-xs text-white flex flex-wrap items-center gap-x-3 gap-y-1 max-w-[calc(100%-92px)]">
              <span className="font-bold text-[var(--rb-accent)]">
                Dorado: Road Captain
              </span>
              <span aria-hidden="true" className="text-[var(--rb-text-muted)]">
                ·
              </span>
              <span className="font-bold text-[#FF6B63]">
                Rojo: Tail Gunner
              </span>
              <span aria-hidden="true" className="text-[var(--rb-text-muted)]">
                ·
              </span>
              <span className="font-semibold text-[#94A3B8]">
                Gris: Sin señal (&gt;3 min)
              </span>
            </div>

            {/* Right-Side 64px Glove Map Controls */}
            <div className="absolute top-3 right-3 z-[400] flex flex-col gap-2">
              <button
                type="button"
                onClick={handleZoomIn}
                className="glove-btn w-16 h-16 rounded-2xl bg-[#12151B]/95 border-2 border-[var(--rb-border-strong)] text-white flex items-center justify-center hover:border-[var(--rb-accent)] shadow-lg"
                aria-label="Acercar mapa"
              >
                <Plus className="w-7 h-7 stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                className="glove-btn w-16 h-16 rounded-2xl bg-[#12151B]/95 border-2 border-[var(--rb-border-strong)] text-white flex items-center justify-center hover:border-[var(--rb-accent)] shadow-lg"
                aria-label="Alejar mapa"
              >
                <Minus className="w-7 h-7 stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={handleCenterOnPack}
                className="glove-btn w-16 h-16 rounded-2xl bg-[#12151B]/95 border-2 border-[var(--rb-border-strong)] text-[var(--rb-accent)] flex items-center justify-center hover:border-[var(--rb-accent)] shadow-lg"
                aria-label="Centrar en el pelotón"
                title="Centrar en el pelotón"
              >
                <LocateFixed className="w-7 h-7 stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={onToggleSimulating}
                className={`glove-btn w-16 h-16 rounded-2xl border-2 flex items-center justify-center shadow-lg ${
                  isSimulating
                    ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                    : 'bg-[#12151B]/95 text-white border-[var(--rb-border-strong)]'
                }`}
                aria-label={
                  isSimulating
                    ? 'Pausar movimiento del pelotón'
                    : 'Reanudar movimiento del pelotón'
                }
                title={
                  isSimulating
                    ? 'Pausar avance simulado'
                    : 'Reanudar avance simulado'
                }
              >
                {isSimulating ? (
                  <Pause className="w-7 h-7 stroke-[2.5]" />
                ) : (
                  <Play className="w-7 h-7 stroke-[2.5]" />
                )}
              </button>
            </div>

            {/* Latest Group Audio Pill-Free Bar (Bottom-Left above 1-tap bar) */}
            {latestAudioAlert && !isRecordingPtt && (
              <div className="absolute left-3 bottom-[164px] sm:bottom-[96px] z-[450] max-w-[calc(100%-122px)]">
                <button
                  type="button"
                  onClick={() => setPlayingLatestAudio((p) => !p)}
                  className="glove-btn min-h-[64px] rounded-2xl bg-[#0A0C10]/95 border-2 border-[#22C55E] px-3.5 py-2 flex items-center gap-3 text-left shadow-xl hover:bg-[#141A24]"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#132A1B] text-[#4ADE80] flex items-center justify-center shrink-0">
                    {playingLatestAudio ? (
                      <Volume2 className="w-5 h-5" />
                    ) : (
                      <Play className="w-5 h-5 fill-current" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                      {playingLatestAudio
                        ? `Reproduciendo audio de ${latestAudioAlert.senderNickname}...`
                        : `Audio · ${latestAudioAlert.senderNickname} (0:${String(
                            latestAudioAlert.audioDurationSec ?? 3
                          ).padStart(2, '0')})`}
                    </div>
                    <div className="text-xs font-mono-tabular font-bold text-[#4ADE80] truncate">
                      {latestAudioAlert.pendingSend
                        ? 'Pendiente de envío · Sin señal'
                        : `Escuchado por ${latestAudioAlert.listenedByCount ?? 1}`}
                    </div>
                  </div>
                </button>
              </div>
            )}

            {/* Active Walkie-Talkie Recording Live Indicator */}
            {isRecordingPtt && (
              <div
                role="status"
                aria-live="assertive"
                className="absolute left-3 right-[112px] bottom-[164px] sm:bottom-[96px] z-[460] rounded-2xl bg-[#2A0E0E]/95 border-2 border-[#FF3B30] px-4 py-3 shadow-2xl flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Mic className="w-7 h-7 text-[#FF5A52] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-extrabold text-white leading-tight">
                      Grabando audio al grupo...
                    </div>
                    <div className="text-xs font-mono-tabular text-[#FCA5A5] mt-0.5">
                      Soltá el botón para enviar
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-2xl font-extrabold text-white shrink-0">
                  {pttFormatted}
                </span>
              </div>
            )}

            {/* Big Round Walkie-Talkie Push-To-Talk Button (88px x 88px glove-ready circle) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                startPttRecording();
              }}
              onPointerUp={() => stopAndSendPtt()}
              onPointerCancel={() => stopAndSendPtt()}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  startPttRecording();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  stopAndSendPtt();
                }
              }}
              aria-label="Walkie-talkie: mantener apretado para grabar audio al grupo"
              className={`absolute right-3 bottom-[158px] sm:bottom-[92px] z-[460] w-[88px] h-[88px] rounded-full border-4 flex flex-col items-center justify-center gap-0.5 select-none touch-none shadow-2xl transition-transform ${
                isRecordingPtt
                  ? 'bg-[#DC2626] border-white text-white scale-105'
                  : 'bg-[var(--rb-accent)] border-[#08090B] text-black hover:bg-[var(--rb-accent-hover)] active:scale-95'
              }`}
            >
              <Mic className="w-8 h-8 stroke-[2.6]" />
              <span className="text-[11px] font-extrabold leading-none tracking-tight">
                {isRecordingPtt ? pttFormatted : 'HABLAR'}
              </span>
            </button>

            {/* Fixed Over-Map 1-Tap Alert Bar (6 Big Glove Buttons >= 64px) */}
            <div
              aria-label="Barra rápida de alertas de un toque"
              className="absolute inset-x-2 bottom-2 z-[450] rounded-2xl bg-[#08090B]/92 backdrop-blur-md border-2 border-[var(--rb-border-strong)] p-1.5 sm:p-2 shadow-2xl"
            >
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 sm:gap-2">
                {ONE_TAP_BUTTONS.map((btn) => {
                  const Icon = btn.icon;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() =>
                        setPendingAlert({ category: btn.id, remainingMs: 3000 })
                      }
                      className={`glove-btn min-h-[64px] rounded-xl border-2 px-1.5 py-2 flex flex-col items-center justify-center gap-1 font-extrabold text-xs sm:text-[13px] leading-none whitespace-nowrap ${btn.className}`}
                    >
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5] shrink-0" />
                      <span className="truncate max-w-full">{btn.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3-Second Cancellable Confirmation Overlay */}
            {pendingAlert && (
              <div
                role="alertdialog"
                aria-modal="true"
                aria-label="Confirmación de envío en 3 segundos"
                className="absolute inset-0 z-[500] bg-black/82 backdrop-blur-sm p-4 sm:p-6 flex items-center justify-center"
              >
                <div
                  className={`w-full max-w-md rounded-3xl bg-[#12151B] border-4 p-5 sm:p-6 space-y-5 shadow-2xl ${
                    pendingAlert.category === 'accidente'
                      ? 'border-[#EF4444]'
                      : 'border-[var(--rb-accent)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono-tabular font-bold text-[var(--rb-accent)]">
                        Enviando alerta en{' '}
                        {Math.max(1, Math.ceil(pendingAlert.remainingMs / 1000))}{' '}
                        s...
                      </p>
                      <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight mt-0.5">
                        {ONE_TAP_ALERT_CONFIG[pendingAlert.category].label}
                      </h2>
                    </div>
                    <div
                      className={`w-16 h-16 rounded-2xl font-mono-tabular text-3xl font-extrabold flex items-center justify-center shrink-0 ${
                        pendingAlert.category === 'accidente'
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-[var(--rb-accent)] text-black'
                      }`}
                    >
                      {Math.max(1, Math.ceil(pendingAlert.remainingMs / 1000))}
                    </div>
                  </div>

                  {/* Live 3s countdown bar */}
                  <div className="h-3.5 w-full rounded-full bg-[#08090B] overflow-hidden border border-[var(--rb-border-strong)]">
                    <div
                      className={`h-full transition-all duration-75 ${
                        pendingAlert.category === 'accidente'
                          ? 'bg-[#EF4444]'
                          : 'bg-[var(--rb-accent)]'
                      }`}
                      style={{
                        width: `${Math.max(
                          0,
                          (pendingAlert.remainingMs / 3000) * 100
                        )}%`,
                      }}
                    />
                  </div>

                  {ownSignal === 'sin_senal' ? (
                    <div className="rounded-xl bg-[#2A180D] border border-[#F97316] px-3.5 py-2.5 flex items-center gap-2.5 text-sm font-bold text-[#FDBA74]">
                      <Clock className="w-5 h-5 shrink-0" />
                      <span>
                        Sin señal ahora: quedará marcada como &ldquo;Pendiente de
                        envío&rdquo;.
                      </span>
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--rb-text-secondary)]">
                      Se publicará en Alertas firmada con tu Road Name, rango y
                      hora actual (Km {currentKm}).
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setPendingAlert(null)}
                    className="glove-btn w-full min-h-[72px] rounded-2xl bg-[#1A1F28] border-2 border-white text-white font-extrabold text-xl flex items-center justify-center gap-2.5 hover:bg-[#262E3B]"
                  >
                    <X className="w-7 h-7 stroke-[2.75]" />
                    Cancelar envío
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Secondary Pack Action Row: Reagrupe + Prueba Simular caída */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onTriggerRegroup}
              className="glove-btn w-full min-h-[68px] rounded-2xl bg-[var(--rb-surface-elevated)] text-white border-2 border-[var(--rb-border-strong)] px-5 font-bold text-lg flex items-center justify-center gap-3 hover:border-[var(--rb-accent)] whitespace-nowrap"
            >
              <Users className="w-7 h-7 stroke-[2.25] text-[var(--rb-accent)] shrink-0" />
              Pedir reagrupe
            </button>

            <button
              type="button"
              onClick={onSimulateFall}
              className="glove-btn w-full min-h-[68px] rounded-2xl bg-[#2A0E0E] text-white border-2 border-[#EF4444] px-5 font-extrabold text-lg flex items-center justify-center gap-3 hover:bg-[#3B1313] whitespace-nowrap"
            >
              <ShieldAlert className="w-7 h-7 stroke-[2.5] text-[#FF5A52] shrink-0" />
              Simular caída
            </button>
          </div>
        </div>

        {/* Right Column (Desktop) / Below Map (Mobile): Selection Inspector or Live Pack List */}
        <aside className="lg:col-span-4 space-y-4">
          {selectedRider ? (
            <div
              className={`rounded-3xl bg-[var(--rb-surface)] border-2 p-5 space-y-4 ${
                isRiderOffline(selectedRider)
                  ? 'border-[#64748B]'
                  : selectedRider.role === 'Road Captain'
                  ? 'border-[var(--rb-accent)]'
                  : selectedRider.role === 'Tail Gunner'
                  ? 'border-[#EF4444]'
                  : 'border-[var(--rb-border-strong)]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p
                    className={`text-sm font-bold ${
                      isRiderOffline(selectedRider)
                        ? 'text-[#94A3B8]'
                        : selectedRider.role === 'Road Captain'
                        ? 'text-[var(--rb-accent)]'
                        : selectedRider.role === 'Tail Gunner'
                        ? 'text-[#FF6B63]'
                        : 'text-[var(--rb-text-secondary)]'
                    }`}
                  >
                    Posición #{selectedRider.position} · {selectedRider.role}
                  </p>
                  <h2 className="font-display text-3xl font-extrabold text-white leading-tight mt-0.5">
                    {selectedRider.nickname}
                  </h2>
                  <p className="text-base text-[var(--rb-text-secondary)]">
                    {selectedRider.fullName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelect(null)}
                  className="glove-btn min-w-[64px] rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border)] text-white flex items-center justify-center"
                  aria-label="Cerrar detalle de motero"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {isRiderOffline(selectedRider) && (
                <div className="rounded-2xl bg-[#1E293B] border border-[#64748B] p-3.5 flex items-start gap-3">
                  <WifiOff className="w-6 h-6 text-[#CBD5E1] shrink-0 mt-0.5" />
                  <div className="text-sm font-bold text-[#E2E8F0]">
                    Sin señal · última posición hace{' '}
                    {selectedRider.lastReportMinutesAgo} min
                  </div>
                </div>
              )}

              <div className="border-t border-[var(--rb-border)] pt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--rb-text-muted)]">Moto</span>
                  <span className="font-semibold text-white text-right">
                    {selectedRider.bike}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--rb-text-muted)]">Velocidad</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {isRiderOffline(selectedRider)
                      ? 'Sin reporte'
                      : `${selectedRider.speedKmh} km/h`}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--rb-text-muted)]">
                    Último reporte
                  </span>
                  <span className="font-mono-tabular font-bold text-white">
                    {selectedRider.lastReportMinutesAgo === 0
                      ? 'En vivo ahora'
                      : `Hace ${selectedRider.lastReportMinutesAgo} min`}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--rb-text-muted)]">
                    Combustible
                  </span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      selectedRider.fuelPercent <= 25
                        ? 'text-[#38BDF8]'
                        : 'text-white'
                    }`}
                  >
                    {selectedRider.fuelPercent}% · ~{selectedRider.rangeKm} km
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--rb-text-muted)]">
                    Grupo sanguíneo
                  </span>
                  <span className="font-mono-tabular font-bold text-white">
                    {selectedRider.bloodType}
                  </span>
                </div>
              </div>

              {isRiderOffline(selectedRider) ? (
                <button
                  type="button"
                  onClick={() => onReconnectRider(selectedRider.id)}
                  className="glove-btn w-full rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border-strong)] text-white font-extrabold text-base px-5 flex items-center justify-center gap-2.5 hover:border-[var(--rb-accent)]"
                >
                  <Radio className="w-6 h-6 text-[var(--rb-accent)]" />
                  Simular reconexión de señal
                </button>
              ) : (
                !selectedRider.isCurrentUser && (
                  <button
                    type="button"
                    onClick={() => onNotifyRider(selectedRider)}
                    className="glove-btn w-full rounded-2xl bg-[var(--rb-accent)] text-black font-extrabold text-base px-5 flex items-center justify-center gap-2.5 hover:bg-[var(--rb-accent-hover)]"
                  >
                    <Radio className="w-6 h-6 stroke-[2.5]" />
                    Enviar señal por intercom
                  </button>
                )
              )}
            </div>
          ) : selectedAlert ? (
            <div className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {selectedAlert.category === 'accidente' ? (
                    <ShieldAlert className="w-8 h-8 text-[#FF3B30] shrink-0" />
                  ) : selectedAlert.category === 'nafta' ? (
                    <Fuel className="w-8 h-8 text-[#38BDF8] shrink-0" />
                  ) : selectedAlert.category === 'mecanico' ? (
                    <Wrench className="w-8 h-8 text-[#F97316] shrink-0" />
                  ) : selectedAlert.category === 'audio' ? (
                    <Mic className="w-8 h-8 text-[#4ADE80] shrink-0" />
                  ) : (
                    <AlertTriangle className="w-8 h-8 text-[var(--rb-accent)] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--rb-text-muted)]">
                      {selectedAlert.senderNickname} • {selectedAlert.senderRank}{' '}
                      • {selectedAlert.sentTime}
                    </p>
                    <h2 className="font-display text-2xl font-extrabold text-white leading-tight mt-0.5">
                      {selectedAlert.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelect(null)}
                  className="glove-btn min-w-[64px] rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border)] text-white flex items-center justify-center shrink-0"
                  aria-label="Cerrar detalle de alerta"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {selectedAlert.pendingSend && (
                <div className="rounded-xl bg-[#2A180D] border border-[#F97316] px-3.5 py-2.5 flex items-center gap-2 text-sm font-bold text-[#FDBA74]">
                  <Clock className="w-5 h-5 shrink-0" />
                  <span>Pendiente de envío · sin señal</span>
                </div>
              )}

              <p className="text-base text-[var(--rb-text-secondary)] leading-relaxed">
                {selectedAlert.detail}
              </p>

              <p className="text-sm font-mono-tabular text-[var(--rb-text-muted)]">
                {selectedAlert.category === 'audio'
                  ? selectedAlert.pendingSend
                    ? 'Audio en cola · Pendiente de envío'
                    : `Audio 0:${String(
                        selectedAlert.audioDurationSec ?? 3
                      ).padStart(2, '0')} · Escuchado por ${
                        selectedAlert.listenedByCount ?? 1
                      }`
                  : `Km ${selectedAlert.km} · Confirmado por ${selectedAlert.acknowledgedBy.length} de ${riders.length}`}
              </p>

              <button
                type="button"
                onClick={() => onAcknowledgeAlert(selectedAlert.id)}
                className={`glove-btn w-full rounded-2xl border-2 font-extrabold text-base px-5 flex items-center justify-center gap-2.5 ${
                  selectedAlert.acknowledgedBy.includes('Halcón')
                    ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                    : 'bg-[var(--rb-accent)] border-[#FFD566] text-black'
                }`}
              >
                <Check className="w-6 h-6 stroke-[2.75]" />
                {selectedAlert.acknowledgedBy.includes('Halcón')
                  ? 'Confirmado por vos'
                  : 'Entendido'}
              </button>
            </div>
          ) : selectedWaypoint ? (
            <div className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {selectedWaypoint.type === 'combustible' ? (
                    <Fuel className="w-8 h-8 text-[#38BDF8] shrink-0" />
                  ) : (
                    <Flag className="w-8 h-8 text-[var(--rb-accent)] shrink-0" />
                  )}
                  <div>
                    <p className="text-xs font-bold text-[var(--rb-text-muted)] font-mono-tabular">
                      Parada {selectedWaypoint.order} · Km {selectedWaypoint.km}{' '}
                      · {selectedWaypoint.altitudeM} msnm
                    </p>
                    <h2 className="font-display text-2xl font-extrabold text-white leading-tight mt-0.5">
                      {selectedWaypoint.name}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelect(null)}
                  className="glove-btn min-w-[64px] rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border)] text-white flex items-center justify-center"
                  aria-label="Cerrar detalle de parada"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <p className="text-base text-[var(--rb-text-secondary)] leading-relaxed">
                {selectedWaypoint.notes}
              </p>

              <div className="text-sm text-[var(--rb-text-muted)] flex items-center gap-2 font-mono-tabular">
                <span>Hora estimada {selectedWaypoint.eta}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {selectedWaypoint.hasFuel
                    ? 'Con estación de nafta'
                    : 'Sin combustible'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onToggleWaypointDone(selectedWaypoint.id)}
                className={`glove-btn w-full rounded-2xl border-2 font-extrabold text-base px-5 flex items-center justify-center gap-2.5 ${
                  selectedWaypoint.completed
                    ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                    : 'bg-[var(--rb-surface-elevated)] border-[var(--rb-border-strong)] text-white hover:border-[var(--rb-accent)]'
                }`}
              >
                <Check className="w-6 h-6 stroke-[2.75]" />
                {selectedWaypoint.completed
                  ? 'Parada completada'
                  : 'Marcar como alcanzada'}
              </button>
            </div>
          ) : (
            <div className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border)] p-5 space-y-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  8 motos en formación
                </h2>
                <p className="text-sm text-[var(--rb-text-muted)] mt-0.5">
                  Tocá una moto para centrar y ver estado de señal.
                </p>
              </div>

              <div className="divide-y divide-[var(--rb-border)]">
                {riders.map((rider) => {
                  const offline = isRiderOffline(rider);
                  const isCaptain = rider.role === 'Road Captain';
                  const isTail = rider.role === 'Tail Gunner';
                  return (
                    <button
                      key={rider.id}
                      type="button"
                      onClick={() => onSelect({ type: 'rider', id: rider.id })}
                      className="glove-btn w-full py-2.5 px-2 flex items-center justify-between gap-3 text-left hover:bg-[var(--rb-surface-elevated)] rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-base font-bold text-white truncate">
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
                          {rider.isCurrentUser ? ' (Vos)' : ''} ·{' '}
                          <span className="font-normal text-[var(--rb-text-secondary)]">
                            {rider.role}
                          </span>
                        </div>
                        <div className="text-xs font-mono-tabular mt-0.5 truncate">
                          {offline ? (
                            <span className="text-[#94A3B8] font-bold">
                              Sin señal · última posición hace{' '}
                              {rider.lastReportMinutesAgo} min
                            </span>
                          ) : (
                            <span className="text-[var(--rb-text-muted)]">
                              {rider.speedKmh} km/h · Nafta {rider.fuelPercent}%
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`font-mono-tabular text-xs font-extrabold shrink-0 ${
                          offline
                            ? 'text-[#94A3B8]'
                            : isCaptain
                            ? 'text-[var(--rb-accent)]'
                            : isTail
                            ? 'text-[#FF6B63]'
                            : 'text-[#4ADE80]'
                        }`}
                      >
                        {offline
                          ? 'OFF'
                          : isCaptain
                          ? 'PUNTA'
                          : isTail
                          ? 'CIERRE'
                          : 'OK'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
