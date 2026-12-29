// Recupero accesso: npm run reset-password -- <username>
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/prisma.js';

const username = process.argv[2]?.toLowerCase();
const user = username ? await prisma.user.findUnique({ where: { username } }) : null;
if (!user || user.deletedAt) {
  console.error('Uso: npm run reset-password -- <username> (account esistente)');
  process.exitCode = 1;
} else {
  const password = crypto.randomBytes(9).toString('base64url');
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(password, 12), active: true, tokenVersion: { increment: 1 } },
  });
  console.log(`Nuova password per ${user.username}: ${password}`);
}
await prisma.$disconnect();
