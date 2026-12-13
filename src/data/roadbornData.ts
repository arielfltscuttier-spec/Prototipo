export type TabId = 'mapa' | 'viaje' | 'alertas' | 'ficha';

export type RiderRole =
  | 'Road Captain'
  | 'Tail Gunner'
  | 'Presidente'
  | 'Vicepresidente'
  | 'Sargento de Armas'
  | 'Secretario'
  | 'Tesorero'
  | 'Member';

export type RiderStatus = 'en_ruta' | 'parado' | 'combustible_bajo';

export type OneTapAlertCategory =
  | 'accidente'
  | 'mecanico'
  | 'nafta'
  | 'parada'
  | 'control'
  | 'mal_asfalto';

export type AlertCategory = OneTapAlertCategory | 'audio';

export type RidePhase = 'en_ruta' | 'en_parada' | 'reagrupando';

export type OwnSignalState = 'fuerte' | 'media' | 'debil' | 'sin_senal';

export const OFFLINE_THRESHOLD_MINUTES = 3;

export interface Rider {
  id: string;
  position: number;
  /** Road Name displayed on the map */
  nickname: string;
  fullName: string;
  chapter: string;
  /** Club rank / role */
  role: RiderRole;
  bike: string;
  plate: string;
  /** Progress along the 176 km Paraguay route (0 to 1) */
  routeProgress: number;
  speedKmh: number;
  fuelPercent: number;
  rangeKm: number;
  status: RiderStatus;
  /** Minutes elapsed since last GPS telemetry report; > 3 means offline ("Sin señal") */
  lastReportMinutesAgo: number;
  bloodType: string;
  iceName: string;
  icePhone: string;
  checkedIn: boolean;
  lastCheckIn: string;
  isCurrentUser?: boolean;
}

export type WaypointCategory = 'combustible' | 'comida' | 'hotel';

export interface Waypoint {
  id: string;
  order: number;
  name: string;
  km: number;
  routeProgress: number;
  lat: number;
  lng: number;
  type: WaypointCategory;
  /** Exact attribution line, e.g. "Hotel cargado por Ariel • Member" */
  addedByLabel: string;
  eta: string;
  altitudeM: number;
  notes: string;
  hasFuel: boolean;
  completed: boolean;
}

export interface PackAlert {
  id: string;
  category: AlertCategory;
  title: string;
  detail: string;
  senderNickname: string;
  senderRank: RiderRole;
  /** Exact send time formatted HH:mm for "Road Name • Rango • hora" signature */
  sentTime: string;
  km: number;
  routeProgress: number;
  acknowledgedBy: string[];
  /** True when created while ownSignal === 'sin_senal' */
  pendingSend?: boolean;
  /** Audio clip duration in seconds for walkie-talkie broadcasts */
  audioDurationSec?: number;
  /** Number of riders who listened to this walkie-talkie audio */
  listenedByCount?: number;
}

export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface RiderProfile {
  fullName: string;
  nickname: string;
  age: string;
  documentId: string;
  chapter: string;
  role: RiderRole;
  memberId: string;
  yearsInClub: number;
  totalKmClub: number;
  bikeModel: string;
  bikeYear: string;
  plate: string;
  tankLiters: number;
  fuelPercent: number;
  insurance: string;
  bloodType: string;
  allergies: string;
  preExistingConditions: string;
  originAddress: string;
  emergencyContacts: [EmergencyContact, EmergencyContact, EmergencyContact];
  showDocumentInQr: boolean;
  showInsuranceInQr: boolean;
  showAddressInQr: boolean;
}

/**
 * Generates plain offline-readable text embedded directly inside the QR code
 * so any rescuer or smartphone camera can read it with zero internet access.
 */
