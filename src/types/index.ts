export type UserRole = 'ADMIN' | 'RECEPTIONIST' | 'TECHNICIAN';

export interface User {
  id: string;
  username: string;
  name: string;
  surname: string;
  roles: UserRole[];
  role?: UserRole;
  barcode?: string;
  active?: boolean;
  avatar?: string | null;
  createdAt?: string;
  _count?: { createdTickets: number; assignedTickets: number; notes: number };
}

export interface Customer {
  id: string;
  name: string;
  surname: string;
  phone: string;
  email?: string;
  reviewQrDisabled?: boolean;
}

export interface Category {
  id: string;
  name: string;
}

export type TicketStatus = 
  | 'QUEUE'
  | 'IN_PROGRESS'
  | 'SUSPENDED'
  | 'WAITING_PARTS'
  | 'COMPLETED'
  | 'WAITING_APPROVAL'
  | 'DELIVERED'
  | 'CANCELLED';

export interface Ticket {
  id: string;
  ticketNumber: string;
  customerId: string;
  categoryId: string;
  deviceDescription: string;
  issueDescription: string;
  status: TicketStatus;
  createdById: string;
  assignedToId?: string;
  createdAt: string;
  updatedAt: string;
  customer: Customer;
  category: Category;
  createdBy: User;
  assignedTo?: User;
  quoteCents?: number | null;
  diagnosisCents?: number | null;
  location?: 'LAB' | 'FRONTDESK' | null;
  urgent?: boolean;
  pickupDate?: string | null;
  workItems?: { name: string; cents: number }[] | null;
  previousTicket?: Ticket | null;
  notes?: TicketNote[];
  media?: { filename: string }[];
  quoteItems?: { name: string; cents: number }[] | null;
  statusChanges?: { id: string; newStatus: TicketStatus; oldStatus: TicketStatus; changedAt: string; station?: string | null; changedBy?: { name: string; surname: string; username: string } }[];
  logs?: { id: string; userLabel: string; action: string; createdAt: string }[];
}

export interface TicketNote {
  id: string;
  ticketId: string;
  authorId: string;
  content: string;
  isInternal: boolean;
  createdAt: string;
  author: User;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface PriceItem {
  id: string;
  name: string;
  cents: number;
}

export interface ReviewLink {
  id: string;
  label: string;
  url: string;
  iconUrl?: string | null;
  iconBase64?: string | null;
}

export interface Media {
  id: string;
  filename: string;
  originalName: string;
  type: 'IMAGE' | 'VIDEO';
  uploadedById: string;
}
