import QRCode from 'qrcode';
import type { ReviewLink } from '../types';

// QR disegnato in SVG in modo sincrono, così è già pronto quando parte la stampa
function Qr({ value }: { value: string }) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: 'M' });
  let path = '';
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
  }
  // margine bianco di 4 moduli, richiesto dai lettori
  return <svg viewBox={`-4 -4 ${modules.size + 8} ${modules.size + 8}`} style={{ width: '25mm', height: '25mm' }} shapeRendering="crispEdges"><path d={path} /></svg>;
}

export default function ReviewQr({ links }: { links: ReviewLink[] }) {
  return (
    <div className="avoid-break mt-4 border-t border-black pt-2 text-center">
      <div className="font-bold">Ti sei trovato bene? Lascia una recensione</div>
      <div className="mt-2 flex justify-center gap-8">
        {links.map((l) => (
          <div key={l.id} className="flex flex-col items-center">
            <Qr value={l.url} />
            <div className="flex items-center gap-1 font-bold">
              {l.icon && <img src={l.icon} alt="" style={{ height: '5mm', width: '5mm', objectFit: 'contain' }} />}
              {l.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
