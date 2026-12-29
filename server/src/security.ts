import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { SECRET } from './config.js';

// Badge: 18 cifre casuali (circa 60 bit). Solo cifre = barcode corto e nessun problema di layout tastiera.
export function newBadgeCode(): string {
  return Array.from({ length: 18 }, () => crypto.randomInt(10)).join('');
}

// Nel database finisce solo l'impronta: una copia del DB non permette di ricreare i badge
export const hashBadge = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

// Limita i tentativi di accesso falliti (in memoria: si azzera al riavvio)
const failures = new Map<string, { count: number; until: number }>();
const WINDOW_MS = 5 * 60_000;
const MAX_FAILURES = 10;

export function isBlocked(...keys: string[]): boolean {
  return keys.some((k) => {
    const f = failures.get(k);
    return !!f && f.until > Date.now() && f.count >= MAX_FAILURES;
  });
}

export function registerFailure(...keys: string[]) {
  const now = Date.now();
  if (failures.size > 10_000) failures.clear();
  for (const k of keys) {
    const f = failures.get(k);
    failures.set(k, f && f.until > now ? { count: f.count + 1, until: f.until } : { count: 1, until: now + WINDOW_MS });
  }
}

export const clearFailures = (...keys: string[]) => keys.forEach((k) => failures.delete(k));

// Link a tempo per foto e video: i tag <img> non possono inviare il token di accesso
const DAY = 86_400;
const sign = (name: string, exp: number) => crypto.createHmac('sha256', SECRET).update(`${name}|${exp}`).digest('base64url');

export function fileUrl(name: string): string {
  // Scadenza arrotondata al giorno: l'indirizzo resta uguale e il browser può usare la cache
  const exp = (Math.floor(Date.now() / 1000 / DAY) + 2) * DAY;
  return `/uploads/${encodeURIComponent(name)}?e=${exp}&s=${sign(name, exp)}`;
}

export function checkFileSignature(req: Request, res: Response, next: NextFunction) {
  let name = '';
  try { name = decodeURIComponent(req.path.slice(1)); } catch { /* percorso non valido */ }
  const exp = Number(req.query.e);
  const given = Buffer.from(String(req.query.s ?? ''));
  const expected = Buffer.from(sign(name, exp));
  if (!(exp > Date.now() / 1000) || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(403).json({ error: 'Link al file non valido o scaduto' });
  }
  next();
}
