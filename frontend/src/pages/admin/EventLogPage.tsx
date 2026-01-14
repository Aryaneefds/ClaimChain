// ClaimChain Frontend - Event Log Page
// =====================================
//
// Audit trail viewer showing all events.
// Read-only - no modifications possible.

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import * as api from '../../utils/api';
import type { EventLogEntry, Pagination } from '../../types';

export default function EventLogPage() {
  const [events, setEvents] = useState<EventLogEntry[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);

  const fetchEvents = async (page: number = 1) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.getEvents(page, 20);
      setEvents(response.events);
      setPagination(response.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch events');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handlePageChange = (page: number) => {
    fetchEvents(page);
  };

  const toggleExpand = (eventId: string) => {
    setExpandedEvent(expandedEvent === eventId ? null : eventId);
  };

  const getEventColor = (eventType: string) => {
    switch (eventType) {
      case 'ClaimCreated':
        return 'bg-blue-100 text-blue-800';
      case 'CorrectionAdded':
      case 'CorrectionLinked':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-neutral-100 text-neutral-800';
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-neutral-900">Event Log</h1>
        <p className="text-neutral-600 mt-1">
          Immutable audit trail of all system events. Read-only view.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
        </div>
      ) : (
        <>
          {/* Events Table */}
          <div className="card overflow-hidden p-0">
            <table className="w-full">
              <thead className="bg-neutral-50 border-b border-neutral-200">
                <tr>
                  <th className="text-left px-4 py-3 text-sm font-medium text-neutral-600">
                    Timestamp
                  </th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-neutral-600">
                    Event Type
                  </th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-neutral-600">
                    Aggregate
                  </th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-neutral-600">
                    Actor
                  </th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-neutral-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {events.map((event) => (
                  <>
                    <tr key={event.eventId} className="hover:bg-neutral-50">
                      <td className="px-4 py-3 text-sm text-neutral-600">
                        {format(new Date(event.createdAt), 'MMM d, yyyy HH:mm:ss')}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${getEventColor(
                            event.eventType
                          )}`}
                        >
                          {event.eventType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className="text-neutral-500">{event.aggregateType}/</span>
                        <code className="text-xs text-neutral-700">
                          {event.aggregateId.substring(0, 8)}...
                        </code>
                      </td>
                      <td className="px-4 py-3 text-sm text-neutral-600">
                        {event.actorName || event.actorType}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleExpand(event.eventId)}
                          className="text-sm text-primary-600 hover:underline"
                        >
                          {expandedEvent === event.eventId ? 'Hide' : 'Details'}
                        </button>
                      </td>
                    </tr>
                    {expandedEvent === event.eventId && (
                      <tr key={`${event.eventId}-details`}>
                        <td colSpan={5} className="px-4 py-4 bg-neutral-50">
                          <div className="space-y-2">
                            <div>
                              <span className="text-sm font-medium text-neutral-600">
                                Event ID:
                              </span>
                              <code className="ml-2 text-sm text-neutral-800">
                                {event.eventId}
                              </code>
                            </div>
                            <div>
                              <span className="text-sm font-medium text-neutral-600">
                                Sequence:
                              </span>
                              <span className="ml-2 text-sm text-neutral-800">
                                {event.sequenceNumber}
                              </span>
                            </div>
                            <div>
                              <span className="text-sm font-medium text-neutral-600">
                                Payload:
                              </span>
                              <pre className="mt-2 p-3 bg-neutral-100 rounded text-xs overflow-auto">
                                {JSON.stringify(event.payload, null, 2)}
                              </pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>

          {/* Empty State */}
          {events.length === 0 && (
            <div className="text-center py-12 text-neutral-500">
              No events recorded yet.
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-6">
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
        </>
      )}

      {/* Immutability Notice */}
      <div className="mt-8 text-sm text-neutral-500 text-center">
        This log is append-only. Events cannot be modified or deleted.
      </div>
    </div>
  );
}
