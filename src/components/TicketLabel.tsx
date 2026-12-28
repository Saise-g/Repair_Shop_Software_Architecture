import Barcode from './Barcode';
import type { Ticket } from '../types';

// Tagliando verticale da strappare e incollare sul dispositivo: logo del negozio in alto, barcode in basso
export default function TicketLabel({ ticket, logoSrc }: { ticket: Ticket; logoSrc?: string | null }) {
  return (
    <div className="avoid-break mt-3 border-t-2 border-dashed border-black pt-2">
      <div className="mx-auto flex w-[70mm] flex-col items-center gap-1 text-center text-[8pt] leading-tight">
        {logoSrc && <img src={logoSrc} alt="" className="h-10 w-auto max-w-[45mm] object-contain" />}
        <div className="text-[11pt] font-bold">{ticket.urgent && 'URGENTE · '}Ticket {ticket.ticketNumber}</div>
        <div>{ticket.customer?.name} {ticket.customer?.surname}</div>
        <div className="max-w-[70mm] truncate">{ticket.deviceDescription}</div>
        <Barcode value={ticket.ticketNumber} height={30} showText />
      </div>
    </div>
  );
}
