import { prisma } from '../prisma.js';
import { logAction } from '../log.js';
import { Router, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { fileUrl } from '../security.js';
import { UPLOAD_DIR } from '../config.js';

const router = Router();

// Upload media per un ticket
router.post('/upload/:ticketId', authMiddleware, upload.array('files', 10), async (req: AuthRequest, res: Response) => {
  const files = (req.files ?? []) as Express.Multer.File[];
  // Se qualcosa va storto i file già scritti su disco non devono restare
  const discard = () => files.forEach((f) => fs.rmSync(f.path, { force: true }));
  try {
    const { ticketId } = req.params;
    if (!files.length) return res.status(400).json({ error: 'Nessun file caricato' });
    if (!(await prisma.ticket.findUnique({ where: { id: ticketId }, select: { id: true } }))) {
      discard();
      return res.status(404).json({ error: 'Ticket non trovato' });
    }

    for (const file of files) {
      await prisma.ticketMedia.create({
        data: {
          ticketId,
          filename: file.filename,
          originalName: file.originalname.slice(0, 200),
          mimeType: file.mimetype,
          size: file.size,
          type: file.mimetype.startsWith('video/') ? 'VIDEO' : 'IMAGE',
          uploadedById: req.userId!,
        },
      });
      await logAction(ticketId, req.userId!, `File caricato: ${file.originalname.slice(0, 200)}`);
    }

    res.status(201).json({ message: 'File caricati' });
  } catch (error) {
    discard();
    console.error('Errore upload media:', error);
    res.status(500).json({ error: 'Errore durante il caricamento dei file' });
  }
});

// Lista media di un ticket
router.get('/ticket/:ticketId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { ticketId } = req.params;

    const media = await prisma.ticketMedia.findMany({
      where: { ticketId },
      include: {
        uploadedBy: {
          select: { id: true, name: true, surname: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(media.map((m) => ({ ...m, url: fileUrl(m.filename) })));
  } catch (error) {
    console.error('Errore lista media:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Elimina media
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const media = await prisma.ticketMedia.findUnique({
      where: { id },
    });

    if (!media) {
      return res.status(404).json({ error: 'Media non trovato' });
    }

    if (media.uploadedById !== req.userId && !req.userRoles?.includes('ADMIN')) {
      return res.status(403).json({ error: "Solo chi ha caricato il file o un admin può eliminarlo" });
    }

    // Elimina il file fisico
    const filePath = path.join(UPLOAD_DIR, media.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Elimina il record dal database
    await prisma.ticketMedia.delete({
      where: { id },
    });

    await logAction(media.ticketId, req.userId!, `File eliminato: ${media.originalName}`);
    res.json({ message: 'Media eliminato' });
  } catch (error) {
    console.error('Errore eliminazione media:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

export default router;
