// ClaimChain Frontend - Claim Detail Page
// ========================================
//
// Public page showing full claim details with timeline and corrections.
// NEUTRAL language only - no truth judgments.

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useClaimsStore } from '../../stores/claimsStore';
import Timeline from '../../components/public/Timeline';
import DiffViewer from '../../components/public/DiffViewer';
import ArchiveViewer from '../../components/public/ArchiveViewer';

export default function ClaimDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { currentClaim, currentTimeline, isLoading, error, fetchClaim, fetchTimeline, clearCurrent } =
    useClaimsStore();
  const [showDiff, setShowDiff] = useState(false);
  const [selectedCorrectionIndex, setSelectedCorrectionIndex] = useState(0);

  useEffect(() => {
    if (id) {
      fetchClaim(id);
      fetchTimeline(id);
    }

    return () => clearCurrent();
  }, [id, fetchClaim, fetchTimeline, clearCurrent]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
        </div>
        <Link to="/" className="text-primary-600 hover:underline mt-4 inline-block">
          Back to claims
        </Link>
      </div>
    );
  }

  if (!currentClaim) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-neutral-600">Claim not found.</p>
        <Link to="/" className="text-primary-600 hover:underline mt-4 inline-block">
          Back to claims
        </Link>
      </div>
    );
  }

  const hasCorrections = currentClaim.corrections.length > 0;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Breadcrumb */}
      <nav className="text-sm text-neutral-500 mb-6">
        <Link to="/" className="hover:text-primary-600">
          Claims
        </Link>
        <span className="mx-2">/</span>
        <span className="text-neutral-700">Claim Detail</span>
      </nav>

      {/* Main Claim Card */}
      <article className="card mb-8">
        {/* Correction Badge */}
        {hasCorrections && (
          <div className="mb-4">
            <span className="correction-badge">
              {currentClaim.corrections.length} correction
              {currentClaim.corrections.length > 1 ? 's' : ''} recorded
            </span>
          </div>
        )}

        {/* Claim Text */}
        <blockquote className="text-xl text-neutral-900 mb-4 leading-relaxed">
          "{currentClaim.exactText}"
        </blockquote>

        {/* Attribution */}
        <div className="border-t border-neutral-100 pt-4">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <dt className="text-neutral-500">Speaker</dt>
              <dd className="font-medium text-neutral-900">{currentClaim.speaker}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Source</dt>
              <dd>
                <a
                  href={currentClaim.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-600 hover:underline"
                >
                  {currentClaim.sourceName}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Published</dt>
              <dd className="font-medium text-neutral-900">
                {format(new Date(currentClaim.publishedAt), 'MMM d, yyyy HH:mm')} UTC
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Claim Type</dt>
              <dd className="font-medium text-neutral-900 capitalize">
                {currentClaim.claimType}
              </dd>
            </div>
          </dl>
        </div>

        {/* Topic Tags */}
        {currentClaim.topicTags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {currentClaim.topicTags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-1 bg-neutral-100 rounded text-xs text-neutral-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </article>

      {/* Corrections Section */}
      {hasCorrections && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-neutral-900 mb-4">
            Recorded Corrections
          </h2>

          <div className="space-y-4">
            {currentClaim.corrections.map((correction, index) => (
              <div key={correction.correctionId} className="card border-correction-badge/30">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-medium text-correction-badge uppercase">
                        {correction.correctionType.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-neutral-400">
                        {format(new Date(correction.publishedAt), 'MMM d, yyyy HH:mm')} UTC
                      </span>
                    </div>

                    <p className="text-neutral-900 mb-2">{correction.correctionText}</p>

                    <a
                      href={correction.correctionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary-600 hover:underline"
                    >
                      View original correction source
                    </a>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedCorrectionIndex(index);
                      setShowDiff(true);
                    }}
                    className="btn-secondary text-sm"
                  >
                    View Diff
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Diff View Modal/Section */}
      {showDiff && hasCorrections && (
        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-neutral-900">
              Comparison View
            </h2>
            <button
              onClick={() => setShowDiff(false)}
              className="text-neutral-500 hover:text-neutral-700"
            >
              Close
            </button>
          </div>

          <DiffViewer
            originalText={currentClaim.exactText}
            correctionText={currentClaim.corrections[selectedCorrectionIndex].correctionText}
          />
        </section>
      )}

      {/* Timeline Section */}
      {currentTimeline && currentTimeline.events.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-neutral-900 mb-4">
            Event Timeline
          </h2>
          <div className="card">
            <Timeline events={currentTimeline.events} />
          </div>
        </section>
      )}

      {/* Metrics Section */}
      {currentClaim.metrics && currentClaim.metrics.wasCorrected && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-neutral-900 mb-4">
            Correction Metrics
          </h2>
          <div className="card">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-neutral-500">Time to First Correction</dt>
                <dd className="text-2xl font-bold text-neutral-900">
                  {currentClaim.metrics.timeToCorrectionHours !== null
                    ? `${currentClaim.metrics.timeToCorrectionHours} hours`
                    : 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-neutral-500">Correction Visibility</dt>
                <dd className="text-2xl font-bold text-neutral-900 capitalize">
                  {currentClaim.metrics.correctionVisibility || 'N/A'}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      )}

      {/* Archived Source Section */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold text-neutral-900 mb-4">
          Archived Source
        </h2>
        <div className="card">
          <ArchiveViewer referenceId={currentClaim.claimId} referenceType="claim" />
        </div>
      </section>

      {/* Permanent Link */}
      <section className="card bg-neutral-50">
        <h3 className="text-sm font-medium text-neutral-500 mb-2">Permanent Link</h3>
        <code className="text-sm text-neutral-700 break-all">
          {window.location.href}
        </code>
        <p className="text-xs text-neutral-500 mt-2">
          This page will remain available. All data shown is immutable.
        </p>
      </section>
    </div>
  );
}
