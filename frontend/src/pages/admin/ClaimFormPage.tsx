// ClaimChain Frontend - Claim Form Page
// ======================================
//
// Form for submitting new claims.
// All fields are required. Exact verbatim text only.

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../../utils/api';

export default function ClaimFormPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    exactText: '',
    speaker: '',
    sourceName: '',
    sourceUrl: '',
    publishedAt: '',
    claimType: 'factual' as 'factual' | 'prediction' | 'opinion',
    topicTagsInput: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);

    try {
      // Parse topic tags
      const topicTags = formData.topicTagsInput
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);

      // Convert local datetime to UTC ISO string
      const publishedAt = new Date(formData.publishedAt).toISOString();

      const result = await api.createClaim({
        exactText: formData.exactText,
        speaker: formData.speaker,
        sourceName: formData.sourceName,
        sourceUrl: formData.sourceUrl,
        publishedAt,
        claimType: formData.claimType,
        topicTags,
      });

      setSuccess(`Claim created successfully. ID: ${result.claimId}`);

      // Reset form
      setFormData({
        exactText: '',
        speaker: '',
        sourceName: '',
        sourceUrl: '',
        publishedAt: '',
        claimType: 'factual',
        topicTagsInput: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create claim');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-neutral-900 mb-2">Add New Claim</h1>
      <p className="text-neutral-600 mb-6">
        Record a media claim with exact verbatim text. This action creates an immutable event.
      </p>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <p className="text-green-800">{success}</p>
          <button
            onClick={() => navigate('/admin')}
            className="text-green-700 underline mt-2"
          >
            Return to dashboard
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card space-y-6">
        {/* Exact Text */}
        <div>
          <label
            htmlFor="exactText"
            className="block text-sm font-medium text-neutral-700 mb-1"
          >
            Exact Claim Text *
          </label>
          <textarea
            id="exactText"
            name="exactText"
            value={formData.exactText}
            onChange={handleChange}
            required
            rows={4}
            className="input-field"
            placeholder="Enter the exact, verbatim quote. Do not paraphrase."
          />
          <p className="text-xs text-neutral-500 mt-1">
            Must be verbatim. No paraphrasing or summarizing.
          </p>
        </div>

        {/* Speaker */}
        <div>
          <label
            htmlFor="speaker"
            className="block text-sm font-medium text-neutral-700 mb-1"
          >
            Speaker *
          </label>
          <input
            id="speaker"
            name="speaker"
            type="text"
            value={formData.speaker}
            onChange={handleChange}
            required
            className="input-field"
            placeholder="e.g., John Smith, White House Spokesperson"
          />
        </div>

        {/* Source Name */}
        <div>
          <label
            htmlFor="sourceName"
            className="block text-sm font-medium text-neutral-700 mb-1"
          >
            Source Name *
          </label>
          <input
            id="sourceName"
            name="sourceName"
            type="text"
            value={formData.sourceName}
            onChange={handleChange}
            required
            className="input-field"
            placeholder="e.g., CNN, New York Times, Twitter"
          />
        </div>

        {/* Source URL */}
        <div>
          <label
            htmlFor="sourceUrl"
            className="block text-sm font-medium text-neutral-700 mb-1"
          >
            Source URL *
          </label>
          <input
            id="sourceUrl"
            name="sourceUrl"
            type="url"
            value={formData.sourceUrl}
            onChange={handleChange}
            required
            className="input-field"
            placeholder="https://example.com/article"
          />
          <p className="text-xs text-neutral-500 mt-1">
            Link to the original source. Archive links preferred.
          </p>
        </div>

        {/* Published At */}
        <div>
          <label
            htmlFor="publishedAt"
            className="block text-sm font-medium text-neutral-700 mb-1"
          >
            Published Date/Time (UTC) *
          </label>
          <input
            id="publishedAt"
            name="publishedAt"
            type="datetime-local"
            value={formData.publishedAt}
            onChange={handleChange}
            required
            className="input-field"
          />
          <p className="text-xs text-neutral-500 mt-1">
            When was this claim originally published? Enter in UTC.
          </p>
        </div>

        {/* Claim Type */}
        <div>
          <label
            htmlFor="claimType"
            className="block text-sm font-medium text-neutral-700 mb-1"
          >
            Claim Type *
          </label>
          <select
            id="claimType"
            name="claimType"
            value={formData.claimType}
            onChange={handleChange}
            required
            className="input-field"
          >
            <option value="factual">Factual - Verifiable statement</option>
            <option value="prediction">Prediction - Future-oriented claim</option>
            <option value="opinion">Opinion - Explicitly subjective</option>
          </select>
        </div>

        {/* Topic Tags */}
        <div>
          <label
            htmlFor="topicTagsInput"
            className="block text-sm font-medium text-neutral-700 mb-1"
          >
            Topic Tags
          </label>
          <input
            id="topicTagsInput"
            name="topicTagsInput"
            type="text"
            value={formData.topicTagsInput}
            onChange={handleChange}
            className="input-field"
            placeholder="politics, economy, health (comma-separated)"
          />
        </div>

        {/* Submit */}
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary"
          >
            {isSubmitting ? 'Creating...' : 'Create Claim'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="btn-secondary"
          >
            Cancel
          </button>
        </div>

        <p className="text-xs text-neutral-500">
          This action will create an immutable ClaimCreated event.
          Your identity will be recorded as the actor.
        </p>
      </form>
    </div>
  );
}
