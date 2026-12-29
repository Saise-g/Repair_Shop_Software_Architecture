// Sui PC di postazione (laboratorio e front desk) la sessione scade per inattività (tempo scelto nelle Impostazioni, predefinito 30 secondi).
// Con "Nessuna postazione" (es. smartphone personale) l'accesso resta memorizzato.
// Copia locale dell'impostazione del negozio, per averla subito anche al riavvio del browser
export const setIdleSeconds = (n: unknown) => { if (typeof n === 'number' && n >= 10) localStorage.setItem('idleSeconds', String(n)); };
export const idleMs = () => Number(localStorage.getItem('idleSeconds') || 30) * 1000;
const KEY = 'lastActivity';

export const isStationPc = () => ['LAB', 'FRONTDESK'].includes(localStorage.getItem('station') ?? '');
export const touch = () => localStorage.setItem(KEY, String(Date.now()));
export const remaining = () => idleMs() - (Date.now() - Number(localStorage.getItem(KEY) ?? 0));

export function endSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}
