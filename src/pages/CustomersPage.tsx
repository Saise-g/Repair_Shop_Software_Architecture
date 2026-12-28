import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { customersApi } from '../services/api';
import { canDelete } from '../services/me';
import { STATUS_LABEL, STATUS_COLOR } from '../constants/status';
import type { TicketStatus } from '../types';


function fmt(iso: string) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('it-IT'); }

function List({ onOpen, selectedId }: { onOpen: (id: string) => void; selectedId?: string }) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let stale = false;
    const load = async () => {
      setLoading(true);
      try {
        const list = q.trim().length >= 2 ? await customersApi.search(q) : await customersApi.getAll();
        if (!stale) setCustomers(list);
      } finally { if (!stale) setLoading(false); }
    };
    const t = window.setTimeout(load, q ? 220 : 0);
    return () => { stale = true; window.clearTimeout(t); };
  }, [q]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Clienti</h1>
          <p className="mt-1 text-gray-600">Storico completo di ticket, note e dispositivi</p>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per nome, cognome, telefono, email…"
          className="min-w-[280px] flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
      </div>
      {loading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}</div>
      ) : customers.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-300 px-6 py-14 text-center text-slate-500">
          {q ? 'Nessun cliente corrisponde alla ricerca.' : 'Nessun cliente registrato.'}
        </div>
      ) : (
        <ul className="space-y-2">
          {customers.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onOpen(c.id)}
                className={`flex w-full items-center justify-between gap-4 rounded-xl border px-5 py-4 text-left transition hover:border-cyan-400 hover:shadow-sm ${
                  c.id === selectedId ? 'border-cyan-500 bg-cyan-50 ring-2 ring-cyan-200' : 'border-slate-200 bg-white'
                }`}>
                <div>
                  <div className="font-bold text-slate-900">{c.name} {c.surname}</div>
                  <div className="text-xs text-slate-500">{c.phone} {c.email ? `· ${c.email}` : ''}</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-black tabular-nums text-slate-900">{c.ticketCount ?? 0}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">ticket</div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const load = async () => {
    setLoading(true);
    try { const r = await customersApi.getById(id); setData(r); setDraft({ name: r.name, surname: r.surname, phone: r.phone, email: r.email ?? '' }); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [id]);
  const remove = async () => {
    const count = data.tickets?.length ?? 0;
    const extra = count ? ` Verranno eliminati anche i suoi ${count} ticket, con note e allegati.` : '';
    if (!window.confirm(`Eliminare definitivamente ${data.name} ${data.surname}?${extra}`)) return;
    try { await customersApi.remove(id); onClose(); }
    catch (e: any) { window.alert(e.response?.data?.error || 'Eliminazione non riuscita'); }
  };
  const saveEdit = async () => {
    setSaving(true);
    try { const updated = await customersApi.update(id, { name: draft.name, surname: draft.surname, phone: draft.phone, email: draft.email || null }); setData((d: any) => ({ ...d, ...updated })); setEditing(false); }
    finally { setSaving(false); }
  };
  // QR recensioni sul foglio di ritiro: si disattivano per i clienti scontenti
  const toggleQr = async () => {
    try { const updated = await customersApi.update(id, { reviewQrDisabled: !data.reviewQrDisabled }); setData((d: any) => ({ ...d, ...updated })); }
    catch (e: any) { window.alert(e.response?.data?.error || 'Aggiornamento non riuscito'); }
  };
  if (loading || !data) return <div className="py-10 text-center text-slate-500">Caricamento…</div>;
  const tickets: any[] = data.tickets ?? [];
  const totals = tickets.reduce<Record<string, number>>((acc, t) => { acc[t.status] = (acc[t.status] ?? 0) + 1; return acc; }, {});

  return (
    <div className="space-y-6">
      <button onClick={onClose} className="text-sm font-semibold text-cyan-700 hover:text-cyan-800">← Torna alla lista</button>
      <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        {!editing ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">{data.name} {data.surname}</h2>
                <div className="mt-1 space-y-0.5 text-sm text-slate-600">
                  <div>📞 {data.phone}</div>
                  {data.email && <div>✉️ {data.email}</div>}
                  <div className="text-xs text-slate-400">Cliente dal {fmt(data.createdAt)}</div>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={toggleQr} title="Attiva/disattiva i QR recensione sul foglio di ritiro di questo cliente"
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${data.reviewQrDisabled ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                  {data.reviewQrDisabled ? 'QR recensioni: OFF' : 'QR recensioni: ON'}
                </button>
                <button onClick={() => setEditing(true)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Modifica</button>
                {canDelete(data.createdById) && (
                  <button onClick={remove} className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50">Elimina</button>
                )}
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ticket totali</div>
                <div className="text-xl font-black tabular-nums">{tickets.length}</div>
              </div>
              <div className="rounded-lg bg-amber-50 px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Aperti</div>
                <div className="text-xl font-black tabular-nums text-amber-800">
                  {(totals.QUEUE ?? 0) + (totals.IN_PROGRESS ?? 0) + (totals.WAITING_PARTS ?? 0) + (totals.SUSPENDED ?? 0) + (totals.WAITING_APPROVAL ?? 0)}
                </div>
              </div>
              <div className="rounded-lg bg-emerald-50 px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Completati</div>
                <div className="text-xl font-black tabular-nums text-emerald-800">{totals.COMPLETED ?? 0}</div>
              </div>
              <div className="rounded-lg bg-slate-100 px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Consegnati</div>
                <div className="text-xl font-black tabular-nums text-slate-800">{totals.DELIVERED ?? 0}</div>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Nome" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input value={draft.surname} onChange={(e) => setDraft({ ...draft, surname: e.target.value })} placeholder="Cognome" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="Telefono" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="Email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex gap-2">
              <button onClick={saveEdit} disabled={saving} className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-bold text-white hover:bg-cyan-700 disabled:opacity-50">{saving ? 'Salvataggio…' : 'Salva'}</button>
              <button onClick={() => { setEditing(false); setDraft({ name: data.name, surname: data.surname, phone: data.phone, email: data.email ?? '' }); }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Annulla</button>
            </div>
          </div>
        )}
      </section>
      <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h3 className="mb-4 text-lg font-bold text-slate-900">Storico ticket ({tickets.length})</h3>
        {tickets.length === 0 ? (
          <p className="py-8 text-center text-slate-500">Nessun ticket registrato per questo cliente.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {tickets.map((t: any) => (
              <li key={t.id}>
                <button type="button" onClick={() => navigate(`/lab/${t.id}`)} title="Apri il ticket"
                  className="block w-full cursor-pointer rounded-lg px-2 py-3 text-left transition hover:bg-cyan-50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-bold text-slate-900">#{t.ticketNumber}</span>
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_COLOR[t.status as TicketStatus]}`}>{STATUS_LABEL[t.status as TicketStatus] ?? t.status}</span>
                      <span className="ml-2 text-sm text-slate-600">{t.category?.name}</span>
                    </div>
                    <span className="text-xs text-slate-400">{fmt(t.createdAt)}</span>
                  </div>
                  <div className="mt-1 text-sm text-slate-700">{t.deviceDescription}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Problema: {t.issueDescription}
                    {t.assignedTo && ` · assegnato a ${t.assignedTo.name} ${t.assignedTo.surname}`}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{t._count?.notes ?? 0} note · {t._count?.media ?? 0} allegati</span>
                    <span className="font-bold text-cyan-700">Apri →</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function CustomersPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  if (id) return <Detail id={id} onClose={() => navigate('/clienti')} />;
  return <List onOpen={(cid) => navigate(`/clienti/${cid}`)} />;
}
