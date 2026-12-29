import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { prisma } from '../src/prisma.js';

async function main() {
  // L'amministratore si crea solo su un database senza account, con una password casuale
  if ((await prisma.user.count()) === 0) {
    const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
    await prisma.user.create({
      data: { username: 'admin', name: 'Admin', surname: 'Sistema', roles: [UserRole.ADMIN], passwordHash: await bcrypt.hash(password, 12) },
    });
    console.log(`\nAccount creato. Username: admin   Password: ${password}`);
    console.log('Annotala adesso: non verrà mostrata di nuovo.\n');
  } else {
    console.log('Account già presenti: nessun utente creato.');
  }

  await prisma.shopSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  for (const name of ['PC Desktop', 'PC Portatile', 'Smartphone', 'Tablet', 'Console', 'Altro']) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }
  console.log('Impostazioni e categorie pronte.');
}

main()
  .catch((e) => { console.error('Errore durante il seed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
