import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma.js';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';

export interface AuthRequest extends Request {
  userId?: string;
  userRoles?: string[];
  userRole?: string;
}

interface TokenPayload {
  userId: string;
  roles?: string[];
  role?: string;
}

// Controlla il token e che l'account sia ancora attivo (le sessioni lunghe vanno revocabili)
async function authenticate(req: AuthRequest, res: Response, next: NextFunction, allowEvents: boolean) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token non fornito' });
  }
  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET) as TokenPayload & { scope?: string };
    // Il token di postazione vale solo per le notifiche
    if (decoded.scope && !(allowEvents && decoded.scope === 'events')) throw new Error('scope');
    const user = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { active: true, roles: true } });
    if (!user?.active) throw new Error('inactive');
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

export const stationToken = (userId: string) => jwt.sign({ userId, scope: 'events' }, JWT_SECRET, { expiresIn: '30d' });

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

export function generateToken(userId: string, roles: string[] | string, expiresIn: '8h' | '30d' = '8h'): string {
  const list = Array.isArray(roles) ? roles : [roles];
  return jwt.sign({ userId, roles: list }, JWT_SECRET, { expiresIn });
}
