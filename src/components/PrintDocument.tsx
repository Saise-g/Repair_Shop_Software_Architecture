import { useEffect, useState, type ReactNode } from 'react';
import { settingsApi } from '../services/api';
import type { Ticket, TicketNote } from '../types';
import { euro } from '../constants/money';
import { STATUS_LABEL } from '../constants/status';

type Shop = {
  name: string; address: string; phone: string; email: string;
  vat: string; custodyDays: number | string;
  logoUrl?: string | null; logoBase64?: string | null;
};
const FALLBACK: Shop = { name: 'Centro Riparazioni', address: '', phone: '', email: '', vat: '', custodyDays: 90 };

function useShop(onReady?: () => void): Shop {
  const [ready, setReady] = useState(false);
  const [shop, setShop] = useState<Shop>(FALLBACK);
  useEffect(() => {
    (async () => {
      try {
        const d = await settingsApi.get();
        setShop({
          name: d.name || FALLBACK.name, address: d.address || '', phone: d.phone || '',
          email: d.email || '', vat: d.vat || '', custodyDays: d.custodyDays ?? 90,
          logoUrl: d.logoUrl, logoBase64: d.logoBase64,
        });
      } catch {}
      setReady(true);
    })();
  }, []);
  useEffect(() => { if (ready) onReady?.(); }, [ready, onReady]);
  return shop;
}

export type PrintMode = 'checkin' | 'checkout';
function Title({ n, children }: { n: number; children: ReactNode }) {
  return <h2 className="mt-4 mb-1 border-b border-black pb-0.5 font-bold uppercase">{n}. {children}</h2>;
}
function CheckBox() { return <span className="mr-2 inline-block h-3 w-3 border border-black align-middle" />; }
function Row({ label, value }: { label: string; value: ReactNode }) {
  return <tr><td className="w-40 pr-2">{label}</td><td className="font-medium">{value}</td></tr>;
}

