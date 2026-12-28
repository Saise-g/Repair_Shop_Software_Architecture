import { prisma } from '../prisma.js';
import { Router, Response } from 'express';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';

const router = Router();

const customerSelect = {
  id: true, name: true, surname: true, phone: true, email: true, reviewQrDisabled: true,
  createdAt: true, updatedAt: true, createdById: true,
  _count: { select: { tickets: true } },
};

function serialize(c: any) { return { ...c, ticketCount: c._count?.tickets ?? 0 }; }

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const list = await prisma.customer.findMany({ select: customerSelect, orderBy: { createdAt: 'desc' }, take: 500 });
    res.json(list.map(serialize));
  } catch (e) { console.error('Errore lista clienti:', e); res.status(500).json({ error: 'Errore del server' }); }
});

router.get('/search', authMiddleware, async (req: AuthRequest, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) return res.json([]);
  try {
    const list = await prisma.customer.findMany({
      where: { OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { surname: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ] },
      select: customerSelect, orderBy: [{ surname: 'asc' }, { name: 'asc' }], take: 20,
    });
    res.json(list.map(serialize));
  } catch (e) { console.error('Errore ricerca clienti:', e); res.status(500).json({ error: 'Errore del server' }); }
});

router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: {
        tickets: {
          include: {
            category: { select: { name: true } },
            createdBy: { select: { name: true, surname: true } },
            assignedTo: { select: { name: true, surname: true } },
            _count: { select: { notes: true, media: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
      },
    });
    if (!customer) return res.status(404).json({ error: 'Cliente non trovato' });
    res.json(customer);
  } catch (e) { console.error('Errore dettaglio cliente:', e); res.status(500).json({ error: 'Errore del server' }); }
});

const createSchema = z.object({
  name: z.string().trim().min(1).max(60),
  surname: z.string().trim().min(1).max(60),
  phone: z.string().trim().min(4).max(30),
  email: z.string().trim().email().optional().or(z.literal('')).or(z.null()),
  reviewQrDisabled: z.boolean().optional(),
});

router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dati non validi' });
  try {
    const created = await prisma.customer.create({ data: { ...parsed.data, email: parsed.data.email || null, createdById: req.userId }, select: customerSelect });
    res.status(201).json(serialize(created));
  } catch (e) { console.error('Errore creazione cliente:', e); res.status(500).json({ error: 'Creazione non riuscita' }); }
});

router.patch('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  const parsed = createSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dati non validi' });
  try {
    const existing = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Cliente non trovato' });
    const data: any = { ...parsed.data };
    if ('email' in data && !data.email) data.email = null;
    const updated = await prisma.customer.update({ where: { id: req.params.id }, data, select: customerSelect });
    res.json(serialize(updated));
  } catch (e) { console.error('Errore aggiornamento cliente:', e); res.status(500).json({ error: 'Aggiornamento non riuscito' }); }
});

// Elimina cliente: l'admin sempre (ticket compresi), chi lo ha creato solo se non ha ticket
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: { tickets: { select: { media: { select: { filename: true } } } } },
    });
    if (!customer) return res.status(404).json({ error: 'Cliente non trovato' });
    const isAdmin = req.userRoles?.includes('ADMIN') ?? false;
    if (!isAdmin && customer.createdById !== req.userId) {
      return res.status(403).json({ error: "Solo chi ha creato il cliente o un admin può eliminarlo" });
    }
    if (!isAdmin && customer.tickets.length > 0) {
      return res.status(403).json({ error: 'Il cliente ha dei ticket: può eliminarlo solo un admin' });
    }
    await prisma.$transaction([
      prisma.ticket.deleteMany({ where: { customerId: customer.id } }),
      prisma.customer.delete({ where: { id: customer.id } }),
    ]);
    // Rimuove gli allegati dal disco
    for (const media of customer.tickets.flatMap((t) => t.media)) {
      fs.rmSync(path.join(process.cwd(), 'uploads', media.filename), { force: true });
    }
    res.json({ message: 'Cliente eliminato' });
  } catch (e) { console.error('Errore eliminazione cliente:', e); res.status(500).json({ error: 'Eliminazione non riuscita' }); }
});

export default router;
