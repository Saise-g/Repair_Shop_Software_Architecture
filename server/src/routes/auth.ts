import { prisma } from '../prisma.js';
import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { generateToken, AuthRequest, authMiddleware } from '../middleware/auth.js';

const router = Router();

function publicUser(user: any) {
  return {
    id: user.id, username: user.username, name: user.name, surname: user.surname,
    roles: user.roles, role: user.roles[0], barcode: user.barcode, avatar: user.avatar,
  };
}

router.post('/login', async (req: AuthRequest, res: Response) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username e password sono obbligatori' });
    const user = await prisma.user.findUnique({ where: { username: String(username).trim().toLowerCase() } });
    if (!user || !user.active) return res.status(401).json({ error: 'Credenziali non valide' });
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Credenziali non valide' });
    res.json({ token: generateToken(user.id, user.roles, req.get('X-Station') === 'NONE' ? '30d' : '8h'), user: publicUser(user) });
  } catch (e) { console.error('Errore login:', e); res.status(500).json({ error: 'Errore del server' }); }
});

router.post('/login/barcode', async (req: AuthRequest, res: Response) => {
  try {
    const { barcode } = req.body;
    if (!barcode) return res.status(400).json({ error: 'Barcode obbligatorio' });
    const user = await prisma.user.findUnique({ where: { barcode: String(barcode).trim().toUpperCase() } });
    if (!user || !user.active) return res.status(401).json({ error: 'Barcode non valido' });
    res.json({ token: generateToken(user.id, user.roles, req.get('X-Station') === 'NONE' ? '30d' : '8h'), user: publicUser(user) });
  } catch (e) { console.error('Errore login barcode:', e); res.status(500).json({ error: 'Errore del server' }); }
});

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, username: true, name: true, surname: true, roles: true, barcode: true, active: true, avatar: true },
    });
    if (!user || !user.active) return res.status(404).json({ error: 'Utente non trovato' });
    res.json(publicUser(user));
  } catch (e) { console.error('Errore verifica sessione:', e); res.status(500).json({ error: 'Errore del server' }); }
});

export default router;
