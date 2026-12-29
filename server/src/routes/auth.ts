import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import type { User } from '@prisma/client';
import { prisma } from '../prisma.js';
import { generateToken, AuthRequest, authMiddleware, requireAdmin } from '../middleware/auth.js';
import { hashBadge, isBlocked, registerFailure, clearFailures } from '../security.js';

const router = Router();
const TOO_MANY = 'Troppi tentativi: riprova tra 5 minuti';

function publicUser(user: Pick<User, 'id' | 'username' | 'name' | 'surname' | 'roles' | 'avatar'>) {
  const { id, username, name, surname, roles, avatar } = user;
  return { id, username, name, surname, roles, role: roles[0], avatar };
}

function session(req: AuthRequest, user: User) {
  const expiresIn = req.get('X-Station') === 'NONE' ? '30d' : '8h';
  return { token: generateToken(user, expiresIn), user: publicUser(user) };
}

router.post('/login', async (req: AuthRequest, res: Response) => {
  try {
    const username = String(req.body?.username ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!username || !password) return res.status(400).json({ error: 'Username e password sono obbligatori' });
    const keys = [`ip:${req.ip}`, `user:${username}`];
    if (isBlocked(...keys)) return res.status(429).json({ error: TOO_MANY });
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user?.active || !(await bcrypt.compare(password, user.passwordHash))) {
      registerFailure(...keys);
      return res.status(401).json({ error: 'Credenziali non valide' });
    }
    clearFailures(...keys);
    res.json(session(req, user));
  } catch (e) { console.error('Errore login:', e); res.status(500).json({ error: 'Errore del server' }); }
});

router.post('/login/barcode', async (req: AuthRequest, res: Response) => {
  try {
    const barcode = String(req.body?.barcode ?? '').trim();
    if (!barcode) return res.status(400).json({ error: 'Barcode obbligatorio' });
    const key = `ip:${req.ip}`;
    if (isBlocked(key)) return res.status(429).json({ error: TOO_MANY });
    const user = await prisma.user.findUnique({ where: { badgeHash: hashBadge(barcode) } });
    if (!user?.active) {
      registerFailure(key);
      return res.status(401).json({ error: 'Barcode non valido' });
    }
    res.json(session(req, user));
  } catch (e) { console.error('Errore login barcode:', e); res.status(500).json({ error: 'Errore del server' }); }
});

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });
    res.json(publicUser(user));
  } catch (e) { console.error('Errore verifica sessione:', e); res.status(500).json({ error: 'Errore del server' }); }
});

// Account che usano ancora una delle password di prova pubblicate nel README
const DEFAULT_PASSWORDS = ['admin123', 'reception123', 'tech123', 'capo123'];
router.get('/weak-accounts', authMiddleware, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      where: { active: true, username: { in: ['admin', 'receptionist', 'technician', 'capotecnico'] } },
    });
    const weak: string[] = [];
    for (const u of users) {
      for (const p of DEFAULT_PASSWORDS) {
        if (await bcrypt.compare(p, u.passwordHash)) { weak.push(u.username); break; }
      }
    }
    res.json(weak);
  } catch (e) { console.error('Errore controllo password:', e); res.status(500).json({ error: 'Errore del server' }); }
});

export default router;
