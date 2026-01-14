// ClaimChain Backend - Database Seed Script
// ==========================================
//
// Creates initial admin user for development.
// Run with: npm run db:seed

import { createAdmin } from '../services/auth-service.js';
import { prisma } from '../config/database.js';

async function seed() {
  console.log('Seeding database...');

  // Check if admin already exists
  const existingAdmin = await prisma.admin.findFirst();

  if (existingAdmin) {
    console.log('Admin user already exists. Skipping seed.');
    return;
  }

  // Create default admin user
  // IMPORTANT: Change these credentials in production!
  const adminId = await createAdmin(
    'admin@claimchain.local',
    'changeme123', // CHANGE THIS IN PRODUCTION
    'System Admin'
  );

  console.log(`Created admin user with ID: ${adminId}`);
  console.log('Email: admin@claimchain.local');
  console.log('Password: changeme123');
  console.log('\n⚠️  CHANGE THIS PASSWORD IN PRODUCTION!');
}

seed()
  .then(() => {
    console.log('Seed completed.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
