export class ApiError extends Error {
  status: number;
  code?: string | null;
  details?: unknown;
  constructor(message: string, status: number, code?: string | null, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = {
    method,
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
  };
  if (body !== undefined) {
    init.headers = { ...init.headers, 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    throw new ApiError('Network error — check your connection and try again.', 0);
  }
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    throw new ApiError(json?.error || `Request failed (${res.status})`, res.status, json?.code, json?.details);
  }
  return (json ?? {}) as T;
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body?: unknown) => request<T>('POST', url, body ?? {}),
  patch: <T>(url: string, body?: unknown) => request<T>('PATCH', url, body ?? {}),
  put: <T>(url: string, body?: unknown) => request<T>('PUT', url, body ?? {}),
  del: <T>(url: string) => request<T>('DELETE', url),
};

export interface Service {
  id: number;
  slug: string;
  name: string;
  short_name: string | null;
  category: string;
  eyebrow: string | null;
  summary: string | null;
  description: string | null;
  features: string[];
  benefits: string[];
  price_label: string | null;
  price_usd: number | null;
  price_inr: number | null;
  plans: { name: string; price_usd?: number; price_inr?: number; pages?: string; notes?: string }[];
  service_url: string;
  cta: string | null;
  promo: string | null;
  keywords: string[];
  hashtags: string[];
  marketing_angles: string[];
  is_free: boolean;
  is_active: boolean;
  source_url: string | null;
  imported_at: string | null;
}

export interface Festival {
  id: number;
  slug: string;
  name: string;
  local_name: string | null;
  kind: string;
  region: string | null;
  month: number;
  day: number | null;
  calendar_date: string | null;
  date_rule: string | null;
  is_lunar: number;
  is_floating: number;
  description: string | null;
  greetings: string[];
  themes: string[];
  hashtags: string[];
  palette: string[];
  is_verified: boolean;
  dates: { id: number; year: number; calendar_date: string; region: string | null; note: string | null; is_verified: number }[];
}

export interface DesignSpec {
  layout: string;
  bg: string;
  palette: { bg1: string; bg2: string; ink: string; accent: string; soft: string };
  type: { display: string; body: string; scale: number; weight: number; tracking: number; case: string; italic: boolean; align: string };
  deco: string[];
  art: string | null;
  logo: string;
  cta: string;
  familyName?: string;
}

export interface Design {
  id?: number;
  slug: string;
  family: string;
  familyOrder?: number;
  conceptNo: number;
  name: string;
  description: string;
  spec: DesignSpec;
}

export interface Scene {
  version: number;
  format: string;
  width: number;
  height: number;
  styleSlug: string;
  styleName: string;
  family: string;
  spec: DesignSpec;
  occasion: { type: string; id: number | null; name: string; slug: string | null };
  kicker: string;
  headline: string;
  subheadline: string;
  body: string;
  footNote: string;
  cta: string;
  website: string;
  hashtags: string[];
  logo: { path: string | null; placement: string; opacity: number };
  artwork: { imagePath: string | null; prompt: string | null; provider: string | null; blend: string; opacity: number };
  elements: any[];
  brandName: string;
  generatedAt?: string;
  styleNo?: number;
  bulletList?: string[];
  paletteOverride?: Partial<DesignSpec['palette']>;
}

export interface Account {
  id: number;
  platform: 'facebook' | 'instagram';
  accountId: string;
  name: string;
  username: string | null;
  connected: boolean;
  lastError: string | null;
  scopes: string[];
}

export interface Post {
  id: number;
  title: string | null;
  status: string;
  platforms: string[];
  scheduled_at: string | null;
  published_at: string | null;
  last_error: string | null;
  poster?: { id: number; title: string; preview_path: string | null; export_path: string | null } | null;
  targets?: { id: number; platform: string; status: string; remote_url: string | null; error_message: string | null }[];
}

export const fmtDate = (value: string | null | undefined, opts: Intl.DateTimeFormatOptions = {}) => {
  if (!value) return '—';
  const d = new Date(String(value).includes('T') ? String(value) : `${String(value).replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', ...opts });
};

export const fmtDateTime = (value: string | null | undefined) => {
  if (!value) return '—';
  const d = new Date(String(value).includes('T') ? String(value) : `${String(value).replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

export const relTime = (value: string | null | undefined) => {
  if (!value) return '—';
  const d = new Date(String(value).includes('T') ? String(value) : `${String(value).replace(' ', 'T')}Z`);
  const diff = d.getTime() - Date.now();
  const abs = Math.abs(diff);
  const units: [number, Intl.RelativeTimeFormatUnit][] = [
    [60_000, 'second'], [3_600_000, 'minute'], [86_400_000, 'hour'], [604_800_000, 'day'], [2_629_800_000, 'week'], [31_557_600_000, 'month'], [Infinity, 'year'],
  ];
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  for (const [limit, unit] of units) {
    if (abs < limit) {
      const divisor = unit === 'second' ? 1000 : unit === 'minute' ? 60_000 : unit === 'hour' ? 3_600_000 : unit === 'day' ? 86_400_000 : unit === 'week' ? 604_800_000 : unit === 'month' ? 2_629_800_000 : 31_557_600_000;
      return rtf.format(Math.round(diff / divisor), unit);
    }
  }
  return fmtDate(value);
};
