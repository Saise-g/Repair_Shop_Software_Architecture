import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsApi } from '../services/api';
import type { Ticket } from '../types';
import { mediaUrl } from '../services/api';
import { STATUS_LABEL, STATUS_COLOR, STATUSES, LOCATION_LABEL, formatDay } from '../constants/status';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'date' | 'status'>('date');
  const [ascending, setAscending] = useState(true);
  const [onlyToCall, setOnlyToCall] = useState(false);
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    try {
      const data = await ticketsApi.getAll();
      setTickets(data);
    } catch (error) {
      console.error('Errore caricamento ticket:', error);
    } finally {
      setLoading(false);
    }
  };

  const activeTickets = tickets.filter(t => t.status !== 'CANCELLED');
  const inProgressTickets = tickets.filter(t => t.status === 'IN_PROGRESS');
  const completedTickets = tickets.filter(t => t.status === 'COMPLETED' || t.status === 'WAITING_APPROVAL');

  // FIFO: dalla riparazione più vecchia. In cima le urgenti, poi quelle assegnate a chi è collegato
  const isOpen = (t: Ticket) => !['COMPLETED', 'CANCELLED'].includes(t.status);
  const isUrgent = (t: Ticket) => !!t.urgent && isOpen(t);
  const isMine = (t: Ticket) => t.assignedTo?.id === user.id && isOpen(t);
  const order = (list: Ticket[]) => [...list].sort((a, b) => {
    const byDate = a.createdAt.localeCompare(b.createdAt);
    const diff = sortBy === 'status' ? STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || byDate : byDate;
    return ascending ? diff : -diff;
  });
  // Da richiamare: l'ultima chiamata è rimasta senza risposta
  const toCall = tickets.filter((t) => t.callStatus === 'NO');
  const shown = onlyToCall ? toCall : tickets;
  const recent = [
    ...order(shown.filter(isUrgent)),
    ...order(shown.filter((t) => !isUrgent(t) && isMine(t))),
    ...order(shown.filter((t) => !isUrgent(t) && !isMine(t))),
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Caricamento...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">
            Benvenuto, {user.name} {user.surname}
          </p>
        </div>
        <button
          onClick={() => navigate('/checkin')}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Nuovo Check-in
        </button>
      </div>

      {/* Statistiche */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500">Ticket Attivi</div>
          <div className="text-3xl font-bold text-gray-900 mt-2">{activeTickets.length}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500">In Lavorazione</div>
          <div className="text-3xl font-bold text-blue-600 mt-2">{inProgressTickets.length}</div>
        </div>
        <button type="button" onClick={() => setOnlyToCall(!onlyToCall)} aria-pressed={onlyToCall}
          className={`rounded-lg p-6 text-left shadow ${onlyToCall ? 'bg-amber-50 ring-2 ring-amber-500' : 'bg-white hover:bg-amber-50'}`}>
          <div className="text-sm font-medium text-gray-500">Da chiamare{onlyToCall && ' · clicca per vedere tutti'}</div>
          <div className="text-3xl font-bold text-amber-600 mt-2">{toCall.length}</div>
        </button>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500">Completati</div>
          <div className="text-3xl font-bold text-green-600 mt-2">{completedTickets.length}</div>
        </div>
      </div>

      {/* Lista Riparazioni in negozio */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-3 py-4 border-b border-gray-200 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-gray-900">Riparazioni in negozio</h2>
          <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">
            Ordina per{' '}
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'date' | 'status')} className="rounded-md border border-gray-300 px-2 py-1">
              <option value="date">Data di apertura</option>
              <option value="status">Stato</option>
            </select>
          </label>
          <button type="button" onClick={() => setAscending(!ascending)} className="rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-600">
            {ascending ? '↑ Crescente' : '↓ Decrescente'}
          </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ticket
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Cliente
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Dispositivo
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Stato
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tecnico
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Posizione
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Data
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ritiro
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {recent.map((ticket) => (
                <tr
                  key={ticket.id}
                  className={`hover:bg-gray-50 cursor-pointer ${isUrgent(ticket) ? 'bg-red-50 border-l-4 border-red-500' : isMine(ticket) ? 'bg-blue-50 border-l-4 border-blue-500' : ''}`}
                  onClick={() => navigate(`/lab/${ticket.id}`)}
                >
                  <td className="px-3 py-4 whitespace-nowrap text-sm font-medium text-blue-600">
                    #{ticket.ticketNumber}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-900">
                    {ticket.customer.name} {ticket.customer.surname}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-600">
                    <span className="flex items-center gap-3">
                      {ticket.media?.[0]
                        ? <img src={mediaUrl(ticket.media[0].url)} alt="" loading="lazy" className="h-10 w-10 rounded-md object-cover" />
                        : <span className="h-10 w-10 rounded-md bg-gray-100" />}
                      <span className="block max-w-[11rem] truncate" title={ticket.deviceDescription}>{ticket.deviceDescription}</span>
                    </span>
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${STATUS_COLOR[ticket.status]}`}>
                      {STATUS_LABEL[ticket.status]}
                    </span>
                    {isUrgent(ticket) && <span className="ml-2 rounded-full bg-red-600 px-2 py-1 text-xs font-bold text-white">URGENTE</span>}
                    {ticket.callStatus === 'NO' && <span className="ml-2 rounded-full bg-amber-500 px-2 py-1 text-xs font-bold text-white">DA CHIAMARE</span>}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-600">
                    {ticket.assignedTo ? `${ticket.assignedTo.name} ${ticket.assignedTo.surname}` : '—'}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-600">
                    {ticket.location ? LOCATION_LABEL[ticket.location] : '—'}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(ticket.createdAt).toLocaleDateString('it-IT')}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-600">
                    {ticket.pickupDate ? formatDay(ticket.pickupDate) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {recent.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              Nessun ticket
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
