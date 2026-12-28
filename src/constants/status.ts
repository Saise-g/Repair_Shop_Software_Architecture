import type { TicketStatus } from '../types';

export const STATUS_LABEL: Record<TicketStatus, string> = {
  QUEUE: 'In coda', IN_PROGRESS: 'In lavorazione', SUSPENDED: 'Sospeso',
  WAITING_PARTS: 'Attesa pezzi', COMPLETED: 'Completato',
  WAITING_APPROVAL: 'Attesa approvazione', DELIVERED: 'Consegnato', CANCELLED: 'Annullato',
};

export const STATUS_COLOR: Record<TicketStatus, string> = {
  QUEUE: 'bg-gray-100 text-gray-800', IN_PROGRESS: 'bg-blue-100 text-blue-800',
  SUSPENDED: 'bg-yellow-100 text-yellow-800', WAITING_PARTS: 'bg-orange-100 text-orange-800',
  COMPLETED: 'bg-green-100 text-green-800', WAITING_APPROVAL: 'bg-purple-100 text-purple-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800', CANCELLED: 'bg-red-100 text-red-800',
};

export const STATUSES = Object.keys(STATUS_LABEL) as TicketStatus[];

export const LOCATION_LABEL = { LAB: 'In laboratorio', FRONTDESK: 'In negozio' } as const;

// "2026-12-31" -> "31/12/2026"
export const formatDay = (day: string) => day.split('-').reverse().join('/');
