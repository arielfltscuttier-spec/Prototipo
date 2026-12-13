import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  HeartPulse,
  MapPin,
  Phone,
  ShieldAlert,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react';
import { OwnSignalState, RiderProfile, ROUTE_INFO } from '../data/roadbornData';

type FallStage = 'countdown' | 'confirm_cancel' | 'sent';

interface FallDetectionModalProps {
  isOpen: boolean;
  profile: RiderProfile;
  currentKm: number;
  coordinates: [number, number];
  ownSignal: OwnSignalState;
  soundEnabled: boolean;
  onClose: () => void;
  onDispatchCrashAlert: (reason: 'timeout' | 'not_false_alarm') => void;
  onFalseAlarmConfirmed: () => void;
  onSimulateCall: (name: string, phone: string) => void;
}

export const FallDetectionModal: React.FC<FallDetectionModalProps> = ({
  isOpen,
  profile,
  currentKm,
  coordinates,
  ownSignal,
  soundEnabled,
  onClose,
  onDispatchCrashAlert,
  onFalseAlarmConfirmed,
  onSimulateCall,
}) => {
  const [stage, setStage] = useState<FallStage>('countdown');
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [pulseTick, setPulseTick] = useState<boolean>(false);
  const dispatchedRef = useRef<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Reset state whenever opened
  useEffect(() => {
    if (isOpen) {
      setStage('countdown');
      setSecondsLeft(30);
      setPulseTick(false);
      dispatchedRef.current = false;
    }
  }, [isOpen]);

  // Helper: subtle simulated alarm beep via Web Audio API
  const playAlarmPulse = () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(660, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
    } catch {
      // Audio playback blocked or unavailable in sandbox; visual simulation continues
    }
  };

  // 30-second countdown + simulated vibration & sound
  useEffect(() => {
    if (!isOpen || stage !== 'countdown') return;

    if (secondsLeft <= 0) {
      if (!dispatchedRef.current) {
        dispatchedRef.current = true;
        onDispatchCrashAlert('timeout');
      }
      setStage('sent');
      return;
    }

    // Trigger simulated vibration & sound each second
    setPulseTick((p) => !p);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([220, 120, 220]);
      } catch {
        // Ignore vibrate errors
      }
    }
    playAlarmPulse();

    const timer = window.setTimeout(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, stage, secondsLeft]);

  // Clean up audio context on unmount
  useEffect(() => {
    return () => {
      try {
        void audioCtxRef.current?.close();
      } catch {
        // Ignore
      }
    };
  }, []);

  if (!isOpen) return null;

  const coordText = `${coordinates[0].toFixed(4)}, ${coordinates[1].toFixed(4)}`;

  const handleIamOk = () => {
    setStage('confirm_cancel');
  };

  const handleAnswerFalseAlarm = (wasFalseAlarm: boolean) => {
    if (wasFalseAlarm) {
      onFalseAlarmConfirmed();
      onClose();
    } else {
      if (!dispatchedRef.current) {
        dispatchedRef.current = true;
        onDispatchCrashAlert('not_false_alarm');
      }
      setStage('sent');
    }
  };

  const handleSkipToZeroTest = () => {
    setSecondsLeft(0);
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Detección de caída simulada"
      className={`fixed inset-0 z-[800] overflow-y-auto flex flex-col justify-between p-4 sm:p-6 transition-colors duration-200 ${
        stage === 'countdown'
          ? pulseTick
            ? 'bg-[#B91C1C]'
            : 'bg-[#991B1B]'
          : stage === 'confirm_cancel'
          ? 'bg-[#0A0C10]/96 backdrop-blur-md'
          : 'bg-[#0A0505]'
      }`}
    >
      {/* STAGE 1: Full-Screen Red 30s Countdown + Giant "ESTOY BIEN" */}
      {stage === 'countdown' && (
        <div className="w-full max-w-xl mx-auto my-auto flex flex-col items-center text-center space-y-6 py-4">
          {/* Simulated Vibration & Sound Indicators */}
          <div className="flex flex-wrap items-center justify-center gap-3 text-sm font-extrabold text-white/95">
            <span className="inline-flex items-center gap-2 bg-black/35 border border-white/40 rounded-xl px-3.5 py-2 animate-fall-vibrate">
              <Vibrate className="w-5 h-5" />
              Vibración activa
            </span>
            <span className="inline-flex items-center gap-2 bg-black/35 border border-white/40 rounded-xl px-3.5 py-2">
              <Volume2 className="w-5 h-5" />
              Sonido de alarma (simulado)
            </span>
          </div>

          <div className="space-y-2 animate-fall-vibrate">
            <ShieldAlert className="w-16 h-16 text-white mx-auto stroke-[2.5]" />
            <h1 className="font-display text-5xl sm:text-6xl font-extrabold text-white leading-none tracking-tight">
              CAÍDA DETECTADA
            </h1>
            <p className="text-lg sm:text-xl font-bold text-white/95">
              Se enviará una alerta al grupo con tu ubicación y ficha médica en:
            </p>
          </div>

          {/* Massive Tabular 30s Countdown */}
          <div className="w-full max-w-sm space-y-3">
            <div className="font-mono-tabular text-8xl sm:text-9xl font-extrabold text-white leading-none drop-shadow-lg">
              {secondsLeft}
              <span className="text-4xl sm:text-5xl ml-1">s</span>
            </div>

            <div className="h-4 w-full rounded-full bg-black/45 overflow-hidden border-2 border-white/60">
              <div
                className="h-full bg-white transition-all duration-700"
                style={{ width: `${(secondsLeft / 30) * 100}%` }}
              />
            </div>
          </div>

          <p className="font-mono-tabular text-sm sm:text-base font-bold text-white/90">
            Km {currentKm} · {ROUTE_INFO.highway} · GPS {coordText}
          </p>

          {/* Enormous Glove-Ready "ESTOY BIEN" Button */}
          <button
            type="button"
            onClick={handleIamOk}
            className="glove-btn w-full min-h-[104px] sm:min-h-[120px] rounded-3xl bg-white text-black border-4 border-[#08090B] shadow-2xl font-display text-4xl sm:text-5xl font-extrabold tracking-wide flex items-center justify-center gap-4 hover:bg-[#F8FAFC] active:scale-[0.98]"
          >
            <Check className="w-11 h-11 stroke-[3.5] shrink-0" />
            ESTOY BIEN
          </button>

          {/* Subtle test shortcut to preview zero-second timeout immediately */}
          <button
            type="button"
            onClick={handleSkipToZeroTest}
            className="glove-btn min-h-[64px] px-6 rounded-2xl bg-black/35 border-2 border-white/50 text-white font-bold text-base hover:bg-black/55"
          >
            Probar llegada a 0 s ahora (prueba)
          </button>
        </div>
      )}

      {/* STAGE 2: Cancel Confirmation — "¿Fue una falsa alarma?" Sí / No */}
      {stage === 'confirm_cancel' && (
        <div className="w-full max-w-lg mx-auto my-auto rounded-3xl bg-[#12151B] border-2 border-[var(--rb-accent)] p-6 sm:p-8 space-y-6 shadow-2xl text-center">
          <div className="w-20 h-20 rounded-2xl bg-[#1A1F28] border-2 border-[var(--rb-accent)] text-[var(--rb-accent)] mx-auto flex items-center justify-center">
            <AlertTriangle className="w-11 h-11 stroke-[2.5]" />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-bold text-[var(--rb-accent)]">
              Cuenta regresiva detenida
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-white leading-tight text-balance">
              ¿Fue una falsa alarma?
            </h2>
            <p className="text-base text-[var(--rb-text-secondary)]">
              Si elegís &ldquo;No&rdquo;, avisaremos de inmediato al grupo y
              mostraremos tu ficha médica en pantalla.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => handleAnswerFalseAlarm(true)}
              className="glove-btn min-h-[84px] rounded-2xl bg-[#22C55E] text-black border-2 border-[#86EFAC] font-extrabold text-2xl flex items-center justify-center gap-2.5 hover:bg-[#4ADE80]"
            >
              <Check className="w-7 h-7 stroke-[3]" />
              Sí
            </button>

            <button
              type="button"
              onClick={() => handleAnswerFalseAlarm(false)}
              className="glove-btn min-h-[84px] rounded-2xl bg-[#DC2626] text-white border-2 border-[#FCA5A5] font-extrabold text-2xl flex items-center justify-center gap-2.5 hover:bg-[#EF4444]"
            >
              <ShieldAlert className="w-7 h-7 stroke-[2.5]" />
              No
            </button>
          </div>
        </div>
      )}

      {/* STAGE 3: Reached Zero (or "No" false alarm) — Alert Sent + Full Medical Card */}
      {stage === 'sent' && (
        <div className="w-full max-w-2xl mx-auto my-auto space-y-5 py-2">
          {/* Top Confirmation Banner */}
          <div className="rounded-3xl bg-[#7F1D1D] border-4 border-[#FF3B30] p-5 sm:p-6 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <ShieldAlert className="w-10 h-10 text-white shrink-0 mt-0.5 stroke-[2.5]" />
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight">
                    Alerta enviada al grupo con tu ubicación
                  </h1>
                  <p className="text-sm sm:text-base font-mono-tabular font-bold text-[#FECACA] mt-1 flex items-center gap-2 flex-wrap">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>
                      Km {currentKm} · {ROUTE_INFO.highway} · GPS {coordText}
                    </span>
                  </p>
                  {ownSignal === 'sin_senal' && (
                    <p className="text-sm font-extrabold text-[#FDE047] mt-1.5">
                      Sin señal actual: guardada como &ldquo;Pendiente de
                      envío&rdquo; para despacho automático.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="glove-btn min-w-[64px] rounded-2xl bg-black/45 border-2 border-white text-white flex items-center justify-center shrink-0"
                aria-label="Cerrar pantalla de alerta enviada"
              >
                <X className="w-7 h-7" />
              </button>
            </div>
          </div>

          {/* Sunlit Paramedic Medical Card */}
          <div className="rounded-3xl bg-[#12151B] border-2 border-white p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--rb-border-strong)] pb-4">
              <div>
                <p className="text-xs font-extrabold text-[#FF5A52]">
                  FICHA MÉDICA DEL MOTOCICLISTA
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white mt-0.5">
                  {profile.fullName} · &ldquo;{profile.nickname}&rdquo;
                </h2>
                <p className="text-sm text-[var(--rb-text-secondary)]">
                  {profile.chapter} · {profile.role} · {profile.memberId}
                </p>
              </div>
              <HeartPulse className="w-10 h-10 text-[#FF5A52] shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#2A0E0E] border-2 border-[#FF3B30] p-4">
                <div className="text-xs font-bold text-[#FCA5A5]">
                  Grupo sanguíneo
                </div>
                <div className="font-mono-tabular text-4xl font-extrabold text-white mt-1">
                  {profile.bloodType}
                </div>
              </div>

              <div className="rounded-2xl bg-[#1A1F28] border-2 border-[var(--rb-accent)] p-4">
                <div className="text-xs font-bold text-[var(--rb-accent)]">
                  Alergias críticas
                </div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {profile.allergies}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-base">
              <p className="text-white">
                <span className="text-[var(--rb-text-muted)] font-bold">
                  Seguro:{' '}
                </span>
                {profile.insurance}
              </p>
              <p className="text-white">
                <span className="text-[var(--rb-text-muted)] font-bold">
                  Enfermedades previas:{' '}
                </span>
                {profile.preExistingConditions || 'Ninguna declarada'}
              </p>
              <p className="text-white">
                <span className="text-[var(--rb-text-muted)] font-bold">
                  Moto:{' '}
                </span>
                {profile.bikeModel} · Patente {profile.plate}
              </p>
            </div>

            {/* ICE Emergency Contacts */}
            <div className="space-y-3 pt-2 border-t border-[var(--rb-border-strong)]">
              <button
                type="button"
                onClick={() =>
                  onSimulateCall(
                    profile.emergencyContacts[0].name,
                    profile.emergencyContacts[0].phone
                  )
                }
                className="glove-btn w-full min-h-[72px] rounded-2xl bg-[#22C55E] text-black border-2 border-[#86EFAC] font-extrabold text-lg px-5 flex items-center justify-center gap-3"
              >
                <Phone className="w-6 h-6 stroke-[2.75] shrink-0" />
                Llamar a {profile.emergencyContacts[0].name} (
                {profile.emergencyContacts[0].relation})
              </button>

              <button
                type="button"
                onClick={onClose}
                className="glove-btn w-full min-h-[68px] rounded-2xl bg-[#1A1F28] border-2 border-white text-white font-bold text-lg"
              >
                Volver a Roadborn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
