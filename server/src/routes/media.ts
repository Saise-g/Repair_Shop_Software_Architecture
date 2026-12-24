import { prisma } from '../prisma.js';
import { logAction } from '../log.js';
import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = Router();

// Upload media per un ticket
router.post('/upload/:ticketId', authMiddleware, upload.array('files', 10), async (req: AuthRequest, res: Response) => {
  try {
    const { ticketId } = req.params;
    const { noteId } = req.body;
    const files = req.files as Express.Multer.File[];

    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'Nessun file caricato' });
    }

    // Verifica che il ticket esista
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket non trovato' });
    }

    const mediaRecords = [];

    for (const file of files) {
      const isVideo = file.mimetype.startsWith('video/');
      
      const media = await prisma.ticketMedia.create({
        data: {
          ticketId,
          noteId: noteId || null,
          filename: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          type: isVideo ? 'VIDEO' : 'IMAGE',
          uploadedById: req.userId!,
        },
      });

      mediaRecords.push(media);
      await logAction(ticketId, req.userId!, `File caricato: ${file.originalname}`);
    }

    res.status(201).json(mediaRecords);
  } catch (error) {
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

    res.json(media);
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
    const filePath = path.join(process.cwd(), 'uploads', media.filename);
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

// Serve i file media (accesso pubblico ai file caricati)
router.get('/file/:filename', async (req: Request, res: Response) => {
  try {
    const { filename } = req.params;
    // basename impedisce di uscire dalla cartella uploads (es. "../")
    const filePath = path.join(process.cwd(), 'uploads', path.basename(filename));

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return res.status(404).json({ error: 'File non trovato' });
    }

    res.sendFile(filePath);
  } catch (error) {
    console.error('Errore serve file:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

export default router;
