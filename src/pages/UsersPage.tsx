import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usersApi } from '../services/api';
import Avatar, { resizeImage } from '../components/Avatar';
import BadgePrint from '../components/Badge';
import type { User, UserRole } from '../types';

const ROLE_META: Record<UserRole, { label: string; short: string; chip: string; dot: string; ring: string; grad: string }> = {
  ADMIN: {
    label: 'Amministratore', short: 'Admin',
    chip: 'bg-rose-500/15 text-rose-200 ring-rose-400/40',
    dot: 'bg-rose-400', ring: 'ring-rose-400/60', grad: 'from-rose-500 to-fuchsia-600',
  },
  RECEPTIONIST: {
    label: 'Operatore', short: 'Operatore',
    chip: 'bg-sky-500/15 text-sky-200 ring-sky-400/40',
    dot: 'bg-sky-400', ring: 'ring-sky-400/60', grad: 'from-sky-500 to-cyan-500',
  },
  TECHNICIAN: {
    label: 'Tecnico', short: 'Tecnico',
    chip: 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/40',
    dot: 'bg-emerald-400', ring: 'ring-emerald-400/60', grad: 'from-emerald-500 to-teal-500',
  },
};

const ALL_ROLES: UserRole[] = ['ADMIN', 'RECEPTIONIST', 'TECHNICIAN'];
const VIEWS_KEY = 'rs.users.savedViews';

type SortKey = 'name' | 'username' | 'recent' | 'tickets';
type StatusFilter = 'all' | 'active' | 'archived';
type SavedView = { id: string; name: string; q: string; roles: UserRole[]; status: StatusFilter; sort: SortKey };
type Toast = { id: number; text: string; tone: 'ok' | 'warn' | 'err'; undo?: () => void };
type FormState = {
  id?: string; name: string; surname: string; username: string; password: string;
  roles: UserRole[]; barcode: string; active: boolean;
};

const emptyForm: FormState = { name: '', surname: '', username: '', password: '', roles: ['TECHNICIAN'], barcode: '', active: true };

function rolesOf(u: User): UserRole[] { return u.roles ?? (u.role ? [u.role] : []); }
function slug(s: string) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9._-]/g, ''); }
function suggestUsername(name: string, surname: string) {
  const a = slug(name); const b = slug(surname);
  if (!a && !b) return '';
  return (a && b ? `${a[0]}${b}` : a || b).slice(0, 28);
}
function suggestBarcode(surname: string) {
  const p = (slug(surname).toUpperCase() + 'XXX').slice(0, 3);
  return `${p}${Math.floor(Math.random() * 900) + 100}`;
}
function randomPassword() {
  const lower = 'abcdefghijkmnopqrstuvwxyz'; const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789'; const sym = '!@#$%&*?-+';
  const pool = lower + upper + digits + sym;
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  const chars = [pick(lower), pick(upper), pick(digits), pick(sym)];
  while (chars.length < 14) chars.push(pick(pool));
  return chars.sort(() => Math.random() - 0.5).join('');
}
function strength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score++; if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++; if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(score, 5);
}
const STRENGTH_LABEL = ['Troppo corta', 'Debole', 'Discreta', 'Buona', 'Solida', 'Eccellente'];
const STRENGTH_BAR = ['bg-rose-500', 'bg-rose-500', 'bg-amber-500', 'bg-amber-400', 'bg-emerald-500', 'bg-emerald-400'];
function fmtDate(iso?: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' });
}

