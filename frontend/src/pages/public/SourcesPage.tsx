// ClaimChain Frontend - Sources Page
// ===================================
//
// Lists all sources with aggregate statistics.

import { useEffect, useState } from 'react';
import * as api from '../../utils/api';

interface SourceSummary {
  sourceName: string;
  totalClaims: number;
  correctedClaims: number;
}

export default function SourcesPage() {
  const [sources, setSources] = useState<SourceSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSources = async () => {
      try {
        const response = await api.getSources();
        setSources(response.sources);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch sources');
      } finally {
        setIsLoading(false);
      }
    };

    fetchSources();
  }, []);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900 mb-2">
        Sources
      </h1>
      <p className="text-neutral-600 mb-8">
        Media outlets and platforms with archived claims.
      </p>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {sources.length === 0 ? (
        <div className="text-center py-12 text-neutral-500">
          No sources archived yet.
        </div>
      ) : (
        <div className="grid gap-4">
          {sources.map((source) => {
            const correctionRate =
              source.totalClaims > 0
                ? Math.round((source.correctedClaims / source.totalClaims) * 100)
                : 0;

            return (
              <div key={source.sourceName} className="card">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-neutral-900">
                      {source.sourceName}
                    </h2>
                    <p className="text-sm text-neutral-500">
                      {source.totalClaims} claim{source.totalClaims !== 1 ? 's' : ''} archived
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-sm text-neutral-500">
                      Claims with corrections
                    </div>
                    <div className="text-lg font-semibold text-neutral-900">
                      {source.correctedClaims} ({correctionRate}%)
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
