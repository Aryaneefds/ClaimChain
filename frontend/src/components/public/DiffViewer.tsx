// ClaimChain Frontend - Diff Viewer Component
// ============================================
//
// Shows before/after comparison of claim and correction.
// Read-only display of text changes.

import { diffWords } from 'diff';

interface DiffViewerProps {
  originalText: string;
  correctionText: string;
  originalLabel?: string;
  correctionLabel?: string;
}

export default function DiffViewer({
  originalText,
  correctionText,
  originalLabel = 'Original claim',
  correctionLabel = 'Later correction',
}: DiffViewerProps) {
  const diff = diffWords(originalText, correctionText);

  return (
    <div className="space-y-4">
      {/* Side-by-side view */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Original */}
        <div className="card">
          <h4 className="text-sm font-medium text-neutral-500 mb-2">
            {originalLabel}
          </h4>
          <p className="text-neutral-900">{originalText}</p>
        </div>

        {/* Correction */}
        <div className="card border-correction-badge/30">
          <h4 className="text-sm font-medium text-neutral-500 mb-2">
            {correctionLabel}
          </h4>
          <p className="text-neutral-900">{correctionText}</p>
        </div>
      </div>

      {/* Inline diff view */}
      <div className="card">
        <h4 className="text-sm font-medium text-neutral-500 mb-2">
          Changes highlighted
        </h4>
        <p className="leading-relaxed">
          {diff.map((part, index) => {
            if (part.added) {
              return (
                <span
                  key={index}
                  className="bg-blue-100 text-blue-800 px-0.5 rounded"
                  title="Added in correction"
                >
                  {part.value}
                </span>
              );
            }
            if (part.removed) {
              return (
                <span
                  key={index}
                  className="bg-neutral-200 text-neutral-500 line-through px-0.5 rounded"
                  title="Original text"
                >
                  {part.value}
                </span>
              );
            }
            return <span key={index}>{part.value}</span>;
          })}
        </p>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-sm text-neutral-500">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-neutral-200 rounded"></span>
          Original text (removed in correction)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-blue-100 rounded"></span>
          Added in correction
        </span>
      </div>
    </div>
  );
}
