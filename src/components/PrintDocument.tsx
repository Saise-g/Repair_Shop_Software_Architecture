import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toDataURL } from 'qrcode';
import { settingsApi } from '../services/api';
import type { Ticket, TicketNote, ReviewLink } from '../types';
import { euro } from '../constants/money';
import { STATUS_LABEL, formatDay } from '../constants/status';
import TicketLabel from './TicketLabel';
import Barcode from './Barcode';

type Shop = {
  name: string; address: string; phone: string; email: string;
  vat: string; custodyDays: number | string;
  logoUrl?: string | null; logoBase64?: string | null;
  reviewLinks?: ReviewLink[];
};
const FALLBACK: Shop = { name: 'Centro Riparazioni', address: '', phone: '', email: '', vat: '', custodyDays: 90 };

function useShop(): { shop: Shop; ready: boolean } {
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
          reviewLinks: Array.isArray(d.reviewLinks) ? d.reviewLinks : [],
        });
      } catch {}
      setReady(true);
    })();
  }, []);
  return { shop, ready };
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
  const { shop: SHOP, ready: shopReady } = useShop();
  const workItems = ticket.workItems ?? [];
  const isCheckout = mode === 'checkout';
  const clientNotes = notes.filter((n) => !n.isInternal);
  const logoSrc = SHOP.logoBase64 || SHOP.logoUrl || null;

  // QR recensioni: generati al montaggio, così sono già pronti quando si stampa il ritiro.
  // Si disattivano per singolo cliente dall'anagrafica (es. esperienza negativa).
  const reviewLinks = ticket.customer?.reviewQrDisabled ? [] : (SHOP.reviewLinks ?? []).filter((l) => l.url);
  const [qrCodes, setQrCodes] = useState<Record<string, string>>({});
  const [qrReady, setQrReady] = useState(false);
  useEffect(() => {
    let stale = false;
    if (reviewLinks.length === 0) { setQrCodes({}); setQrReady(true); return; }
    setQrReady(false);
    (async () => {
      const entries = await Promise.all(reviewLinks.map(async (l) => {
        try { return [l.id, await toDataURL(l.url, { margin: 1, width: 240 })] as const; }
        catch { return [l.id, ''] as const; }
      }));
      if (!stale) { setQrCodes(Object.fromEntries(entries)); setQrReady(true); }
    })();
    return () => { stale = true; };
  }, [SHOP.reviewLinks, ticket.customer?.reviewQrDisabled]);

  // Stampa automatica solo quando dati del negozio e QR sono pronti
  const readyFired = useRef(false);
  useEffect(() => {
    if (shopReady && qrReady && !readyFired.current) { readyFired.current = true; onReady?.(); }
  }, [shopReady, qrReady, onReady]);

  return (
    <div id="print-document" className={`bg-white text-black ${isCheckout ? '' : 'compact'}`}>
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
          <div className="mt-1 flex justify-end"><Barcode value={ticket.ticketNumber} height={26} /></div>
        </div>
      </div>

      {ticket.pickupDate && <div className="mt-1 text-right font-bold">Data di ritiro prevista: {formatDay(ticket.pickupDate)}</div>}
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
          {!!ticket.quoteItems?.length && <div>{ticket.quoteItems.map((i) => `${i.name}: ${euro(i.cents)}`).join(' · ')}</div>}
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
          <Title n={3}>Condizioni di accettazione e riparazione</Title>
          <ol className="ml-4 list-decimal space-y-0.5 terms leading-snug">
            <li><strong>Incarico.</strong> Il cliente dichiara di essere il proprietario del dispositivo, o di essere delegato a consegnarlo, e affida a {SHOP.name} la diagnosi e la riparazione descritte in questo modulo.</li>
            <li><strong>Custodia e laboratori esterni.</strong> Il centro custodisce il dispositivo con la diligenza richiesta dalla legge (art. 1768 c.c.). Se necessario può affidarlo a un laboratorio esterno; eventuali spese di spedizione a carico del cliente sono comunicate e accettate prima dell'invio.</li>
            <li><strong>Preventivo e importi.</strong> La riparabilità non è garantita. {ticket.quoteCents != null && 'Il preventivo iniziale è indicativo e può variare. '}Ogni intervento a pagamento ulteriore è eseguito solo dopo approvazione del cliente. Gli importi sono IVA inclusa. Questo modulo non ha valore fiscale.</li>
            {!!ticket.diagnosisCents && (
              <li><strong>Diagnosi: il cliente accetta di pagare il costo di {euro(ticket.diagnosisCents)}, anche se non autorizza la riparazione o il dispositivo risulta non riparabile.</strong></li>
            )}
            <li><strong>Consegna del dispositivo.</strong> Prima della consegna il cliente rimuove SIM, schede di memoria e accessori non necessari ed effettua una copia di backup. <strong>Il centro non risponde della perdita di dati, salvo dolo o colpa grave.</strong></li>
            <li><strong>Codici di sblocco.</strong> Il cliente disattiva il blocco o comunica i codici necessari ai test. In mancanza, il centro potrebbe non riuscire a verificare tutte le funzioni prima e dopo l'intervento. L'accesso ai dati è limitato a quanto serve per diagnosi e riparazione.</li>
            <li><strong>Impermeabilità.</strong> Dopo l'apertura o la riparazione, la resistenza ad acqua e polvere dichiarata dal produttore non è garantita.</li>
            <li><strong>Fotografie.</strong> Il centro può fotografare il dispositivo per documentarne le condizioni e le fasi della riparazione. Le immagini non sono diffuse a terzi.</li>
            <li><strong>Ricambi.</strong> Possono essere usati ricambi originali o compatibili (OEM) di qualità adeguata. Il cliente autorizza l'uso di ricambi compatibili ed è informato che l'intervento di un centro non autorizzato, o tali ricambi, possono far decadere la garanzia del produttore.</li>
            <li><strong>Garanzia sull'intervento.</strong> Riparazioni da listino: 12 mesi; sostituzione batteria: 6 mesi; pulizia da ossidazione e saldature: 45 giorni; interventi fuori listino: 3 mesi. Copre il lavoro eseguito e i ricambi installati, con esclusione di danni accidentali, liquidi, software, usura, manomissioni o interventi di terzi. Serve la prova di pagamento. Restano salvi i diritti e le garanzie previsti dalla legge.</li>
            <li><strong>Pagamento e mancato ritiro.</strong> Il cliente paga gli interventi approvati ed eseguiti. Trascorsi {SHOP.custodyDays} giorni dall'avviso di fine lavorazione o dalla richiesta di ritiro, possono essere addebitate le spese di custodia preventivamente comunicate. Restano salvi il recupero del credito, il diritto di ritenzione e la gestione del bene non ritirato secondo legge.</li>
          </ol>
          <Title n={4}>Informativa privacy - Reg. UE 2016/679</Title>
          <p className="terms leading-snug">
            <strong>Titolare del trattamento:</strong> {SHOP.name}, {SHOP.address}, email {SHOP.email}.
            I dati sono trattati per gestire l'accettazione, la riparazione, le comunicazioni relative al ticket e gli adempimenti amministrativi e fiscali.
            Base giuridica: esecuzione del contratto (art. 6.1.b) e obblighi di legge (art. 6.1.c).
            I dati sono conservati per la durata del rapporto e per i successivi termini di legge.
            L'interessato puo esercitare i diritti di accesso, rettifica, cancellazione, limitazione, portabilita e opposizione scrivendo al Titolare,
            e puo proporre reclamo al Garante per la protezione dei dati personali.
            Il conferimento dei dati e necessario per erogare il servizio; il rifiuto comporta l'impossibilita di procedere.
          </p>
          <div className="avoid-break mt-4">
            <p className="text-[9pt]">Ai sensi degli artt. 1341 e 1342 c.c. approvo specificamente le clausole: {!!ticket.diagnosisCents && 'Diagnosi; '}Consegna del dispositivo (perdita di dati); Ricambi; Garanzia sull'intervento; Pagamento e mancato ritiro.</p>
            <div className="mt-8 w-64 border-t border-black pt-1 text-[9pt]">Firma del cliente</div>
          </div>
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
        <div className="flex-1"><div className="h-14" /><div className="border-t border-black pt-1 text-[9pt]">Timbro del negozio</div></div>
      </div>

      {isCheckout && reviewLinks.length > 0 && (
        <div className="avoid-break mt-6 border-t border-black pt-3 text-center">
          <div className="text-[10pt] font-bold uppercase">La tua opinione conta: lasciaci una recensione</div>
          <div className="mt-2 flex flex-wrap items-start justify-center gap-8">
            {reviewLinks.map((l) => {
              const iconSrc = l.iconBase64 || l.iconUrl;
              return (
                <div key={l.id} className="flex w-[40mm] flex-col items-center">
                  {qrCodes[l.id] && <img src={qrCodes[l.id]} alt={`Recensione ${l.label}`} className="h-[30mm] w-[30mm]" />}
                  <div className="mt-1 flex items-center gap-1 text-[9pt] font-bold">
                    {iconSrc && <img src={iconSrc} alt="" className="h-4 w-4 object-contain" />}
                    {l.label}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-1 text-[8pt]">Inquadra il QR con la fotocamera del telefono.</p>
        </div>
      )}

      {isCheckout ? (
      <div className="mt-4 border-t border-black pt-1 text-center text-[8pt]">
        {SHOP.name} - Ticket {ticket.ticketNumber} - documento generato il {new Date().toLocaleString('it-IT')}
      </div>
      ) : <TicketLabel ticket={ticket} logoSrc={logoSrc} />}
    </div>
  );
}
