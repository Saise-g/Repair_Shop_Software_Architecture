import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ScrollX from '../components/ScrollX';
import { ticketsApi } from '../services/api';
import type { Ticket } from '../types';

// Ticket consegnati, 25 alla volta: si scaricano solo quando si apre la pagina
export default function ArchivePage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Ticket[]; total: number; pageSize: number } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let stale = false;
    setError(false);
    ticketsApi.archive(page).then((d) => { if (!stale) setData(d); }).catch(() => { if (!stale) setError(true); });
    return () => { stale = true; };
  }, [page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const button = 'rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm disabled:opacity-40';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Storico</h1>
        <p className="text-gray-600 mt-1">Riparazioni consegnate ai clienti{data ? `: ${data.total}` : ''}</p>
      </div>
      <div className="bg-white rounded-lg shadow">
        <ScrollX>
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
            <tr>{['Ticket', 'Cliente', 'Dispositivo', 'Accettato', 'Consegnato'].map((h) => <th key={h} className="px-3 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data?.items.map((t) => (
              <tr key={t.id} onClick={() => navigate(`/lab/${t.id}`)} className="cursor-pointer hover:bg-gray-50">
                <td className="px-3 py-3"><button className="font-medium text-blue-600">#{t.ticketNumber}</button></td>
                <td className="px-3 py-3">{t.customer.name} {t.customer.surname}</td>
                <td className="px-3 py-3"><span className="block max-w-md truncate">{t.deviceDescription}</span></td>
                <td className="px-3 py-3">{new Date(t.createdAt).toLocaleDateString('it-IT')}</td>
                <td className="px-3 py-3">{t.deliveredAt ? new Date(t.deliveredAt).toLocaleDateString('it-IT') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </ScrollX>
        {(error || !data || data.items.length === 0) && (
          <p className="p-6 text-center text-gray-500">{error ? 'Caricamento non riuscito' : data ? 'Nessuna riparazione consegnata' : 'Caricamento…'}</p>
        )}
      </div>
      <div className="flex items-center justify-end gap-3">
        <button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>← Precedenti</button>
        <span className="text-sm text-gray-600">Pagina {page} di {pages}</span>
        <button className={button} disabled={page >= pages} onClick={() => setPage(page + 1)}>Successivi →</button>
      </div>
    </div>
  );
}
