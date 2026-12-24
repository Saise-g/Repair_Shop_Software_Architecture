import { useEffect, useState } from 'react';
import { settingsApi, ticketsApi } from '../services/api';
import { euro } from '../constants/money';
import type { PriceItem, Ticket } from '../types';

type Row = { key: string; name: string; price: string };
const newKey = () => `${Date.now()}-${Math.random()}`;

// Voci di lavorazione con totale
export default function WorkItems({ ticket, onSaved }: { ticket: Ticket; onSaved: () => Promise<void> }) {
  const [rows, setRows] = useState<Row[]>(() => (ticket.workItems ?? []).map((i) => ({ key: newKey(), name: i.name, price: (i.cents / 100).toFixed(2) })));
  const [priceList, setPriceList] = useState<PriceItem[]>([]);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { settingsApi.get().then((s) => setPriceList(s.priceList ?? [])).catch(() => {}); }, []);

  const change = (next: Row[]) => { setRows(next); setDirty(true); };
  const cents = (r: Row) => Math.round(Number(r.price) * 100) || 0;

  const save = async () => {
    try {
      await ticketsApi.saveWork(ticket.id, rows.map((r) => ({ name: r.name, cents: cents(r) })));
      setDirty(false);
      await onSaved();
    } catch (e: any) { window.alert(e.response?.data?.error || 'Salvataggio non riuscito'); }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Lavorazioni e costi</h2>
      {rows.map((r) => (
        <div key={r.key} className="mb-2 flex gap-2">
          <input value={r.name} placeholder="Descrizione" onChange={(e) => change(rows.map((x) => x.key === r.key ? { ...x, name: e.target.value } : x))} className="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm" />
          <input type="number" step="0.01" min={0} value={r.price} aria-label="Prezzo in euro" onChange={(e) => change(rows.map((x) => x.key === r.key ? { ...x, price: e.target.value } : x))} className="w-28 rounded-md border border-gray-300 px-3 py-2 text-sm" />
          <button type="button" onClick={() => change(rows.filter((x) => x.key !== r.key))} className="text-xs font-semibold text-red-600">Rimuovi</button>
        </div>
      ))}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => change([...rows, { key: newKey(), name: '', price: '' }])} className="text-sm font-semibold text-blue-600">+ Aggiungi voce</button>
        {priceList.length > 0 && (
          <select value="" onChange={(e) => { const p = priceList.find((x) => x.id === e.target.value); if (p) change([...rows, { key: newKey(), name: p.name, price: (p.cents / 100).toFixed(2) }]); }} className="rounded-md border border-gray-300 px-2 py-1 text-sm">
            <option value="">Dal prezziario…</option>
            {priceList.map((p) => <option key={p.id} value={p.id}>{p.name} ({euro(p.cents)})</option>)}
          </select>
        )}
        <span className="ml-auto font-bold">Totale: {euro(rows.reduce((s, r) => s + cents(r), 0))}</span>
      </div>
      {dirty && <button type="button" onClick={() => void save()} className="mt-3 px-4 py-2 bg-blue-600 text-white text-sm rounded-md">Salva lavorazioni</button>}
    </div>
  );
}
