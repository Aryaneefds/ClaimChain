// ClaimChain Frontend - Claim List Page
// ======================================
//
// Public page showing all archived claims.

import { useEffect } from 'react';
import { useClaimsStore } from '../../stores/claimsStore';
import ClaimCard from '../../components/public/ClaimCard';

export default function ClaimListPage() {
  const { claims, pagination, isLoading, error, fetchClaims } = useClaimsStore();

  useEffect(() => {
    fetchClaims();
  }, [fetchClaims]);

  const handlePageChange = (page: number) => {
    fetchClaims(page);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-neutral-900 mb-2">
          Media Claim Archive
        </h1>
        <p className="text-neutral-600">
          A public, immutable record of media claims and their corrections.
          We record what was said, when, and what later changed.
        </p>
      </div>

      {/* Disclaimer */}
      <div className="bg-primary-50 border border-primary-200 rounded-lg p-4 mb-8">
        <p className="text-sm text-primary-800">
          <strong>Note:</strong> This archive records claims and corrections without
          judging truth. All timestamps are UTC. Links point to original sources.
        </p>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
        </div>
      )}

      {/* Claims List */}
      {!isLoading && claims.length > 0 && (
        <div className="space-y-4">
          {claims.map((claim) => (
            <ClaimCard key={claim.claimId} claim={claim} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && claims.length === 0 && (
        <div className="text-center py-12 text-neutral-500">
          No claims archived yet.
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          <button
            onClick={() => handlePageChange(pagination.page - 1)}
            disabled={pagination.page <= 1}
            className="btn-secondary disabled:opacity-50"
          >
            Previous
          </button>
          <span className="px-4 py-2 text-neutral-600">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => handlePageChange(pagination.page + 1)}
            disabled={pagination.page >= pagination.totalPages}
            className="btn-secondary disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
