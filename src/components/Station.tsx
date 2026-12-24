import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { touch } from '../services/session';

export type Station = 'LAB' | 'FRONTDESK' | 'NONE';
export const STATION_LABEL: Record<Station, string> = { LAB: 'Laboratorio', FRONTDESK: 'Front desk', NONE: 'Nessuna postazione' };
const KEY = 'station';

function readStation(): Station | null {
  const v = localStorage.getItem(KEY);
  return v === 'LAB' || v === 'FRONTDESK' || v === 'NONE' ? v : null;
}

type Event = { id: string; newStatus: string; oldStatus: string; ticketId: string; ticket: { ticketNumber: string; deviceDescription: string } };
type Toast = { id: string; title: string; body: string; ticketId: string };

// Fuori dal componente: restano validi anche quando si cambia pagina
let since: string | undefined;
const seen = new Set<string>();

// Scelta della postazione (salvata nel browser) e notifiche dei ticket
export default function StationControl({ loginScreen = false }: { loginScreen?: boolean }) {
  const navigate = useNavigate();
  const [station, setStation] = useState<Station | null>(readStation);
  const [choosing, setChoosing] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const choose = (s: Station) => {
    localStorage.setItem(KEY, s);
    setStation(s);
    setChoosing(false);
    touch();
    if (s === 'NONE') localStorage.removeItem('stationToken');
    if (s !== 'NONE' && 'Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  };

  const show = useCallback((e: Event, title: string) => {
    // Sulla schermata di accesso si mostra solo il numero del ticket
    const body = loginScreen ? `#${e.ticket.ticketNumber}` : `#${e.ticket.ticketNumber} · ${e.ticket.deviceDescription}`;
    setToasts((t) => [...t, { id: e.id, title, body, ticketId: e.ticketId }]);
    // Le notifiche di sistema funzionano solo con HTTPS o su localhost
    if ('Notification' in window && Notification.permission === 'granted') {
      const n = new Notification(title, { body, tag: e.id });
      n.onclick = () => { window.focus(); if (!loginScreen) navigate(`/lab/${e.ticketId}`); n.close(); };
    }
  }, [navigate, loginScreen]);

  // Permette di ricevere gli avvisi anche dopo il logout automatico
  useEffect(() => {
    if (loginScreen || (station !== 'LAB' && station !== 'FRONTDESK')) return;
    api.get('/api/tickets/station-token').then(({ data }) => localStorage.setItem('stationToken', data.token)).catch(() => {});
  }, [station, loginScreen]);

  useEffect(() => {
    if (station !== 'LAB' && station !== 'FRONTDESK') return;
    let busy = false;
    const poll = async () => {
      if (busy) return;
      busy = true;
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('stationToken');
        if (!token) return;
        const { data } = await api.get('/api/tickets/events', { params: { since }, headers: { Authorization: `Bearer ${token}` } });
        since = data.now;
        for (const e of data.events as Event[]) {
          if (seen.has(e.id)) continue;
          seen.add(e.id);
          const isNew = e.oldStatus === 'QUEUE' && e.newStatus === 'QUEUE';
          if (station === 'LAB' && isNew) show(e, 'Nuovo check-in');
          if (station === 'FRONTDESK' && e.newStatus === 'COMPLETED') show(e, 'Dispositivo pronto');
        }
      } catch { /* riprova al giro successivo */ }
      finally { busy = false; }
    };
    void poll();
    const timer = window.setInterval(poll, 10000);
    return () => window.clearInterval(timer);
  }, [station, show]);

  const close = (id: string) => setToasts((t) => t.filter((x) => x.id !== id));

  return (
    <>
      {!loginScreen && (
        <button onClick={() => setChoosing(true)} className="text-xs font-semibold text-cyan-700">
          {station ? STATION_LABEL[station] : 'Postazione'}
        </button>
      )}
      {!loginScreen && (station === null || choosing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">Dove si trova questo computer?</h2>
            <p className="text-sm text-gray-600">La scelta resta salvata in questo browser.</p>
            {(['LAB', 'FRONTDESK', 'NONE'] as Station[]).map((s) => (
              <button key={s} onClick={() => choose(s)} className="w-full rounded-md border border-gray-300 px-4 py-2 text-left hover:bg-gray-50">
                {s === 'NONE' ? 'Non specificare (nessuna notifica)' : STATION_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="fixed bottom-4 right-4 z-50 w-80 space-y-2">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="rounded-lg border border-cyan-300 bg-white p-3 shadow-lg">
            <div className="text-sm font-bold text-gray-900">{t.title}</div>
            <div className="truncate text-xs text-gray-600">{t.body}</div>
            <div className="mt-2 flex gap-3 text-xs font-semibold">
              {!loginScreen && <button onClick={() => { close(t.id); navigate(`/lab/${t.ticketId}`); }} className="text-cyan-700">Apri</button>}
              <button onClick={() => close(t.id)} className="text-gray-500">Chiudi</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
