import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import JsBarcode from 'jsbarcode';
import Avatar from './Avatar';
import { settingsApi } from '../services/api';
import type { User } from '../types';

// Badge verticale (54 × 86 mm) con barcode CODE128
export default function BadgePrint({ user, code, onClose }: { user: User; code: string; onClose: () => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [shop, setShop] = useState<{ name: string; logo?: string | null } | null>(null);
  useEffect(() => {
    settingsApi.get()
      .then((s) => setShop({ name: s.name || 'Centro Riparazioni', logo: s.logoBase64 || s.logoUrl }))
      .catch(() => setShop({ name: 'Centro Riparazioni' }));
  }, []);
  useEffect(() => {
    if (shop === null || !svg.current) return;
    // Il codice non è scritto sotto le barre: non deve potersi copiare a occhio
    JsBarcode(svg.current, code, { format: 'CODE128', height: 46, width: 1.8, margin: 0, displayValue: false });
    let cancelled = false;
    // Attende le immagini (un logo da URL può metterci più di un istante)
    const images = Array.from(document.querySelectorAll<HTMLImageElement>('#badge-document img'));
    void Promise.all(images.map((i) => i.decode().catch(() => {}))).then(() => {
      if (!cancelled) { window.print(); onClose(); }
    });
    return () => { cancelled = true; };
  }, [shop, code, onClose]);

  return createPortal(
    <div id="badge-document">
      <div style={{ width: '54mm', height: '86mm', border: '1px solid #000', borderRadius: '3mm', padding: '4mm', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', textAlign: 'center' }}>
        {shop?.logo
          ? <img src={shop.logo} alt={shop.name} style={{ height: '16mm', maxWidth: '100%', objectFit: 'contain' }} />
          : <strong>{shop?.name}</strong>}
        <Avatar user={user} className="flex h-28 w-28 shrink-0 items-center justify-center rounded-lg border border-black text-3xl font-bold" />
        <strong style={{ fontSize: '12pt', lineHeight: 1.2 }}>{user.name} {user.surname}</strong>
        <svg ref={svg} />
      </div>
    </div>,
    document.body,
  );
}
