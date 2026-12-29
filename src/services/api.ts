import { setIdleSeconds } from './session';
import axios from 'axios';
import type { LoginCredentials, AuthResponse } from '../types';

// Il backend sta sulla stessa macchina da cui si è aperto il sito, qualunque indirizzo si usi
const API_URL = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:4000`;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Il server restituisce un percorso firmato e a tempo
export const mediaUrl = (url: string) => API_URL + url;

export const mediaApi = {
  list: async (ticketId: string) => (await api.get(`/api/media/ticket/${ticketId}`)).data,
  upload: async (ticketId: string, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    await api.post(`/api/media/upload/${ticketId}`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  remove: async (id: string) => { await api.delete(`/api/media/${id}`); },
};

// Aggiungi token JWT a ogni richiesta
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const station = localStorage.getItem('station');
  if (station) config.headers['X-Station'] = station;
  return config;
});

// Gestione errori
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Un 401 dal login è una password errata: non ricaricare la pagina
    const isLogin = error.config?.url?.startsWith('/api/auth/login');
    if (error.response?.status === 401 && !isLogin && error.config?.url !== '/api/tickets/events') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await api.post('/api/auth/login', credentials);
    return response.data;
  },

  loginWithBarcode: async (barcode: string): Promise<AuthResponse> => {
    const response = await api.post('/api/auth/login/barcode', { barcode });
    return response.data;
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
};

export const customersApi = {
  getAll: async () => {
    const response = await api.get('/api/customers');
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get(`/api/customers/${id}`);
    return response.data;
  },

  create: async (data: any) => {
    const response = await api.post('/api/customers', data);
    return response.data;
  },

  search: async (query: string) => {
    const response = await api.get('/api/customers/search', { params: { q: query } });
    return response.data;
  },

  remove: async (id: string) => {
    await api.delete(`/api/customers/${id}`);
  },

  update: async (id: string, data: any) => {
    const response = await api.patch(`/api/customers/${id}`, data);
    return response.data;
  },
};

export const categoriesApi = {
  getAll: async () => {
    const response = await api.get('/api/categories');
    return response.data;
  },

  create: async (name: string) => {
    const response = await api.post('/api/categories', { name });
    return response.data;
  },
};

export const ticketsApi = {
  getAll: async () => {
    const response = await api.get('/api/tickets');
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get(`/api/tickets/${id}`);
    return response.data;
  },

  create: async (data: any) => {
    const response = await api.post('/api/tickets', data);
    return response.data;
  },

  updateStatus: async (id: string, status: string) => {
    const response = await api.patch(`/api/tickets/${id}/status`, { status });
    return response.data;
  },

  saveWork: async (ticketId: string, items: { name: string; cents: number }[]) => {
    await api.patch(`/api/tickets/${ticketId}/work`, { items });
  },

  setDetails: async (id: string, data: { urgent?: boolean; pickupDate?: string | null; deviceDescription?: string }) => {
    await api.patch(`/api/tickets/${id}/details`, data);
  },

  archive: async (page: number) => (await api.get('/api/tickets/archive', { params: { page } })).data,
  technicians: async () => (await api.get('/api/tickets/technicians')).data,
  byNumber: async (number: string) => (await api.get(`/api/tickets/by-number/${encodeURIComponent(number)}`)).data,
  assign: async (id: string, assignedToId: string | null) => { await api.patch(`/api/tickets/${id}/assign`, { assignedToId }); },
  setDelivered: async (id: string, delivered: boolean) => { await api.patch(`/api/tickets/${id}/delivery`, { delivered }); },
  setCall: async (id: string, status: string) => { await api.patch(`/api/tickets/${id}/call`, { status }); },

  setLocation: async (id: string, location: string | null) => {
    await api.patch(`/api/tickets/${id}/location`, { location });
  },

  setDate: async (id: string, createdAt: string) => {
    await api.patch(`/api/tickets/${id}/date`, { createdAt });
  },

  remove: async (id: string) => {
    await api.delete(`/api/tickets/${id}`);
  },

  removeNote: async (ticketId: string, noteId: string) => {
    await api.delete(`/api/tickets/${ticketId}/notes/${noteId}`);
  },

  addNote: async (id: string, content: string, isInternal: boolean) => {
    const response = await api.post(`/api/tickets/${id}/notes`, { content, isInternal });
    return response.data;
  },
};

export const usersApi = {
  getAll: async (params?: Record<string, string>) => {
    const response = await api.get('/api/users', { params });
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/api/users', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.patch(`/api/users/${id}`, data);
    return response.data;
  },
  archive: async (id: string) => {
    const response = await api.delete(`/api/users/${id}`);
    return response.data;
  },
  setAvatar: async (id: string, avatar: string | null) => {
    await api.put(`/api/users/${id}/avatar`, { avatar });
  },
  // Il codice arriva una sola volta: va stampato subito
  newBadge: async (id: string): Promise<string> => (await api.post(`/api/users/${id}/badge`, {})).data.code,
  revokeBadge: async (id: string) => { await api.delete(`/api/users/${id}/badge`); },
  purge: async (id: string) => {
    await api.delete(`/api/users/${id}/permanent`);
  },
  restore: async (id: string) => {
    const response = await api.post(`/api/users/${id}/restore`, {});
    return response.data;
  },
};

// Le impostazioni (logo compreso) sono lette da più componenti: si tengono in memoria per un minuto
let settingsCache: { at: number; value: Promise<any> } | null = null;

export const settingsApi = {
  get: () => {
    if (!settingsCache || Date.now() - settingsCache.at > 60_000) {
      const value = api.get('/api/settings').then((r) => { setIdleSeconds(r.data.idleSeconds); return r.data; });
      value.catch(() => { settingsCache = null; });
      settingsCache = { at: Date.now(), value };
    }
    return settingsCache.value;
  },
  update: async (data: any) => {
    const r = await api.patch('/api/settings', data);
    setIdleSeconds(r.data.idleSeconds);
    settingsCache = { at: Date.now(), value: Promise.resolve(r.data) };
    return r.data;
  },
};

export default api;
