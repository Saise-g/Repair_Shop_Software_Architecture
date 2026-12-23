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
      role: UserRole.ADMIN,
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
      role: UserRole.RECEPTIONIST,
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
      role: UserRole.TECHNICIAN,
      barcode: 'TECH001',
    },
  });
  console.log('✅ Technician user created:', technician.username);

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