export function buildOfflineQrText(profile: RiderProfile): string {
  const lines: string[] = [
    'ROADBORN · WIDOWS SONS · FICHA DE EMERGENCIA',
    `Nombre: ${profile.fullName} ("${profile.nickname}")`,
    `Edad: ${profile.age} años`,
    `GRUPO SANGUINEO: ${profile.bloodType}`,
    `ALERGIAS: ${profile.allergies || 'Ninguna declarada'}`,
    `Enfermedades previas: ${profile.preExistingConditions || 'Ninguna'}`,
    `Moto: ${profile.bikeModel} (${profile.plate})`,
  ];

  if (profile.showDocumentInQr && profile.documentId.trim()) {
    lines.push(`Documento: ${profile.documentId.trim()}`);
  }
  if (profile.showInsuranceInQr && profile.insurance.trim()) {
    lines.push(`Seguro: ${profile.insurance.trim()}`);
  }
  if (profile.showAddressInQr && profile.originAddress.trim()) {
    lines.push(`Origen/Dir: ${profile.originAddress.trim()}`);
  }

  lines.push('--- CONTACTOS DE EMERGENCIA ---');
  profile.emergencyContacts.forEach((c, idx) => {
    if (c.name.trim() || c.phone.trim()) {
      lines.push(
        `${idx + 1}. ${c.name.trim()} (${c.relation.trim() || 'ICE'}): ${c.phone.trim()}`
      );
    }
  });

  return lines.join('\n');
}

export const ONE_TAP_ALERT_CONFIG: Record<
  OneTapAlertCategory,
  {
    label: string;
    defaultTitle: string;
    defaultDetail: string;
    isCritical?: boolean;
  }
> = {
  accidente: {
    label: 'Accidente',
    defaultTitle: 'Accidente en ruta · Asistencia inmediata',
    defaultDetail:
      'Alerta crítica enviada con un toque. Detener el pelotón con seguridad y asistir.',
    isCritical: true,
  },
  mecanico: {
    label: 'Mecánico',
    defaultTitle: 'Falla mecánica · Me detengo en banquina',
    defaultDetail:
      'Problema mecánico reportado. Solicito apoyo del Tail Gunner en mi posición.',
  },
  nafta: {
    label: 'Nafta',
    defaultTitle: 'Necesito cargar nafta pronto',
    defaultDetail:
      'Reserva encendida. Programar detención en la próxima estación de servicio.',
  },
  parada: {
    label: 'Pipí/Parada',
    defaultTitle: 'Solicitud de parada técnica',
    defaultDetail:
      'Pedido de parada breve en la próxima estación o parador seguro.',
  },
  control: {
    label: 'Control',
    defaultTitle: 'Control policial / Patrulla Caminera',
    defaultDetail:
      'Control en ruta adelante. Reducir velocidad, luces encendidas y documentos a mano.',
  },
  mal_asfalto: {
    label: 'Mal asfalto',
    defaultTitle: 'Mal asfalto / Baches adelante',
    defaultDetail:
      'Calzada deteriorada o ripio suelto. Abrir distancia entre motos y bajar ritmo.',
  },
};

export const ASSETS = {
  emblem: '/src/assets/images/widows_sons_emblem_1797172434112.jpg',
  avatarHalcon: '/src/assets/images/rider_avatar_halcon_1797172437642.jpg',
  routeHero: '/src/assets/images/route_siete_lagos_1797172437846.jpg',
} as const;

export const ROUTE_INFO = {
  name: 'Travesía Cordillera — Guairá',
  highway: 'Ruta PY02 · PY08',
  chapter: 'Widows Sons · Capítulo Paraguay',
  dateLabel: '13 al 14 de diciembre de 2026',
  startTime: '07:30',
  totalKm: 176,
  origin: 'Asunción',
  destination: 'Villarrica',
  radioChannel: 'Canal VHF 144.800 · Intercom Grupo A',
  defaultCenter: [-25.43, -56.98] as [number, number],
  defaultZoom: 10,
} as const;

/**
 * Real GPS coordinates along Ruta PY02 & Ruta PY08 in Paraguay:
 * Asunción -> San Lorenzo -> Ypacaraí -> Caacupé -> Eusebio Ayala -> Itacurubí -> Coronel Oviedo -> Villarrica
 */
