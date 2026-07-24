import { auth } from '@/lib/firebase';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';

async function getAuthHeaders() {
  if (!auth?.currentUser) {
    throw new Error('User not authenticated');
  }
  const token = await auth.currentUser.getIdToken();
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
}

const formatError = (detail: any, fallback: string) => {
  if (Array.isArray(detail)) return detail.map(d => d.msg).join(', ');
  if (typeof detail === 'string') return detail;
  return fallback;
};

export const apiClient = {
  get: async (endpoint: string, params?: Record<string, any>) => {
    const headers = await getAuthHeaders();
    let url = `${API_BASE}${endpoint}`;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) {
          searchParams.append(k, String(v));
        }
      });
      const qs = searchParams.toString();
      if (qs) url += `?${qs}`;
    }
    const res = await fetch(url, { headers });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(formatError(errorData.detail, `GET ${endpoint} failed`));
    }
    return await res.json();
  },

  post: async (endpoint: string, data: any) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(formatError(errorData.detail, `POST ${endpoint} failed`));
    }
    return await res.json();
  },

  put: async (endpoint: string, data: any) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(formatError(errorData.detail, `PUT ${endpoint} failed`));
    }
    return await res.json();
  },

  delete: async (endpoint: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'DELETE',
      headers
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(formatError(errorData.detail, `DELETE ${endpoint} failed`));
    }
    return await res.json();
  }
};
