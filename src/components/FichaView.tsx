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
  Volume2,
} from 'lucide-react';
import {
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
  const [draft, setDraft] = useState<RiderProfile>(profile);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    setDraft((prev) => ({ ...prev, fuelPercent: profile.fuelPercent }));
  }, [profile.fuelPercent]);

  const offlineQrText = useMemo(() => buildOfflineQrText(draft), [draft]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(offlineQrText, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [offlineQrText]);

  const updateField = <K extends keyof RiderProfile>(
    key: K,
    value: RiderProfile[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const toggleSensitive = (
    key: 'showDocumentInQr' | 'showInsuranceInQr' | 'showAddressInQr'
  ) => {
    const next: RiderProfile = { ...draft, [key]: !draft[key] };
    setDraft(next);
    onUpdateProfile(next);
  };

  const updateContact = (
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(draft);
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
      {/* 2-Button View Switcher */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setSubView('formulario')}
          className={`glove-btn min-h-[68px] rounded-2xl border-2 px-4 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 ${
            subView === 'formulario'
              ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
              : 'bg-[var(--rb-surface)] text-white border-[var(--rb-border-strong)]'
          }`}
        >
          <FileEdit className="w-6 h-6 stroke-[2.5] shrink-0" />
          Mi ficha
        </button>

        <button
          type="button"
          onClick={() => setSubView('escaneo')}
          className={`glove-btn min-h-[68px] rounded-2xl border-2 px-4 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 ${
            subView === 'escaneo'
              ? 'bg-[#DC2626] text-white border-[#FCA5A5]'
              : 'bg-[#2A0E0E] text-white border-[#EF4444]'
          }`}
        >
          <Eye className="w-6 h-6 stroke-[2.5] shrink-0" />
          Vista escaneo
        </button>
      </div>

      {/* VIEW: Lo que ve quien escanea */}
      {subView === 'escaneo' ? (
        <section className="rounded-3xl bg-[#0A0C10] border-4 border-[#FF3B30] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-3 border-b-2 border-[#2C3340] pb-4">
            <HeartPulse className="w-10 h-10 text-[#FF3B30] shrink-0" />
            <div>
              <h2 className="font-display text-4xl font-extrabold text-white leading-none">
                {draft.fullName}
              </h2>
              <p className="text-base font-bold text-[var(--rb-text-secondary)] mt-1">
                {draft.nickname} · {draft.age} años
              </p>
            </div>
          </div>

          {/* HUGE Blood Type & Allergies */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4 rounded-3xl bg-[#2A0E0E] border-4 border-[#FF3B30] p-5">
              <div className="text-sm font-extrabold text-[#FCA5A5]">
                GRUPO SANGUÍNEO
              </div>
              <div className="font-mono-tabular text-7xl sm:text-8xl font-extrabold text-white leading-none mt-2">
                {draft.bloodType}
              </div>
            </div>

            <div className="sm:col-span-8 rounded-3xl bg-[#291F09] border-4 border-[var(--rb-accent)] p-5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--rb-accent)]">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                ALERGIAS
              </div>
              <div className="font-display text-4xl sm:text-5xl font-extrabold text-white leading-tight mt-2">
                {draft.allergies.trim() || 'Ninguna'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-base font-bold">
            <div className="rounded-2xl bg-[#141820] border border-[#2C3340] p-4 space-y-2">
              <div className="text-xs text-[var(--rb-text-muted)]">
                Enfermedades previas
              </div>
              <div className="text-white">
                {draft.preExistingConditions || 'Ninguna'}
              </div>
              <div className="text-xs text-[var(--rb-text-muted)] pt-2">Moto</div>
              <div className="text-white">
                {draft.bikeModel} · {draft.plate}
              </div>
            </div>

            <div className="rounded-2xl bg-[#141820] border border-[#2C3340] p-4 space-y-2">
              {draft.showDocumentInQr && (
                <div>
                  <div className="text-xs text-[var(--rb-text-muted)]">
                    Documento
                  </div>
                  <div className="font-mono-tabular text-white">
                    {draft.documentId}
                  </div>
                </div>
              )}
              {draft.showInsuranceInQr && (
                <div>
                  <div className="text-xs text-[var(--rb-text-muted)]">
                    Seguro
                  </div>
                  <div className="text-white">{draft.insurance}</div>
                </div>
              )}
              {draft.showAddressInQr && (
                <div>
                  <div className="text-xs text-[var(--rb-text-muted)]">
                    Origen
                  </div>
                  <div className="text-white">{draft.originAddress}</div>
                </div>
              )}
              {!draft.showDocumentInQr &&
                !draft.showInsuranceInQr &&
                !draft.showAddressInQr && (
                  <div className="text-sm text-[var(--rb-text-muted)] flex items-center gap-2">
                    <EyeOff className="w-5 h-5" />
                    Datos sensibles ocultos
                  </div>
                )}
            </div>
          </div>

          {/* 3 Emergency Contacts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {draft.emergencyContacts.map((c, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onSimulateCall(c.name, c.phone)}
                className="glove-btn min-h-[76px] rounded-2xl bg-[#22C55E] border-2 border-[#86EFAC] text-black px-4 py-3 flex items-center gap-3 text-left"
              >
                <Phone className="w-6 h-6 stroke-[2.75] shrink-0" />
                <div className="min-w-0">
                  <div className="font-extrabold text-base truncate">
                    {c.name}
                  </div>
                  <div className="font-mono-tabular text-xs font-bold truncate">
                    {c.phone}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : (
        /* VIEW: Form + Live Offline QR */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSave}
            className="lg:col-span-7 rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <label className="sm:col-span-8 block space-y-1">
                <span className="text-sm font-extrabold text-[var(--rb-text-secondary)]">
                  Nombre completo
                </span>
                <input
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  className="w-full min-h-[56px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-bold text-white"
                  required
                />
              </label>

              <label className="sm:col-span-4 block space-y-1">
                <span className="text-sm font-extrabold text-[var(--rb-text-secondary)]">
                  Edad
                </span>
                <input
                  type="number"
                  value={draft.age}
                  onChange={(e) => updateField('age', e.target.value)}
                  className="w-full min-h-[56px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-mono-tabular font-bold text-white"
                  required
                />
              </label>

              <label className="sm:col-span-12 block space-y-1">
                <span className="text-sm font-extrabold text-[var(--rb-text-secondary)]">
                  Moto
                </span>
                <input
                  type="text"
                  value={draft.bikeModel}
                  onChange={(e) => updateField('bikeModel', e.target.value)}
                  className="w-full min-h-[56px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-bold text-white"
                />
              </label>

              <label className="sm:col-span-4 block space-y-1">
                <span className="text-sm font-extrabold text-[#FF5A52]">
                  Grupo sanguíneo
                </span>
                <select
                  value={draft.bloodType}
                  onChange={(e) => updateField('bloodType', e.target.value)}
                  className="w-full min-h-[56px] rounded-xl bg-[#08090B] border-2 border-[#FF3B30] px-4 text-lg font-mono-tabular font-extrabold text-white"
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sm:col-span-8 block space-y-1">
                <span className="text-sm font-extrabold text-[var(--rb-accent)]">
                  Alergias
                </span>
                <input
                  type="text"
                  value={draft.allergies}
                  onChange={(e) => updateField('allergies', e.target.value)}
                  className="w-full min-h-[56px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-accent)] px-4 text-base font-bold text-white"
                />
              </label>

              <label className="sm:col-span-12 block space-y-1">
                <span className="text-sm font-extrabold text-[var(--rb-text-secondary)]">
                  Enfermedades previas
                </span>
                <input
                  type="text"
                  value={draft.preExistingConditions}
                  onChange={(e) =>
                    updateField('preExistingConditions', e.target.value)
                  }
                  className="w-full min-h-[56px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-bold text-white"
                />
              </label>
            </div>

            {/* Sensitive Fields with "Mostrar en QR" */}
            {(
              [
                {
                  label: 'Documento',
                  field: 'documentId' as const,
                  flag: 'showDocumentInQr' as const,
                },
                {
                  label: 'Seguro',
                  field: 'insurance' as const,
                  flag: 'showInsuranceInQr' as const,
                },
                {
                  label: 'De dónde es',
                  field: 'originAddress' as const,
                  flag: 'showAddressInQr' as const,
                },
              ]
            ).map((item) => (
              <div
                key={item.field}
                className="rounded-2xl bg-[var(--rb-surface-elevated)] border border-[var(--rb-border)] p-3.5 space-y-2.5"
              >
                <label className="block space-y-1">
                  <span className="text-sm font-extrabold text-[var(--rb-text-secondary)]">
                    {item.label}
                  </span>
                  <input
                    type="text"
                    value={draft[item.field]}
                    onChange={(e) => updateField(item.field, e.target.value)}
                    className="w-full min-h-[54px] rounded-xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] px-4 text-base font-bold text-white"
                  />
                </label>

                <button
                  type="button"
                  role="switch"
                  aria-checked={draft[item.flag]}
                  onClick={() => toggleSensitive(item.flag)}
                  className={`glove-btn w-full rounded-xl border-2 px-4 flex items-center justify-between font-extrabold text-base ${
                    draft[item.flag]
                      ? 'bg-[#132A1B] border-[#22C55E] text-[#4ADE80]'
                      : 'bg-[#08090B] border-[var(--rb-border-strong)] text-[var(--rb-text-secondary)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {draft[item.flag] ? (
                      <Eye className="w-5 h-5" />
                    ) : (
                      <EyeOff className="w-5 h-5" />
                    )}
                    Mostrar en QR
                  </span>
                  <span className="font-mono-tabular text-sm">
                    {draft[item.flag] ? 'SÍ' : 'NO'}
                  </span>
                </button>
              </div>
            ))}

            {/* 3 Emergency Contacts */}
            <div className="space-y-2.5 pt-2">
              <div className="font-display text-2xl font-extrabold text-white">
                Contactos ICE (3)
              </div>
              {([0, 1, 2] as const).map((idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-2xl bg-[var(--rb-surface-elevated)] p-3 border border-[var(--rb-border)]"
                >
                  <input
                    type="text"
                    value={draft.emergencyContacts[idx].name}
                    onChange={(e) => updateContact(idx, 'name', e.target.value)}
                    placeholder={`Nombre ${idx + 1}`}
                    className="min-h-[52px] rounded-xl bg-[#08090B] border border-[var(--rb-border-strong)] px-3 text-sm font-bold text-white"
                  />
                  <input
                    type="text"
                    value={draft.emergencyContacts[idx].relation}
                    onChange={(e) =>
                      updateContact(idx, 'relation', e.target.value)
                    }
                    placeholder="Vínculo"
                    className="min-h-[52px] rounded-xl bg-[#08090B] border border-[var(--rb-border-strong)] px-3 text-sm font-bold text-white"
                  />
                  <input
                    type="tel"
                    value={draft.emergencyContacts[idx].phone}
                    onChange={(e) =>
                      updateContact(idx, 'phone', e.target.value)
                    }
                    placeholder="Teléfono"
                    className="min-h-[52px] rounded-xl bg-[#08090B] border border-[var(--rb-border-strong)] px-3 text-sm font-mono-tabular font-bold text-white"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="glove-btn w-full min-h-[72px] rounded-2xl bg-[var(--rb-accent)] border-2 border-[#FFD566] text-black font-extrabold text-xl flex items-center justify-center gap-2.5"
            >
              <Check className="w-7 h-7 stroke-[3]" />
              Guardar ficha
            </button>
          </form>

          {/* Right Column: Live Offline QR + Quick Controls */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-accent)] p-5 space-y-4 text-center">
              <div className="flex items-center justify-center gap-2 font-display text-3xl font-extrabold text-white">
                <QrCode className="w-7 h-7 text-[var(--rb-accent)]" />
                QR sin internet
              </div>

              <div className="rounded-2xl bg-white p-4 inline-flex items-center justify-center mx-auto">
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="Código QR offline de emergencia"
                    className="w-56 h-56 object-contain"
                  />
                )}
              </div>

              <button
                type="button"
                onClick={() => setSubView('escaneo')}
                className="glove-btn w-full min-h-[68px] rounded-2xl bg-[#DC2626] border-2 border-[#FCA5A5] text-white font-extrabold text-lg flex items-center justify-center gap-2.5"
              >
                <Eye className="w-6 h-6" />
                Vista escaneo
              </button>
            </div>

            {/* Fuel Stepper */}
            <div className="rounded-3xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border)] p-4 space-y-3">
              <div className="flex items-center justify-between font-mono-tabular text-xl font-extrabold text-white">
                <span className="flex items-center gap-2">
                  <Fuel className="w-6 h-6 text-[var(--rb-accent)]" />
                  Nafta
                </span>
                <span className="text-[var(--rb-accent)]">
                  {profile.fuelPercent}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onAdjustFuel(-10)}
                  className="glove-btn rounded-2xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] text-white font-extrabold text-lg flex items-center justify-center gap-1"
                >
                  <Minus className="w-6 h-6" />
                  10%
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustFuel(10)}
                  className="glove-btn rounded-2xl bg-[#08090B] border-2 border-[var(--rb-border-strong)] text-white font-extrabold text-lg flex items-center justify-center gap-1"
                >
                  <Plus className="w-6 h-6" />
                  10%
                </button>
              </div>
            </div>

            {/* Quick Cabin Controls */}
            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={onToggleSunlight}
                className={`glove-btn w-full rounded-2xl border-2 px-4 font-extrabold text-lg flex items-center justify-between ${
                  extremeSunlight
                    ? 'bg-[var(--rb-accent)] text-black border-[#FFD566]'
                    : 'bg-[var(--rb-surface)] text-white border-[var(--rb-border-strong)]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Sun className="w-6 h-6" />
                  Modo sol
                </span>
                <span className="font-mono-tabular text-sm">
                  {extremeSunlight ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                className="glove-btn w-full rounded-2xl bg-[var(--rb-surface)] border-2 border-[var(--rb-border-strong)] text-white px-4 font-extrabold text-lg flex items-center justify-between"
              >
                <span className="flex items-center gap-3">
                  <Volume2 className="w-6 h-6 text-[#4ADE80]" />
                  Sonido
                </span>
                <span className="font-mono-tabular text-sm">
                  {soundAlerts ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={onSimulateFall}
                className="glove-btn w-full rounded-2xl bg-[#DC2626] border-2 border-[#FCA5A5] text-white px-4 font-extrabold text-lg flex items-center justify-center gap-2.5"
              >
                <ShieldAlert className="w-6 h-6" />
                Simular caída
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
