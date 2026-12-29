import { ticketsApi } from '../services/api';
import type { CallStatus, Ticket } from '../types';

const OPTIONS: [CallStatus, string][] = [['YES', 'Sì'], ['NO', 'No, non risponde'], ['MESSAGE', 'Inviato messaggio']];

export function CallButtons({ ticket, onSaved }: { ticket: Ticket; onSaved: () => Promise<void> }) {
  const save = async (status: CallStatus) => {
    try { await ticketsApi.setCall(ticket.id, status); await onSaved(); }
    catch { window.alert('Chiamata non salvata'); }
  };
  return (
    <div className="space-y-2">
      {OPTIONS.map(([value, label]) => (
        <button key={value} type="button" onClick={() => void save(value)}
          className={`w-full rounded-md border px-3 py-2 text-left text-sm ${ticket.callStatus === value ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700' : 'border-gray-200 hover:bg-gray-50'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

// Finestra che compare quando la riparazione viene segnata come completata
export function CallPrompt({ ticket, onSaved, onClose }: { ticket: Ticket; onSaved: () => Promise<void>; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm space-y-3 rounded-lg bg-white p-6 shadow-xl">
        <h2 className="text-lg font-bold text-gray-900">Il cliente è stato chiamato?</h2>
        <p className="text-sm text-gray-600">{ticket.customer.name} {ticket.customer.surname} · {ticket.customer.phone}</p>
        <CallButtons ticket={{ ...ticket, callStatus: null }} onSaved={async () => { onClose(); await onSaved(); }} />
        <button type="button" onClick={onClose} className="w-full text-sm text-gray-500">Più tardi</button>
      </div>
    </div>
  );
}
