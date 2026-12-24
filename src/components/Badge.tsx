import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import JsBarcode from 'jsbarcode';
import Avatar from './Avatar';
import { settingsApi } from '../services/api';
import type { User } from '../types';

// Badge in formato tessera (86 × 54 mm) con barcode CODE128
export default function BadgePrint({ user, onClose }: { user: User; onClose: () => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [shop, setShop] = useState<string | null>(null);
  useEffect(() => { settingsApi.get().then((s) => setShop(s.name || 'Centro Riparazioni')).catch(() => setShop('Centro Riparazioni')); }, []);
  useEffect(() => {
    if (shop === null || !svg.current) return;
    JsBarcode(svg.current, user.barcode!, { format: 'CODE128', height: 40, width: 1.6, fontSize: 12, margin: 0 });
    const t = window.setTimeout(() => { window.print(); onClose(); }, 300);
    return () => window.clearTimeout(t);
  }, [shop, user, onClose]);

  return createPortal(
    <div id="badge-document">
      <div style={{ width: '86mm', height: '54mm', border: '1px solid #000', borderRadius: '3mm', padding: '4mm', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <strong>{shop}</strong>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4mm' }}>
          <Avatar user={user} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-black text-xl font-bold" />
          <strong>{user.name} {user.surname}</strong>
        </div>
        <svg ref={svg} style={{ maxWidth: '100%', alignSelf: 'center' }} />
      </div>
    </div>,
    document.body,
  );
}
