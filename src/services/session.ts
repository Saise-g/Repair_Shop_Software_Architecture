// Sui PC di postazione (laboratorio e front desk) la sessione scade dopo 30 secondi di inattività.
// Con "Nessuna postazione" (es. smartphone personale) l'accesso resta memorizzato.
export const IDLE_MS = 30_000;
const KEY = 'lastActivity';

export const isStationPc = () => ['LAB', 'FRONTDESK'].includes(localStorage.getItem('station') ?? '');
export const touch = () => localStorage.setItem(KEY, String(Date.now()));
export const remaining = () => IDLE_MS - (Date.now() - Number(localStorage.getItem(KEY) ?? 0));

export function endSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}
