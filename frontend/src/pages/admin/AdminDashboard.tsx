// ClaimChain Frontend - Admin Dashboard
// ======================================
//
// Overview page for admin users.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../../utils/api';
import { useAuthStore } from '../../stores/authStore';

export default function AdminDashboard() {
  const { admin } = useAuthStore();
  const [stats, setStats] = useState({
    totalClaims: 0,
    totalCorrections: 0,
    recentEvents: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [claimsResponse, eventsResponse] = await Promise.all([
          api.getClaims(1, 1),
          api.getEvents(1, 10),
        ]);

        setStats({
          totalClaims: claimsResponse.pagination.total,
          totalCorrections: 0, // Would need a dedicated endpoint
          recentEvents: eventsResponse.pagination.total,
        });
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-neutral-900">
          Welcome, {admin?.displayName}
        </h1>
        <p className="text-neutral-600 mt-1">
          Admin Dashboard - All actions are recorded immutably.
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid md:grid-cols-3 gap-6 mb-8">
        <div className="card">
          <div className="text-sm text-neutral-500">Total Claims</div>
          <div className="text-3xl font-bold text-neutral-900">
            {isLoading ? '...' : stats.totalClaims}
          </div>
        </div>
        <div className="card">
          <div className="text-sm text-neutral-500">Total Events</div>
          <div className="text-3xl font-bold text-neutral-900">
            {isLoading ? '...' : stats.recentEvents}
          </div>
        </div>
        <div className="card">
          <div className="text-sm text-neutral-500">Event Store</div>
          <div className="text-xl font-bold text-primary-600">Immutable</div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-neutral-900 mb-4">
          Quick Actions
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          <Link to="/admin/claims/new" className="card hover:shadow-md transition-shadow">
            <h3 className="font-semibold text-neutral-900 mb-2">Add New Claim</h3>
            <p className="text-sm text-neutral-600">
              Record a new media claim with exact verbatim text, source, and timestamp.
            </p>
          </Link>
          <Link to="/admin/corrections/new" className="card hover:shadow-md transition-shadow">
            <h3 className="font-semibold text-neutral-900 mb-2">Add Correction</h3>
            <p className="text-sm text-neutral-600">
              Record a correction and link it to an existing claim.
            </p>
          </Link>
        </div>
      </div>

      {/* Guidelines */}
      <div className="card bg-primary-50 border-primary-200">
        <h2 className="font-semibold text-primary-900 mb-2">
          Recording Guidelines
        </h2>
        <ul className="text-sm text-primary-800 space-y-2">
          <li>Use exact, verbatim quotes only</li>
          <li>All timestamps must be UTC</li>
          <li>Link to primary sources</li>
          <li>Use neutral, non-editorial language</li>
          <li>Never judge truth - only record what was said</li>
          <li>Every action creates an immutable event</li>
        </ul>
      </div>
    </div>
  );
}
