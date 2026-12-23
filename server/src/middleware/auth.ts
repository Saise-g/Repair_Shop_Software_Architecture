import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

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

function normalizeRoles(payload: TokenPayload): string[] {
  if (Array.isArray(payload.roles)) return payload.roles.filter(Boolean);
  if (typeof payload.role === 'string' && payload.role) return [payload.role];
  return [];
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token non fornito' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    const roles = normalizeRoles(decoded);
    req.userId = decoded.userId;
    req.userRoles = roles;
    req.userRole = roles[0];
    next();
  } catch {
    return res.status(401).json({ error: 'Token non valido o scaduto' });
  }
}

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

export function generateToken(userId: string, roles: string[] | string): string {
  const list = Array.isArray(roles) ? roles : [roles];
  return jwt.sign({ userId, roles: list }, JWT_SECRET, { expiresIn: '8h' });
}
