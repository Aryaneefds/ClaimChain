// ClaimChain Backend - Auth Service
// ==================================
//
// Handles admin authentication.
// All admin actions are recorded in the event store.

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database.js';
import { authConfig } from '../config/index.js';
import type { AdminTokenPayload } from '../types/index.js';

const BCRYPT_ROUNDS = 12;

/**
 * Hashes a password using bcrypt.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Verifies a password against a hash.
 */
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generates a JWT token for an admin.
 */
export function generateToken(admin: {
  adminId: string;
  email: string;
  displayName: string;
}): string {
  const payload: Omit<AdminTokenPayload, 'iat' | 'exp'> = {
    adminId: admin.adminId,
    email: admin.email,
    displayName: admin.displayName,
  };

  return jwt.sign(payload, authConfig.jwtSecret, {
    expiresIn: authConfig.jwtExpiresIn,
  });
}

/**
 * Verifies a JWT token and returns the payload.
 */
export function verifyToken(token: string): AdminTokenPayload | null {
  try {
    return jwt.verify(token, authConfig.jwtSecret) as AdminTokenPayload;
  } catch {
    return null;
  }
}

/**
 * Authenticates an admin with email and password.
 */
export async function authenticateAdmin(
  email: string,
  password: string
): Promise<{ admin: { adminId: string; email: string; displayName: string }; token: string } | null> {
  const admin = await prisma.admin.findUnique({
    where: { email },
  });

  if (!admin || !admin.isActive) {
    return null;
  }

  const passwordValid = await verifyPassword(password, admin.passwordHash);

  if (!passwordValid) {
    return null;
  }

  // Update last login time
  await prisma.admin.update({
    where: { adminId: admin.adminId },
    data: { lastLoginAt: new Date() },
  });

  const token = generateToken({
    adminId: admin.adminId,
    email: admin.email,
    displayName: admin.displayName,
  });

  return {
    admin: {
      adminId: admin.adminId,
      email: admin.email,
      displayName: admin.displayName,
    },
    token,
  };
}

/**
 * Gets an admin by ID.
 */
export async function getAdminById(
  adminId: string
): Promise<{ adminId: string; email: string; displayName: string } | null> {
  const admin = await prisma.admin.findUnique({
    where: { adminId },
    select: { adminId: true, email: true, displayName: true, isActive: true },
  });

  if (!admin || !admin.isActive) {
    return null;
  }

  return {
    adminId: admin.adminId,
    email: admin.email,
    displayName: admin.displayName,
  };
}

/**
 * Creates a new admin (for seeding/setup).
 */
export async function createAdmin(
  email: string,
  password: string,
  displayName: string
): Promise<string> {
  const passwordHash = await hashPassword(password);

  const admin = await prisma.admin.create({
    data: {
      email,
      passwordHash,
      displayName,
      isActive: true,
    },
  });

  return admin.adminId;
}
