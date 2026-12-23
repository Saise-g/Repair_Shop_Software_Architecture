import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();

// Lista tutti i clienti
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json(customers);
  } catch (error) {
    console.error('Errore lista clienti:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Cerca clienti
router.get('/search', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const query = req.query.q as string;
    
    if (!query) {
      return res.json([]);
    }

    const customers = await prisma.customer.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { surname: { contains: query, mode: 'insensitive' } },
          { phone: { contains: query } },
          { email: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    res.json(customers);
  } catch (error) {
    console.error('Errore ricerca clienti:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Singolo cliente
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: {
        tickets: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!customer) {
      return res.status(404).json({ error: 'Cliente non trovato' });
    }

    res.json(customer);
  } catch (error) {
    console.error('Errore dettaglio cliente:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Storico riparazioni di un cliente (tutti i ticket)
router.get('/:id/history', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: {
        tickets: {
          include: {
            category: true,
            createdBy: {
              select: { id: true, name: true, surname: true },
            },
            assignedTo: {
              select: { id: true, name: true, surname: true },
            },
            notes: {
              where: { isInternal: false },
              include: {
                author: {
                  select: { id: true, name: true, surname: true },
                },
              },
              orderBy: { createdAt: 'asc' },
            },
            media: {
              orderBy: { createdAt: 'desc' },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!customer) {
      return res.status(404).json({ error: 'Cliente non trovato' });
    }

    res.json(customer.tickets);
  } catch (error) {
    console.error('Errore storico cliente:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Crea nuovo cliente
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { name, surname, phone, email } = req.body;

    if (!name || !surname || !phone) {
      return res.status(400).json({ error: 'Nome, cognome e telefono sono obbligatori' });
    }

    const customer = await prisma.customer.create({
      data: {
        name,
        surname,
        phone,
        email: email || null,
      },
    });

    res.status(201).json(customer);
  } catch (error) {
    console.error('Errore creazione cliente:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Aggiorna cliente
router.put('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { name, surname, phone, email } = req.body;

    const customer = await prisma.customer.update({
      where: { id: req.params.id },
      data: {
        name,
        surname,
        phone,
        email,
      },
    });

    res.json(customer);
  } catch (error) {
    console.error('Errore aggiornamento cliente:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

export default router;
