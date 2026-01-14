// ClaimChain Backend - Correction Service
// ========================================
//
// Business logic for correction operations.

import { v4 as uuidv4 } from 'uuid';
import { appendEvent } from '../events/event-store.js';
import { runProjection } from '../projections/claim-projection.js';
import { prisma } from '../config/database.js';
import type {
  AddCorrectionInput,
  LinkCorrectionInput,
  CorrectionAddedPayload,
  CorrectionLinkedPayload,
} from '../types/index.js';

/**
 * Adds a new correction to the system.
 * Note: This creates the correction entity but doesn't link it to a claim yet.
 *
 * @param input - The correction data
 * @param actorId - The admin ID creating this correction
 * @returns The correction ID
 */
export async function addCorrection(
  input: AddCorrectionInput,
  actorId: string
): Promise<string> {
  const correctionId = uuidv4();

  const payload: CorrectionAddedPayload = {
    correctionId,
    correctionText: input.correctionText,
    correctionUrl: input.correctionUrl,
    correctionType: input.correctionType,
    publishedAt: input.publishedAt,
  };

  await appendEvent(
    'correction',
    correctionId,
    'CorrectionAdded',
    payload,
    'admin',
    actorId
  );

  return correctionId;
}

/**
 * Links a correction to a claim.
 * This creates the association and updates metrics.
 *
 * @param input - The link data
 * @param actorId - The admin ID creating this link
 */
export async function linkCorrectionToClaim(
  input: LinkCorrectionInput,
  actorId: string
): Promise<void> {
  // Verify the claim exists
  const claim = await prisma.claimRead.findUnique({
    where: { claimId: input.claimId },
  });

  if (!claim) {
    throw new Error(`Claim not found: ${input.claimId}`);
  }

  // Verify the correction event exists
  const correctionEvent = await prisma.event.findFirst({
    where: {
      aggregateId: input.correctionId,
      eventType: 'CorrectionAdded',
    },
  });

  if (!correctionEvent) {
    throw new Error(`Correction not found: ${input.correctionId}`);
  }

  // Check if this correction is already linked to this claim
  const existingLink = await prisma.correctionRead.findFirst({
    where: {
      correctionId: input.correctionId,
      claimId: input.claimId,
    },
  });

  if (existingLink) {
    throw new Error(
      `Correction ${input.correctionId} is already linked to claim ${input.claimId}`
    );
  }

  const payload: CorrectionLinkedPayload = {
    claimId: input.claimId,
    correctionId: input.correctionId,
    visibility: input.visibility,
  };

  // Append event to the claim's aggregate
  await appendEvent(
    'claim',
    input.claimId,
    'CorrectionLinked',
    payload,
    'admin',
    actorId
  );

  // Run projection to update read models
  await runProjection();
}

/**
 * Gets all corrections for a claim.
 */
export async function getCorrectionsForClaim(
  claimId: string
): Promise<Array<{
  correctionId: string;
  correctionText: string;
  correctionUrl: string;
  correctionType: string;
  publishedAt: Date;
}>> {
  const corrections = await prisma.correctionRead.findMany({
    where: { claimId },
    orderBy: { publishedAt: 'asc' },
  });

  return corrections.map((c) => ({
    correctionId: c.correctionId,
    correctionText: c.correctionText,
    correctionUrl: c.correctionUrl,
    correctionType: c.correctionType,
    publishedAt: c.publishedAt,
  }));
}
