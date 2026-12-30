import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsApi } from '../services/api';
import type { Ticket, TicketStatus } from '../types';
import { mediaUrl } from '../services/api';
import ScrollX from '../components/ScrollX';
import { STATUS_LABEL, STATUS_COLOR, STATUSES, LOCATION_LABEL, formatDay } from '../constants/status';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'date' | 'pickup'>('date');
  const [ascending, setAscending] = useState(true);
  // null = tutti; CALL = da richiamare; altrimenti uno stato
  const [filter, setFilter] = useState<TicketStatus | 'CALL' | null>(null);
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

  // FIFO: dalla riparazione più vecchia. In cima le urgenti, poi quelle assegnate a chi è collegato
  const isOpen = (t: Ticket) => !['COMPLETED', 'CANCELLED'].includes(t.status);
  const isUrgent = (t: Ticket) => !!t.urgent && isOpen(t);
  const isMine = (t: Ticket) => t.assignedTo?.id === user.id && isOpen(t);
  const order = (list: Ticket[]) => [...list].sort((a, b) => {
    // Ordinando per ritiro, chi non ha una data va sempre in fondo
    if (sortBy === 'pickup' && !a.pickupDate !== !b.pickupDate) return a.pickupDate ? -1 : 1;
    const byPickup = sortBy === 'pickup' ? (a.pickupDate ?? '').localeCompare(b.pickupDate ?? '') : 0;
    const diff = byPickup || a.createdAt.localeCompare(b.createdAt);
    return ascending ? diff : -diff;
  });
  // Da richiamare: l'ultima chiamata è rimasta senza risposta
  const matches = (t: Ticket, f: TicketStatus | 'CALL') => (f === 'CALL' ? t.callStatus === 'NO' : t.status === f);
  const shown = filter ? tickets.filter((t) => matches(t, filter)) : tickets;
  const cards = [
    { key: null, label: 'Ticket attivi', count: activeTickets.length, color: 'bg-white text-gray-900' },
    { key: 'CALL' as const, label: 'Da chiamare', count: tickets.filter((t) => matches(t, 'CALL')).length, color: 'bg-orange-200 text-orange-900' },
    ...STATUSES.map((status) => ({ key: status, label: STATUS_LABEL[status], count: tickets.filter((t) => matches(t, status)).length, color: STATUS_COLOR[status] })),
  ];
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
      <div className="grid grid-cols-3 gap-3 md:grid-cols-5 2xl:grid-cols-9">
        {cards.map((c) => (
          <button key={c.label} type="button" onClick={() => setFilter(filter === c.key ? null : c.key)} aria-pressed={filter === c.key}
            className={`rounded-lg p-3 text-left shadow transition hover:brightness-95 ${c.color} ${filter === c.key ? 'ring-4 ring-current' : ''}`}>
            <div className="text-xs font-semibold">{c.label}</div>
            <div className="text-2xl font-bold mt-1">{c.count}</div>
          </button>
        ))}
      </div>

      {/* Lista Riparazioni in negozio */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-3 py-4 border-b border-gray-200 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-gray-900">Riparazioni in negozio</h2>
          <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">
            Ordina per{' '}
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'date' | 'pickup')} className="rounded-md border border-gray-300 px-2 py-1">
              <option value="date">Data di apertura</option>
              <option value="pickup">Data di ritiro</option>
            </select>
          </label>
          <button type="button" onClick={() => setAscending(!ascending)} className="rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-600">
            {ascending ? '↑ Crescente' : '↓ Decrescente'}
          </button>
          </div>
        </div>
        <ScrollX>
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
          </ScrollX>
          {recent.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              Nessun ticket
            </div>
          )}
      </div>
    </div>
  );
}
