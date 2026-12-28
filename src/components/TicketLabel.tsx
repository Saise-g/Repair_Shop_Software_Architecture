import { useCallback } from 'react';
import JsBarcode from 'jsbarcode';
import type { Ticket } from '../types';

// Tagliando da strappare e incollare sul dispositivo; il barcode contiene il numero del ticket
export default function TicketLabel({ ticket }: { ticket: Ticket }) {
  const draw = useCallback((svg: SVGSVGElement | null) => {
    if (svg) JsBarcode(svg, ticket.ticketNumber, { format: 'CODE128', width: 1.6, height: 34, fontSize: 12, margin: 0 });
  }, [ticket.ticketNumber]);
  return (
    <div className="avoid-break mt-3 flex items-center justify-between gap-4 border-t-2 border-dashed border-black pt-2">
      <div className="min-w-0 text-[8pt] leading-tight">
        <div className="text-[11pt] font-bold">{ticket.urgent && 'URGENTE · '}Ticket {ticket.ticketNumber}</div>
        <div>{ticket.customer?.name} {ticket.customer?.surname}</div>
        <div className="max-w-[95mm] truncate">{ticket.deviceDescription}</div>
      </div>
      <svg ref={draw} className="shrink-0" />
    </div>
  );
}
