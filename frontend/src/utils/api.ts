// ClaimChain Frontend - API Client
// =================================
//
// Centralized API client for all backend requests.

const API_BASE = '/api';

async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE}${endpoint}`;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Add auth token if available
  const token = localStorage.getItem('claimchain_token');
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || error.error || 'Request failed');
  }

  return response.json();
}

// =============================================================================
// PUBLIC ENDPOINTS
// =============================================================================

export async function getClaims(page: number = 1, pageSize: number = 20) {
  return fetchApi<{
    claims: import('../types').Claim[];
    pagination: import('../types').Pagination;
  }>(`/claims?page=${page}&pageSize=${pageSize}`);
}

export async function getClaim(claimId: string) {
  return fetchApi<import('../types').Claim>(`/claims/${claimId}`);
}

export async function getClaimTimeline(claimId: string) {
  return fetchApi<import('../types').ClaimTimeline>(`/claims/${claimId}/timeline`);
}

export async function getSources() {
  return fetchApi<{
    sources: Array<{
      sourceName: string;
      totalClaims: number;
      correctedClaims: number;
    }>;
  }>('/sources');
}

export async function getSourceStats(sourceName: string) {
  return fetchApi<import('../types').SourceStats>(
    `/sources/${encodeURIComponent(sourceName)}/stats`
  );
}

// =============================================================================
// AUTH ENDPOINTS
// =============================================================================

export async function login(email: string, password: string) {
  return fetchApi<import('../types').LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function verifyToken() {
  return fetchApi<{ valid: boolean; admin: import('../types').Admin }>(
    '/auth/verify'
  );
}

// =============================================================================
// ADMIN ENDPOINTS
// =============================================================================

export async function createClaim(data: {
  exactText: string;
  speaker: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  claimType: string;
  topicTags: string[];
}) {
  return fetchApi<{ success: boolean; claimId: string }>('/admin/claims', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function addCorrection(data: {
  correctionText: string;
  correctionUrl: string;
  correctionType: string;
  publishedAt: string;
}) {
  return fetchApi<{ success: boolean; correctionId: string }>(
    '/admin/corrections',
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
}

export async function linkCorrection(
  claimId: string,
  correctionId: string,
  visibility: string
) {
  return fetchApi<{ success: boolean }>(
    `/admin/claims/${claimId}/link-correction`,
    {
      method: 'POST',
      body: JSON.stringify({ correctionId, visibility }),
    }
  );
}

export async function getEvents(
  page: number = 1,
  pageSize: number = 50,
  aggregateId?: string
) {
  let url = `/admin/events?page=${page}&pageSize=${pageSize}`;
  if (aggregateId) {
    url += `&aggregate_id=${aggregateId}`;
  }
  return fetchApi<{
    events: import('../types').EventLogEntry[];
    pagination: import('../types').Pagination;
  }>(url);
}
