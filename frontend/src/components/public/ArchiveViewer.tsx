// ClaimChain Frontend - Archive Viewer Component
// ================================================
//
// Displays archived source pages with integrity verification.

import { useState, useEffect } from 'react';
import { format } from 'date-fns';

interface Archive {
  archiveId: string;
  sourceUrl: string;
  archiveType: string;
  archivedAt: string;
  httpStatus: number;
  contentHash: string;
  pageTitle: string | null;
  status: 'success' | 'failed' | 'pending';
  failureReason: string | null;
}

interface ArchiveViewerProps {
  referenceId: string;
  referenceType: 'claim' | 'correction';
}

export default function ArchiveViewer({ referenceId, referenceType }: ArchiveViewerProps) {
  const [archives, setArchives] = useState<Archive[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedArchive, setSelectedArchive] = useState<string | null>(null);
  const [verificationResult, setVerificationResult] = useState<{
    valid: boolean;
    storedHash: string;
    computedHash: string;
  } | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    const fetchArchives = async () => {
      try {
        const response = await fetch(`/api/archives/reference/${referenceId}`);
        if (!response.ok) {
          throw new Error('Failed to fetch archives');
        }
        const data = await response.json();
        setArchives(data.archives);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch archives');
      } finally {
        setIsLoading(false);
      }
    };

    fetchArchives();
  }, [referenceId]);

  const handleVerify = async (archiveId: string) => {
    setIsVerifying(true);
    setVerificationResult(null);

    try {
      const response = await fetch(`/api/archives/${archiveId}/verify`);
      if (!response.ok) {
        throw new Error('Verification failed');
      }
      const data = await response.json();
      setVerificationResult({
        valid: data.integrityValid,
        storedHash: data.storedHash,
        computedHash: data.computedHash,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleViewHtml = (archiveId: string) => {
    // Open archived HTML in new tab
    window.open(`/api/archives/${archiveId}/html`, '_blank');
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-sm text-red-600 py-2">
        {error}
      </div>
    );
  }

  if (archives.length === 0) {
    return (
      <div className="text-sm text-neutral-500 py-2">
        No archived source available yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h4 className="text-sm font-medium text-neutral-700">
        Archived Source{archives.length > 1 ? 's' : ''}
      </h4>

      {archives.map((archive) => (
        <div
          key={archive.archiveId}
          className={`border rounded-lg p-4 ${
            archive.status === 'success'
              ? 'border-neutral-200 bg-neutral-50'
              : 'border-red-200 bg-red-50'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              {/* Archive Title */}
              <div className="text-sm font-medium text-neutral-900 truncate">
                {archive.pageTitle || 'Archived Page'}
              </div>

              {/* URL */}
              <div className="text-xs text-neutral-500 truncate mt-1">
                {archive.sourceUrl}
              </div>

              {/* Metadata */}
              <div className="flex items-center gap-4 mt-2 text-xs text-neutral-500">
                <span>
                  Archived: {format(new Date(archive.archivedAt), 'MMM d, yyyy HH:mm')} UTC
                </span>
                <span>
                  Status: {archive.httpStatus}
                </span>
                {archive.status === 'failed' && (
                  <span className="text-red-600">
                    Failed: {archive.failureReason}
                  </span>
                )}
              </div>

              {/* Content Hash */}
              <div className="mt-2">
                <span className="text-xs text-neutral-500">SHA-256: </span>
                <code className="text-xs text-neutral-600 font-mono">
                  {archive.contentHash.substring(0, 16)}...
                </code>
              </div>
            </div>

            {/* Actions */}
            {archive.status === 'success' && (
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => handleViewHtml(archive.archiveId)}
                  className="text-xs px-3 py-1 bg-primary-100 text-primary-700 rounded hover:bg-primary-200 transition-colors"
                >
                  View HTML
                </button>
                <button
                  onClick={() => {
                    setSelectedArchive(archive.archiveId);
                    handleVerify(archive.archiveId);
                  }}
                  disabled={isVerifying}
                  className="text-xs px-3 py-1 bg-neutral-200 text-neutral-700 rounded hover:bg-neutral-300 transition-colors disabled:opacity-50"
                >
                  {isVerifying && selectedArchive === archive.archiveId
                    ? 'Verifying...'
                    : 'Verify Integrity'}
                </button>
              </div>
            )}
          </div>

          {/* Verification Result */}
          {selectedArchive === archive.archiveId && verificationResult && (
            <div
              className={`mt-4 p-3 rounded ${
                verificationResult.valid
                  ? 'bg-green-100 border border-green-200'
                  : 'bg-red-100 border border-red-200'
              }`}
            >
              <div className={`text-sm font-medium ${
                verificationResult.valid ? 'text-green-800' : 'text-red-800'
              }`}>
                {verificationResult.valid
                  ? 'Integrity Verified'
                  : 'INTEGRITY FAILURE'}
              </div>
              <div className="mt-2 text-xs font-mono">
                <div>Stored:   {verificationResult.storedHash}</div>
                <div>Computed: {verificationResult.computedHash}</div>
              </div>
              {verificationResult.valid && (
                <div className="mt-2 text-xs text-green-700">
                  The archived content has not been modified since capture.
                </div>
              )}
            </div>
          )}
        </div>
      ))}

      <div className="text-xs text-neutral-500">
        Archives are immutable snapshots captured when the claim was recorded.
        The SHA-256 hash proves the content has not been modified.
      </div>
    </div>
  );
}
