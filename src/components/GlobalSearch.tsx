import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { STATUS_LABEL, shownStatus } from '../constants/status';

type Hit = { kind: 'ticket' | 'customer'; id: string; title: string; subtitle: string; href: string };

export default function GlobalSearch() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); inputRef.current?.focus(); setOpen(true); }
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, []);

  // In Dashboard il cursore è già nella ricerca: dopo il badge si può leggere subito un ticket
  const { pathname } = useLocation();
  useEffect(() => { if (pathname === '/') inputRef.current?.focus(); }, [pathname]);

  // Negli altri casi, se non si sta scrivendo in un campo, la digitazione finisce nella ricerca
  useEffect(() => {
    const redirect = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      const typing = el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);
      if (typing || e.ctrlKey || e.metaKey || e.altKey || !/^[0-9a-z]$/i.test(e.key)) return;
      if (document.querySelector('[role="dialog"]')) return;
      inputRef.current?.focus();
    };
    document.addEventListener('keydown', redirect);
    return () => document.removeEventListener('keydown', redirect);
  }, []);

  useEffect(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const q = query.trim();
    let stale = false;
    if (q.length < 2) { setResults([]); return; }
    timerRef.current = window.setTimeout(async () => {
      setLoading(true);
      try {
        const [tickets, customers] = await Promise.all([
          api.get('/api/tickets', { params: { q } }).then((r) => r.data).catch(() => []),
          api.get('/api/customers/search', { params: { q } }).then((r) => r.data).catch(() => []),
        ]);
        if (stale) return;
        const t: Hit[] = (tickets as any[]).slice(0, 6).map((tk) => ({
          kind: 'ticket', id: tk.id, title: `Ticket ${tk.ticketNumber}`,
          subtitle: `${tk.category?.name ?? '—'} · ${tk.deviceDescription?.slice(0, 60) ?? ''} · ${STATUS_LABEL[shownStatus(tk)]?.toLowerCase() ?? tk.status}`,
          href: `/lab/${tk.id}`,
        }));
        const c: Hit[] = (customers as any[]).slice(0, 6).map((cs) => ({
          kind: 'customer', id: cs.id, title: `${cs.name} ${cs.surname}`,
          subtitle: `${cs.phone} ${cs.email ? '· ' + cs.email : ''} · ${cs.ticketCount ?? 0} ticket`,
          href: `/clienti/${cs.id}`,
        }));
        setResults([...t, ...c]);
        setActive(0);
      } finally { setLoading(false); }
    }, 220);
    return () => { stale = true; };
  }, [query]);

  const go = (h: Hit) => { setOpen(false); setQuery(''); navigate(h.href); };
  const openScanned = async (number: string) => {
    const { data } = await api.get('/api/tickets', { params: { q: number } });
    const hit = (data as any[]).find((t) => t.ticketNumber === number);
    if (!hit) return;
    setOpen(false); setQuery(''); inputRef.current?.blur(); navigate(`/lab/${hit.id}`);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && /^\d{8}-\d+$/.test(query.trim())) { e.preventDefault(); void openScanned(query.trim()).catch(() => {}); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0))); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && results[active]) { e.preventDefault(); go(results[active]); }
  };

  return (
    <div ref={rootRef} className="relative w-full">
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
          </svg>
        </span>
        <input ref={inputRef} value={query} onChange={(e) => { // Con tastiera italiana alcuni lettori scrivono ' al posto di -
            setQuery(e.target.value.replace(/^(\d{8})'/, '$1-')); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          placeholder="Cerca ticket o cliente… (Ctrl+K)"
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-16 text-sm outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
        <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">Ctrl K</kbd>
      </div>
      {open && (query.length >= 2 || loading) && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-slate-200">
          {loading && query.length >= 2 && <div className="px-4 py-3 text-sm text-slate-500">Ricerca in corso…</div>}
          {!loading && results.length === 0 && <div className="px-4 py-6 text-center text-sm text-slate-500">Nessun risultato per «{query}»</div>}
          {results.length > 0 && (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {results.map((h, i) => (
                <li key={`${h.kind}-${h.id}`}>
                  <button type="button" onClick={() => go(h)} onMouseEnter={() => setActive(i)}
                    className={`flex w-full items-start gap-3 px-4 py-2.5 text-left transition ${i === active ? 'bg-cyan-50' : 'hover:bg-slate-50'}`}>
                    <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white ${h.kind === 'ticket' ? 'bg-indigo-500' : 'bg-emerald-500'}`}>
                      {h.kind === 'ticket' ? '🎫' : '👤'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-slate-900">{h.title}</span>
                      <span className="block truncate text-xs text-slate-500">{h.subtitle}</span>
                    </span>
                    <span className="shrink-0 pt-1 text-[10px] font-bold uppercase text-slate-400">{h.kind === 'ticket' ? 'Ticket' : 'Cliente'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
