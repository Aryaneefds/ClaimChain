// ClaimChain Backend - Public Routes
// ===================================
//
// Read-only endpoints for public access.
// NO write operations allowed on public routes.

import { Router, Request, Response } from 'express';
import { getClaimById, getClaimTimeline, listClaims } from '../services/claim-service.js';
import { getSourceStats, listSources } from '../services/source-service.js';
import { paginationSchema, uuidParamSchema, sourceNameParamSchema } from '../middleware/validation.js';

const router = Router();

/**
 * GET /claims
 * Lists all claims with pagination.
 */
router.get('/claims', async (req: Request, res: Response) => {
  try {
    const query = paginationSchema.safeParse(req.query);

    if (!query.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: query.error.format(),
      });
      return;
    }

    const { page, pageSize } = query.data;
    const result = await listClaims(page, pageSize);

    res.json({
      claims: result.claims,
      pagination: {
        page,
        pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / pageSize),
      },
    });
  } catch (error) {
    console.error('Error listing claims:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /claims/:id
 * Gets a single claim by ID.
 */
router.get('/claims/:id', async (req: Request, res: Response) => {
  try {
    const params = uuidParamSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: params.error.format(),
      });
      return;
    }

    const claim = await getClaimById(params.data.id);

    if (!claim) {
      res.status(404).json({ error: 'Claim not found' });
      return;
    }

    res.json(claim);
  } catch (error) {
    console.error('Error getting claim:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /claims/:id/timeline
 * Gets the event timeline for a claim.
 * Shows all events in chronological order.
 */
router.get('/claims/:id/timeline', async (req: Request, res: Response) => {
  try {
    const params = uuidParamSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: params.error.format(),
      });
      return;
    }

    // First check if claim exists
    const claim = await getClaimById(params.data.id);

    if (!claim) {
      res.status(404).json({ error: 'Claim not found' });
      return;
    }

    const timeline = await getClaimTimeline(params.data.id);

    res.json({
      claimId: params.data.id,
      events: timeline,
    });
  } catch (error) {
    console.error('Error getting timeline:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /sources
 * Lists all sources with basic stats.
 */
router.get('/sources', async (req: Request, res: Response) => {
  try {
    const sources = await listSources();
    res.json({ sources });
  } catch (error) {
    console.error('Error listing sources:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /sources/:sourceName/stats
 * Gets detailed statistics for a source.
 */
router.get('/sources/:sourceName/stats', async (req: Request, res: Response) => {
  try {
    const params = sourceNameParamSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        error: 'Validation Error',
        details: params.error.format(),
      });
      return;
    }

    const stats = await getSourceStats(params.data.sourceName);

    if (!stats) {
      res.status(404).json({ error: 'Source not found' });
      return;
    }

    res.json(stats);
  } catch (error) {
    console.error('Error getting source stats:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
