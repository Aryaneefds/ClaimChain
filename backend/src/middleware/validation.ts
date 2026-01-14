// ClaimChain Backend - Input Validation Schemas
// ==============================================
//
// Zod schemas for validating API inputs.
// Strict validation is critical for data integrity.

import { z } from 'zod';

// =============================================================================
// CLAIM VALIDATION
// =============================================================================

export const createClaimSchema = z.object({
  // Exact verbatim quote - no modifications allowed
  exactText: z
    .string()
    .min(1, 'Claim text is required')
    .max(10000, 'Claim text too long'),

  // Person who made the claim
  speaker: z
    .string()
    .min(1, 'Speaker is required')
    .max(255, 'Speaker name too long'),

  // Source media outlet or platform
  sourceName: z
    .string()
    .min(1, 'Source name is required')
    .max(255, 'Source name too long'),

  // URL to original claim (must be valid URL)
  sourceUrl: z
    .string()
    .url('Source URL must be a valid URL')
    .max(2000, 'Source URL too long'),

  // When the claim was published (ISO 8601 UTC)
  publishedAt: z
    .string()
    .datetime({ message: 'Published date must be ISO 8601 format' }),

  // Claim classification (no truth judgment)
  claimType: z.enum(['factual', 'prediction', 'opinion'], {
    errorMap: () => ({ message: 'Claim type must be factual, prediction, or opinion' }),
  }),

  // Topic tags for categorization
  topicTags: z
    .array(z.string().max(50))
    .max(10, 'Maximum 10 topic tags allowed')
    .default([]),
});

// =============================================================================
// CORRECTION VALIDATION
// =============================================================================

export const addCorrectionSchema = z.object({
  // The correction text
  correctionText: z
    .string()
    .min(1, 'Correction text is required')
    .max(10000, 'Correction text too long'),

  // URL to the correction
  correctionUrl: z
    .string()
    .url('Correction URL must be a valid URL')
    .max(2000, 'Correction URL too long'),

  // Type of correction (neutral labels)
  correctionType: z.enum(['retraction', 'clarification', 'update', 'silent_edit'], {
    errorMap: () => ({
      message: 'Correction type must be retraction, clarification, update, or silent_edit',
    }),
  }),

  // When the correction was published
  publishedAt: z
    .string()
    .datetime({ message: 'Published date must be ISO 8601 format' }),
});

export const linkCorrectionSchema = z.object({
  // The claim to link to
  claimId: z.string().uuid('Claim ID must be a valid UUID'),

  // The correction to link
  correctionId: z.string().uuid('Correction ID must be a valid UUID'),

  // Visibility of the correction
  visibility: z.enum(['high', 'medium', 'low'], {
    errorMap: () => ({ message: 'Visibility must be high, medium, or low' }),
  }),
});

// =============================================================================
// AUTH VALIDATION
// =============================================================================

export const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

// =============================================================================
// QUERY VALIDATION
// =============================================================================

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('ID must be a valid UUID'),
});

export const sourceNameParamSchema = z.object({
  sourceName: z.string().min(1).max(255),
});

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type CreateClaimInput = z.infer<typeof createClaimSchema>;
export type AddCorrectionInput = z.infer<typeof addCorrectionSchema>;
export type LinkCorrectionInput = z.infer<typeof linkCorrectionSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
