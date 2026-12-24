import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsApi } from '../services/api';
import type { Ticket } from '../types';

// Ora locale nel formato richiesto da <input type="datetime-local">
const toInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

// Azioni riservate all'admin: data di accettazione ed eliminazione definitiva
export default function AdminTicket({ ticket, onSaved }: { ticket: Ticket; onSaved: () => Promise<void> }) {
  const navigate = useNavigate();
  const [date, setDate] = useState(() => toInput(ticket.createdAt));

  const run = async (fn: () => Promise<void>) => {
    try { await fn(); } catch (e: any) { window.alert(e.response?.data?.error || 'Operazione non riuscita'); }
  };

  const saveDate = () => run(async () => {
    if (!date || !window.confirm('Modificare la data di accettazione?')) return;
    await ticketsApi.setDate(ticket.id, new Date(date).toISOString());
    await onSaved();
  });

  const remove = () => run(async () => {
    if (!window.confirm(`Eliminare definitivamente il ticket #${ticket.ticketNumber}, con note, foto e storico? Non si può annullare.`)) return;
    await ticketsApi.remove(ticket.id);
    navigate('/', { replace: true });
  });

  return (
    <div className="bg-white rounded-lg shadow p-6 space-y-3">
      <h2 className="text-lg font-semibold text-gray-900">Amministratore</h2>
      <label className="block text-sm text-gray-600">
        Data di accettazione
        <input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" />
      </label>
      <button onClick={saveDate} className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200">Salva data</button>
      <button onClick={remove} className="w-full px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700">Elimina definitivamente</button>
    </div>
  );
}
