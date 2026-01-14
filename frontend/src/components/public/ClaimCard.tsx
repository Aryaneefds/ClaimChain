// ClaimChain Frontend - Claim Card Component
// ===========================================
//
// Displays a claim summary with correction badge if applicable.
// Uses NEUTRAL language only.

import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import type { Claim } from '../../types';

interface ClaimCardProps {
  claim: Claim;
}

export default function ClaimCard({ claim }: ClaimCardProps) {
  const hasCorrections = claim.corrections.length > 0;

  return (
    <article className="card hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          {/* Speaker and Source */}
          <div className="flex items-center gap-2 text-sm text-neutral-500 mb-2">
            <span className="font-medium text-neutral-700">{claim.speaker}</span>
            <span>via</span>
            <a
              href={claim.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary-600 hover:underline"
            >
              {claim.sourceName}
            </a>
          </div>

          {/* Claim Text */}
          <Link to={`/claims/${claim.claimId}`}>
            <blockquote className="text-neutral-900 mb-3 line-clamp-3 hover:text-primary-700">
              "{claim.exactText}"
            </blockquote>
          </Link>

          {/* Metadata */}
          <div className="flex items-center gap-4 text-sm text-neutral-500">
            <time dateTime={claim.publishedAt}>
              {format(new Date(claim.publishedAt), 'MMM d, yyyy HH:mm')} UTC
            </time>
            <span className="px-2 py-0.5 bg-neutral-100 rounded text-xs">
              {claim.claimType}
            </span>
            {claim.topicTags.slice(0, 3).map((tag) => (
              <span key={tag} className="text-xs text-neutral-400">
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Correction Badge */}
        {hasCorrections && (
          <div className="flex flex-col items-end gap-1">
            <span className="correction-badge">
              {claim.corrections.length} correction
              {claim.corrections.length > 1 ? 's' : ''}
            </span>
            {claim.metrics?.timeToCorrectionHours !== null && (
              <span className="text-xs text-neutral-500">
                {claim.metrics.timeToCorrectionHours}h to first correction
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
