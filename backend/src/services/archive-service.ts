// ClaimChain Backend - Archive Service
// =====================================
//
// Fetches and stores archived copies of source URLs.
// Critical for legal safety - preserves evidence even if sources disappear.
//
// IMMUTABILITY: Archives are write-once, read-many.

import { createHash } from 'crypto';
import { gzipSync, gunzipSync } from 'zlib';
import { prisma } from '../config/database.js';

// =============================================================================
// TYPES
// =============================================================================

export type ArchiveType = 'claim_source' | 'correction_source';

export type ArchiveStatus = 'success' | 'failed' | 'pending';

export interface ArchiveResult {
  archiveId: string;
  status: ArchiveStatus;
  contentHash: string | null;
  failureReason: string | null;
}

export interface ArchiveRecord {
  archiveId: string;
  sourceUrl: string;
  archiveType: ArchiveType;
  referenceId: string;
  archivedAt: Date;
  httpStatus: number;
  contentType: string | null;
  contentLength: number | null;
  rawHtml: string;  // Decompressed HTML
  contentHash: string;
  pageTitle: string | null;
  extractedText: string | null;
  status: ArchiveStatus;
  failureReason: string | null;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const ARCHIVE_CONFIG = {
  // Request timeout in milliseconds
  fetchTimeout: 30000,

  // Maximum HTML size to store (10MB)
  maxContentLength: 10 * 1024 * 1024,

  // User agent for fetching
  userAgent: 'ClaimChain Archiver/1.0 (+https://claimchain.example.com/about)',

  // Retry settings
  maxRetries: 3,
  retryDelayMs: 5000,
};

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

/**
 * Computes SHA-256 hash of content.
 */
function computeHash(content: Buffer | string): string {
  const buffer = typeof content === 'string' ? Buffer.from(content, 'utf-8') : content;
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Extracts the page title from HTML.
 */
function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? match[1].trim() : null;
}

/**
 * Extracts plain text from HTML (basic implementation).
 * For production, use a proper HTML parser like cheerio.
 */
function extractText(html: string): string {
  return html
    // Remove script and style tags with content
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    // Remove HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Decode common HTML entities
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim()
    // Limit length
    .substring(0, 50000);
}

/**
 * Fetches a URL and returns the HTML content.
 */
async function fetchUrl(url: string): Promise<{
  html: string;
  status: number;
  contentType: string | null;
  headers: Record<string, string>;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ARCHIVE_CONFIG.fetchTimeout);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': ARCHIVE_CONFIG.userAgent,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      signal: controller.signal,
      redirect: 'follow',
    });

    const html = await response.text();

    // Check content length
    if (html.length > ARCHIVE_CONFIG.maxContentLength) {
      throw new Error(`Content too large: ${html.length} bytes`);
    }

    // Extract headers
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key] = value;
    });

    return {
      html,
      status: response.status,
      contentType: response.headers.get('content-type'),
      headers,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Archives a source URL.
 *
 * @param sourceUrl - The URL to archive
 * @param archiveType - Whether this is for a claim or correction
 * @param referenceId - The claim or correction ID
 * @returns Archive result with ID and status
 */
export async function archiveSource(
  sourceUrl: string,
  archiveType: ArchiveType,
  referenceId: string
): Promise<ArchiveResult> {
  try {
    // Fetch the URL
    const { html, status, contentType, headers } = await fetchUrl(sourceUrl);

    // Compute hash of raw HTML
    const contentHash = computeHash(html);

    // Extract metadata
    const pageTitle = extractTitle(html);
    const extractedText = extractText(html);

    // Compress HTML for storage
    const compressedHtml = gzipSync(Buffer.from(html, 'utf-8'));

    // Store the archive
    const archive = await prisma.sourceArchive.create({
      data: {
        sourceUrl,
        archiveType,
        referenceId,
        httpStatus: status,
        contentType,
        contentLength: html.length,
        rawHtml: compressedHtml,
        contentHash,
        pageTitle,
        extractedText,
        status: 'success',
        responseHeaders: headers,
      },
    });

    return {
      archiveId: archive.archiveId,
      status: 'success',
      contentHash,
      failureReason: null,
    };
  } catch (error) {
    const failureReason = error instanceof Error ? error.message : 'Unknown error';

    // Store failed archive attempt
    const archive = await prisma.sourceArchive.create({
      data: {
        sourceUrl,
        archiveType,
        referenceId,
        httpStatus: 0,
        rawHtml: Buffer.from(''),
        contentHash: '',
        status: 'failed',
        failureReason,
      },
    });

    return {
      archiveId: archive.archiveId,
      status: 'failed',
      contentHash: null,
      failureReason,
    };
  }
}

/**
 * Queues a URL for async archiving.
 * Use this when you don't want to block on the archive operation.
 */
export async function queueArchive(
  sourceUrl: string,
  archiveType: ArchiveType,
  referenceId: string
): Promise<string> {
  const job = await prisma.archiveJob.create({
    data: {
      sourceUrl,
      archiveType,
      referenceId,
      status: 'pending',
      nextAttemptAt: new Date(),
    },
  });

  return job.jobId;
}

/**
 * Processes pending archive jobs.
 * Call this from a background worker or cron job.
 */
export async function processArchiveQueue(batchSize: number = 10): Promise<number> {
  const now = new Date();

  // Find pending jobs ready for processing
  const jobs = await prisma.archiveJob.findMany({
    where: {
      status: { in: ['pending', 'processing'] },
      nextAttemptAt: { lte: now },
      attempts: { lt: prisma.archiveJob.fields.maxAttempts },
    },
    orderBy: { createdAt: 'asc' },
    take: batchSize,
  });

  let processed = 0;

  for (const job of jobs) {
    // Mark as processing
    await prisma.archiveJob.update({
      where: { jobId: job.jobId },
      data: {
        status: 'processing',
        attempts: job.attempts + 1,
        lastAttemptAt: now,
      },
    });

    try {
      // Attempt archive
      const result = await archiveSource(
        job.sourceUrl,
        job.archiveType as ArchiveType,
        job.referenceId
      );

      // Update job status
      await prisma.archiveJob.update({
        where: { jobId: job.jobId },
        data: {
          status: result.status === 'success' ? 'completed' : 'failed',
          completedAt: new Date(),
          archiveId: result.archiveId,
          lastError: result.failureReason,
        },
      });

      processed++;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      // Calculate next retry time (exponential backoff)
      const backoffMs = ARCHIVE_CONFIG.retryDelayMs * Math.pow(2, job.attempts);
      const nextAttemptAt = new Date(Date.now() + backoffMs);

      await prisma.archiveJob.update({
        where: { jobId: job.jobId },
        data: {
          status: job.attempts + 1 >= job.maxAttempts ? 'failed' : 'pending',
          lastError: errorMessage,
          nextAttemptAt,
        },
      });
    }
  }

  return processed;
}

/**
 * Gets an archive by ID.
 */
export async function getArchive(archiveId: string): Promise<ArchiveRecord | null> {
  const archive = await prisma.sourceArchive.findUnique({
    where: { archiveId },
  });

  if (!archive) return null;

  // Decompress HTML
  let rawHtml = '';
  if (archive.rawHtml && archive.rawHtml.length > 0) {
    try {
      rawHtml = gunzipSync(archive.rawHtml).toString('utf-8');
    } catch {
      // If decompression fails, try as plain text (for failed archives)
      rawHtml = archive.rawHtml.toString('utf-8');
    }
  }

  return {
    archiveId: archive.archiveId,
    sourceUrl: archive.sourceUrl,
    archiveType: archive.archiveType as ArchiveType,
    referenceId: archive.referenceId,
    archivedAt: archive.archivedAt,
    httpStatus: archive.httpStatus,
    contentType: archive.contentType,
    contentLength: archive.contentLength,
    rawHtml,
    contentHash: archive.contentHash,
    pageTitle: archive.pageTitle,
    extractedText: archive.extractedText,
    status: archive.status as ArchiveStatus,
    failureReason: archive.failureReason,
  };
}

/**
 * Gets archives for a claim or correction.
 */
export async function getArchivesForReference(
  referenceId: string
): Promise<ArchiveRecord[]> {
  const archives = await prisma.sourceArchive.findMany({
    where: { referenceId },
    orderBy: { archivedAt: 'desc' },
  });

  return archives.map((archive) => {
    let rawHtml = '';
    if (archive.rawHtml && archive.rawHtml.length > 0) {
      try {
        rawHtml = gunzipSync(archive.rawHtml).toString('utf-8');
      } catch {
        rawHtml = archive.rawHtml.toString('utf-8');
      }
    }

    return {
      archiveId: archive.archiveId,
      sourceUrl: archive.sourceUrl,
      archiveType: archive.archiveType as ArchiveType,
      referenceId: archive.referenceId,
      archivedAt: archive.archivedAt,
      httpStatus: archive.httpStatus,
      contentType: archive.contentType,
      contentLength: archive.contentLength,
      rawHtml,
      contentHash: archive.contentHash,
      pageTitle: archive.pageTitle,
      extractedText: archive.extractedText,
      status: archive.status as ArchiveStatus,
      failureReason: archive.failureReason,
    };
  });
}

/**
 * Verifies archive integrity by comparing stored hash with computed hash.
 */
export async function verifyArchiveIntegrity(archiveId: string): Promise<{
  valid: boolean;
  storedHash: string;
  computedHash: string;
}> {
  const archive = await getArchive(archiveId);

  if (!archive || archive.status !== 'success') {
    throw new Error('Archive not found or failed');
  }

  const computedHash = computeHash(archive.rawHtml);

  return {
    valid: computedHash === archive.contentHash,
    storedHash: archive.contentHash,
    computedHash,
  };
}
