import { useState } from 'react';
import { ticketsApi } from '../services/api';
import type { Ticket } from '../types';

// Descrizione/modello: modificabile in seguito da tecnici e admin
export default function DeviceDescription({ ticket, onSaved }: { ticket: Ticket; onSaved: () => Promise<void> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const roles: string[] = JSON.parse(localStorage.getItem('user') || '{}').roles ?? [];
  const canEdit = roles.includes('TECHNICIAN') || roles.includes('ADMIN');

  const save = async () => {
    try {
      await ticketsApi.setDetails(ticket.id, { deviceDescription: draft! });
      await onSaved();
      setDraft(null);
    } catch (e: any) { window.alert(e.response?.data?.error || 'Salvataggio non riuscito'); }
  };

  if (draft === null) {
    return (
      <div>
        <p className="mt-1 text-gray-900 whitespace-pre-wrap">{ticket.deviceDescription}</p>
        {canEdit && <button type="button" onClick={() => setDraft(ticket.deviceDescription)} className="mt-1 text-sm font-semibold text-blue-600">Modifica descrizione/modello</button>}
      </div>
    );
  }
  return (
    <div>
      <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" />
      <button type="button" onClick={() => void save()} disabled={!draft.trim()} className="mr-3 text-sm font-semibold text-blue-600">Salva</button>
      <button type="button" onClick={() => setDraft(null)} className="text-sm text-gray-500">Annulla</button>
    </div>
  );
}