export const ROUTE_LATLNG_POINTS: Array<[number, number]> = [
  [-25.2865, -57.626], // Asunción (Costanera) - Km 0
  [-25.341, -57.508], // San Lorenzo
  [-25.384, -57.375], // Itauguá
  [-25.406, -57.2885], // Ypacaraí
  [-25.3885, -57.211], // Pedrozo / Cerro Caacupé
  [-25.3858, -57.1422], // Caacupé - Km 56
  [-25.3815, -57.032], // Cordillera PY02
  [-25.382, -56.96], // Eusebio Ayala - Km 76
  [-25.4615, -56.854], // Itacurubí de la Cordillera - Km 90
  [-25.465, -56.69], // San José de los Arroyos
  [-25.4444, -56.4403], // Coronel Oviedo - Km 134
  [-25.56, -56.434], // Ruta PY08 Sur
  [-25.672, -56.425], // Yataity
  [-25.7806, -56.4486], // Villarrica - Km 176
];

export function getLatLngAtProgress(progress: number): [number, number] {
  const clamped = Math.max(0, Math.min(1, progress));
  const segments = ROUTE_LATLNG_POINTS.length - 1;
  const exactIndex = clamped * segments;
  const idx = Math.min(segments - 1, Math.floor(exactIndex));
  const localT = exactIndex - idx;
  const [lat0, lng0] = ROUTE_LATLNG_POINTS[idx];
  const [lat1, lng1] = ROUTE_LATLNG_POINTS[idx + 1];
  return [lat0 + (lat1 - lat0) * localT, lng0 + (lng1 - lng0) * localT];
}

export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isRiderOffline(rider: Rider): boolean {
  return rider.lastReportMinutesAgo > OFFLINE_THRESHOLD_MINUTES;
}

export function formatCurrentTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const INITIAL_WAYPOINTS: Waypoint[] = [
  {
    id: 'wp-1',
    order: 1,
    name: 'Estación Petropar · Caacupé PY02',
    km: 56,
    routeProgress: 0.385,
    lat: -25.3858,
    lng: -57.1422,
    type: 'combustible',
    addedByLabel: 'Estación de servicio cargada por Toro • Road Captain',
    eta: '08:35',
    altitudeM: 228,
    notes: 'Carga obligatoria para todas las motos, presión de cubiertas y chequeo de intercoms.',
    hasFuel: true,
    completed: true,
  },
  {
    id: 'wp-2',
    order: 2,
    name: 'Parador La Cordillera · Comida y descanso',
    km: 90,
    routeProgress: 0.615,
    lat: -25.4615,
    lng: -56.854,
    type: 'comida',
    addedByLabel: 'Comida cargada por Vasco • Sargento de Armas',
    eta: '09:30',
    altitudeM: 195,
    notes: 'Desayuno fuerte, hidratación a la sombra y reagrupamiento del pelotón.',
    hasFuel: false,
    completed: false,
  },
  {
    id: 'wp-3',
    order: 3,
    name: 'Estación Copetrol · Rotonda Coronel Oviedo',
    km: 134,
    routeProgress: 0.77,
    lat: -25.4444,
    lng: -56.4403,
    type: 'combustible',
    addedByLabel: 'Estación de servicio cargada por Ruso • Tail Gunner',
    eta: '10:25',
    altitudeM: 171,
    notes: 'Última recarga de nafta antes de empalmar Ruta PY08 rumbo a Villarrica.',
    hasFuel: true,
    completed: false,
  },
  {
    id: 'wp-4',
    order: 4,
    name: 'Hotel Ybytyruzú · Villarrica',
    km: 176,
    routeProgress: 1.0,
    lat: -25.7806,
    lng: -56.4486,
    type: 'hotel',
    addedByLabel: 'Hotel cargado por Ariel • Member',
    eta: '11:30',
    altitudeM: 180,
    notes: 'Check-in del capítulo, cochera cerrada vigilada para las 8 motos y asado de camaradería.',
    hasFuel: false,
    completed: false,
  },
];

