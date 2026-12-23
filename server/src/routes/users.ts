import { Router, Response } from 'express';
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();

// Lista tutti gli utenti
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      where: { active: true },
      select: {
        id: true,
        username: true,
        name: true,
        surname: true,
        role: true,
        barcode: true,
        createdAt: true,
      },
      orderBy: { name: 'asc' },
    });
    res.json(users);
  } catch (error) {
    console.error('Errore lista utenti:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Crea nuovo utente (solo admin)
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    // Verifica permessi admin
    if (req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Solo gli amministratori possono creare utenti' });
    }

    const { username, password, name, surname, role, barcode } = req.body;

    if (!username || !password || !name || !surname || !role) {
      return res.status(400).json({ error: 'Tutti i campi sono obbligatori' });
    }

    const validRoles: UserRole[] = ['ADMIN', 'RECEPTIONIST', 'TECHNICIAN'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ error: 'Ruolo non valido' });
    }

    // Verifica username univoco
    const existingUser = await prisma.user.findUnique({
      where: { username },
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Username già esistente' });
    }

    // Verifica barcode univoco (se fornito)
    if (barcode) {
      const existingBarcode = await prisma.user.findUnique({
        where: { barcode },
      });

      if (existingBarcode) {
        return res.status(400).json({ error: 'Barcode già in uso' });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        username,
        passwordHash,
        name,
        surname,
        role,
        barcode: barcode || null,
      },
      select: {
        id: true,
        username: true,
        name: true,
        surname: true,
        role: true,
        barcode: true,
      },
    });

    res.status(201).json(user);
  } catch (error) {
    console.error('Errore creazione utente:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Disattiva utente
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    if (req.userRole !== 'ADMIN') {
      return res.status(403).json({ error: 'Solo gli amministratori possono disattivare utenti' });
    }

    await prisma.user.update({
      where: { id: req.params.id },
      data: { active: false },
    });

    res.json({ message: 'Utente disattivato' });
  } catch (error) {
    console.error('Errore disattivazione utente:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

export default router;
