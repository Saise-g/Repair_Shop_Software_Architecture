import cron from 'node-cron';
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

// Esegui ogni giorno alle 3:00 di notte
const cleanupJob = cron.schedule('0 3 * * *', async () => {
  console.log('🧹 Avvio pulizia automatica ticket vecchi...');

  try {
    const twoYearsAgo = new Date();
    twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);

    // Trova i media dei ticket che stanno per essere eliminati
    const oldTickets = await prisma.ticket.findMany({
      where: {
        createdAt: {
          lt: twoYearsAgo,
        },
      },
      include: {
        media: true,
      },
    });

    console.log(`📋 Trovati ${oldTickets.length} ticket da eliminare`);

    // Elimina i file fisici
    for (const ticket of oldTickets) {
      for (const media of ticket.media) {
        const filePath = path.join(process.cwd(), 'uploads', media.filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log(`🗑️  Eliminato file: ${media.filename}`);
        }
      }
    }

    // Elimina i ticket dal database (cascade eliminerà note, media, status changes)
    const deleted = await prisma.ticket.deleteMany({
      where: {
        createdAt: {
          lt: twoYearsAgo,
        },
      },
    });

    console.log(`✅ Eliminati ${deleted.count} ticket vecchi`);
  } catch (error) {
    console.error('❌ Errore durante la pulizia automatica:', error);
  }
});

export function startCleanupJob() {
  console.log('⏰ Job pulizia automatica schedulato (ogni giorno alle 3:00)');
  cleanupJob.start();
}

export function stopCleanupJob() {
  cleanupJob.stop();
}
