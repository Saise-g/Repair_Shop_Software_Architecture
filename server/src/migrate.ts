import { prisma } from './prisma.js';

// La consegna non è più uno stato: i vecchi ticket "Consegnato" diventano Completati con data di consegna
export async function migrateDelivered() {
  const count = await prisma.$executeRaw`
    UPDATE tickets t SET status = 'COMPLETED', "deliveredAt" = COALESCE(
      (SELECT max(c."changedAt") FROM ticket_status_changes c WHERE c."ticketId" = t.id AND c."newStatus" = 'DELIVERED'),
      t."updatedAt")
    WHERE t.status = 'DELIVERED'`;
  if (count) console.log(`Convertiti ${count} ticket consegnati`);
}
