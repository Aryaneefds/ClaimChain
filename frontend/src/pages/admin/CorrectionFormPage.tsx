// ClaimChain Frontend - Correction Form Page
// ===========================================
//
// Form for adding corrections and linking them to claims.

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../../utils/api';
import type { Claim } from '../../types';

export default function CorrectionFormPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [step, setStep] = useState<'correction' | 'link'>('correction');
  const [correctionId, setCorrectionId] = useState<string | null>(null);

  const [correctionData, setCorrectionData] = useState({
    correctionText: '',
    correctionUrl: '',
    correctionType: 'clarification' as 'retraction' | 'clarification' | 'update' | 'silent_edit',
    publishedAt: '',
  });

  const [linkData, setLinkData] = useState({
    claimId: '',
    visibility: 'medium' as 'high' | 'medium' | 'low',
  });

  // Fetch claims for linking
  useEffect(() => {
    const fetchClaims = async () => {
      try {
        const response = await api.getClaims(1, 100);
        setClaims(response.claims);
      } catch (err) {
        console.error('Failed to fetch claims:', err);
      }
    };
    fetchClaims();
  }, []);

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const publishedAt = new Date(correctionData.publishedAt).toISOString();

      const result = await api.addCorrection({
        correctionText: correctionData.correctionText,
        correctionUrl: correctionData.correctionUrl,
        correctionType: correctionData.correctionType,
        publishedAt,
      });

      setCorrectionId(result.correctionId);
      setStep('link');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add correction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (!correctionId) {
        throw new Error('Correction ID not found');
      }

      await api.linkCorrection(linkData.claimId, correctionId, linkData.visibility);
      setSuccess('Correction linked to claim successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to link correction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCorrectionChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setCorrectionData((prev) => ({ ...prev, [name]: value }));
  };

  const handleLinkChange = (
    e: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setLinkData((prev) => ({ ...prev, [name]: value }));
  };

  if (success) {
    return (
      <div className="max-w-2xl">
        <div className="card bg-green-50 border-green-200">
          <h2 className="text-lg font-semibold text-green-900 mb-2">Success</h2>
          <p className="text-green-800 mb-4">{success}</p>
          <button
            onClick={() => navigate('/admin')}
            className="btn-primary"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-neutral-900 mb-2">
        Add Correction
      </h1>
      <p className="text-neutral-600 mb-6">
        {step === 'correction'
          ? 'Step 1: Record the correction details.'
          : 'Step 2: Link the correction to an existing claim.'}
      </p>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Step 1: Correction Details */}
      {step === 'correction' && (
        <form onSubmit={handleCorrectionSubmit} className="card space-y-6">
          <div>
            <label
              htmlFor="correctionText"
              className="block text-sm font-medium text-neutral-700 mb-1"
            >
              Correction Text *
            </label>
            <textarea
              id="correctionText"
              name="correctionText"
              value={correctionData.correctionText}
              onChange={handleCorrectionChange}
              required
              rows={4}
              className="input-field"
              placeholder="The text of the correction or retraction"
            />
          </div>

          <div>
            <label
              htmlFor="correctionUrl"
              className="block text-sm font-medium text-neutral-700 mb-1"
            >
              Correction URL *
            </label>
            <input
              id="correctionUrl"
              name="correctionUrl"
              type="url"
              value={correctionData.correctionUrl}
              onChange={handleCorrectionChange}
              required
              className="input-field"
              placeholder="https://example.com/correction"
            />
          </div>

          <div>
            <label
              htmlFor="correctionType"
              className="block text-sm font-medium text-neutral-700 mb-1"
            >
              Correction Type *
            </label>
            <select
              id="correctionType"
              name="correctionType"
              value={correctionData.correctionType}
              onChange={handleCorrectionChange}
              required
              className="input-field"
            >
              <option value="retraction">Retraction - Full withdrawal</option>
              <option value="clarification">Clarification - Additional context</option>
              <option value="update">Update - Modified with acknowledgment</option>
              <option value="silent_edit">Silent Edit - Modified without acknowledgment</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="publishedAt"
              className="block text-sm font-medium text-neutral-700 mb-1"
            >
              Correction Published Date (UTC) *
            </label>
            <input
              id="publishedAt"
              name="publishedAt"
              type="datetime-local"
              value={correctionData.publishedAt}
              onChange={handleCorrectionChange}
              required
              className="input-field"
            />
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
            >
              {isSubmitting ? 'Adding...' : 'Add Correction'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Step 2: Link to Claim */}
      {step === 'link' && (
        <form onSubmit={handleLinkSubmit} className="card space-y-6">
          <div className="bg-primary-50 border border-primary-200 rounded-lg p-4 mb-4">
            <p className="text-sm text-primary-800">
              Correction ID: <code className="font-mono">{correctionId}</code>
            </p>
          </div>

          <div>
            <label
              htmlFor="claimId"
              className="block text-sm font-medium text-neutral-700 mb-1"
            >
              Link to Claim *
            </label>
            <select
              id="claimId"
              name="claimId"
              value={linkData.claimId}
              onChange={handleLinkChange}
              required
              className="input-field"
            >
              <option value="">Select a claim...</option>
              {claims.map((claim) => (
                <option key={claim.claimId} value={claim.claimId}>
                  {claim.speaker}: "{claim.exactText.substring(0, 50)}..."
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="visibility"
              className="block text-sm font-medium text-neutral-700 mb-1"
            >
              Correction Visibility *
            </label>
            <select
              id="visibility"
              name="visibility"
              value={linkData.visibility}
              onChange={handleLinkChange}
              required
              className="input-field"
            >
              <option value="high">High - Prominently displayed</option>
              <option value="medium">Medium - Visible but not prominent</option>
              <option value="low">Low - Buried or difficult to find</option>
            </select>
            <p className="text-xs text-neutral-500 mt-1">
              How visible is this correction relative to the original claim?
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
            >
              {isSubmitting ? 'Linking...' : 'Link to Claim'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="btn-secondary"
            >
              Skip Linking
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
