import { useCallback, useEffect, useState } from 'react';
import { mediaApi, mediaUrl } from '../services/api';
import { canDelete } from '../services/me';
import type { Media } from '../types';

// Foto e video di lavorazione; la prima foto fa da anteprima in Dashboard
export default function Photos({ ticketId, readOnly = false, onChanged }: { ticketId: string; readOnly?: boolean; onChanged?: () => void }) {
  const [items, setItems] = useState<Media[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => mediaApi.list(ticketId).then(setItems).catch(() => {}), [ticketId]);
  useEffect(() => { void load(); }, [load]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try { await mediaApi.upload(ticketId, Array.from(files)); await load(); onChanged?.(); }
    catch { window.alert('Caricamento non riuscito. Sono ammessi JPG, PNG, GIF, WEBP e video (max 10 file, 100 MB ciascuno).'); }
    finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Eliminare questo file?')) return;
    try { await mediaApi.remove(id); await load(); onChanged?.(); }
    catch { window.alert('Eliminazione non riuscita'); }
  };

  return (
    <div>
      {!readOnly && (
        <label className="inline-block cursor-pointer px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700">
          {busy ? 'Caricamento…' : 'Carica foto o video'}
          <input type="file" multiple accept="image/*,video/*" disabled={busy} className="hidden"
            onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} />
        </label>
      )}
      {items.length === 0 && <p className="mt-2 text-sm text-gray-500">Nessun file.</p>}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((m) => (
          <figure key={m.id}>
            {m.type === 'VIDEO'
              ? <video src={mediaUrl(m.filename)} controls className="h-28 w-full rounded-md bg-black object-cover" />
              : <a href={mediaUrl(m.filename)} target="_blank" rel="noreferrer"><img src={mediaUrl(m.filename)} alt={m.originalName} className="h-28 w-full rounded-md object-cover" /></a>}
            {!readOnly && canDelete(m.uploadedById) && (
              <button type="button" onClick={() => void remove(m.id)} className="mt-1 text-xs font-semibold text-red-600">Elimina</button>
            )}
          </figure>
        ))}
      </div>
    </div>
  );
}
