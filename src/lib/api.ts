import type {
  Account,
  AccountsSummary,
  AccountType,
  ApiErrorPayload,
  ApiSuccess,
  AuthResponse,
  Goal,
  GoalStatus,
  Pagination,
  Transaction,
  TransactionType,
  User,
} from '../types/api';

const TOKEN_KEY = 'privault_money_access_token';
const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiSuccess<T>> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  let payload: ApiSuccess<T> | ApiErrorPayload | null = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || !payload.success) {
    if (response.status === 401 && !path.startsWith('/api/auth/login') && !path.startsWith('/api/auth/register')) {
      setStoredToken(null);
      unauthorizedListeners.forEach((cb) => cb());
    }

    const err = payload && !payload.success ? payload.error : null;
    throw new ApiClientError(
      response.status,
      err?.code ?? 'REQUEST_FAILED',
      err?.message ?? 'Gagal terhubung ke server Privault Money',
      err?.details,
    );
  }

  return payload;
}

export const api = {
  health() {
    return request<{ status: string; timestamp: string }>('/health');
  },
  auth: {
    register(body: { name: string; email: string; password: string }) {
      return request<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    login(body: { email: string; password: string }) {
      return request<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    getGoogleAuthUrl(redirectUri = `${window.location.origin}/`) {
      const params = new URLSearchParams({ redirect_uri: redirectUri });
      return `${BASE_URL}/api/auth/google?${params.toString()}`;
    },
    loginWithGoogleToken(idToken: string) {
      return request<AuthResponse>('/api/auth/google/token', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
    },
    logout() {
      return request<undefined>('/api/auth/logout', { method: 'POST' });
    },
    me() {
      return request<User>('/api/auth/me');
    },
  },
  accounts: {
    list() {
      return request<Account[]>('/api/accounts');
    },
    getById(id: string) {
      return request<Account>(`/api/accounts/${id}`);
    },
    summary() {
      return request<AccountsSummary>('/api/accounts/summary');
    },
    create(body: { name: string; type: AccountType; currency?: string; initialBalance?: number }) {
      return request<Account>('/api/accounts', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    update(id: string, body: { name?: string; type?: AccountType; isActive?: boolean }) {
      return request<Account>(`/api/accounts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    remove(id: string) {
      return request<undefined>(`/api/accounts/${id}`, { method: 'DELETE' });
    },
  },
  transactions: {
    list(params?: {
      accountId?: string;
      type?: TransactionType;
      category?: string;
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
    }): Promise<{ data: Transaction[]; pagination: Pagination }> {
      const search = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          if (v !== undefined && v !== '') {
            search.set(k, String(v));
          }
        });
      }
      const qs = search.toString();
      return request<Transaction[]>(`/api/transactions${qs ? `?${qs}` : ''}`).then((res) => ({
        data: res.data,
        pagination: res.pagination ?? { page: 1, limit: 20, totalItems: res.data.length, totalPages: 1 },
      }));
    },
    create(body: {
      accountId: string;
      destinationAccountId?: string;
      type: TransactionType;
      amount: number;
      category: string;
      description?: string;
      occurredAt?: string;
    }) {
      return request<Transaction>('/api/transactions', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    remove(id: string) {
      return request<undefined>(`/api/transactions/${id}`, { method: 'DELETE' });
    },
  },
  goals: {
    list() {
      return request<Goal[]>('/api/goals');
    },
    getById(id: string) {
      return request<Goal>(`/api/goals/${id}`);
    },
    create(body: { name: string; targetAmount: number; linkedAccountId?: string; deadline?: string }) {
      return request<Goal>('/api/goals', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    update(
      id: string,
      body: { name?: string; targetAmount?: number; deadline?: string | null; status?: GoalStatus },
    ) {
      return request<Goal>(`/api/goals/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    remove(id: string) {
      return request<undefined>(`/api/goals/${id}`, { method: 'DELETE' });
    },
    contribute(id: string, body: { sourceAccountId: string; amount: number; note?: string }) {
      return request<{ goal: Goal; transactionId: string }>(`/api/goals/${id}/contribute`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
  },
};
