import { prisma } from './prisma.js';

// Registra chi ha fatto cosa su un ticket; il nome è copiato, così resta anche se l'account cambia
export async function logAction(ticketId: string, userId: string, action: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, surname: true, username: true } });
  await prisma.ticketLog.create({
    data: { ticketId, action, userLabel: user ? `${user.name} ${user.surname} (@${user.username})` : 'Account rimosso' },
  });
}
