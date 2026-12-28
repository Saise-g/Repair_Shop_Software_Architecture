import { useEffect, useRef, useState } from 'react';
import { settingsApi } from '../services/api';
import type { PriceItem, ReviewLink } from '../types';

type Settings = {
  id: number; name: string; address: string; phone: string; email: string;
  vat: string; custodyDays: number; logoUrl: string | null; logoBase64: string | null; updatedAt: string; priceList: PriceItem[];
  reviewLinks?: ReviewLink[];
};

function LogoPreview({ settings }: { settings: Settings }) {
  const src = settings.logoBase64 || settings.logoUrl;
  if (!src) return <div className="flex h-32 w-full items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-sm text-slate-400">Nessun logo impostato</div>;
  return <img src={src} alt="Logo negozio" className="max-h-32 w-auto rounded-xl border border-slate-200 bg-white object-contain p-2" />;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [logoMode, setLogoMode] = useState<'url' | 'upload' | 'none'>('none');
  const [urlDraft, setUrlDraft] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [reviewError, setReviewError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      try {
        const s = await settingsApi.get();
        setSettings(s); setDraft(s);
        if (s.logoBase64) setLogoMode('upload');
        else if (s.logoUrl) { setLogoMode('url'); setUrlDraft(s.logoUrl); }
        else setLogoMode('none');
      } catch (e: any) { setError(e?.response?.data?.error || 'Impossibile caricare le impostazioni'); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading || !draft) return <div className="py-10 text-center text-slate-500">Caricamento…</div>;
  const dirty = JSON.stringify(settings) !== JSON.stringify(draft);

  const onPickFile = async (file: File) => {
    setUploadError('');
    if (!file.type.startsWith('image/')) { setUploadError('Solo immagini (PNG, JPG, WebP, SVG)'); return; }
    if (file.size > 2 * 1024 * 1024) { setUploadError('File troppo grande (max 2 MB)'); return; }
    const reader = new FileReader();
    reader.onload = () => { const b64 = String(reader.result); setDraft((d) => d ? { ...d, logoBase64: b64, logoUrl: null } : d); };
    reader.readAsDataURL(file);
  };

  const clearLogo = () => { setDraft((d) => d ? { ...d, logoBase64: null, logoUrl: null } : d); setLogoMode('none'); setUrlDraft(''); if (fileRef.current) fileRef.current.value = ''; };
  const applyUrl = () => { if (!urlDraft.trim()) { setUploadError('Inserisci un URL'); return; } setDraft((d) => d ? { ...d, logoUrl: urlDraft.trim(), logoBase64: null } : d); setUploadError(''); };

  // Logo di un link recensione: caricato dal PC (max 512 KB) o indicato con un URL, come il logo del negozio
  const onPickIcon = (linkId: string, file: File) => {
    setReviewError('');
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) { setReviewError('Logo recensione: solo immagini PNG, JPG, WebP o GIF'); return; }
    if (file.size > 512 * 1024) { setReviewError('Logo recensione troppo grande (max 512 KB)'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const b64 = String(reader.result);
      setDraft((d) => d ? { ...d, reviewLinks: (d.reviewLinks ?? []).map((x) => x.id === linkId ? { ...x, iconBase64: b64, iconUrl: null } : x) } : d);
    };
    reader.readAsDataURL(file);
  };

  const save = async () => {
    setSaving(true); setError(''); setOk('');
    try {
      const payload: Record<string, unknown> = { name: draft.name, address: draft.address, phone: draft.phone, email: draft.email ?? '', vat: draft.vat, custodyDays: draft.custodyDays, priceList: draft.priceList, reviewLinks: (draft.reviewLinks ?? []).filter((l) => l.label.trim() && l.url.trim()) };
      if (logoMode === 'upload') { payload.logoBase64 = draft.logoBase64; payload.logoUrl = null; }
      else if (logoMode === 'url') { payload.logoUrl = draft.logoUrl; payload.logoBase64 = null; }
      else { payload.logoUrl = null; payload.logoBase64 = null; }
      const saved = await settingsApi.update(payload);
      setSettings(saved); setDraft(saved); setOk('Impostazioni salvate.');
      window.dispatchEvent(new Event('shop-settings-updated'));
      window.setTimeout(() => setOk(''), 3500);
    } catch (e: any) { setError(e?.response?.data?.error || 'Salvataggio non riuscito'); }
    finally { setSaving(false); }
  };

  const update = <K extends keyof Settings>(k: K, v: Settings[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <div className="max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Impostazioni negozio</h1>
        <p className="mt-1 text-gray-600">Questi dati compaiono nell'header e su tutti i documenti stampati.</p>
      </div>
      <div className="space-y-6 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Nome attività *</label>
          <input value={draft.name} onChange={(e) => update('name', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Indirizzo</label>
          <input value={draft.address} onChange={(e) => update('address', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Telefono</label>
            <input value={draft.phone} onChange={(e) => update('phone', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Email</label>
            <input type="email" value={draft.email ?? ''} onChange={(e) => update('email', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">P.IVA / Codice fiscale</label>
            <input value={draft.vat} onChange={(e) => update('vat', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Giorni di custodia dispositivi</label>
            <input type="number" min={1} max={3650} value={draft.custodyDays} onChange={(e) => update('custodyDays', Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
          </div>
        </div>
        <div className="border-t border-slate-200 pt-6">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Prezziario</div>
          {draft.priceList.map((p) => {
            const change = (patch: Partial<PriceItem>) => update('priceList', draft.priceList.map((x) => x.id === p.id ? { ...x, ...patch } : x));
            return (
              <div key={p.id} className="mt-2 flex gap-2">
                <input value={p.name} onChange={(e) => change({ name: e.target.value })} placeholder="Voce" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input type="number" min={0} step="0.01" defaultValue={p.cents / 100} onChange={(e) => change({ cents: Math.round(Number(e.target.value) * 100) })} aria-label="Prezzo in euro" className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button type="button" onClick={() => update('priceList', draft.priceList.filter((x) => x.id !== p.id))} className="text-xs font-bold text-rose-600">Rimuovi</button>
              </div>
            );
          })}
          {/* crypto.randomUUID non è disponibile su http://<IP> */}
          <button type="button" onClick={() => update('priceList', [...draft.priceList, { id: `${Date.now()}-${Math.random()}`, name: '', cents: 0 }])} className="mt-3 block text-sm font-bold text-cyan-700">+ Aggiungi voce</button>
        </div>
        <div className="border-t border-slate-200 pt-6">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">QR recensioni (foglio di ritiro)</div>
          <p className="mt-1 text-[11px] text-slate-500">Compaiono in fondo al modulo di ritiro. Il logo di ogni voce si carica dal PC (PNG, JPG, WebP o GIF, max 512 KB) o si indica con un URL. I QR si possono disattivare per singolo cliente dalla sua anagrafica. Le voci incomplete non vengono salvate.</p>
          {(draft.reviewLinks ?? []).map((l) => {
            const links = draft.reviewLinks ?? [];
            const change = (patch: Partial<ReviewLink>) => update('reviewLinks', links.map((x) => x.id === l.id ? { ...x, ...patch } : x));
            const iconSrc = l.iconBase64 || l.iconUrl;
            return (
              <div key={l.id} className="mt-2 rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  {iconSrc
                    ? <img src={iconSrc} alt="" className="h-8 w-8 rounded border border-slate-200 bg-white object-contain" />
                    : <div className="flex h-8 w-8 items-center justify-center rounded border border-dashed border-slate-300 text-[8px] font-bold uppercase text-slate-400">Logo</div>}
                  <input value={l.label} onChange={(e) => change({ label: e.target.value })} placeholder="Nome (es. Google Maps)" className="w-44 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  <input value={l.url} onChange={(e) => change({ url: e.target.value })} placeholder="Link recensione (https://g.page/r/...)" className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
                  <button type="button" onClick={() => update('reviewLinks', links.filter((x) => x.id !== l.id))} className="text-xs font-bold text-rose-600">Rimuovi</button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input value={l.iconUrl ?? ''} onChange={(e) => change({ iconUrl: e.target.value, iconBase64: null })} placeholder="URL del logo (https://...)" className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs" />
                  <label className="cursor-pointer rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200">
                    Carica dal PC
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPickIcon(l.id, f); e.target.value = ''; }} />
                  </label>
                  {iconSrc && <button type="button" onClick={() => change({ iconUrl: null, iconBase64: null })} className="text-xs font-bold text-rose-600">Rimuovi logo</button>}
                </div>
              </div>
            );
          })}
          {reviewError && <p className="mt-2 rounded-md bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">{reviewError}</p>}
          {/* crypto.randomUUID non è disponibile su http://<IP> */}
          <button type="button" onClick={() => update('reviewLinks', [...(draft.reviewLinks ?? []), { id: `${Date.now()}-${Math.random()}`, label: '', url: '', iconUrl: null, iconBase64: null }])} className="mt-3 block text-sm font-bold text-cyan-700">+ Aggiungi link recensione</button>
        </div>
        <div className="border-t border-slate-200 pt-6">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Logo</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {(['none', 'url', 'upload'] as const).map((m) => (
              <button key={m} type="button" onClick={() => { setLogoMode(m); setUploadError(''); }}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${logoMode === m ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                {m === 'none' ? 'Nessuno' : m === 'url' ? 'Da URL' : 'Carica file'}
              </button>
            ))}
          </div>
          <div className="mt-4">
            {logoMode === 'upload' && (
              <div>
                <LogoPreview settings={draft} />
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => e.target.files?.[0] && onPickFile(e.target.files[0])}
                  className="mt-3 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-600 file:px-4 file:py-2 file:text-sm file:font-bold file:text-white hover:file:bg-cyan-700" />
                <p className="mt-1 text-[11px] text-slate-500">Il file viene incorporato nel database (max 2 MB).</p>
              </div>
            )}
            {logoMode === 'url' && (
              <div>
                <LogoPreview settings={{ ...draft, logoBase64: null, logoUrl: urlDraft || draft.logoUrl }} />
                <div className="mt-3 flex gap-2">
                  <input value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} placeholder="https://..." className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" />
                  <button type="button" onClick={applyUrl} className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-bold text-white hover:bg-cyan-700">Applica</button>
                </div>
              </div>
            )}
            {logoMode === 'none' && <div><LogoPreview settings={{ ...draft, logoBase64: null, logoUrl: null }} /></div>}
            {(draft.logoBase64 || draft.logoUrl) && <button type="button" onClick={clearLogo} className="mt-3 text-xs font-bold text-rose-600 hover:text-rose-700">Rimuovi logo</button>}
            {uploadError && <p className="mt-2 rounded-md bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">{uploadError}</p>}
          </div>
        </div>
        {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 ring-1 ring-rose-200">{error}</p>}
        {ok && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">{ok}</p>}
        <div className="flex items-center justify-between border-t border-slate-200 pt-6">
          <span className="text-xs text-slate-500">{dirty ? 'Modifiche non salvate' : 'Nessuna modifica'}</span>
          <button type="button" disabled={saving || !dirty} onClick={save}
            className="rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-45">
            {saving ? 'Salvataggio…' : 'Salva impostazioni'}
          </button>
        </div>
      </div>
    </div>
  );
}
