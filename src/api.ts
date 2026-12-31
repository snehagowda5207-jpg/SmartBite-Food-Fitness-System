// In-memory auth token holder (never stored in localStorage or sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SmartBite',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryToken) {
    headers['Authorization'] = `Bearer ${memoryToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data as T;
}

export function formatGoal(goal?: string | null): string {
  switch (goal) {
    case 'weight_loss':
      return 'Weight Loss';
    case 'weight_gain':
      return 'Weight Gain';
    case 'muscle_building':
      return 'Muscle Building';
    case 'maintenance':
      return 'Weight Maintenance';
    case 'general_fitness':
    default:
      return 'General Fitness';
  }
}

export function formatOrderStatus(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatCurrency(amount: number): string {
  return `₹${Number(amount || 0).toFixed(0)}`;
}

export function dietLabel(diet: string): string {
  if (diet === 'vegan') return 'Vegan';
  if (diet === 'veg') return 'Vegetarian';
  if (diet === 'eggetarian') return 'Eggetarian';
  return 'Non-Veg';
}
