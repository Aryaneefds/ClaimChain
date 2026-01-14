// ClaimChain Backend - Admin Routes
// ==================================
//
// Protected endpoints for admin operations.
// All writes go through event sourcing.
// All actions are recorded with actor information.

import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createClaimSchema,
  addCorrectionSchema,
  linkCorrectionSchema,
  paginationSchema,
} from '../middleware/validation.js';
import { createClaim } from '../services/claim-service.js';
import { addCorrection, linkCorrectionToClaim } from '../services/correction-service.js';
import { prisma } from '../config/database.js';

const router = Router();

// All admin routes require authentication
router.use(requireAuth);

/**
 * POST /admin/claims
 * Creates a new claim.
 *
 * This appends a ClaimCreated event to the event store.
 * The admin's identity is recorded as the actor.
 */
router.post('/claims', async (req: Request, res: Response) => {
  try {
    const input = createClaimSchema.safeParse(req.body);

    if (!input.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: input.error.format(),
      });
      return;
    }

    // req.admin is guaranteed by requireAuth middleware
    const adminId = req.admin!.adminId;

    const claimId = await createClaim(input.data, adminId);

    res.status(201).json({
      success: true,
      claimId,
      message: 'Claim created successfully',
    });
  } catch (error) {
    console.error('Error creating claim:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * POST /admin/corrections
 * Adds a new correction.
 *
 * This creates a correction entity that can be linked to claims.
 * The correction is not yet associated with any claim.
 */
router.post('/corrections', async (req: Request, res: Response) => {
  try {
    const input = addCorrectionSchema.safeParse(req.body);

    if (!input.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: input.error.format(),
      });
      return;
    }

    const adminId = req.admin!.adminId;

    const correctionId = await addCorrection(input.data, adminId);

    res.status(201).json({
      success: true,
      correctionId,
      message: 'Correction added successfully',
    });
  } catch (error) {
    console.error('Error adding correction:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * POST /admin/claims/:id/link-correction
 * Links a correction to a claim.
 *
 * This creates the association and updates metrics.
 */
router.post('/claims/:id/link-correction', async (req: Request, res: Response) => {
  try {
    const { id: claimId } = req.params;

    // Validate the claim ID format
    if (!claimId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'Invalid claim ID format',
      });
      return;
    }

    const input = linkCorrectionSchema.safeParse({
      ...req.body,
      claimId,
    });

    if (!input.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: input.error.format(),
      });
      return;
    }

    const adminId = req.admin!.adminId;

    await linkCorrectionToClaim(input.data, adminId);

    res.json({
      success: true,
      message: 'Correction linked to claim successfully',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
        return;
      }
      if (error.message.includes('already linked')) {
        res.status(409).json({ error: error.message });
        return;
      }
    }
    console.error('Error linking correction:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /admin/events
 * Gets events for an aggregate (audit trail viewer).
 *
 * Query params:
 * - aggregate_id: Filter by aggregate ID
 * - event_type: Filter by event type
 * - page, pageSize: Pagination
 */
router.get('/events', async (req: Request, res: Response) => {
  try {
    const pagination = paginationSchema.safeParse(req.query);

    if (!pagination.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: pagination.error.format(),
      });
      return;
    }

    const { page, pageSize } = pagination.data;
    const { aggregate_id, event_type } = req.query;

    // Build filter
    const where: {
      aggregateId?: string;
      eventType?: string;
    } = {};

    if (typeof aggregate_id === 'string') {
      where.aggregateId = aggregate_id;
    }

    if (typeof event_type === 'string') {
      where.eventType = event_type;
    }

    const skip = (page - 1) * pageSize;

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.event.count({ where }),
    ]);

    // Fetch admin names
    const adminIds = events
      .filter((e) => e.actorType === 'admin' && e.actorId)
      .map((e) => e.actorId as string);

    const admins = await prisma.admin.findMany({
      where: { adminId: { in: adminIds } },
      select: { adminId: true, displayName: true },
    });

    const adminMap = new Map(admins.map((a) => [a.adminId, a.displayName]));

    const enrichedEvents = events.map((e) => ({
      eventId: e.eventId,
      aggregateType: e.aggregateType,
      aggregateId: e.aggregateId,
      eventType: e.eventType,
      payload: e.payload,
      sequenceNumber: e.sequenceNumber,
      createdAt: e.createdAt,
      actorType: e.actorType,
      actorName: e.actorId ? adminMap.get(e.actorId) ?? null : null,
    }));

    res.json({
      events: enrichedEvents,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error('Error getting events:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
