let inMemoryAuthToken = '';
let unauthorizedListener: (() => void) | null = null;

export function setApiAuthToken(token: string): void {
  inMemoryAuthToken = token;
}

export function getApiAuthToken(): string {
  return inMemoryAuthToken;
}

export function onApiUnauthorized(cb: (() => void) | null): void {
  unauthorizedListener = cb;
}

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const authHeaders: Record<string, string> = inMemoryAuthToken
    ? { Authorization: `Bearer ${inMemoryAuthToken}` }
    : {};
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(init?.headers || {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401 && !url.startsWith('/api/auth/')) {
    unauthorizedListener?.();
  }
  if (!res.ok) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body;
}

export async function downloadAuthenticatedBlob(
  url: string,
  filename: string,
  method: 'GET' | 'POST' = 'GET'
): Promise<void> {
  const headers: Record<string, string> = inMemoryAuthToken
    ? { Authorization: `Bearer ${inMemoryAuthToken}` }
    : {};
  const res = await fetch(url, { method, headers });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objUrl);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const api = {
  get: <T>(url: string) => jsonRequest<T>(url),
  post: <T>(url: string, data?: unknown) =>
    jsonRequest<T>(url, { method: 'POST', body: JSON.stringify(data ?? {}) }),
  put: <T>(url: string, data: unknown) =>
    jsonRequest<T>(url, { method: 'PUT', body: JSON.stringify(data) }),
  patch: <T>(url: string, data: unknown) =>
    jsonRequest<T>(url, { method: 'PATCH', body: JSON.stringify(data) }),
  del: <T>(url: string) => jsonRequest<T>(url, { method: 'DELETE' }),
};
