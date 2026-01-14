// ClaimChain Backend - Auth Middleware
// =====================================
//
// Protects admin routes with JWT authentication.
// Records actor information for audit trail.

import { Request, Response, NextFunction } from 'express';
import { verifyToken, getAdminById } from '../services/auth-service.js';
import type { AuthenticatedRequest } from '../types/index.js';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedRequest['admin'];
    }
  }
}

/**
 * Middleware that requires a valid admin JWT token.
 * Attaches admin info to request for use in route handlers.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or invalid Authorization header',
    });
    return;
  }

  const token = authHeader.substring(7); // Remove 'Bearer ' prefix

  const payload = verifyToken(token);

  if (!payload) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired token',
    });
    return;
  }

  // Verify admin still exists and is active
  const admin = await getAdminById(payload.adminId);

  if (!admin) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Admin account not found or deactivated',
    });
    return;
  }

  // Attach admin info to request
  req.admin = admin;

  next();
}

/**
 * Optional auth middleware - doesn't fail if no token provided.
 * Useful for routes that behave differently for authenticated users.
 */
export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const payload = verifyToken(token);

    if (payload) {
      const admin = await getAdminById(payload.adminId);
      if (admin) {
        req.admin = admin;
      }
    }
  }

  next();
}
