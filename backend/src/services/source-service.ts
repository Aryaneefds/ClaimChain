// ClaimChain Backend - Source Stats Service
// ==========================================
//
// Aggregates statistics about sources (media outlets).

import { prisma } from '../config/database.js';
import type { SourceStats, CorrectionType } from '../types/index.js';

/**
 * Gets statistics for a specific source.
 */
export async function getSourceStats(sourceName: string): Promise<SourceStats | null> {
  // Get all claims from this source
  const claims = await prisma.claimRead.findMany({
    where: { sourceName },
    include: {
      corrections: true,
      metrics: true,
    },
  });

  if (claims.length === 0) {
    return null;
  }

  const totalClaims = claims.length;
  const correctedClaims = claims.filter((c) => c.metrics?.wasCorrected).length;

  // Calculate average time to correction
  const correctionTimes = claims
    .filter((c) => c.metrics?.timeToCorrectionHours !== null)
    .map((c) => c.metrics!.timeToCorrectionHours!);

  const averageTimeToCorrectionHours =
    correctionTimes.length > 0
      ? Math.round(
          correctionTimes.reduce((a, b) => a + b, 0) / correctionTimes.length
        )
      : null;

  // Count corrections by type
  const correctionsByType: Record<CorrectionType, number> = {
    retraction: 0,
    clarification: 0,
    update: 0,
    silent_edit: 0,
  };

  for (const claim of claims) {
    for (const correction of claim.corrections) {
      const type = correction.correctionType as CorrectionType;
      if (type in correctionsByType) {
        correctionsByType[type]++;
      }
    }
  }

  return {
    sourceName,
    totalClaims,
    correctedClaims,
    averageTimeToCorrectionHours,
    correctionsByType,
  };
}

/**
 * Lists all sources with their basic stats.
 */
export async function listSources(): Promise<
  Array<{
    sourceName: string;
    totalClaims: number;
    correctedClaims: number;
  }>
> {
  const sources = await prisma.claimRead.groupBy({
    by: ['sourceName'],
    _count: { claimId: true },
  });

  const results = await Promise.all(
    sources.map(async (source) => {
      const correctedCount = await prisma.claimMetrics.count({
        where: {
          wasCorrected: true,
          claim: { sourceName: source.sourceName },
        },
      });

      return {
        sourceName: source.sourceName,
        totalClaims: source._count.claimId,
        correctedClaims: correctedCount,
      };
    })
  );

  return results.sort((a, b) => b.totalClaims - a.totalClaims);
}
