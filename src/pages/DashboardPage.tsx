import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsApi } from '../services/api';
import type { Ticket } from '../types';
import { mediaUrl } from '../services/api';
import { STATUS_LABEL, STATUS_COLOR, STATUSES, LOCATION_LABEL } from '../constants/status';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'date' | 'status'>('date');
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

  const activeTickets = tickets.filter(t => t.status !== 'DELIVERED' && t.status !== 'CANCELLED');
  const inProgressTickets = tickets.filter(t => t.status === 'IN_PROGRESS');
  const completedTickets = tickets.filter(t => t.status === 'COMPLETED' || t.status === 'WAITING_APPROVAL');

  // I 20 più recenti (l'API li restituisce già per data); per stato, a parità resta l'ordine per data
  const recent = tickets.slice(0, 20);
  if (sortBy === 'status') recent.sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status));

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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500">Ticket Attivi</div>
          <div className="text-3xl font-bold text-gray-900 mt-2">{activeTickets.length}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500">In Lavorazione</div>
          <div className="text-3xl font-bold text-blue-600 mt-2">{inProgressTickets.length}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500">Completati</div>
          <div className="text-3xl font-bold text-green-600 mt-2">{completedTickets.length}</div>
        </div>
      </div>

      {/* Lista Ticket Recenti */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-gray-900">Ticket Recenti</h2>
          <label className="text-sm text-gray-600">
            Ordina per{' '}
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'date' | 'status')} className="rounded-md border border-gray-300 px-2 py-1">
              <option value="date">Data di apertura</option>
              <option value="status">Stato</option>
            </select>
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ticket
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Cliente
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Dispositivo
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Stato
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Posizione
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Data
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {recent.map((ticket) => (
                <tr
                  key={ticket.id}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => navigate(`/lab/${ticket.id}`)}
                >
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-blue-600">
                    #{ticket.ticketNumber}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {ticket.customer.name} {ticket.customer.surname}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    <span className="flex items-center gap-3">
                      {ticket.media?.[0]
                        ? <img src={mediaUrl(ticket.media[0].filename)} alt="" loading="lazy" className="h-10 w-10 rounded-md object-cover" />
                        : <span className="h-10 w-10 rounded-md bg-gray-100" />}
                      {ticket.deviceDescription}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${STATUS_COLOR[ticket.status]}`}>
                      {STATUS_LABEL[ticket.status]}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {ticket.location ? LOCATION_LABEL[ticket.location] : '—'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(ticket.createdAt).toLocaleDateString('it-IT')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {tickets.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              Nessun ticket
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
