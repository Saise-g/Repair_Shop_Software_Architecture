import { ticketsApi } from '../services/api';
import type { Ticket } from '../types';

// La consegna al cliente è separata dallo stato della riparazione
export default function Delivery({ ticket, onSaved, onPrint }: { ticket: Ticket; onSaved: () => Promise<void>; onPrint: () => void }) {
  const set = async (delivered: boolean) => {
    if (!window.confirm(delivered ? 'Segnare il dispositivo come consegnato al cliente?' : 'Annullare la consegna?')) return;
    try {
      await ticketsApi.setDelivered(ticket.id, delivered);
      await onSaved();
      if (delivered && window.confirm('Vuoi stampare il foglio di uscita?')) onPrint();
    } catch { window.alert('Consegna non salvata'); }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-3">Consegna</h2>
      {ticket.deliveredAt ? (
        <>
          <p className="mb-3 text-sm text-emerald-700 font-semibold">Consegnato il {new Date(ticket.deliveredAt).toLocaleString('it-IT')}</p>
          <button onClick={() => void set(false)} className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200">Annulla consegna</button>
        </>
      ) : (
        <button onClick={() => void set(true)} className="w-full px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700">Segna come consegnato</button>
      )}
    </div>
  );
}
