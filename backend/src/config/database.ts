// ClaimChain Backend - Database Client
// =====================================
//
// Singleton Prisma client instance.
// Used throughout the application for database access.

import { PrismaClient } from '@prisma/client';
import { serverConfig } from '../config/index.js';

// Create a singleton instance of Prisma Client
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: serverConfig.isDevelopment
      ? ['query', 'info', 'warn', 'error']
      : ['error'],
  });

if (!serverConfig.isProduction) {
  globalForPrisma.prisma = prisma;
}

// Graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});
