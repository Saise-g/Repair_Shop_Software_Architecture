import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ticketsApi } from '../services/api';
import type { Ticket, TicketNote, TicketStatus } from '../types';

export default function LabPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [notes, setNotes] = useState<TicketNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [newNote, setNewNote] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  useEffect(() => {
    if (id) {
      loadTicket();
    }
  }, [id]);

  const loadTicket = async () => {
    try {
      const data = await ticketsApi.getById(id!);
      setTicket(data.ticket);
      setNotes(data.notes);
    } catch (error) {
      console.error('Errore caricamento ticket:', error);
    } finally {
      setLoading(false);
    }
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

  const handleAddNote = async () => {
    if (!ticket || !newNote.trim()) return;

    try {
      await ticketsApi.addNote(ticket.id, newNote, isInternal);
      setNewNote('');
      await loadTicket();
    } catch (error) {
      console.error('Errore aggiunta nota:', error);
      alert('Errore durante l\'aggiunta della nota');
    }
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

          {/* Note */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Note</h2>
            
            {/* Lista Note */}
            <div className="space-y-3 mb-6 max-h-96 overflow-y-auto">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className={`p-3 rounded-md ${
                    note.isInternal ? 'bg-yellow-50 border border-yellow-200' : 'bg-blue-50 border border-blue-200'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="text-sm font-medium text-gray-900">
                      {note.author.name} {note.author.surname}
                    </div>
                    <div className="flex items-center gap-2">
                      {note.isInternal && (
                        <span className="text-xs bg-yellow-200 text-yellow-800 px-2 py-0.5 rounded">
                          Interno
                        </span>
                      )}
                      <span className="text-xs text-gray-500">
                        {new Date(note.createdAt).toLocaleString('it-IT')}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{note.content}</p>
                </div>
              ))}
              {notes.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  Nessuna nota
                </div>
              )}
            </div>

            {/* Aggiungi Nota */}
            <div className="border-t border-gray-200 pt-4">
              <div className="mb-3">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-700">Nota interna (non visibile al cliente)</span>
                </label>
              </div>
              <textarea
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                rows={3}
                placeholder="Scrivi una nota..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleAddNote}
                disabled={!newNote.trim()}
                className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Aggiungi Nota
              </button>
            </div>
          </div>
        </div>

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

          {/* Azioni */}
          <div className="bg-white rounded-lg shadow p-6">
            <button
              onClick={() => window.print()}
              className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors"
            >
              Stampa Documento
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
