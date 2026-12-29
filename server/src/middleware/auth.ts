import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma.js';

import { SECRET } from '../config.js';

export interface AuthRequest extends Request {
  userId?: string;
  userRoles?: string[];
  userRole?: string;
}

// v = versione della sessione: se cambia, i token già emessi non valgono più
interface TokenPayload {
  userId: string;
  v: number;
  scope?: string;
}

// Controlla il token e che l'account sia ancora attivo (le sessioni lunghe vanno revocabili)
async function authenticate(req: AuthRequest, res: Response, next: NextFunction, allowEvents: boolean) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token non fornito' });
  }
  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], SECRET, { algorithms: ['HS256'] }) as TokenPayload;
    // Il token di postazione vale solo per le notifiche
    if (decoded.scope && !(allowEvents && decoded.scope === 'events')) throw new Error('scope');
    const user = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { active: true, roles: true, tokenVersion: true } });
    if (!user?.active || decoded.v !== user.tokenVersion) throw new Error('revoked');
    req.userId = decoded.userId;
    req.userRoles = decoded.scope ? [] : user.roles;
    req.userRole = req.userRoles[0];
    next();
  } catch {
    return res.status(401).json({ error: 'Token non valido o scaduto' });
  }
}

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => void authenticate(req, res, next, false);
export const eventsAuth = (req: AuthRequest, res: Response, next: NextFunction) => void authenticate(req, res, next, true);

type SessionUser = { id: string; tokenVersion: number };

export const stationToken = (user: SessionUser) =>
  jwt.sign({ userId: user.id, v: user.tokenVersion, scope: 'events' }, SECRET, { expiresIn: '30d' });

export const generateToken = (user: SessionUser, expiresIn: '8h' | '30d' = '8h') =>
  jwt.sign({ userId: user.id, v: user.tokenVersion }, SECRET, { expiresIn });

export function requireRoles(...allowed: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const roles = req.userRoles ?? [];
    if (!roles.some((r) => allowed.includes(r))) {
      return res.status(403).json({ error: 'Permessi insufficienti per questa operazione' });
    }
    next();
  };
}

export const requireAdmin = requireRoles('ADMIN');