function Icon({ path, className = 'h-4 w-4' }: { path: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
const P = {
  plus: 'M12 5v14M5 12h14',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  close: 'M18 6L6 18M6 6l12 12',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z',
  archive: 'M3 7h18v4H3zM5 11v9h14v-9M10 15h4',
  restore: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  dice: 'M4 4h16v16H4zM8 8h.01M16 16h.01M12 12h.01',
  check: 'M20 6L9 17l-5-5',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  bolt: 'M13 2L3 14h7l-1 8 10-12h-7l1-8z',
  save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8',
  eye: 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
};

export default function UsersPage() {
  const me: User = useMemo(() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {} as User; } }, []);
  const [operators, setOperators] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole[]>([]);
  const [status, setStatus] = useState<StatusFilter>('active');
  const [sort, setSort] = useState<SortKey>('name');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<User | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [copied, setCopied] = useState('');
  const [views, setViews] = useState<SavedView[]>([]);
  const [viewName, setViewName] = useState('');
  const [askViewName, setAskViewName] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'ok', undo?: () => void) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, tone, undo }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), undo ? 9000 : 4200);
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setLoadError('');
    try { const data = await usersApi.getAll(); setOperators(Array.isArray(data) ? data : []); }
    catch (e: any) { setLoadError(e?.response?.data?.error || 'Impossibile caricare gli account.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    try { const raw = localStorage.getItem(VIEWS_KEY); if (raw) setViews(JSON.parse(raw)); } catch {}
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      if (e.key === 'Escape') { setForm(null); setDetail(null); setAskViewName(false); return; }
      if (typing) return;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key.toLowerCase() === 'n') { e.preventDefault(); setForm({ ...emptyForm }); setFormError(''); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const stats = useMemo(() => {
    const active = operators.filter((o) => o.active !== false);
    const byRole = ALL_ROLES.reduce<Record<UserRole, number>>((acc, r) => {
      acc[r] = active.filter((o) => rolesOf(o).includes(r)).length;
      return acc;
    }, { ADMIN: 0, RECEPTIONIST: 0, TECHNICIAN: 0 });
    return { total: operators.length, active: active.length, archived: operators.length - active.length, byRole };
  }, [operators]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = operators.filter((o) => {
      if (status === 'active' && o.active === false) return false;
      if (status === 'archived' && o.active !== false) return false;
      if (roleFilter.length && !roleFilter.some((r) => rolesOf(o).includes(r))) return false;
      if (!needle) return true;
      return `${o.name} ${o.surname} ${o.username} ${o.barcode ?? ''}`.toLowerCase().includes(needle);
    });
    const tickets = (o: User) => (o._count?.createdTickets ?? 0) + (o._count?.assignedTickets ?? 0);
    list = [...list].sort((a, b) => {
      if (sort === 'username') return a.username.localeCompare(b.username);
      if (sort === 'recent') return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
      if (sort === 'tickets') return tickets(b) - tickets(a);
      return `${a.surname} ${a.name}`.localeCompare(`${b.surname} ${b.name}`);
    });
    return list;
  }, [operators, q, roleFilter, status, sort]);

  const allVisibleSelected = visible.length > 0 && visible.every((o) => selected.has(o.id));

  const patchLocal = (id: string, patch: Partial<User>) =>
    setOperators((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));

  const toggleRoleFilter = (r: UserRole) =>
    setRoleFilter((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));

  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(value); window.setTimeout(() => setCopied(''), 1600); }
    catch { toast('Copia non riuscita: seleziona il testo manualmente.', 'warn'); }
  };

  const setActive = async (o: User, next: boolean) => {
    const prev = o.active !== false;
    patchLocal(o.id, { active: next });
    if (detail?.id === o.id) setDetail({ ...detail, active: next });
    try {
      const saved = next ? await usersApi.restore(o.id) : await usersApi.archive(o.id);
      patchLocal(o.id, saved);
      toast(
        next ? `${o.name} ${o.surname} è di nuovo operativo.` : `${o.name} ${o.surname} archiviato. Lo storico resta intacto.`,
        next ? 'ok' : 'warn',
        () => { void setActive({ ...o, active: next }, prev); },
      );
    } catch (e: any) {
      patchLocal(o.id, { active: prev });
      toast(e?.response?.data?.error || 'Operazione non riuscita.', 'err');
    }
  };

  const quickToggleRole = async (o: User, r: UserRole) => {
    const current = rolesOf(o);
    const next = current.includes(r) ? current.filter((x) => x !== r) : [...current, r];
    if (next.length === 0) { toast('Un account deve avere almeno un ruolo.', 'warn'); return; }
    patchLocal(o.id, { roles: next });
    if (detail?.id === o.id) setDetail({ ...detail, roles: next });
    try {
      const saved = await usersApi.update(o.id, { roles: next });
      patchLocal(o.id, saved);
      toast(`Ruoli di ${o.username} aggiornati: ${next.map((x) => ROLE_META[x].short).join(' + ')}.`);
    } catch (e: any) {
      patchLocal(o.id, { roles: current });
      if (detail?.id === o.id) setDetail({ ...detail, roles: current });
      toast(e?.response?.data?.error || 'Aggiornamento ruoli non riuscito.', 'err');
    }
  };

  const bulk = async (next: boolean) => {
    const targets = operators.filter((o) => selected.has(o.id) && o.id !== me.id && (o.active !== false) !== next);
    if (!targets.length) { toast('Nessun account idoneo alla selezione.', 'warn'); return; }
    const snapshot = targets.map((o) => ({ id: o.id, active: o.active !== false }));
    snapshot.forEach((s) => patchLocal(s.id, { active: next }));
    setSelected(new Set());
    try {
      await Promise.all(targets.map((o) => (next ? usersApi.restore(o.id) : usersApi.archive(o.id))));
      toast(`${targets.length} account ${next ? 'ripristinati' : 'archiviati'}.`, next ? 'ok' : 'warn', () => {
        snapshot.forEach((s) => patchLocal(s.id, { active: s.active }));
        void Promise.all(snapshot.map((s) => (s.active ? usersApi.restore(s.id) : usersApi.archive(s.id))));
      });
    } catch {
      snapshot.forEach((s) => patchLocal(s.id, { active: s.active }));
      toast('Operazione multipla non riuscita: stato ripristinato.', 'err');
    }
  };

  const [badge, setBadge] = useState<User | null>(null);
  const closeBadge = useCallback(() => setBadge(null), []);
  const changeAvatar = async (o: User, file: File | null) => {
    try {
      const avatar = file ? await resizeImage(file) : null;
      await usersApi.setAvatar(o.id, avatar);
      setDetail({ ...o, avatar });
      // Aggiorna anche il menu se è il proprio account
      if (o.id === me.id) {
        localStorage.setItem('user', JSON.stringify({ ...JSON.parse(localStorage.getItem('user') || '{}'), avatar }));
        window.dispatchEvent(new Event('user-updated'));
      }
      await load();
    } catch { toast('Immagine non salvata: usa un file JPG, PNG o WEBP.', 'err'); }
  };

  const purge = async (o: User) => {
    if (!window.confirm(`Eliminare definitivamente l'account @${o.username}? L'operazione non si può annullare. Il nome resta sui ticket e sulle note già registrati.`)) return;
    try {
      await usersApi.purge(o.id);
      setDetail(null);
      setSelected(new Set());
      toast('Account eliminato.', 'warn');
      await load();
    } catch (e: any) {
      toast(e?.response?.data?.error || 'Eliminazione non riuscita.', 'err');
    }
  };

  const openCreate = () => { setForm({ ...emptyForm }); setFormError(''); setShowPw(false); };
  const openEdit = (o: User) => {
    setForm({
      id: o.id, name: o.name, surname: o.surname, username: o.username,
      password: '', roles: rolesOf(o), barcode: o.barcode ?? '', active: o.active !== false,
    });
    setFormError(''); setShowPw(false);
  };

  const submitForm = async () => {
    if (!form) return;
    const name = form.name.trim();
    const surname = form.surname.trim();
    const username = form.username.trim().toLowerCase();
    if (!name) return setFormError('Il nome è obbligatorio.');
    if (!surname) return setFormError('Il cognome è obbligatorio.');
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) return setFormError('Username: 3-32 caratteri, solo minuscole, numeri, punto, underscore, trattino.');
    if (!form.id && form.password.length < 8) return setFormError('La password deve avere almeno 8 caratteri.');
    if (form.id && form.password && form.password.length < 8) return setFormError('La nuova password deve avere almeno 8 caratteri.');
    if (form.roles.length === 0) return setFormError('Seleziona almeno un ruolo.');

    setSaving(true); setFormError('');
    try {
      if (form.id) {
        const payload: Record<string, unknown> = {
          name, surname, roles: form.roles, barcode: form.barcode.trim().toUpperCase() || null, active: form.active,
        };
        if (form.password) payload.password = form.password;
        const saved = await usersApi.update(form.id, payload);
        patchLocal(form.id, saved);
        if (detail?.id === form.id) setDetail(saved);
        toast(`Account ${saved.username} aggiornato.`);
      } else {
        const created = await usersApi.create({
          name, surname, username, password: form.password,
          roles: form.roles, barcode: form.barcode.trim().toUpperCase(), active: form.active,
        });
        setOperators((prev) => [created, ...prev]);
        setStatus('all');
        toast(`Account ${created.username} creato · ${created.roles.map((r: UserRole) => ROLE_META[r].short).join(' + ')} · badge ${created.barcode}`);
        setDetail(created);
      }
      setForm(null);
    } catch (e: any) {
      setFormError(e?.response?.data?.error || 'Salvataggio non riuscito.');
    } finally { setSaving(false); }
  };

  const persistViews = (next: SavedView[]) => {
    setViews(next);
    try { localStorage.setItem(VIEWS_KEY, JSON.stringify(next)); } catch {}
  };
  const saveView = () => {
    const name = viewName.trim();
    if (!name) return;
    persistViews([...views.filter((v) => v.name !== name), { id: `${Date.now()}`, name, q, roles: roleFilter, status, sort }]);
    setViewName(''); setAskViewName(false);
    toast(`Vista "${name}" salvata.`);
  };
  const applyView = (v: SavedView) => {
    setQ(v.q); setRoleFilter(v.roles); setStatus(v.status); setSort(v.sort);
    toast(`Vista "${v.name}" applicata.`);
  };
  const resetFilters = () => { setQ(''); setRoleFilter([]); setStatus('active'); setSort('name'); };

  const pwScore = strength(form?.password ?? '');

  return (
    <div className="rs-users space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Account e ruoli</h1>
          <p className="text-gray-600 mt-1">Operatori del front desk e del laboratorio. Un account può avere più ruoli.</p>
        </div>
        <button type="button" onClick={openCreate} title="Scorciatoia: N" className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
          Nuovo account
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { k: 'Operatori totali', v: stats.total },
          { k: 'Attivi', v: stats.active },
          ...ALL_ROLES.map((r) => ({ k: ROLE_META[r].label, v: stats.byRole[r] })),
        ].map((x) => (
          <div key={x.k} className="bg-white rounded-lg shadow p-4">
            <div className="text-sm font-medium text-gray-500">{x.k}</div>
            <div className="text-3xl font-bold text-gray-900 mt-2">{x.v}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><Icon path={P.search} /></span>
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca nome, username o badge…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-16 text-sm outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
            <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">/</kbd>
          </div>

          <div className="flex items-center gap-1.5">
            {ALL_ROLES.map((r) => {
              const on = roleFilter.includes(r);
              return (
                <button key={r} type="button" onClick={() => toggleRoleFilter(r)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    on ? 'bg-slate-900 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  <span className={`h-2 w-2 rounded-full ${ROLE_META[r].dot}`} />{ROLE_META[r].short}
                </button>
              );
            })}
          </div>

          <div className="flex overflow-hidden rounded-lg border border-slate-300">
            {([['active', 'Attivi'], ['archived', 'Archiviati'], ['all', 'Tutti']] as [StatusFilter, string][]).map(([k, label]) => (
              <button key={k} type="button" onClick={() => setStatus(k)}
                className={`px-3 py-2 text-xs font-bold transition ${status === k ? 'bg-cyan-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>
                {label}
              </button>
            ))}
          </div>

          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200">
            <option value="name">Ordina: cognome</option>
            <option value="username">Ordina: username</option>
            <option value="recent">Ordina: più recenti</option>
            <option value="tickets">Ordina: più ticket</option>
          </select>

          <button type="button" onClick={() => setAskViewName((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50">
            <Icon path={P.save} className="h-3.5 w-3.5" />Salva vista
          </button>

          <button type="button" onClick={resetFilters}
            className="rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-500 underline-offset-2 transition hover:text-slate-800 hover:underline">
            Azzera
          </button>
        </div>

        {(askViewName || views.length > 0) && (
          <div className="mx-auto mt-2.5 flex max-w-7xl flex-wrap items-center gap-2">
            {askViewName && (
              <span className="inline-flex items-center gap-1.5">
                <input autoFocus value={viewName} onChange={(e) => setViewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveView()}
                  placeholder="Nome vista…"
                  className="w-44 rounded-lg border border-cyan-400 px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-cyan-200" />
                <button type="button" onClick={saveView} className="rounded-lg bg-cyan-600 px-2.5 py-1.5 text-xs font-bold text-white">Salva</button>
              </span>
            )}
            {views.map((v) => (
              <span key={v.id} className="inline-flex items-center overflow-hidden rounded-full bg-slate-900 text-white">
                <button type="button" onClick={() => applyView(v)} className="py-1.5 pl-3 pr-2 text-xs font-bold hover:text-cyan-300">{v.name}</button>
                <button type="button" onClick={() => persistViews(views.filter((x) => x.id !== v.id))}
                  className="py-1.5 pl-1 pr-2.5 text-slate-400 hover:text-rose-400" aria-label={`Elimina vista ${v.name}`}>
                  <Icon path={P.close} className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {selected.size > 0 && (
          <div className="mx-auto mt-2.5 flex max-w-7xl flex-wrap items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-white">
            <span className="text-xs font-bold">{selected.size} selezionati</span>
            <button type="button" onClick={() => void bulk(false)} className="rounded-md bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400">Archivia</button>
            <button type="button" onClick={() => void bulk(true)} className="rounded-md bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400">Ripristina</button>
            <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-xs font-semibold text-slate-300 hover:text-white">Annulla selezione</button>
          </div>
        )}
      </div>

      <div>
        <div>
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => <div key={i} className="rs-skeleton h-24 rounded-xl" />)}
            </div>
          ) : loadError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-6 py-10 text-center">
              <p className="font-bold text-rose-800">{loadError}</p>
              <button type="button" onClick={() => void load()} className="mt-4 rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700">Riprova</button>
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Icon path={P.users} className="h-7 w-7" /></span>
              <p className="mt-4 text-lg font-bold text-slate-800">Nessun account corrisponde ai filtri</p>
              <p className="mt-1 text-sm text-slate-500">Azzera i filtri oppure crea il primo operatore del reparto.</p>
              <div className="mt-5 flex justify-center gap-2">
                <button type="button" onClick={resetFilters} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Azzera filtri</button>
                <button type="button" onClick={openCreate} className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-bold text-white hover:bg-cyan-700">Nuovo account</button>
              </div>
            </div>
          ) : (
            <>
              <label className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-500">
                <input type="checkbox" checked={allVisibleSelected}
                  onChange={(e) => setSelected(e.target.checked ? new Set(visible.map((o) => o.id)) : new Set())}
                  className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500" />
                Seleziona tutti i {visible.length} risultati
              </label>

              <ul className="space-y-3">
                {visible.map((o) => {
                  const roles = rolesOf(o);
                  const archived = o.active === false;
                  const grad = ROLE_META[roles[0] ?? 'TECHNICIAN'].grad;
                  const isMe = o.id === me.id;
                  return (
                    <li key={o.id}
                      className={`rs-row group relative overflow-hidden rounded-xl bg-white ring-1 transition ${
                        archived ? 'opacity-70 ring-slate-200' : 'ring-slate-200 hover:ring-cyan-400'
                      }`}>
                      <span className={`absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b ${grad}`} aria-hidden="true" />
                      <div className="flex flex-wrap items-center gap-4 py-4 pl-6 pr-4">
                        <input type="checkbox" checked={selected.has(o.id)}
                          onChange={(e) => { const next = new Set(selected); e.target.checked ? next.add(o.id) : next.delete(o.id); setSelected(next); }}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                          aria-label={`Seleziona ${o.username}`} />

                        <Avatar user={o} className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${grad} text-base font-black text-white shadow-sm`} />

                        <div className="min-w-[180px] flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button type="button" onClick={() => setDetail(o)}
                              className="text-left text-base font-bold text-slate-900 underline-offset-2 hover:text-cyan-700 hover:underline">
                              {o.name} {o.surname}
                            </button>
                            {isMe && <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">tu</span>}
                            {archived && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800 ring-1 ring-amber-200">archiviato</span>}
                          </div>
                          <div className="mt-0.5 font-mono text-xs text-slate-500">@{o.username}</div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {roles.map((r) => (
                              <span key={r} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${ROLE_META[r].chip.replace('/15', '/10').replace('text-rose-200', 'text-rose-700').replace('text-sky-200', 'text-sky-700').replace('text-emerald-200', 'text-emerald-700')}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${ROLE_META[r].dot}`} />
                                {ROLE_META[r].label}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="hidden min-w-[130px] sm:block">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Badge</div>
                          <button type="button" onClick={() => o.barcode && void copy(o.barcode)} disabled={!o.barcode}
                            className="mt-0.5 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700 transition hover:bg-slate-200 disabled:opacity-50">
                            {o.barcode ?? '—'}
                            <Icon path={copied === o.barcode ? P.check : P.copy} className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="hidden min-w-[92px] md:block">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ticket</div>
                          <div className="text-sm font-bold tabular-nums text-slate-800">
                            {(o._count?.createdTickets ?? 0) + (o._count?.assignedTickets ?? 0)}
                          </div>
                          <div className="text-[10px] text-slate-500">{o._count?.notes ?? 0} note</div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button type="button" onClick={() => setDetail(o)}
                            className="rounded-lg border border-slate-300 p-2 text-slate-600 transition hover:border-cyan-400 hover:text-cyan-700"
                            title="Dettagli e ruoli"><Icon path={P.eye} /></button>
                          <button type="button" onClick={() => openEdit(o)}
                            className="rounded-lg border border-slate-300 p-2 text-slate-600 transition hover:border-cyan-400 hover:text-cyan-700"
                            title="Modifica"><Icon path={P.edit} /></button>
                          <button type="button" disabled={isMe} onClick={() => void setActive(o, archived)}
                            className={`rounded-lg border p-2 transition disabled:cursor-not-allowed disabled:opacity-35 ${
                              archived ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50' : 'border-amber-300 text-amber-700 hover:bg-amber-50'
                            }`}
                            title={archived ? 'Ripristina' : 'Archivia'}>
                            <Icon path={archived ? P.restore : P.archive} />
                          </button>
                          {archived && (
                            <button type="button" onClick={() => void purge(o)} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50">
                              Elimina
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>

      {detail && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <button type="button" className="rs-scrim absolute inset-0" onClick={() => setDetail(null)} aria-label="Chiudi dettagli" />
          <aside className="rs-drawer relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <header className={`relative overflow-hidden bg-gradient-to-br ${ROLE_META[rolesOf(detail)[0] ?? 'TECHNICIAN'].grad} px-6 py-6 text-white`}>
              <div className="rs-grain" aria-hidden="true" />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <div className="text-2xl font-black leading-tight">{detail.name} {detail.surname}</div>
                  <div className="mt-1 font-mono text-sm opacity-90">@{detail.username}</div>
                </div>
                <button type="button" onClick={() => setDetail(null)} className="rounded-lg bg-white/20 p-2 transition hover:bg-white/30"><Icon path={P.close} /></button>
              </div>
            </header>

            <div className="rs-scroll flex-1 space-y-6 overflow-y-auto px-6 py-6">
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Ruoli attivi</h3>
                <p className="mt-1 text-xs text-slate-500">Tocca per assegnare o revocare. La modifica è immediata.</p>
                <div className="mt-3 space-y-2">
                  {ALL_ROLES.map((r) => {
                    const on = rolesOf(detail).includes(r);
                    return (
                      <button key={r} type="button" onClick={() => void quickToggleRole(detail, r)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                          on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                        }`}>
                        <span className={`grid h-6 w-6 place-items-center rounded-md ${on ? ROLE_META[r].dot + ' text-slate-950' : 'bg-slate-100 text-slate-400'}`}>
                          <Icon path={P.check} className="h-3.5 w-3.5" />
                        </span>
                        <span className="flex-1 text-sm font-bold">{ROLE_META[r].label}</span>
                        <span className={`text-[10px] font-bold uppercase ${on ? 'text-emerald-300' : 'text-slate-400'}`}>{on ? 'attivo' : 'off'}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="flex items-center gap-3">
                <Avatar user={detail} className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-slate-200 text-lg font-bold" />
                <label className="cursor-pointer text-sm font-bold text-cyan-700">
                  Carica immagine
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void changeAvatar(detail, f); e.target.value = ''; }} />
                </label>
                {detail.avatar && <button type="button" onClick={() => void changeAvatar(detail, null)} className="text-sm font-bold text-rose-600">Rimuovi</button>}
                {detail.barcode && <button type="button" onClick={() => setBadge(detail)} className="ml-auto rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">Stampa badge</button>}
              </section>
              {badge && <BadgePrint user={badge} onClose={closeBadge} />}

              <section className="grid grid-cols-2 gap-3">
                {[
                  { k: 'Badge', v: detail.barcode ?? '—' },
                  { k: 'Stato', v: detail.active === false ? 'Archiviato' : 'Operativo' },
                  { k: 'Ticket creati', v: String(detail._count?.createdTickets ?? 0) },
                  { k: 'Ticket assegnati', v: String(detail._count?.assignedTickets ?? 0) },
                  { k: 'Note scritte', v: String(detail._count?.notes ?? 0) },
                  { k: 'Creato il', v: fmtDate(detail.createdAt) },
                ].map((x) => (
                  <div key={x.k} className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-200">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{x.k}</div>
                    <div className="mt-0.5 truncate text-sm font-bold text-slate-800">{x.v}</div>
                  </div>
                ))}
              </section>

              {detail.barcode && (
                <button type="button" onClick={() => void copy(detail.barcode!)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                  <Icon path={copied === detail.barcode ? P.check : P.copy} />
                  {copied === detail.barcode ? 'Badge copiato' : 'Copia badge per la stampa'}
                </button>
              )}

              <section className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4">
                <h3 className="text-sm font-bold text-amber-900">Archiviazione</h3>
                <p className="mt-1 text-xs leading-relaxed text-amber-800">
                  L'account perde l'accesso ma resta collegato ai ticket e alle firme già registrate:
                  lo storico del laboratorio non viene mai cancellato.
                </p>
                <button type="button" disabled={detail.id === me.id} onClick={() => void setActive(detail, detail.active === false)}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-sm font-bold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-40">
                  <Icon path={detail.active === false ? P.restore : P.archive} />
                  {detail.active === false ? 'Ripristina accesso' : 'Archivia account'}
                </button>
                {detail.active === false && (
                  <button type="button" onClick={() => void purge(detail)} className="mt-3 ml-2 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-bold text-white hover:bg-rose-700">
                    Elimina definitivamente
                  </button>
                )}
              </section>
            </div>

            <footer className="border-t border-slate-200 px-6 py-4">
              <button type="button" onClick={() => openEdit(detail)}
                className="w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white transition hover:bg-slate-800">
                Modifica anagrafica e password
              </button>
            </footer>
          </aside>
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button type="button" className="rs-scrim absolute inset-0" onClick={() => setForm(null)} aria-label="Chiudi modulo" />
          <aside className="rs-drawer relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <header className="border-b border-slate-200 bg-slate-950 px-6 py-5 text-white">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-400">
                    {form.id ? 'Modifica operatore' : 'Nuovo operatore'}
                  </div>
                  <h2 className="mt-1 text-2xl font-black">{form.id ? `@${form.username}` : 'Crea account'}</h2>
                </div>
                <button type="button" onClick={() => setForm(null)} className="rounded-lg bg-white/10 p-2 transition hover:bg-white/20"><Icon path={P.close} /></button>
              </div>
            </header>

            <div className="rs-scroll flex-1 space-y-5 overflow-y-auto px-6 py-6">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Nome *</span>
                  <input value={form.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setForm((f) => f && ({
                        ...f, name,
                        username: f.id || f.username ? f.username : suggestUsername(name, f.surname),
                      }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
                </label>
                <label className="block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Cognome *</span>
                  <input value={form.surname}
                    onChange={(e) => {
                      const surname = e.target.value;
                      setForm((f) => f && ({
                        ...f, surname,
                        username: f.id || f.username ? f.username : suggestUsername(f.name, surname),
                        barcode: f.id || f.barcode ? f.barcode : (surname.trim() ? suggestBarcode(surname) : ''),
                      }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Username *</span>
                <input value={form.username} disabled={!!form.id}
                  onChange={(e) => setForm((f) => f && ({ ...f, username: slug(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200 disabled:bg-slate-100 disabled:text-slate-500" />
                <span className="mt-1 block text-[11px] text-slate-500">
                  {form.id ? 'Lo username non si cambia: è legato allo storico.' : 'Minuscole, numeri, punto, underscore, trattino. 3-32 caratteri.'}
                </span>
              </label>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Ruoli * (uno o più)</span>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {ALL_ROLES.map((r) => {
                    const on = form.roles.includes(r);
                    return (
                      <button key={r} type="button"
                        onClick={() => setForm((f) => f && ({ ...f, roles: on ? f.roles.filter((x) => x !== r) : [...f.roles, r] }))}
                        className={`rounded-xl border-2 px-3 py-3 text-left transition ${
                          on ? `border-slate-900 bg-slate-900 text-white ring-2 ${ROLE_META[r].ring}` : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                        }`}>
                        <span className={`mb-1.5 block h-2 w-2 rounded-full ${ROLE_META[r].dot}`} />
                        <span className="block text-sm font-bold leading-tight">{ROLE_META[r].label}</span>
                        <span className={`mt-0.5 block text-[10px] font-bold uppercase ${on ? 'text-cyan-300' : 'text-slate-400'}`}>
                          {on ? 'assegnato' : 'non assegnato'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {form.roles.length > 1 && (
                  <p className="mt-2 rounded-lg bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-800 ring-1 ring-cyan-200">
                    Account multi-ruolo: {form.roles.map((r) => ROLE_META[r].label).join(' + ')}. Un solo login, tutti i permessi sommati.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {form.id ? 'Nuova password (facoltativa)' : 'Password *'}
                  </span>
                  <span className="flex gap-1.5">
                    <button type="button" onClick={() => setShowPw((v) => !v)}
                      className="rounded-md px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100">
                      {showPw ? 'Nascondi' : 'Mostra'}
                    </button>
                    <button type="button"
                      onClick={() => { setForm((f) => f && ({ ...f, password: randomPassword() })); setShowPw(true); }}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-1 text-[11px] font-bold text-white hover:bg-slate-800">
                      <Icon path={P.dice} className="h-3 w-3" />Genera
                    </button>
                  </span>
                </div>
                <input type={showPw ? 'text' : 'password'} value={form.password}
                  onChange={(e) => setForm((f) => f && ({ ...f, password: e.target.value }))}
                  placeholder={form.id ? 'Lascia vuoto per non cambiarla' : 'Minimo 8 caratteri'}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
                {form.password && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="flex flex-1 gap-1">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <span key={i} className={`h-1.5 flex-1 rounded-full ${i < pwScore ? STRENGTH_BAR[pwScore] : 'bg-slate-200'}`} />
                      ))}
                    </span>
                    <span className="text-[11px] font-bold text-slate-600">{STRENGTH_LABEL[pwScore]}</span>
                    <button type="button" onClick={() => void copy(form.password)} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" title="Copia password">
                      <Icon path={copied === form.password ? P.check : P.copy} className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Badge barcode</span>
                <span className="mt-1 flex gap-2">
                  <input value={form.barcode}
                    onChange={(e) => setForm((f) => f && ({ ...f, barcode: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') }))}
                    placeholder="Generato automaticamente se vuoto"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
                  <button type="button" onClick={() => setForm((f) => f && ({ ...f, barcode: suggestBarcode(f.surname || 'OPR') }))}
                    className="rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50">
                    Rigenera
                  </button>
                </span>
                <span className="mt-1 block text-[11px] text-slate-500">Serve per il login con scansione badge.</span>
              </label>

              <label className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
                <input type="checkbox" checked={form.active} disabled={form.id === me.id}
                  onChange={(e) => setForm((f) => f && ({ ...f, active: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500" />
                <span className="text-sm font-semibold text-slate-700">Account attivo (può accedere subito)</span>
              </label>

              {formError && (
                <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 ring-1 ring-rose-200">{formError}</p>
              )}
            </div>

            <footer className="flex gap-2 border-t border-slate-200 px-6 py-4">
              <button type="button" onClick={() => setForm(null)}
                className="flex-1 rounded-xl border border-slate-300 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">
                Annulla
              </button>
              <button type="button" onClick={() => void submitForm()} disabled={saving}
                className="rs-cta flex-[2] rounded-xl py-3 text-sm font-black text-slate-950 shadow-md transition disabled:opacity-60">
                {saving ? 'Salvataggio…' : form.id ? 'Salva modifiche' : 'Crea account'}
              </button>
            </footer>
          </aside>
        </div>
      )}

      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[min(92vw,26rem)] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id}
            className={`rs-toast pointer-events-auto flex items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-xl ring-1 ${
              t.tone === 'ok' ? 'bg-slate-950 text-white ring-emerald-400/40'
                : t.tone === 'warn' ? 'bg-slate-950 text-white ring-amber-400/40'
                : 'bg-rose-950 text-white ring-rose-400/50'
            }`}>
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
              t.tone === 'ok' ? 'bg-emerald-400' : t.tone === 'warn' ? 'bg-amber-400' : 'bg-rose-400'
            }`} />
            <span className="flex-1 leading-snug">{t.text}</span>
            {t.undo && (
              <button type="button"
                onClick={() => { t.undo?.(); setToasts((x) => x.filter((y) => y.id !== t.id)); }}
                className="shrink-0 rounded-md bg-white/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wide hover:bg-white/25">
                Annulla
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
