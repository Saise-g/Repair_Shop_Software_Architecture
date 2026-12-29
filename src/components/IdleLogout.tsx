import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { endSession, idleMs, isStationPc, remaining, touch } from '../services/session';

const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll', 'afterprint'];

export default function IdleLogout() {
  const navigate = useNavigate();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    // Mentre è aperta la finestra di scelta file non arrivano eventi: pausa di massimo 3 minuti
    let pausedUntil = 0;
    const isFile = (e: Event) => e.target instanceof HTMLInputElement && e.target.type === 'file';
    const pause = (e: Event) => { if (isFile(e)) pausedUntil = Date.now() + 180_000; };
    const resume = () => { if (pausedUntil) { pausedUntil = 0; touch(); } };
    const activity = () => { if (!isStationPc() || remaining() > 0) touch(); };

    const tick = () => {
      if (!isStationPc() || Date.now() < pausedUntil) { touch(); setLeft(null); return; }
      const ms = remaining();
      if (ms <= 0) { endSession(); navigate('/login', { replace: true }); return; }
      setLeft(ms <= Math.min(10_000, idleMs() / 2) ? Math.ceil(ms / 1000) : null);
    };

    EVENTS.forEach((n) => window.addEventListener(n, activity, true));
    window.addEventListener('click', pause, true);
    window.addEventListener('change', resume, true);
    window.addEventListener('cancel', resume, true);
    window.addEventListener('focus', resume);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearInterval(timer);
      EVENTS.forEach((n) => window.removeEventListener(n, activity, true));
      window.removeEventListener('click', pause, true);
      window.removeEventListener('change', resume, true);
      window.removeEventListener('cancel', resume, true);
      window.removeEventListener('focus', resume);
    };
  }, [navigate]);

  if (left === null) return null;
  return (
    <div role="alert" className="fixed left-1/2 top-3 z-[60] -translate-x-1/2 rounded-md bg-amber-500 px-4 py-2 text-sm font-bold text-white shadow-lg">
      Disconnessione tra {left} s: muovi il mouse per restare
    </div>
  );
}
