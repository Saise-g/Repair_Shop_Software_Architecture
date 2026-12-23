import { PrismaClient } from '@prisma/client';

// Un solo client condiviso: un solo pool di connessioni al database
export const prisma = new PrismaClient();
