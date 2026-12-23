import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ticketsApi } from '../services/api';
import type { Ticket, TicketNote, TicketStatus } from '../types';
import { createPortal } from 'react-dom';
import PrintDocument from '../components/PrintDocument';
import NotesPanel from '../components/NotesPanel';

export default function LabPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [notes, setNotes] = useState<TicketNote[]>([]);
  const [loading, setLoading] = useState(true);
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

  const handlePrint = (mode: 'checkin' | 'checkout') => {
    setPrintMode(mode);
    setTimeout(() => window.print(), 120);
  };

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (!ticket) return;
    
    try {
      await ticketsApi.updateStatus(ticket.id, newStatus);
      await loadTicket();
    } catch (error) {
      console.error('Errore aggiornamento stato:', error);
      alert('Errore durante l\'aggiornamento dello stato');
    }
  };

  const handleNoteAdded = (note: TicketNote) => {
    setNotes((prev) => [note, ...prev]);
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      QUEUE: 'In Coda',
      IN_PROGRESS: 'In Lavorazione',
      SUSPENDED: 'Sospeso',
      WAITING_PARTS: 'Attesa Pezzi',
      COMPLETED: 'Completato',
      WAITING_APPROVAL: 'Attesa Approvazione',
      DELIVERED: 'Consegnato',
    };
    return labels[status] || status;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      QUEUE: 'bg-gray-100 text-gray-800',
      IN_PROGRESS: 'bg-blue-100 text-blue-800',
      SUSPENDED: 'bg-yellow-100 text-yellow-800',
      WAITING_PARTS: 'bg-orange-100 text-orange-800',
      COMPLETED: 'bg-green-100 text-green-800',
      WAITING_APPROVAL: 'bg-purple-100 text-purple-800',
      DELIVERED: 'bg-emerald-100 text-emerald-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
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
    <div className="max-w-6xl mx-auto">
      {createPortal(<PrintDocument ticket={ticket} notes={notes} mode={printMode} />, document.body)}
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
                <p className="mt-1 text-gray-900">{ticket.deviceDescription}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Problema:</span>
                <p className="mt-1 text-gray-900">{ticket.issueDescription}</p>
              </div>
            </div>
          </div>

          <NotesPanel ticketId={ticket.id} notes={notes} onNoteAdded={handleNoteAdded} />        </div>

        {/* Colonna Destra: Stato */}
        <div className="space-y-6">
          {/* Stato Attuale */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Stato</h2>
            <div className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(ticket.status)}`}>
              {getStatusLabel(ticket.status)}
            </div>
          </div>

          {/* Cambia Stato */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Cambia Stato</h2>
            <div className="space-y-2">
              {(['QUEUE', 'IN_PROGRESS', 'SUSPENDED', 'WAITING_PARTS', 'COMPLETED', 'WAITING_APPROVAL', 'DELIVERED'] as TicketStatus[]).map((status) => (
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
                  {getStatusLabel(status)}
                </button>
              ))}
            </div>
          </div>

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

          {/* Storico stati e postazione */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Storico</h2>
            <ul className="space-y-2 text-sm">
              {(ticket.statusChanges ?? []).map((c) => (
                <li key={c.id}>
                  <div className="font-medium">{getStatusLabel(c.newStatus)}</div>
                  <div className="text-gray-500">
                    {new Date(c.changedAt).toLocaleString('it-IT')}
                    {c.station && ` · ${c.station === 'LAB' ? 'Laboratorio' : 'Front desk'}`}
                  </div>
                </li>
              ))}
            </ul>
          </div>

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
