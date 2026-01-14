// ClaimChain Frontend - Timeline Component
// =========================================
//
// Displays the event history for a claim.
// All events shown chronologically with neutral language.

import { format } from 'date-fns';
import type { TimelineEvent } from '../../types';

interface TimelineProps {
  events: TimelineEvent[];
}

export default function Timeline({ events }: TimelineProps) {
  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case 'ClaimCreated':
        return 'O'; // Original
      case 'CorrectionAdded':
      case 'CorrectionLinked':
        return 'C'; // Correction
      case 'ClaimClarified':
        return 'N'; // Note
      default:
        return 'E'; // Event
    }
  };

  const isCorrection = (eventType: string) =>
    eventType === 'CorrectionAdded' || eventType === 'CorrectionLinked';

  return (
    <div className="space-y-0">
      {events.map((event) => (
        <div key={event.eventId} className="timeline-item">
          <div
            className={`timeline-dot ${
              isCorrection(event.eventType) ? 'timeline-dot-correction' : ''
            }`}
          >
            <span className="text-xs font-bold">
              {getEventIcon(event.eventType)}
            </span>
          </div>

          <div>
            {/* Event Header */}
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-neutral-900">
                {event.summary}
              </span>
              <span className="text-xs text-neutral-400">
                {event.eventType}
              </span>
            </div>

            {/* Timestamp */}
            <time
              dateTime={event.timestamp}
              className="text-sm text-neutral-500 block mb-2"
            >
              {format(new Date(event.timestamp), 'MMM d, yyyy HH:mm:ss')} UTC
            </time>

            {/* Actor */}
            {event.actorName && (
              <p className="text-sm text-neutral-500">
                Recorded by: {event.actorName}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
