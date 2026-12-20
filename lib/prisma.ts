import { PrismaClient } from '@prisma/client';
import { databaseUrl } from './databaseUrl.mts';

const globalForPrisma = global as typeof globalThis & { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    datasourceUrl: databaseUrl(process.env.NODE_ENV === 'production'),
    // لاگ همهٔ queryها فقط در حالت توسعه؛ در production فقط خطاها
    log: process.env.NODE_ENV === 'production' ? ['error'] : ['query', 'error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export default prisma; // اضافه کردن export default
