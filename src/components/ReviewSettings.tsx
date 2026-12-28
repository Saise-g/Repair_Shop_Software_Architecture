import type { ReviewLink } from '../types';

// Riduce l'icona a 96 px mantenendo proporzioni e trasparenza
async function toIcon(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = 96 / Math.max(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

export default function ReviewSettings({ links, onChange }: { links: ReviewLink[]; onChange: (links: ReviewLink[]) => void }) {
  const change = (id: string, patch: Partial<ReviewLink>) => onChange(links.map((l) => l.id === id ? { ...l, ...patch } : l));
  const input = 'rounded-lg border border-slate-300 px-3 py-2 text-sm';
  return (
    <div className="border-t border-slate-200 pt-6">
      <div className="text-xs font-bold uppercase tracking-wider text-slate-500">QR per le recensioni (modulo di ritiro)</div>
      {links.map((l) => (
        <div key={l.id} className="mt-2 flex flex-wrap items-center gap-2">
          <label className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-dashed border-slate-300 text-[10px] text-slate-500" title="Carica icona">
            {l.icon ? <img src={l.icon} alt="Icona" className="h-8 w-8 object-contain" /> : 'Icona'}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void toIcon(file).then((icon) => change(l.id, { icon })).catch(() => window.alert('Icona non leggibile: usa un PNG o JPG.'));
              }} />
          </label>
          <input value={l.label} onChange={(e) => change(l.id, { label: e.target.value })} placeholder="Nome (es. Google Maps)" className={`w-48 ${input}`} />
          <input value={l.url} onChange={(e) => change(l.id, { url: e.target.value })} placeholder="https://…" className={`min-w-0 flex-1 ${input}`} />
          <button type="button" onClick={() => onChange(links.filter((x) => x.id !== l.id))} className="text-xs font-bold text-rose-600">Rimuovi</button>
        </div>
      ))}
      {links.length < 4 && (
        <button type="button" onClick={() => onChange([...links, { id: `${Date.now()}-${Math.random()}`, label: '', url: '', icon: null }])} className="mt-3 block text-sm font-bold text-cyan-700">+ Aggiungi link</button>
      )}
    </div>
  );
}
