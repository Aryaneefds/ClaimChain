// ClaimChain Backend - Archive Routes
// ====================================
//
// Endpoints for viewing archived source pages.

import { Router, Request, Response } from 'express';
import { getArchive, getArchivesForReference, verifyArchiveIntegrity } from '../services/archive-service.js';

const router = Router();

/**
 * GET /archives/:id
 * Gets a specific archive by ID.
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      res.status(400).json({ error: 'Invalid archive ID format' });
      return;
    }

    const archive = await getArchive(id);

    if (!archive) {
      res.status(404).json({ error: 'Archive not found' });
      return;
    }

    // Return metadata without raw HTML (use /archives/:id/html for content)
    res.json({
      archiveId: archive.archiveId,
      sourceUrl: archive.sourceUrl,
      archiveType: archive.archiveType,
      referenceId: archive.referenceId,
      archivedAt: archive.archivedAt,
      httpStatus: archive.httpStatus,
      contentType: archive.contentType,
      contentLength: archive.contentLength,
      contentHash: archive.contentHash,
      pageTitle: archive.pageTitle,
      status: archive.status,
      failureReason: archive.failureReason,
    });
  } catch (error) {
    console.error('Error getting archive:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /archives/:id/html
 * Gets the raw HTML content of an archive.
 * Returns HTML with appropriate content type.
 */
router.get('/:id/html', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      res.status(400).json({ error: 'Invalid archive ID format' });
      return;
    }

    const archive = await getArchive(id);

    if (!archive) {
      res.status(404).json({ error: 'Archive not found' });
      return;
    }

    if (archive.status !== 'success') {
      res.status(404).json({
        error: 'Archive failed',
        reason: archive.failureReason,
      });
      return;
    }

    // Set headers for archived content
    res.setHeader('Content-Type', archive.contentType || 'text/html; charset=utf-8');
    res.setHeader('X-Archive-Id', archive.archiveId);
    res.setHeader('X-Archive-Date', archive.archivedAt.toISOString());
    res.setHeader('X-Content-Hash', archive.contentHash);
    res.setHeader('X-Original-Url', archive.sourceUrl);

    // Return raw HTML
    res.send(archive.rawHtml);
  } catch (error) {
    console.error('Error getting archive HTML:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /archives/:id/text
 * Gets the extracted plain text from an archive.
 */
router.get('/:id/text', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      res.status(400).json({ error: 'Invalid archive ID format' });
      return;
    }

    const archive = await getArchive(id);

    if (!archive) {
      res.status(404).json({ error: 'Archive not found' });
      return;
    }

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(archive.extractedText || '');
  } catch (error) {
    console.error('Error getting archive text:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /archives/:id/verify
 * Verifies the integrity of an archive by comparing hashes.
 */
router.get('/:id/verify', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      res.status(400).json({ error: 'Invalid archive ID format' });
      return;
    }

    const result = await verifyArchiveIntegrity(id);

    res.json({
      archiveId: id,
      integrityValid: result.valid,
      storedHash: result.storedHash,
      computedHash: result.computedHash,
      message: result.valid
        ? 'Archive integrity verified - content has not been modified'
        : 'INTEGRITY FAILURE - stored hash does not match computed hash',
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      res.status(404).json({ error: error.message });
      return;
    }
    console.error('Error verifying archive:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /archives/reference/:referenceId
 * Gets all archives for a claim or correction.
 */
router.get('/reference/:referenceId', async (req: Request, res: Response) => {
  try {
    const { referenceId } = req.params;

    if (!referenceId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      res.status(400).json({ error: 'Invalid reference ID format' });
      return;
    }

    const archives = await getArchivesForReference(referenceId);

    // Return metadata without raw HTML
    res.json({
      referenceId,
      archives: archives.map((a) => ({
        archiveId: a.archiveId,
        sourceUrl: a.sourceUrl,
        archiveType: a.archiveType,
        archivedAt: a.archivedAt,
        httpStatus: a.httpStatus,
        contentHash: a.contentHash,
        pageTitle: a.pageTitle,
        status: a.status,
        failureReason: a.failureReason,
      })),
    });
  } catch (error) {
    console.error('Error getting archives for reference:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
