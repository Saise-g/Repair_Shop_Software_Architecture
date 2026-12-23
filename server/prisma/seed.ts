import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Crea utente admin di default
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      passwordHash: adminPassword,
      name: 'Admin',
      surname: 'Sistema',
      roles: [UserRole.ADMIN],
      barcode: 'ADMIN001',
    },
  });
  console.log('✅ Admin user created:', admin.username);

  // Crea utente receptionist di test
  const receptionistPassword = await bcrypt.hash('reception123', 10);
  const receptionist = await prisma.user.upsert({
    where: { username: 'receptionist' },
    update: {},
    create: {
      username: 'receptionist',
      passwordHash: receptionistPassword,
      name: 'Mario',
      surname: 'Rossi',
      roles: [UserRole.RECEPTIONIST],
      barcode: 'REC001',
    },
  });
  console.log('✅ Receptionist user created:', receptionist.username);

  // Crea utente technician di test
  const technicianPassword = await bcrypt.hash('tech123', 10);
  const technician = await prisma.user.upsert({
    where: { username: 'technician' },
    update: {},
    create: {
      username: 'technician',
      passwordHash: technicianPassword,
      name: 'Luigi',
      surname: 'Bianchi',
      roles: [UserRole.TECHNICIAN],
      barcode: 'TECH001',
    },
  });
  console.log('✅ Technician user created:', technician.username);

  // Account multi-ruolo di esempio (tecnico + admin)
  const capoPassword = await bcrypt.hash('capo123', 10);
  await prisma.user.upsert({
    where: { username: 'capotecnico' },
    update: {},
    create: {
      username: 'capotecnico',
      passwordHash: capoPassword,
      name: 'Giulia',
      surname: 'Ferrari',
      roles: [UserRole.TECHNICIAN, UserRole.ADMIN],
      barcode: 'CAPO001',
    },
  });
  console.log('Multi-role user: capotecnico');

  // Impostazioni negozio singleton
  await prisma.shopSettings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });
  console.log('Shop settings initialized');

  // Crea categorie di default
  const categories = ['PC Desktop', 'PC Portatile', 'Smartphone', 'Tablet', 'Console', 'Altro'];
  
  for (const categoryName of categories) {
    await prisma.category.upsert({
      where: { name: categoryName },
      update: {},
      create: {
        name: categoryName,
      },
    });
  }
  console.log('✅ Default categories created');

  console.log('\n📋 Credenziali di test:');
  console.log('   Admin:        admin / admin123');
  console.log('   Receptionist: receptionist / reception123');
  console.log('   Technician:   technician / tech123');
  console.log('\n🎉 Seed completato!');
}

main()
  .catch((e) => {
    console.error('❌ Errore durante il seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
