import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ticketsApi } from '../services/api';
import type { Ticket, TicketNote, TicketStatus } from '../types';
import { createPortal } from 'react-dom';
import PrintDocument from '../components/PrintDocument';
import Photos from '../components/Photos';
import WorkItems from '../components/WorkItems';
import DeviceDescription from '../components/DeviceDescription';
import Delivery from '../components/Delivery';
import { CallButtons, CallPrompt } from '../components/CustomerCall';
import TechnicianSelect from '../components/TechnicianSelect';
import AdminTicket from '../components/AdminTicket';
import NotesPanel from '../components/NotesPanel';
import { euro } from '../constants/money';
import { STATUS_LABEL, LOCATION_LABEL, STATUS_COLOR, STATUSES, shownStatus } from '../constants/status';

export default function LabPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [notes, setNotes] = useState<TicketNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [askCall, setAskCall] = useState(false);
  const [printMode, setPrintMode] = useState<'checkin' | 'checkout'>('checkin');

  useEffect(() => {
    if (id) {
      loadTicket();
    }
  }, [id]);

  const loadTicket = async () => {
    try {
      const data = await ticketsApi.getById(id!);
      setTicket(data);
      setNotes(data.notes || []);
    } catch (error) {
      console.error('Errore caricamento ticket:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveDetails = async (data: { urgent?: boolean; pickupDate?: string | null }) => {
    if (!ticket) return;
    try { await ticketsApi.setDetails(ticket.id, data); await loadTicket(); }
    catch (e: any) { window.alert(e.response?.data?.error || 'Salvataggio non riuscito'); }
  };

  const handlePrint = (mode: 'checkin' | 'checkout', askDelivery = true) => {
    setPrintMode(mode);
    setTimeout(async () => {
      window.print();
      if (!askDelivery || mode !== 'checkout' || !ticket || ticket.deliveredAt) return;
      if (!window.confirm(`Segnare il ticket #${ticket.ticketNumber} come consegnato?`)) return;
      try { await ticketsApi.setDelivered(ticket.id, true); await loadTicket(); }
      catch { window.alert('Consegna non salvata'); }
    }, 120);
  };

  // Dopo il check-in stampa da sola l'accettazione, quando i dati del negozio sono caricati
  const location = useLocation();
  const printed = useRef(false);
  const autoPrint = useCallback(() => {
    if (printed.current || !location.state?.print) return;
    printed.current = true;
    window.setTimeout(() => {
      window.print();
      navigate(location.pathname, { replace: true, state: null });
    }, 300);
  }, [location, navigate]);

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (!ticket) return;
    if (!window.confirm(`Cambiare lo stato del ticket #${ticket.ticketNumber} da «${STATUS_LABEL[ticket.status]}» a «${STATUS_LABEL[newStatus]}»?`)) return;

    try {
      await ticketsApi.updateStatus(ticket.id, newStatus);
      await loadTicket();
      if (newStatus === 'COMPLETED') setAskCall(true);
    } catch (error) {
      console.error('Errore aggiornamento stato:', error);
      alert('Errore durante l\'aggiornamento dello stato');
    }
  };

  const handleNoteAdded = (note: TicketNote) => {
    setNotes((prev) => [note, ...prev]);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Caricamento...</div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-500">Ticket non trovato</div>
      </div>
    );
  }

  return (
    <div>
      {createPortal(<PrintDocument ticket={ticket} notes={notes} mode={printMode} onReady={ticket.id === id ? autoPrint : undefined} />, document.body)}
      {askCall && <CallPrompt ticket={ticket} onSaved={loadTicket} onClose={() => setAskCall(false)} />}
      <div className="mb-6">
        <button
          onClick={() => navigate('/')}
          className="text-blue-600 hover:text-blue-700 mb-4"
        >
          ← Torna alla Dashboard
        </button>
        <h1 className="text-3xl font-bold text-gray-900">
          Ticket #{ticket.ticketNumber}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Colonna Sinistra: Info */}
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Info Cliente */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Cliente</h2>
            <div className="space-y-2">
              <div>
                <span className="text-sm text-gray-500">Nome:</span>
                <span className="ml-2 font-medium">
                  {ticket.customer.name} {ticket.customer.surname}
                </span>
              </div>
              <div>
                <span className="text-sm text-gray-500">Telefono:</span>
                <span className="ml-2">{ticket.customer.phone}</span>
              </div>
              {ticket.customer.email && (
                <div>
                  <span className="text-sm text-gray-500">Email:</span>
                  <span className="ml-2">{ticket.customer.email}</span>
                </div>
              )}
            </div>
          </div>

          {/* Info Dispositivo */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Dispositivo</h2>
            <div className="space-y-2">
              <div>
                <span className="text-sm text-gray-500">Categoria:</span>
                <span className="ml-2 font-medium">{ticket.category.name}</span>
              </div>
              <div>
                <span className="text-sm text-gray-500">Descrizione:</span>
                <DeviceDescription key={ticket.id} ticket={ticket} onSaved={loadTicket} />
              </div>
              <div>
                <span className="text-sm text-gray-500">Problema:</span>
                <p className="mt-1 text-gray-900">{ticket.issueDescription}</p>
              </div>
              {!!ticket.diagnosisCents && (
                <div>
                  <span className="text-sm text-gray-500">Costo di diagnosi:</span>
                  <span className="ml-2 font-medium">{euro(ticket.diagnosisCents)}</span>
                </div>
              )}
              {ticket.quoteCents != null && (
                <div>
                  <span className="text-sm text-gray-500">Preventivo iniziale:</span>
                  <span className="ml-2 font-medium">{euro(ticket.quoteCents)}</span>
                </div>
              )}
            </div>
          </div>

          </div>

          <WorkItems key={`work-${ticket.id}`} ticket={ticket} onSaved={loadTicket} />

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Foto di lavorazione</h2>
            <Photos key={ticket.id} ticketId={ticket.id} onChanged={loadTicket} />
          </div>

          {ticket.previousTicket && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 space-y-3">
              <h2 className="text-xl font-semibold text-gray-900">Riparazione precedente #{ticket.previousTicket.ticketNumber}</h2>
              <p className="text-sm text-gray-600">{new Date(ticket.previousTicket.createdAt).toLocaleDateString('it-IT')} · {ticket.previousTicket.deviceDescription}</p>
              <p className="text-sm"><strong>Problema:</strong> {ticket.previousTicket.issueDescription}</p>
              {(ticket.previousTicket.workItems ?? []).map((w, i) => <p key={i} className="text-sm">{w.name}: {euro(w.cents)}</p>)}
              {(ticket.previousTicket.notes ?? []).map((n) => <p key={n.id} className="text-sm text-gray-700 whitespace-pre-wrap">• {n.content}</p>)}
              <Photos key={ticket.previousTicket.id} ticketId={ticket.previousTicket.id} readOnly />
              <button onClick={() => navigate(`/lab/${ticket.previousTicket!.id}`)} className="text-sm font-semibold text-blue-600">Apri il ticket precedente</button>
            </div>
          )}

          <NotesPanel ticketId={ticket.id} notes={notes} onNoteAdded={(note) => { handleNoteAdded(note); void loadTicket(); }} onNoteDeleted={(noteId) => { setNotes((prev) => prev.filter((n) => n.id !== noteId)); void loadTicket(); }} />        </div>

        {/* Colonna Destra: Stato */}
        <div className="space-y-6">
          {/* Stato Attuale */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Stato</h2>
            <div className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${STATUS_COLOR[shownStatus(ticket)]}`}>
              {STATUS_LABEL[shownStatus(ticket)]}
            </div>
            <label className="mt-4 block text-sm text-gray-600">
              Tecnico assegnato
              <TechnicianSelect value={ticket.assignedTo?.id ?? ''} onChange={async (tech) => {
                try { await ticketsApi.assign(ticket.id, tech || null); await loadTicket(); }
                catch { window.alert('Tecnico non salvato'); }
              }} />
            </label>
            <label className="mt-4 block text-sm text-gray-600">
              Posizione del dispositivo
              <select
                value={ticket.location ?? ''}
                onChange={async (e) => {
                  try { await ticketsApi.setLocation(ticket.id, e.target.value || null); await loadTicket(); }
                  catch { window.alert('Posizione non salvata'); }
                }}
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
              >
                <option value="">Non indicata</option>
                {Object.entries(LOCATION_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
            <label className="mt-3 block text-sm text-gray-600">
              Data di ritiro prevista
              <input type="date" value={ticket.pickupDate ?? ''} onChange={(e) => void saveDetails({ pickupDate: e.target.value || null })} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2" />
            </label>
            <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-red-700">
              <input type="checkbox" checked={!!ticket.urgent} onChange={(e) => void saveDetails({ urgent: e.target.checked })} />
              Lavorazione urgente
            </label>
          </div>

          {/* Cambia Stato */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Cambia Stato</h2>
            <div className="space-y-2">
              {STATUSES.map((status) => (
                <button
                  key={status}
                  onClick={() => handleStatusChange(status)}
                  disabled={ticket.status === status}
                  className={`w-full px-3 py-2 text-left rounded-md transition-colors ${
                    ticket.status === status
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'hover:bg-gray-50 border border-gray-200'
                  }`}
                >
                  {STATUS_LABEL[status]}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">Cliente chiamato?</h2>
            <CallButtons ticket={ticket} onSaved={loadTicket} />
          </div>

          <Delivery ticket={ticket} onSaved={loadTicket} onPrint={() => handlePrint('checkout', false)} />

          {/* Info Ticket */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Info</h2>
            <div className="space-y-2 text-sm">
              <div>
                <span className="text-gray-500">Creato da:</span>
                <div className="font-medium">
                  {ticket.createdBy.name} {ticket.createdBy.surname}
                </div>
              </div>
              {ticket.assignedTo && (
                <div>
                  <span className="text-gray-500">Assegnato a:</span>
                  <div className="font-medium">
                    {ticket.assignedTo.name} {ticket.assignedTo.surname}
                  </div>
                </div>
              )}
              <div>
                <span className="text-gray-500">Data creazione:</span>
                <div>{new Date(ticket.createdAt).toLocaleString('it-IT')}</div>
              </div>
              <div>
                <span className="text-gray-500">Ultimo aggiornamento:</span>
                <div>{new Date(ticket.updatedAt).toLocaleString('it-IT')}</div>
              </div>
            </div>
          </div>

          {/* Storico: cambi di stato e modifiche, con l'account che le ha fatte */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Storico</h2>
            <ul className="max-h-96 space-y-3 overflow-y-auto text-sm">
              {[
                ...(ticket.statusChanges ?? []).map((c) => ({
                  id: c.id, at: c.changedAt,
                  text: `${c.oldStatus === c.newStatus ? 'Ticket creato' : 'Stato'}: ${STATUS_LABEL[c.newStatus]}${c.station ? ` · ${c.station === 'LAB' ? 'Laboratorio' : 'Front desk'}` : ''}`,
                  who: c.changedBy ? `${c.changedBy.name} ${c.changedBy.surname} (@${c.changedBy.username})` : '',
                })),
                ...(ticket.logs ?? []).map((x) => ({ id: x.id, at: x.createdAt, text: x.action, who: x.userLabel })),
              ].sort((a, b) => b.at.localeCompare(a.at)).map((h) => (
                <li key={h.id}>
                  <div className="font-medium whitespace-pre-wrap break-words">{h.text}</div>
                  <div className="text-gray-500">{new Date(h.at).toLocaleString('it-IT')} · {h.who}</div>
                </li>
              ))}
            </ul>
          </div>

          {(JSON.parse(localStorage.getItem('user') || '{}').roles ?? []).includes('ADMIN') && (
            <AdminTicket key={`admin-${ticket.id}-${ticket.createdAt}`} ticket={ticket} onSaved={loadTicket} />
          )}

          {/* Azioni */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="space-y-2">
              <button onClick={() => handlePrint('checkin')} className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors">
                Stampa Accettazione
              </button>
              <button onClick={() => handlePrint('checkout')} className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors">
                Stampa Ritiro
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
