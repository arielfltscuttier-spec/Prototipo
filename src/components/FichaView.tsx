import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  FileEdit,
  Fuel,
  HeartPulse,
  Minus,
  Phone,
  Plus,
  QrCode,
  ShieldAlert,
  Sun,
  User,
  Volume2,
  WifiOff,
} from 'lucide-react';
import {
  ASSETS,
  EmergencyContact,
  RiderProfile,
  buildOfflineQrText,
} from '../data/roadbornData';

type FichaSubView = 'formulario' | 'escaneo';

interface FichaViewProps {
  profile: RiderProfile;
  extremeSunlight: boolean;
  soundAlerts: boolean;
  onUpdateProfile: (next: RiderProfile) => void;
  onAdjustFuel: (deltaPercent: number) => void;
  onToggleSunlight: () => void;
  onToggleSound: () => void;
  onSimulateCall: (name: string, phone: string) => void;
  onSimulateFall: () => void;
}

const BLOOD_TYPES = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

export const FichaView: React.FC<FichaViewProps> = ({
  profile,
  extremeSunlight,
  soundAlerts,
  onUpdateProfile,
  onAdjustFuel,
  onToggleSunlight,
  onToggleSound,
  onSimulateCall,
  onSimulateFall,
}) => {
  const [subView, setSubView] = useState<FichaSubView>('formulario');
  const [avatarError, setAvatarError] = useState(false);
  const [emblemError, setEmblemError] = useState(false);
  const [draft, setDraft] = useState<RiderProfile>(profile);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<boolean>(false);
  const [showRawQrText, setShowRawQrText] = useState<boolean>(false);

  // Sync draft when external profile fuel changes
  useEffect(() => {
    setDraft((prev) => ({ ...prev, fuelPercent: profile.fuelPercent }));
  }, [profile.fuelPercent]);

  const offlineQrText = useMemo(() => buildOfflineQrText(draft), [draft]);

  // Generate real offline-readable QR code using `qrcode` library whenever visible fields change
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(offlineQrText, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 340,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!active) return;
        setQrDataUrl(url);
        setQrError(false);
      })
      .catch(() => {
        if (!active) return;
        setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [offlineQrText]);

  const estimatedRangeKm = Math.round((profile.fuelPercent / 100) * 310);

  const updateField = <K extends keyof RiderProfile>(
    key: K,
    value: RiderProfile[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const toggleSensitiveField = (
    key: 'showDocumentInQr' | 'showInsuranceInQr' | 'showAddressInQr'
  ) => {
    const next: RiderProfile = { ...draft, [key]: !draft[key] };
    setDraft(next);
    onUpdateProfile(next);
  };

  const updateEmergencyContact = (
    index: 0 | 1 | 2,
    field: keyof EmergencyContact,
    value: string
  ) => {
    setDraft((prev) => {
      const updated: [EmergencyContact, EmergencyContact, EmergencyContact] = [
        { ...prev.emergencyContacts[0] },
        { ...prev.emergencyContacts[1] },
        { ...prev.emergencyContacts[2] },
      ];
      updated[index][field] = value;
      return { ...prev, emergencyContacts: updated };
    });
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(draft);
  };

  const visibleSensitiveCount = [
    draft.showDocumentInQr,
    draft.showInsuranceInQr,
    draft.showAddressInQr,
  ].filter(Boolean).length;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6 space-y-6">
      {/* Rider Identity Header + 2-Tab View Switcher ("Editar mi ficha" vs "Lo que ve quien escanea") */}
      <section className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-[var(--rb-accent)] bg-[#1A1F28] flex items-center justify-center">
                {!avatarError ? (
                  <img
                    src={ASSETS.avatarHalcon}
                    alt={`Retrato de ${draft.fullName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-10 h-10 text-[var(--rb-accent)]" />
                )}
              </div>
              <div className="w-9 h-9 rounded-xl overflow-hidden border-2 border-[#08090B] bg-black absolute -bottom-2 -right-2 flex items-center justify-center">
                {!emblemError ? (
                  <img
                    src={ASSETS.emblem}
                    alt="Emblema Widows Sons"
                    referrerPolicy="no-referrer"
                    onError={() => setEmblemError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-display text-xs font-extrabold text-[var(--rb-accent)]">
                    WS
                  </span>
                )}
              </div>
            </div>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--rb-accent)]">
                {draft.chapter}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight truncate">
                {draft.fullName} · “{draft.nickname}”
              </h1>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--rb-text-secondary)] mt-1">
                <span>{draft.role}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{draft.memberId}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {draft.age} años · Sangre {draft.bloodType}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Giant Glove Sub-View Switcher */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--rb-border)]"
          role="tablist"
          aria-label="Vistas de Mi ficha"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'formulario'}
            onClick={() => setSubView('formulario')}
            className={`glove-btn min-h-[68px] rounded-2xl border-2 px-5 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 whitespace-nowrap ${
              subView === 'formulario'
                ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                : 'bg-[var(--rb-surface-elevated)] text-white border-[var(--rb-border-strong)] hover:border-white'
            }`}
          >
            <FileEdit className="w-6 h-6 stroke-[2.5] shrink-0" />
            Mi ficha y código QR
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'escaneo'}
            onClick={() => setSubView('escaneo')}
            className={`glove-btn min-h-[68px] rounded-2xl border-2 px-5 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 whitespace-nowrap ${
              subView === 'escaneo'
                ? 'bg-[#DC2626] text-white border-[#FCA5A5]'
                : 'bg-[#2A0E0E] text-white border-[#EF4444] hover:bg-[#3B1313]'
            }`}
          >
            <Eye className="w-6 h-6 stroke-[2.5] shrink-0" />
            Lo que ve quien escanea
          </button>
        </div>
      </section>

      {/* ================================================================ */}
      {/* VIEW B: "Lo que ve quien escanea" (Rescuer / Paramedic High-Contrast View) */}
      {/* ================================================================ */}
      {subView === 'escaneo' ? (
        <section
          aria-label="Vista previa de escaneo de emergencia"
          className="space-y-5"
        >
          {/* Emergency Header */}
          <div className="rounded-3xl bg-[#0A0C10] border-4 border-[#FF3B30] p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-[#2C3340] pb-5">
              <div className="flex items-start gap-3.5">
                <HeartPulse className="w-11 h-11 text-[#FF3B30] shrink-0 mt-1" />
                <div>
                  <p className="text-sm font-extrabold text-[#FF5A52]">
                    LO QUE VE QUIEN ESCANEA TU QR · SIN INTERNET
                  </p>
                  <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-white leading-none mt-1">
                    {draft.fullName}
                  </h2>
                  <p className="text-base sm:text-lg text-[var(--rb-text-secondary)] mt-1">
                    Road Name: {draft.nickname} · {draft.age} años ·{' '}
                    {draft.chapter}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 text-sm font-mono-tabular font-bold text-[#4ADE80] shrink-0">
                <WifiOff className="w-5 h-5" />
                Lectura 100% offline
              </div>
            </div>

            {/* HUGE Blood Type & Allergies (Priority #1 for First Responders) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4 rounded-3xl bg-[#2A0E0E] border-4 border-[#FF3B30] p-5 sm:p-6 flex flex-col justify-between">
                <span className="text-sm sm:text-base font-extrabold text-[#FCA5A5]">
                  GRUPO SANGUÍNEO
                </span>
                <div className="font-mono-tabular text-7xl sm:text-8xl font-extrabold text-white leading-none mt-3">
                  {draft.bloodType}
                </div>
              </div>

              <div className="md:col-span-8 rounded-3xl bg-[#291F09] border-4 border-[var(--rb-accent)] p-5 sm:p-6 flex flex-col justify-between">
                <div className="flex items-center gap-2.5 text-sm sm:text-base font-extrabold text-[var(--rb-accent)]">
                  <AlertTriangle className="w-6 h-6 stroke-[2.5] shrink-0" />
                  <span>ALERGIAS IMPORTANTES</span>
                </div>
                <div className="font-display text-4xl sm:text-5xl font-extrabold text-white leading-tight mt-3 text-balance">
                  {draft.allergies.trim() || 'Ninguna declarada'}
                </div>
              </div>
            </div>

            {/* Medical & Rider Info (Strictly honoring "Mostrar en QR" toggles) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#141820] border-2 border-[#2C3340] p-4 sm:p-5 space-y-3">
                <div>
                  <div className="text-xs font-bold text-[var(--rb-text-muted)]">
                    Enfermedades previas / medicación
                  </div>
                  <div className="text-lg font-bold text-white mt-0.5">
                    {draft.preExistingConditions.trim() || 'Ninguna declarada'}
                  </div>
                </div>
                <div className="border-t border-[#2C3340] pt-3">
                  <div className="text-xs font-bold text-[var(--rb-text-muted)]">
                    Motocicleta
                  </div>
                  <div className="text-lg font-bold text-white mt-0.5">
                    {draft.bikeModel} ·{' '}
                    <span className="font-mono-tabular">{draft.plate}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#141820] border-2 border-[#2C3340] p-4 sm:p-5 space-y-3">
                <div className="text-xs font-bold text-[var(--rb-accent)]">
                  Campos sensibles habilitados en QR ({visibleSensitiveCount}/3)
                </div>

                {draft.showDocumentInQr ? (
                  <div>
                    <div className="text-xs font-bold text-[var(--rb-text-muted)]">
                      Documento
                    </div>
                    <div className="font-mono-tabular text-lg font-bold text-white">
                      {draft.documentId}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-[var(--rb-text-muted)] flex items-center gap-2">
                    <EyeOff className="w-4 h-4 shrink-0" />
                    <span>Documento oculto en el QR</span>
                  </div>
                )}

                {draft.showInsuranceInQr ? (
                  <div className="border-t border-[#2C3340] pt-2.5">
                    <div className="text-xs font-bold text-[var(--rb-text-muted)]">
                      Seguro
                    </div>
                    <div className="text-base font-bold text-white">
                      {draft.insurance}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-[var(--rb-text-muted)] flex items-center gap-2 border-t border-[#2C3340] pt-2.5">
                    <EyeOff className="w-4 h-4 shrink-0" />
                    <span>Seguro oculto en el QR</span>
                  </div>
                )}

                {draft.showAddressInQr ? (
                  <div className="border-t border-[#2C3340] pt-2.5">
                    <div className="text-xs font-bold text-[var(--rb-text-muted)]">
                      De dónde es / Dirección
                    </div>
                    <div className="text-base font-bold text-white">
                      {draft.originAddress}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-[var(--rb-text-muted)] flex items-center gap-2 border-t border-[#2C3340] pt-2.5">
                    <EyeOff className="w-4 h-4 shrink-0" />
                    <span>Dirección oculta en el QR</span>
                  </div>
                )}
              </div>
            </div>

            {/* 3 Emergency Contacts */}
            <div className="space-y-3 pt-2 border-t-2 border-[#2C3340]">
              <h3 className="font-display text-3xl font-extrabold text-white">
                3 contactos de emergencia
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {draft.emergencyContacts.map((contact, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-[#141820] border-2 border-[#2C3340] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-mono-tabular font-bold text-[var(--rb-accent)]">
                        Contacto {idx + 1} · {contact.relation || 'Emergencia'}
                      </div>
                      <div className="text-xl font-bold text-white mt-0.5">
                        {contact.name || 'Sin completar'}
                      </div>
                      <div className="font-mono-tabular text-base text-[var(--rb-text-secondary)] mt-0.5">
                        {contact.phone || '—'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSimulateCall(
                          contact.name || `Contacto ${idx + 1}`,
                          contact.phone
                        )
                      }
                      className="glove-btn w-full rounded-2xl bg-[#22C55E] border-2 border-[#86EFAC] text-black font-extrabold text-base px-4 flex items-center justify-center gap-2 hover:bg-[#4ADE80] whitespace-nowrap"
                    >
                      <Phone className="w-5 h-5 stroke-[2.75] shrink-0" />
                      Llamar
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Exact Offline Text Embedded in QR */}
            <div className="rounded-2xl bg-[#08090B] border border-[#2C3340] p-4 space-y-2">
              <div className="text-xs font-mono-tabular font-bold text-[var(--rb-text-muted)]">
                Texto exacto almacenado en el código QR (legible sin internet)
              </div>
              <pre className="font-mono-tabular text-xs sm:text-sm text-[#D4DBE6] whitespace-pre-wrap break-words leading-relaxed">
                {offlineQrText}
              </pre>
            </div>

            <button
              type="button"
              onClick={() => setSubView('formulario')}
              className="glove-btn w-full min-h-[72px] rounded-2xl bg-[#1A1F28] border-2 border-white text-white font-extrabold text-lg"
            >
              Volver a editar mi ficha y QR
            </button>
          </div>
        </section>
      ) : (
        /* ================================================================ */
        /* VIEW A: Editable Form + Live Offline QR Code + Moto/Cabin Controls */
        /* ================================================================ */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (7 cols): Full Editable Rider & Medical Form */}
          <form
            onSubmit={handleSaveForm}
            className="lg:col-span-7 rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-5 sm:p-6 space-y-6"
          >
            <div>
              <h2 className="font-display text-3xl font-extrabold text-white">
                Datos personales y médicos
              </h2>
              <p className="text-sm text-[var(--rb-text-secondary)] mt-0.5">
                Cualquier cambio actualiza tu código QR offline en tiempo real.
              </p>
            </div>

            {/* Core Identity Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <label className="sm:col-span-8 block space-y-1.5">
                <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                  Nombre completo
                </span>
                <input
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-semibold text-white"
                  required
                />
              </label>

              <label className="sm:col-span-4 block space-y-1.5">
                <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                  Edad
                </span>
                <input
                  type="number"
                  min={18}
                  max={99}
                  value={draft.age}
                  onChange={(e) => updateField('age', e.target.value)}
                  className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-mono-tabular font-bold text-white"
                  required
                />
              </label>

              <label className="sm:col-span-8 block space-y-1.5">
                <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                  Moto
                </span>
                <input
                  type="text"
                  value={draft.bikeModel}
                  onChange={(e) => updateField('bikeModel', e.target.value)}
                  className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-semibold text-white"
                  required
                />
              </label>

              <label className="sm:col-span-4 block space-y-1.5">
                <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                  Patente
                </span>
                <input
                  type="text"
                  value={draft.plate}
                  onChange={(e) => updateField('plate', e.target.value)}
                  className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-mono-tabular font-bold text-white"
                />
              </label>
            </div>

            {/* Medical Fields (Always included in QR for emergency safety) */}
            <div className="space-y-4 border-t border-[var(--rb-border)] pt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-2xl font-extrabold text-white">
                  Salud y alergias (siempre visibles en QR)
                </h3>
                <HeartPulse className="w-6 h-6 text-[#FF5A52] shrink-0" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <label className="sm:col-span-4 block space-y-1.5">
                  <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                    Grupo sanguíneo
                  </span>
                  <select
                    value={draft.bloodType}
                    onChange={(e) => updateField('bloodType', e.target.value)}
                    className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[#FF3B30] px-4 text-lg font-mono-tabular font-extrabold text-white"
                  >
                    {BLOOD_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="sm:col-span-8 block space-y-1.5">
                  <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                    Alergias
                  </span>
                  <input
                    type="text"
                    value={draft.allergies}
                    onChange={(e) => updateField('allergies', e.target.value)}
                    placeholder="Ej.: Penicilina, picadura de abejas, ninguna"
                    className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-accent)] px-4 text-base font-bold text-white"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                  Enfermedades previas
                </span>
                <textarea
                  rows={2}
                  value={draft.preExistingConditions}
                  onChange={(e) =>
                    updateField('preExistingConditions', e.target.value)
                  }
                  placeholder="Ej.: Hipertensión, diabetes, medicación habitual o ninguna"
                  className="w-full rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] p-4 text-base font-semibold text-white"
                />
              </label>
            </div>

            {/* Sensitive Fields with "Mostrar en QR" Glove Toggles */}
            <div className="space-y-4 border-t border-[var(--rb-border)] pt-5">
              <div>
                <h3 className="font-display text-2xl font-extrabold text-white">
                  Campos sensibles y privacidad en QR
                </h3>
                <p className="text-sm text-[var(--rb-text-muted)] mt-0.5">
                  Activá o desactivá cada interruptor &ldquo;Mostrar en QR&rdquo;
                  según lo que quieras exponer al escanear.
                </p>
              </div>

              {/* Sensitive 1: Documento */}
              <div className="rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border)] p-4 space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                    Documento (CI / DNI / Pasaporte)
                  </span>
                  <input
                    type="text"
                    value={draft.documentId}
                    onChange={(e) => updateField('documentId', e.target.value)}
                    className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-mono-tabular font-bold text-white"
                  />
                </label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.showDocumentInQr}
                  onClick={() => toggleSensitiveField('showDocumentInQr')}
                  className={`glove-btn w-full rounded-2xl border-2 px-4 flex items-center justify-between gap-3 ${
                    draft.showDocumentInQr
                      ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                      : 'bg-[#08090B] border-[var(--rb-border-strong)] text-[var(--rb-text-secondary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 font-bold text-base">
                    {draft.showDocumentInQr ? (
                      <Eye className="w-5 h-5 shrink-0" />
                    ) : (
                      <EyeOff className="w-5 h-5 shrink-0" />
                    )}
                    Mostrar en QR
                  </span>
                  <span className="font-mono-tabular text-sm font-extrabold">
                    {draft.showDocumentInQr ? 'VISIBLE' : 'OCULTO'}
                  </span>
                </button>
              </div>

              {/* Sensitive 2: Seguro */}
              <div className="rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border)] p-4 space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                    Seguro (médico y/o moto)
                  </span>
                  <input
                    type="text"
                    value={draft.insurance}
                    onChange={(e) => updateField('insurance', e.target.value)}
                    className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-semibold text-white"
                  />
                </label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.showInsuranceInQr}
                  onClick={() => toggleSensitiveField('showInsuranceInQr')}
                  className={`glove-btn w-full rounded-2xl border-2 px-4 flex items-center justify-between gap-3 ${
                    draft.showInsuranceInQr
                      ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                      : 'bg-[#08090B] border-[var(--rb-border-strong)] text-[var(--rb-text-secondary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 font-bold text-base">
                    {draft.showInsuranceInQr ? (
                      <Eye className="w-5 h-5 shrink-0" />
                    ) : (
                      <EyeOff className="w-5 h-5 shrink-0" />
                    )}
                    Mostrar en QR
                  </span>
                  <span className="font-mono-tabular text-sm font-extrabold">
                    {draft.showInsuranceInQr ? 'VISIBLE' : 'OCULTO'}
                  </span>
                </button>
              </div>

              {/* Sensitive 3: De dónde es / Dirección */}
              <div className="rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border)] p-4 space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                    De dónde es / Dirección
                  </span>
                  <input
                    type="text"
                    value={draft.originAddress}
                    onChange={(e) =>
                      updateField('originAddress', e.target.value)
                    }
                    className="w-full min-h-[58px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-semibold text-white"
                  />
                </label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.showAddressInQr}
                  onClick={() => toggleSensitiveField('showAddressInQr')}
                  className={`glove-btn w-full rounded-2xl border-2 px-4 flex items-center justify-between gap-3 ${
                    draft.showAddressInQr
                      ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                      : 'bg-[#08090B] border-[var(--rb-border-strong)] text-[var(--rb-text-secondary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 font-bold text-base">
                    {draft.showAddressInQr ? (
                      <Eye className="w-5 h-5 shrink-0" />
                    ) : (
                      <EyeOff className="w-5 h-5 shrink-0" />
                    )}
                    Mostrar en QR
                  </span>
                  <span className="font-mono-tabular text-sm font-extrabold">
                    {draft.showAddressInQr ? 'VISIBLE' : 'OCULTO'}
                  </span>
                </button>
              </div>
            </div>

            {/* 3 Emergency Contacts */}
            <div className="space-y-4 border-t border-[var(--rb-border)] pt-5">
              <h3 className="font-display text-2xl font-extrabold text-white">
                3 contactos de emergencia
              </h3>

              <div className="space-y-3.5">
                {([0, 1, 2] as const).map((idx) => {
                  const contact = draft.emergencyContacts[idx];
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border)] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono-tabular font-extrabold text-[var(--rb-accent)]">
                          Contacto de emergencia #{idx + 1}
                        </span>
                        {contact.phone && (
                          <button
                            type="button"
                            onClick={() =>
                              onSimulateCall(
                                contact.name || `Contacto ${idx + 1}`,
                                contact.phone
                              )
                            }
                            className="text-xs font-bold text-[#4ADE80] underline underline-offset-4"
                          >
                            Probar llamada
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={contact.name}
                          onChange={(e) =>
                            updateEmergencyContact(idx, 'name', e.target.value)
                          }
                          placeholder="Nombre"
                          aria-label={`Nombre contacto ${idx + 1}`}
                          className="min-h-[54px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-3.5 text-sm sm:text-base font-semibold text-white"
                        />
                        <input
                          type="text"
                          value={contact.relation}
                          onChange={(e) =>
                            updateEmergencyContact(
                              idx,
                              'relation',
                              e.target.value
                            )
                          }
                          placeholder="Vínculo"
                          aria-label={`Vínculo contacto ${idx + 1}`}
                          className="min-h-[54px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-3.5 text-sm sm:text-base font-semibold text-white"
                        />
                        <input
                          type="tel"
                          value={contact.phone}
                          onChange={(e) =>
                            updateEmergencyContact(idx, 'phone', e.target.value)
                          }
                          placeholder="Teléfono"
                          aria-label={`Teléfono contacto ${idx + 1}`}
                          className="min-h-[54px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-3.5 text-sm sm:text-base font-mono-tabular font-bold text-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Giant Save Button */}
            <button
              type="submit"
              className="glove-btn w-full min-h-[72px] rounded-2xl bg-[var(--rb-accent)] border-2 border-[#FFD566] text-black font-extrabold text-lg flex items-center justify-center gap-2.5 hover:bg-[var(--rb-accent-hover)]"
            >
              <Check className="w-7 h-7 stroke-[2.75]" />
              Guardar ficha y actualizar QR
            </button>
          </form>

          {/* Right Column (5 cols): Live Offline QR Code Card + Fuel + Cabin Controls */}
          <div className="lg:col-span-5 space-y-5">
            {/* Offline Scannable QR Card */}
            <section
              aria-label="Código QR de emergencia sin internet"
              className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-accent)] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono-tabular font-bold text-[var(--rb-accent)]">
                    TEXTO PLANO · LEGIBLE SIN INTERNET
                  </p>
                  <h2 className="font-display text-3xl font-extrabold text-white leading-tight mt-0.5">
                    QR de emergencia
                  </h2>
                </div>
                <QrCode className="w-8 h-8 text-[var(--rb-accent)] shrink-0" />
              </div>

              <div className="rounded-2xl bg-white p-4 flex flex-col items-center justify-center">
                {qrDataUrl && !qrError ? (
                  <img
                    src={qrDataUrl}
                    alt="Código QR con ficha médica legible sin internet"
                    className="w-60 h-60 sm:w-64 sm:h-64 object-contain"
                  />
                ) : (
                  <div className="w-60 h-60 flex flex-col items-center justify-center text-black gap-2">
                    <QrCode className="w-16 h-16" />
                    <span className="text-sm font-bold">Generando QR...</span>
                  </div>
                )}
              </div>

              <div className="text-sm text-[var(--rb-text-secondary)] space-y-1">
                <p>
                  Contiene tu nombre, edad,{' '}
                  <strong className="text-white">
                    grupo sanguíneo ({draft.bloodType})
                  </strong>
                  , alergias, enfermedades, moto, 3 contactos ICE y{' '}
                  <strong className="text-[var(--rb-accent)]">
                    {visibleSensitiveCount} de 3 campos sensibles
                  </strong>
                  .
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setSubView('escaneo')}
                  className="glove-btn w-full min-h-[68px] rounded-2xl bg-[#DC2626] border-2 border-[#FCA5A5] text-white font-extrabold text-base sm:text-lg px-4 flex items-center justify-center gap-2.5 hover:bg-[#EF4444]"
                >
                  <Eye className="w-6 h-6 stroke-[2.5] shrink-0" />
                  Lo que ve quien escanea
                </button>

                <button
                  type="button"
                  onClick={() => setShowRawQrText((v) => !v)}
                  className="glove-btn w-full rounded-2xl bg-[var(--rb-surface-elevated)] border-2 border-[var(--rb-border-strong)] text-white font-bold text-sm sm:text-base px-4 flex items-center justify-center gap-2 hover:border-white"
                >
                  {showRawQrText
                    ? 'Ocultar texto incrustado en el QR'
                    : 'Ver texto incrustado en el QR'}
                </button>
              </div>

              {showRawQrText && (
                <pre className="rounded-2xl bg-[#08090B] border border-[var(--rb-border)] p-3.5 font-mono-tabular text-xs text-[#D4DBE6] whitespace-pre-wrap break-words leading-relaxed">
                  {offlineQrText}
                </pre>
              )}
            </section>

            {/* Combustible de Mi Moto */}
            <section className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-white">
                    Nivel de nafta actual
                  </h2>
                  <p className="text-xs font-mono-tabular text-[var(--rb-text-muted)]">
                    {draft.bikeModel} · Tanque {draft.tankLiters} L
                  </p>
                </div>
                <Fuel className="w-6 h-6 text-[var(--rb-accent)] shrink-0" />
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-bold text-[var(--rb-text-secondary)]">
                  Autonomía estimada
                </span>
                <span
                  className={`font-mono-tabular text-2xl font-extrabold ${
                    profile.fuelPercent <= 25
                      ? 'text-[#38BDF8]'
                      : 'text-[var(--rb-accent)]'
                  }`}
                >
                  {profile.fuelPercent}% · ~{estimatedRangeKm} km
                </span>
              </div>

              <div className="h-3 w-full rounded-full bg-[#08090B] overflow-hidden border border-[var(--rb-border)]">
                <div
                  className={`h-full transition-all duration-200 ${
                    profile.fuelPercent <= 25
                      ? 'bg-[#38BDF8]'
                      : 'bg-[var(--rb-accent)]'
                  }`}
                  style={{ width: `${profile.fuelPercent}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onAdjustFuel(-10)}
                  className="glove-btn rounded-2xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] text-white font-extrabold text-lg flex items-center justify-center gap-2 hover:border-white"
                >
                  <Minus className="w-6 h-6 stroke-[2.75]" />
                  10%
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustFuel(10)}
                  className="glove-btn rounded-2xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] text-white font-extrabold text-lg flex items-center justify-center gap-2 hover:border-[var(--rb-accent)]"
                >
                  <Plus className="w-6 h-6 stroke-[2.75]" />
                  10%
                </button>
              </div>
            </section>

            {/* Visibilidad al Sol y Pruebas de Seguridad */}
            <section className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border)] p-5 space-y-3">
              <h2 className="font-display text-2xl font-extrabold text-white">
                Cabina y seguridad
              </h2>

              <button
                type="button"
                onClick={onToggleSunlight}
                aria-pressed={extremeSunlight}
                className={`glove-btn w-full min-h-[72px] rounded-2xl border-2 px-4 py-3 flex items-center justify-between gap-3 text-left ${
                  extremeSunlight
                    ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                    : 'bg-[var(--rb-surface-elevated)] text-white border-[var(--rb-border-strong)] hover:border-white'
                }`}
              >
                <span className="flex items-center gap-3 font-bold text-base">
                  <Sun className="w-6 h-6 stroke-[2.5] shrink-0" />
                  Contraste extremo al sol
                </span>
                <span className="font-mono-tabular text-sm font-extrabold shrink-0">
                  {extremeSunlight ? 'ACTIVO' : 'NORMAL'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={soundAlerts}
                className={`glove-btn w-full min-h-[72px] rounded-2xl border-2 px-4 py-3 flex items-center justify-between gap-3 text-left ${
                  soundAlerts
                    ? 'bg-[var(--rb-surface-elevated)] text-white border-[#22C55E]'
                    : 'bg-[var(--rb-surface-elevated)] text-white border-[var(--rb-border)]'
                }`}
              >
                <span className="flex items-center gap-3 font-bold text-base">
                  <Volume2
                    className={`w-6 h-6 stroke-[2.25] shrink-0 ${
                      soundAlerts
                        ? 'text-[#4ADE80]'
                        : 'text-[var(--rb-text-muted)]'
                    }`}
                  />
                  Avisos por intercom
                </span>
                <span
                  className={`font-mono-tabular text-sm font-extrabold shrink-0 ${
                    soundAlerts
                      ? 'text-[#4ADE80]'
                      : 'text-[var(--rb-text-muted)]'
                  }`}
                >
                  {soundAlerts ? 'ACTIVO' : 'APAGADO'}
                </span>
              </button>

              <button
                type="button"
                onClick={onSimulateFall}
                className="glove-btn w-full min-h-[72px] rounded-2xl bg-[#2A0E0E] border-2 border-[#EF4444] text-white px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#3B1313]"
              >
                <span className="flex items-center gap-3 font-extrabold text-base">
                  <ShieldAlert className="w-6 h-6 stroke-[2.5] text-[#FF5A52] shrink-0" />
                  Simular caída
                </span>
                <span className="font-mono-tabular text-sm font-extrabold text-[#FF5A52] shrink-0">
                  PROBAR
                </span>
              </button>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
