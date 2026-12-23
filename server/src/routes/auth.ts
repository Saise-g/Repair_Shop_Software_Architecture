import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { generateToken, AuthRequest, authMiddleware } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();

// Login con username e password
router.post('/login', async (req: AuthRequest, res: Response) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username e password sono obbligatori' });
    }

    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user || !user.active) {
      return res.status(401).json({ error: 'Credenziali non valide' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Credenziali non valide' });
    }

    const token = generateToken(user.id, user.role);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        surname: user.surname,
        role: user.role,
        barcode: user.barcode,
      },
    });
  } catch (error) {
    console.error('Errore login:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Login con barcode
router.post('/login/barcode', async (req: AuthRequest, res: Response) => {
  try {
    const { barcode } = req.body;

    if (!barcode) {
      return res.status(400).json({ error: 'Barcode obbligatorio' });
    }

    const user = await prisma.user.findUnique({
      where: { barcode },
    });

    if (!user || !user.active) {
      return res.status(401).json({ error: 'Barcode non valido' });
    }

    const token = generateToken(user.id, user.role);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        surname: user.surname,
        role: user.role,
        barcode: user.barcode,
      },
    });
  } catch (error) {
    console.error('Errore login barcode:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Verifica sessione (opzionale)
router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        username: true,
        name: true,
        surname: true,
        role: true,
        barcode: true,
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'Utente non trovato' });
    }

    res.json(user);
  } catch (error) {
    console.error('Errore verifica sessione:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

export default router;