export const INITIAL_RIDERS: Rider[] = [
  {
    id: 'r-1',
    position: 1,
    nickname: 'Toro',
    fullName: 'Gustavo Méndez',
    chapter: 'Paraguay',
    role: 'Road Captain',
    bike: 'Harley-Davidson Road Glide Ultra',
    plate: 'AAJX 904',
    routeProgress: 0.625,
    speedKmh: 96,
    fuelPercent: 74,
    rangeKm: 235,
    status: 'en_ruta',
    lastReportMinutesAgo: 0,
    bloodType: 'A+',
    iceName: 'Valeria Méndez',
    icePhone: '+595 981 452-881',
    checkedIn: true,
    lastCheckIn: '09:14',
  },
  {
    id: 'r-2',
    position: 2,
    nickname: 'Halcón',
    fullName: 'Martín Sosa',
    chapter: 'Paraguay',
    role: 'Vicepresidente',
    bike: 'Harley-Davidson Street Glide Special',
    plate: 'AANR 482',
    routeProgress: 0.595,
    speedKmh: 94,
    fuelPercent: 76,
    rangeKm: 235,
    status: 'en_ruta',
    lastReportMinutesAgo: 0,
    bloodType: 'O+',
    iceName: 'Laura Sosa',
    icePhone: '+595 981 461-339',
    checkedIn: true,
    lastCheckIn: '09:15',
    isCurrentUser: true,
  },
  {
    id: 'r-3',
    position: 3,
    nickname: 'Cuervo',
    fullName: 'Diego Ferreyra',
    chapter: 'Paraguay',
    role: 'Presidente',
    bike: 'Indian Chieftain Dark Horse',
    plate: 'AAKL 715',
    routeProgress: 0.565,
    speedKmh: 93,
    fuelPercent: 69,
    rangeKm: 210,
    status: 'en_ruta',
    lastReportMinutesAgo: 1,
    bloodType: 'B+',
    iceName: 'Silvia Ferreyra',
    icePhone: '+595 971 584-112',
    checkedIn: true,
    lastCheckIn: '09:12',
  },
  {
    id: 'r-4',
    position: 4,
    nickname: 'Vasco',
    fullName: 'Iñaki Echeverría',
    chapter: 'Paraguay',
    role: 'Sargento de Armas',
    bike: 'BMW R 1250 GS Adventure',
    plate: 'AAMP 119',
    routeProgress: 0.535,
    speedKmh: 92,
    fuelPercent: 85,
    rangeKm: 390,
    status: 'en_ruta',
    lastReportMinutesAgo: 1,
    bloodType: 'O-',
    iceName: 'Nerea Echeverría',
    icePhone: '+595 982 418-774',
    checkedIn: true,
    lastCheckIn: '09:11',
  },
  {
    id: 'r-5',
    position: 5,
    nickname: 'Ariel',
    fullName: 'Ariel Cuttier',
    chapter: 'Paraguay',
    role: 'Member',
    bike: 'Triumph Bonneville Speedmaster',
    plate: 'AAFT 338',
    routeProgress: 0.5,
    speedKmh: 0,
    fuelPercent: 24,
    rangeKm: 52,
    status: 'combustible_bajo',
    lastReportMinutesAgo: 5,
    bloodType: 'A-',
    iceName: 'Carla Quiroga',
    icePhone: '+595 981 429-650',
    checkedIn: false,
    lastCheckIn: '09:09',
  },
  {
    id: 'r-6',
    position: 6,
    nickname: 'Pampa',
    fullName: 'Horacio Ledesma',
    chapter: 'Paraguay',
    role: 'Secretario',
    bike: 'Harley-Davidson Heritage Classic',
    plate: 'AADH 640',
    routeProgress: 0.47,
    speedKmh: 90,
    fuelPercent: 64,
    rangeKm: 195,
    status: 'en_ruta',
    lastReportMinutesAgo: 2,
    bloodType: 'O+',
    iceName: 'Mariana Ledesma',
    icePhone: '+595 985 480-221',
    checkedIn: true,
    lastCheckIn: '09:12',
  },
  {
    id: 'r-7',
    position: 7,
    nickname: 'Norte',
    fullName: 'Esteban Villalba',
    chapter: 'Paraguay',
    role: 'Tesorero',
    bike: 'Kawasaki Vulcan 900 Custom',
    plate: 'AAFL 205',
    routeProgress: 0.44,
    speedKmh: 0,
    fuelPercent: 58,
    rangeKm: 170,
    status: 'en_ruta',
    lastReportMinutesAgo: 8,
    bloodType: 'AB+',
    iceName: 'Lucía Villalba',
    icePhone: '+595 972 502-991',
    checkedIn: false,
    lastCheckIn: '09:06',
  },
  {
    id: 'r-8',
    position: 8,
    nickname: 'Ruso',
    fullName: 'Alejandro Benítez',
    chapter: 'Paraguay',
    role: 'Tail Gunner',
    bike: 'Harley-Davidson Pan America 1250',
    plate: 'AARS 772',
    routeProgress: 0.41,
    speedKmh: 94,
    fuelPercent: 79,
    rangeKm: 260,
    status: 'en_ruta',
    lastReportMinutesAgo: 0,
    bloodType: 'O+',
    iceName: 'Romina Benítez',
    icePhone: '+595 981 411-603',
    checkedIn: true,
    lastCheckIn: '09:15',
  },
];