export default function PrintDocument({ ticket, notes, mode, onReady }: { ticket: Ticket; notes: TicketNote[]; mode: PrintMode; onReady?: () => void }) {
  const SHOP = useShop(onReady);
  const workItems = ticket.workItems ?? [];
  const isCheckout = mode === 'checkout';
  const clientNotes = notes.filter((n) => !n.isInternal);
  const logoSrc = SHOP.logoBase64 || SHOP.logoUrl || null;

  return (
    <div id="print-document" className="bg-white text-black">
      {logoSrc && <div className="mb-3 flex justify-center"><img src={logoSrc} alt="" className="h-20 w-auto max-w-[240px] object-contain" /></div>}
      <div className="flex items-start justify-between border-b-2 border-black pb-2">
        <div>
          <div className="text-lg font-bold">{SHOP.name}</div>
          <div className="text-[9pt] leading-tight">
            {SHOP.address}<br />Tel. {SHOP.phone} - {SHOP.email}<br />{SHOP.vat}
          </div>
        </div>
        <div className="text-right">
          <div className="font-bold uppercase">{isCheckout ? 'Modulo di ritiro' : 'Modulo di accettazione'}</div>
          <div>Ticket n. <span className="font-bold">{ticket.ticketNumber}</span></div>
          <div className="text-[9pt]">Accettato il {new Date(ticket.createdAt).toLocaleString('it-IT')}</div>
        </div>
      </div>

      <Title n={1}>Dati del cliente</Title>
      <table><tbody>
        <Row label="Nome e cognome" value={`${ticket.customer.name} ${ticket.customer.surname}`} />
        <Row label="Telefono" value={ticket.customer.phone} />
        {ticket.customer.email ? <Row label="Email" value={ticket.customer.email} /> : null}
      </tbody></table>

      <Title n={2}>Dispositivo e problema dichiarato</Title>
      <table><tbody>
        <Row label="Categoria" value={ticket.category.name} />
        <Row label="Descrizione" value={ticket.deviceDescription} />
        <Row label="Problema dichiarato" value={ticket.issueDescription} />
        <Row label="Stato attuale" value={STATUS_LABEL[ticket.status] || ticket.status} />
      </tbody></table>

      {ticket.quoteCents != null && (
        <div className="mt-2">
          {(ticket.quoteItems ?? []).map((i) => <div key={i.name}>{i.name}: {euro(i.cents)}</div>)}
          <div className="font-bold">Preventivo iniziale: {euro(ticket.quoteCents)}</div>
          {!!ticket.diagnosisCents && <div className="font-bold">Costo di diagnosi: {euro(ticket.diagnosisCents)}</div>}
        </div>
      )}

      {isCheckout ? (
        <>
          <Title n={3}>Lavorazioni e comunicazioni al cliente</Title>
          {clientNotes.length > 0 ? (
            <ul className="ml-4 list-disc">
              {clientNotes.map((n) => (
                <li key={n.id} className="mb-1">
                  <span className="text-[9pt]">{new Date(n.createdAt).toLocaleDateString('it-IT')}</span> - {n.content}
                </li>
              ))}
            </ul>
          ) : (<p className="italic">Nessuna comunicazione registrata.</p>)}
          <Title n={4}>Dichiarazione di ritiro</Title>
          <p>Il cliente dichiara di ritirare il dispositivo sopra indicato, di averne verificato il funzionamento al momento della consegna e di accettare le lavorazioni eseguite, restando intesa la garanzia di legge sui componenti sostituiti e sulla manodopera.</p>
          <table className="mt-2"><tbody>
            <Row label="Importo corrisposto" value="EUR ____________________" />
            <Row label="Modalita di pagamento" value="____________________" />
          </tbody></table>
        </>
      ) : (
        <>
          <Title n={3}>Condizioni di accettazione</Title>
          <ol className="ml-4 list-decimal space-y-0.5">
            <li>Il cliente dichiara di essere il legittimo proprietario del dispositivo o di essere delegato alla sua consegna, e che i dati indicati sono veritieri.</li>
            <li>L'accettazione non garantisce la riparabilita del dispositivo: la fattibilita sara valutata dal tecnico.</li>
            {!!ticket.diagnosisCents && (
              <li><strong>Il cliente accetta di pagare il costo di diagnosi di {euro(ticket.diagnosisCents)}, anche se non autorizza la riparazione o il dispositivo risulta non riparabile.</strong></li>
            )}
            {ticket.quoteCents != null && <li>Il preventivo iniziale e indicativo e potrebbe variare in seguito.</li>}
            <li>Ogni intervento a pagamento ulteriore rispetto al preventivo iniziale sara eseguito solo dopo approvazione del nuovo preventivo comunicato al cliente.</li>
            <li><strong>Il cliente e informato che il centro non risponde della perdita di dati: e sua responsabilita effettuare una copia di backup prima della consegna.</strong></li>
            <li>Il cliente autorizza l'accesso ai dati del dispositivo nei soli limiti necessari alla diagnosi e alla riparazione.</li>
            <li>Il dispositivo non ritirato entro {SHOP.custodyDays} giorni dalla comunicazione di fine lavorazione potra essere soggetto a spese di custodia.</li>
            <li>La garanzia copre esclusivamente i componenti sostituiti e la lavorazione eseguita; sono esclusi danni da urti, liquidi, manomissioni o uso improprio.</li>
          </ol>
          <Title n={4}>Informativa privacy - Reg. UE 2016/679</Title>
          <p className="text-[9.5pt] leading-snug">
            <strong>Titolare del trattamento:</strong> {SHOP.name}, {SHOP.address}, email {SHOP.email}.
            I dati sono trattati per gestire l'accettazione, la riparazione, le comunicazioni relative al ticket e gli adempimenti amministrativi e fiscali.
            Base giuridica: esecuzione del contratto (art. 6.1.b) e obblighi di legge (art. 6.1.c).
            I dati sono conservati per la durata del rapporto e per i successivi termini di legge.
            L'interessato puo esercitare i diritti di accesso, rettifica, cancellazione, limitazione, portabilita e opposizione scrivendo al Titolare,
            e puo proporre reclamo al Garante per la protezione dei dati personali.
            Il conferimento dei dati e necessario per erogare il servizio; il rifiuto comporta l'impossibilita di procedere.
          </p>
          {!!ticket.diagnosisCents && (
            <div className="avoid-break mt-4">
              <p>Approvo specificamente la clausola sul pagamento del costo di diagnosi (artt. 1341 e 1342 c.c.).</p>
              <div className="mt-8 w-64 border-t border-black pt-1 text-[9pt]">Firma del cliente</div>
            </div>
          )}
          <div className="mt-2 space-y-1">
            <div><CheckBox />Ho letto le condizioni di accettazione e l'informativa privacy <span className="text-[9pt]">(necessario)</span></div>
            <div><CheckBox />Acconsento a essere contattato per comunicazioni commerciali <span className="text-[9pt]">(facoltativo)</span></div>
          </div>
        </>
      )}

      {isCheckout && workItems.length > 0 && (
        <div className="avoid-break mt-4">
          <table><tbody>
            {workItems.map((w, i) => <tr key={i}><td>{w.name}</td><td className="text-right">{euro(w.cents)}</td></tr>)}
            <tr className="border-t border-black font-bold"><td>Totale lavorazioni</td><td className="text-right">{euro(workItems.reduce((s, w) => s + w.cents, 0))}</td></tr>
          </tbody></table>
        </div>
      )}

      <div className="avoid-break mt-8 flex gap-10">
        <div className="flex-1"><div className="h-14" /><div className="border-t border-black pt-1 text-[9pt]">Firma del cliente</div></div>
        <div className="flex-1"><div className="h-14" /><div className="border-t border-black pt-1 text-[9pt]">Firma dell'operatore - {ticket.createdBy.name} {ticket.createdBy.surname}</div></div>
      </div>

      <div className="mt-4 border-t border-black pt-1 text-center text-[8pt]">
        {SHOP.name} - Ticket {ticket.ticketNumber} - documento generato il {new Date().toLocaleString('it-IT')}
      </div>
    </div>
  );
}
