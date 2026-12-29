import Barcode from './Barcode';
import type { Ticket } from '../types';

// Tagliando da strappare e incollare sul dispositivo; il barcode contiene il numero del ticket
export default function TicketLabel({ ticket }: { ticket: Ticket }) {
  return (
    <div className="avoid-break mt-3 flex items-center gap-4 border-t-2 border-dashed border-black pt-[6mm]">
      <div className="min-w-0 text-[8pt] leading-tight">
        <div className="text-[11pt] font-bold">{ticket.urgent && 'URGENTE · '}Ticket {ticket.ticketNumber}</div>
        <div>{ticket.customer?.name} {ticket.customer?.surname}</div>
        <div className="max-w-[70mm] truncate">{ticket.deviceDescription}</div>
      </div>
      <Barcode value={ticket.ticketNumber} height={30} showText />
    </div>
  );
}
