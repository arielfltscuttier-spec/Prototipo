import React, { useEffect, useRef, useState } from 'react';
import { Phone, ShieldAlert, X } from 'lucide-react';
import { RiderProfile } from '../data/roadbornData';

interface FallDetectionModalProps {
  isOpen: boolean;
  profile: RiderProfile;
  soundEnabled: boolean;
  onClose: () => void;
  onDispatchCrashAlert: () => void;
  onSimulateCall: (name: string, phone: string) => void;
}

export const FallDetectionModal: React.FC<FallDetectionModalProps> = ({
  isOpen,
  profile,
  soundEnabled,
  onClose,
  onDispatchCrashAlert,
  onSimulateCall,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [sent, setSent] = useState<boolean>(false);
  const [pulse, setPulse] = useState<boolean>(false);
  const dispatchedRef = useRef<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSecondsLeft(30);
      setSent(false);
      setPulse(false);
      dispatchedRef.current = false;
    }
  }, [isOpen]);

  const playBeep = () => {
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
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    } catch {
      // Ignore audio restrictions
    }
  };

  useEffect(() => {
    if (!isOpen || sent) return;

    if (secondsLeft <= 0) {
      if (!dispatchedRef.current) {
        dispatchedRef.current = true;
        onDispatchCrashAlert();
      }
      setSent(true);
      return;
    }

    setPulse((p) => !p);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([220, 120, 220]);
      } catch {
        // ignore
      }
    }
    playBeep();

    const timer = window.setTimeout(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, sent, secondsLeft]);

  useEffect(() => {
    return () => {
      try {
        void audioCtxRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  if (!isOpen) return null;

  // Rule 7: ONLY red background, gigantic countdown number, and "ESTOY BIEN" -> returns straight to map without asking anything
  if (!sent) {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Cuenta regresiva de caída"
        className={`fixed inset-0 z-[900] flex flex-col items-center justify-between p-6 sm:p-10 transition-colors duration-200 ${
          pulse ? 'bg-[#DC2626]' : 'bg-[#B91C1C]'
        }`}
      >
        <div className="flex-1 flex items-center justify-center">
          <div className="font-mono-tabular text-[10rem] sm:text-[13rem] font-extrabold text-white leading-none animate-fall-vibrate select-none">
            {secondsLeft}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="glove-btn w-full max-w-lg min-h-[108px] sm:min-h-[124px] rounded-3xl bg-white text-black border-4 border-[#08090B] font-display text-5xl sm:text-6xl font-extrabold tracking-wide shadow-2xl mb-4"
        >
          ESTOY BIEN
        </button>
      </div>
    );
  }

  // Timeout reached 0: Emergency sent + minimalist medical card
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Alerta enviada"
      className="fixed inset-0 z-[900] bg-[#08090B] p-5 sm:p-8 flex flex-col justify-between overflow-y-auto"
    >
      <div className="max-w-xl w-full mx-auto space-y-5 my-auto">
        <div className="rounded-3xl bg-[#7F1D1D] border-4 border-[#EF4444] p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-10 h-10 text-white shrink-0" />
            <h1 className="font-display text-4xl font-extrabold text-white leading-none">
              Alerta enviada
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Volver al mapa"
            className="w-16 h-16 rounded-2xl bg-black/40 border-2 border-white text-white flex items-center justify-center shrink-0"
          >
            <X className="w-8 h-8" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-3xl bg-[#2A0E0E] border-4 border-[#FF3B30] p-5">
            <div className="text-sm font-extrabold text-[#FCA5A5]">SANGRE</div>
            <div className="font-mono-tabular text-7xl font-extrabold text-white mt-1 leading-none">
              {profile.bloodType}
            </div>
          </div>

          <div className="rounded-3xl bg-[#291F09] border-4 border-[#FFB800] p-5">
            <div className="text-sm font-extrabold text-[#FFB800]">
              ALERGIAS
            </div>
            <div className="font-display text-3xl font-extrabold text-white mt-2 leading-tight">
              {profile.allergies || 'Ninguna'}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#12151B] border-2 border-[#2C3340] p-5 space-y-1">
          <div className="font-display text-3xl font-extrabold text-white">
            {profile.fullName}
          </div>
          <div className="text-base font-bold text-[#D4DBE6]">
            {profile.preExistingConditions || 'Sin antecedentes'}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onSimulateCall(
              profile.emergencyContacts[0].name,
              profile.emergencyContacts[0].phone
            )
          }
          className="glove-btn w-full min-h-[76px] rounded-2xl bg-[#22C55E] border-2 border-[#86EFAC] text-black font-extrabold text-2xl flex items-center justify-center gap-3"
        >
          <Phone className="w-7 h-7 stroke-[2.75]" />
          {profile.emergencyContacts[0].name}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="glove-btn w-full min-h-[72px] rounded-2xl bg-[#1A1F28] border-2 border-white text-white font-extrabold text-xl"
        >
          Mapa
        </button>
      </div>
    </div>
  );
};