export const INITIAL_ALERTS: PackAlert[] = [
  {
    id: 'al-voice-1',
    category: 'audio',
    title: 'Audio grupal · Walkie-talkie',
    detail: 'Mensaje de voz enviado al pelotón en vivo.',
    senderNickname: 'Toro',
    senderRank: 'Road Captain',
    sentTime: '09:14',
    km: 110,
    routeProgress: 0.625,
    acknowledgedBy: ['Toro', 'Cuervo', 'Vasco', 'Pampa', 'Ruso'],
    audioDurationSec: 4,
    listenedByCount: 5,
  },
  {
    id: 'al-1',
    category: 'mal_asfalto',
    title: 'Mal asfalto y desvío por obras en Ruta PY02',
    detail:
      'Reducción de carril antes de San José de los Arroyos. Bajar a 60 km/h y mantener formación en fila.',
    senderNickname: 'Toro',
    senderRank: 'Road Captain',
    sentTime: '09:11',
    km: 108,
    routeProgress: 0.69,
    acknowledgedBy: ['Toro', 'Cuervo', 'Vasco', 'Ruso'],
  },
  {
    id: 'al-2',
    category: 'nafta',
    title: 'Reserva encendida — necesito cargar en Coronel Oviedo',
    detail: 'Autonomía estimada 52 km. Aviso antes de entrar en zona sin señal móvil.',
    senderNickname: 'Ariel',
    senderRank: 'Member',
    sentTime: '09:09',
    km: 88,
    routeProgress: 0.5,
    acknowledgedBy: ['Toro', 'Halcón', 'Ruso', 'Vasco', 'Cuervo'],
  },
  {
    id: 'al-3',
    category: 'control',
    title: 'Control de Patrulla Caminera en acceso Coronel Oviedo',
    detail: 'Puesto móvil antes de la rotonda. Luces bajas encendidas y velocidad controlada.',
    senderNickname: 'Ruso',
    senderRank: 'Tail Gunner',
    sentTime: '08:57',
    km: 132,
    routeProgress: 0.76,
    acknowledgedBy: ['Toro', 'Halcón', 'Cuervo', 'Vasco', 'Sombra', 'Norte', 'Ruso'],
  },
];

export const INITIAL_PROFILE: RiderProfile = {
  fullName: 'Martín Sosa',
  nickname: 'Halcón',
  age: '42',
  documentId: 'CI 4.182.930',
  chapter: 'Widows Sons · Capítulo Paraguay',
  role: 'Vicepresidente',
  memberId: 'WS-PY-0142',
  yearsInClub: 6,
  totalKmClub: 28450,
  bikeModel: 'Harley-Davidson Street Glide Special',
  bikeYear: '2022',
  plate: 'AANR 482',
  tankLiters: 22.7,
  fuelPercent: 76,
  insurance: 'SPS Salud Plan Oro · Mapfre Moto #448912 (Auxilio 021 217-6000)',
  bloodType: 'O+',
  allergies: 'Penicilina y derivados',
  preExistingConditions: 'Hipertensión leve controlada (Losartán 50 mg)',
  originAddress: 'Asunción, Paraguay · B° Villa Morra, Av. España 1420',
  emergencyContacts: [
    {
      name: 'Laura Sosa',
      relation: 'Esposa',
      phone: '+595 981 461-339',
    },
    {
      name: 'Carlos Sosa',
      relation: 'Hermano',
      phone: '+595 981 455-180',
    },
    {
      name: 'Gustavo "Toro" Méndez',
      relation: 'Road Captain',
      phone: '+595 981 452-881',
    },
  ],
  showDocumentInQr: false,
  showInsuranceInQr: true,
  showAddressInQr: false,
};
