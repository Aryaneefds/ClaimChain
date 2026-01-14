// ClaimChain Backend - Auth Routes
// =================================
//
// Authentication endpoints for admin login.

import { Router, Request, Response } from 'express';
import { loginSchema } from '../middleware/validation.js';
import { authenticateAdmin, verifyToken } from '../services/auth-service.js';

const router = Router();

/**
 * POST /auth/login
 * Authenticates an admin and returns a JWT token.
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const input = loginSchema.safeParse(req.body);

    if (!input.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: input.error.format(),
      });
      return;
    }

    const result = await authenticateAdmin(input.data.email, input.data.password);

    if (!result) {
      // Use generic message to avoid revealing whether email exists
      res.status(401).json({
        error: 'Authentication Failed',
        message: 'Invalid email or password',
      });
      return;
    }

    res.json({
      success: true,
      admin: result.admin,
      token: result.token,
    });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /auth/verify
 * Verifies a JWT token is still valid.
 * Useful for frontend to check authentication status.
 */
router.get('/verify', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        valid: false,
        message: 'No token provided',
      });
      return;
    }

    const token = authHeader.substring(7);
    const payload = verifyToken(token);

    if (!payload) {
      res.status(401).json({
        valid: false,
        message: 'Invalid or expired token',
      });
      return;
    }

    res.json({
      valid: true,
      admin: {
        adminId: payload.adminId,
        email: payload.email,
        displayName: payload.displayName,
      },
    });
  } catch (error) {
    console.error('Error verifying token:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
