import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest, authMiddleware, requireAdmin } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();

// Lista tutte le categorie
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const categories = await prisma.category.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
    res.json(categories);
  } catch (error) {
    console.error('Errore lista categorie:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Crea nuova categoria
router.post('/', authMiddleware, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Nome categoria obbligatorio' });
    }

    const category = await prisma.category.create({
      data: { name },
    });

    res.status(201).json(category);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Categoria già esistente' });
    }
    console.error('Errore creazione categoria:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Disattiva categoria
router.delete('/:id', authMiddleware, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.category.update({
      where: { id: req.params.id },
      data: { active: false },
    });

    res.json({ message: 'Categoria disattivata' });
  } catch (error) {
    console.error('Errore disattivazione categoria:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

export default router;
