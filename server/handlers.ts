import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import {
  buildNewOrderEmailHtml,
  buildNewOrderSubject,
  type OrderEmailItem,
  type OrderEmailPayload,
} from './emailTemplate.js';

export type ApiRequest = IncomingMessage & {
  body?: unknown;
  query?: unknown;
};

export type ApiResponse = ServerResponse & {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => ApiResponse | void;
};

interface CatalogSummaryItem {
  id: string;
  name: string;
  nameTa?: string;
  categoryId: string;
  brand: string;
  price: number;
  unit: string;
  tags?: string[];
}

interface VerifiedFirebaseToken {
  sub: string;
  email?: string;
  email_verified?: boolean;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
}

interface GoogleJwk extends crypto.JsonWebKey {
  kid?: string;
  alg?: string;
}

const DEFAULT_FIREBASE_PROJECT_ID = 'boreal-shell-tm2sj';
const ADMIN_EMAIL_DEFAULT = 'aasim.mohamed153@gmail.com';
const FIREBASE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedAi: GoogleGenAI | null = null;
let cachedAiKey: string | null = null;
let cachedJwks: { keys: GoogleJwk[]; expiresAt: number } | null = null;
// Warm-instance fast guard; cross-instance deduplication is enforced by
// Firestore notificationLogs/{orderId} and Resend's Idempotency-Key header.
const sentOrderIds = new Set<string>();

function getFirebaseProjectId(): string {
  return (process.env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID).trim();
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!cachedAi || cachedAiKey !== apiKey) {
    cachedAiKey = apiKey;
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

export function extractEmailAddress(raw: string): string {
  const trimmed = raw.trim();
  const angleMatch = trimmed.match(/<([^<>]+)>/);
  return (angleMatch ? angleMatch[1] : trimmed).trim().toLowerCase();
}

function isValidEmailFormat(raw: string): boolean {
  const email = extractEmailAddress(raw);
  return Boolean(email && email.length <= 160 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));
}

export function isEmailNotificationsEnabled(): boolean {
  return (process.env.EMAIL_NOTIFICATIONS_ENABLED ?? 'false').trim().toLowerCase() === 'true';
}

export function getNotificationConfig() {
  const enabled = isEmailNotificationsEnabled();
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const adminEmail = (process.env.ADMIN_EMAIL || ADMIN_EMAIL_DEFAULT).trim();
  const rawFromEnv = (process.env.RESEND_FROM_EMAIL || '').trim();
  const fromEmail = rawFromEnv || 'AASIM SUPER MARKET <onboarding@resend.dev>';
  const senderAddress = extractEmailAddress(fromEmail);
  const senderDomain = senderAddress.includes('@') ? senderAddress.split('@')[1] : '';
  const isPlaceholderFrom =
    !rawFromEnv ||
    rawFromEnv.toLowerCase().includes('yourdomain.com') ||
    rawFromEnv.toLowerCase().includes('example.com');
  const isSandboxFrom = senderAddress === 'onboarding@resend.dev';
  const fromConfigured = Boolean(
    rawFromEnv && !isPlaceholderFrom && !isSandboxFrom && isValidEmailFormat(rawFromEnv)
  );
  const resendConfigured = Boolean(apiKey && !apiKey.startsWith('MY_'));
  const adminEmailConfigured = isValidEmailFormat(adminEmail);

  return {
    enabled,
    apiKey,
    adminEmail,
    fromEmail,
    senderAddress,
    senderDomain,
    isPlaceholderFrom,
    isSandboxFrom,
    resendConfigured,
    fromConfigured,
    adminEmailConfigured,
  };
}

export type SenderVerificationResult = {
  ready: boolean;
  verified: boolean;
  status:
    | 'disabled'
    | 'verified'
    | 'missing_api_key'
    | 'missing_admin_email'
    | 'missing_from_email'
    | 'sandbox_sender_blocked'
    | 'placeholder_sender'
    | 'domain_not_found'
    | 'domain_not_verified'
    | 'api_key_restricted'
    | 'verification_error';
  senderDomain: string;
  issues: string[];
  checkedAt: string;
};

let cachedDomainVerification: {
  cacheKey: string;
  expiresAt: number;
  result: SenderVerificationResult;
} | null = null;

export function clearResendVerificationCacheForTests(): void {
  cachedDomainVerification = null;
}

export async function verifyResendSenderDomain(options?: {
  forceRefresh?: boolean;
}): Promise<SenderVerificationResult> {
  const cfg = getNotificationConfig();
  const nowIso = new Date().toISOString();
  if (!cfg.enabled) {
    return {
      ready: false,
      verified: false,
      status: 'disabled',
      senderDomain: '',
      issues: [],
      checkedAt: nowIso,
    };
  }
  const issues: string[] = [];

  if (!cfg.resendConfigured) {
    issues.push('RESEND_API_KEY is not configured in server secrets.');
  }
  if (!cfg.adminEmailConfigured) {
    issues.push('ADMIN_EMAIL is missing or invalid in server configuration.');
  }
  if (cfg.isSandboxFrom) {
    issues.push(
      'RESEND_FROM_EMAIL uses onboarding@resend.dev, which cannot deliver to external customer addresses. Configure a verified custom domain.'
    );
  } else if (cfg.isPlaceholderFrom || !cfg.fromConfigured) {
    issues.push(
      'RESEND_FROM_EMAIL is missing, a placeholder, or invalid. Configure a verified sender address (e.g. orders@yourdomain.in).'
    );
  }

  if (issues.length > 0) {
    let status: SenderVerificationResult['status'] = 'verification_error';
    if (!cfg.resendConfigured) status = 'missing_api_key';
    else if (!cfg.adminEmailConfigured) status = 'missing_admin_email';
    else if (cfg.isSandboxFrom) status = 'sandbox_sender_blocked';
    else if (cfg.isPlaceholderFrom) status = 'placeholder_sender';
    else status = 'missing_from_email';
    return {
      ready: false,
      verified: false,
      status,
      senderDomain: cfg.senderDomain,
      issues,
      checkedAt: nowIso,
    };
  }

  const cacheKey = `${cfg.senderDomain}:${crypto.createHash('sha256').update(cfg.apiKey).digest('hex').slice(0, 12)}`;
  if (!options?.forceRefresh && cachedDomainVerification && cachedDomainVerification.cacheKey === cacheKey && Date.now() < cachedDomainVerification.expiresAt) {
    return cachedDomainVerification.result;
  }

  try {
    const res = await fetch('https://api.resend.com/domains', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
      },
    });

    if (res.status === 401 || res.status === 403) {
      let apiMessage = '';
      try {
        const errBody = (await res.json()) as { name?: string; message?: string };
        apiMessage = String(errBody.name || errBody.message || '').trim();
      } catch {
        // ignore parse failure
      }
      const isRestricted = /restricted/i.test(apiMessage);
      const result: SenderVerificationResult = {
        ready: false,
        verified: false,
        status: isRestricted ? 'api_key_restricted' : 'verification_error',
        senderDomain: cfg.senderDomain,
        issues: [
          isRestricted
            ? `Cannot verify sender domain "${cfg.senderDomain}" because RESEND_API_KEY is restricted (sending-only). Confirm domain verification in Resend or use a key with domain-read access.`
            : `Resend rejected domain verification check (HTTP ${res.status}). Check RESEND_API_KEY.`,
        ],
        checkedAt: nowIso,
      };
      cachedDomainVerification = { cacheKey, expiresAt: Date.now() + 60_000, result };
      return result;
    }

    if (!res.ok) {
      const result: SenderVerificationResult = {
        ready: false,
        verified: false,
        status: 'verification_error',
        senderDomain: cfg.senderDomain,
        issues: [`Unable to verify sender domain "${cfg.senderDomain}" with Resend (HTTP ${res.status}).`],
        checkedAt: nowIso,
      };
      cachedDomainVerification = { cacheKey, expiresAt: Date.now() + 30_000, result };
      return result;
    }

    const body = (await res.json()) as {
      data?: Array<{ name?: string; status?: string }>;
    };
    const domains = Array.isArray(body.data) ? body.data : [];
    const targetDomain = cfg.senderDomain.toLowerCase();
    const matched = domains.find((d) => {
      const domainName = String(d.name || '').trim().toLowerCase();
      return domainName && (targetDomain === domainName || targetDomain.endsWith(`.${domainName}`));
    });

    if (!matched) {
      const result: SenderVerificationResult = {
        ready: false,
        verified: false,
        status: 'domain_not_found',
        senderDomain: cfg.senderDomain,
        issues: [
          `Sender domain "${cfg.senderDomain}" is not added in your Resend account. Add and verify it in Resend before enabling customer emails.`,
        ],
        checkedAt: nowIso,
      };
      cachedDomainVerification = { cacheKey, expiresAt: Date.now() + 60_000, result };
      return result;
    }

    const domainStatus = String(matched.status || '').trim().toLowerCase();
    if (domainStatus !== 'verified') {
      const result: SenderVerificationResult = {
        ready: false,
        verified: false,
        status: 'domain_not_verified',
        senderDomain: cfg.senderDomain,
        issues: [
          `Sender domain "${cfg.senderDomain}" has status "${domainStatus || 'unverified'}" in Resend. Complete DNS verification before sending customer emails.`,
        ],
        checkedAt: nowIso,
      };
      cachedDomainVerification = { cacheKey, expiresAt: Date.now() + 60_000, result };
      return result;
    }

    const result: SenderVerificationResult = {
      ready: true,
      verified: true,
      status: 'verified',
      senderDomain: cfg.senderDomain,
      issues: [],
      checkedAt: nowIso,
    };
    cachedDomainVerification = { cacheKey, expiresAt: Date.now() + 5 * 60_000, result };
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'network error';
    return {
      ready: false,
      verified: false,
      status: 'verification_error',
      senderDomain: cfg.senderDomain,
      issues: [`Failed to contact Resend domain verification API: ${msg}`],
      checkedAt: nowIso,
    };
  }
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

export function sendJson(res: ApiResponse, statusCode: number, data: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const next = res.status(statusCode);
    if (typeof next.json === 'function') {
      next.json(data);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

export function enforceMethod(req: ApiRequest, res: ApiResponse, allowed: string[]): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (!allowed.includes(method)) {
    res.setHeader('Allow', allowed.join(', '));
    sendJson(res, 405, { error: `Method ${method} not allowed.` });
    return false;
  }
  return true;
}

export function resolveApiAction(req: ApiRequest, basePrefix: string): string {
  const queryObj =
    req.query && typeof req.query === 'object' ? (req.query as Record<string, unknown>) : null;
  const queryAction = queryObj?.action;
  if (typeof queryAction === 'string' && queryAction.trim()) {
    return queryAction.trim().toLowerCase();
  }
  if (Array.isArray(queryAction) && typeof queryAction[0] === 'string' && queryAction[0].trim()) {
    return queryAction[0].trim().toLowerCase();
  }
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const urlAction = parsed.searchParams.get('action');
    if (urlAction && urlAction.trim()) {
      return urlAction.trim().toLowerCase();
    }
    const normalizedBase = basePrefix.replace(/\/+$/, '');
    if (parsed.pathname.startsWith(`${normalizedBase}/`)) {
      return parsed.pathname
        .slice(normalizedBase.length + 1)
        .replace(/\/+$/, '')
        .toLowerCase();
    }
  } catch {
    // ignore malformed URL
  }
  return '';
}

export function getHeader(req: ApiRequest, name: string): string | undefined {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0];
  return typeof val === 'string' ? val : undefined;
}

export async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 1024 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new Error('Request payload too large');
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function fetchGoogleJwks(): Promise<GoogleJwk[]> {
  if (cachedJwks && Date.now() < cachedJwks.expiresAt) {
    return cachedJwks.keys;
  }
  const res = await fetch(FIREBASE_JWK_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${res.status})`);
  }
  const data = (await res.json()) as { keys?: GoogleJwk[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;
  cachedJwks = { keys, expiresAt: Date.now() + ttlMs };
  return keys;
}

function decodeBase64Url(input: string): Buffer {
  const padLen = (4 - (input.length % 4)) % 4;
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(normalized, 'base64');
}

export async function verifyFirebaseIdToken(
  authHeader: string | undefined
): Promise<VerifiedFirebaseToken | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const projectId = getFirebaseProjectId();
    const header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(
      decodeBase64Url(parts[1]).toString('utf8')
    ) as VerifiedFirebaseToken;

    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    const keys = await fetchGoogleJwks();
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;

    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const signedData = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = decodeBase64Url(parts[2]);
    const valid = crypto.verify('RSA-SHA256', signedData, publicKey, signature);
    return valid ? payload : null;
  } catch (err) {
    console.warn('Firebase ID token verification failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

export function isVerifiedAdminToken(token: VerifiedFirebaseToken): boolean {
  const target = getNotificationConfig().adminEmail.toLowerCase();
  return (
    token.email_verified === true &&
    typeof token.email === 'string' &&
    (token.email.toLowerCase() === target ||
      token.email.toLowerCase() === ADMIN_EMAIL_DEFAULT.toLowerCase())
  );
}

function formatOrderDateIST(raw?: string): string {
  const date = raw ? new Date(raw) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const formatted = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(safeDate);
  return `${formatted} IST`;
}

export async function sendResendEmail(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  idempotencyKey?: string;
}): Promise<{ id: string }> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${params.apiKey}`,
    'Content-Type': 'application/json',
  };
  if (params.idempotencyKey) {
    headers['Idempotency-Key'] = params.idempotencyKey;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
    }),
  });

  let data: { id?: string; message?: string; name?: string } = {};
  try {
    data = (await response.json()) as { id?: string; message?: string; name?: string };
  } catch {
    // fallback message below
  }

  if (!response.ok) {
    throw new Error(data.message || data.name || `Resend returned HTTP ${response.status}`);
  }
  return { id: String(data.id || '') };
}

// GET /api/health
export function handleHealth(_req: ApiRequest, res: ApiResponse): void {
  const emailCfg = getNotificationConfig();
  sendJson(res, 200, {
    ok: true,
    aiConfigured: Boolean(getGeminiClient()),
    emailNotificationsEnabled: emailCfg.enabled,
    emailConfigured: emailCfg.enabled && emailCfg.resendConfigured,
    razorpayConfigured: Boolean(
      process.env.RAZORPAY_KEY_ID &&
        process.env.RAZORPAY_KEY_SECRET &&
        process.env.RAZORPAY_KEY_ID !== 'MY_RAZORPAY_KEY_ID' &&
        process.env.RAZORPAY_KEY_SECRET !== 'MY_RAZORPAY_KEY_SECRET'
    ),
  });
}

// GET /api/notifications/status
export async function handleNotificationsStatus(req: ApiRequest, res: ApiResponse): Promise<void> {
  const cfg = getNotificationConfig();
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  const adminAuthed = Boolean(decoded && isVerifiedAdminToken(decoded));
  const verification = await verifyResendSenderDomain();
  sendJson(res, 200, {
    enabled: cfg.enabled,
    disabled: !cfg.enabled,
    resendConfigured: cfg.enabled && cfg.resendConfigured,
    fromConfigured: cfg.enabled && cfg.fromConfigured,
    isSandboxFrom: cfg.enabled ? cfg.isSandboxFrom : false,
    senderDomain: adminAuthed && cfg.enabled ? cfg.senderDomain : undefined,
    senderDomainVerified: verification.verified,
    senderDomainStatus: verification.status,
    adminConfigured: cfg.adminEmailConfigured,
    recipientHint: adminAuthed ? cfg.adminEmail : maskEmail(cfg.adminEmail),
    fromSender: adminAuthed && cfg.enabled ? cfg.fromEmail : undefined,
    configIssues: adminAuthed ? verification.issues : undefined,
    provider: 'resend',
  });
}

// POST /api/notifications/new-order
export async function handleNotificationsNewOrder(req: ApiRequest, res: ApiResponse): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  if (!decoded) {
    sendJson(res, 401, {
      ok: false,
      status: 'failed',
      error: 'Authentication required to trigger order notification.',
    });
    return;
  }

  const body = await readJsonBody(req);
  const orderId = String(body.orderId ?? '').trim();
  const orderNumber = String(body.orderNumber ?? '').trim().slice(0, 40);
  const userId = String(body.userId ?? '').trim();
  const forceRetry = Boolean(body.forceRetry && isVerifiedAdminToken(decoded));

  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(orderId) || !orderNumber) {
    sendJson(res, 400, {
      ok: false,
      status: 'failed',
      error: 'Invalid orderId or orderNumber.',
    });
    return;
  }

  const isAdminCaller = isVerifiedAdminToken(decoded);
  if (!isAdminCaller && decoded.sub !== userId) {
    sendJson(res, 403, {
      ok: false,
      status: 'failed',
      error: 'Caller is not authorized to send notification for this order.',
    });
    return;
  }

  if (!forceRetry && sentOrderIds.has(orderId)) {
    sendJson(res, 200, {
      ok: true,
      status: 'skipped',
      reason: 'Notification already sent for this order.',
    });
    return;
  }

  const cfg = getNotificationConfig();
  if (!cfg.enabled) {
    sendJson(res, 200, {
      ok: true,
      status: 'disabled',
      disabled: true,
      recipient: cfg.adminEmail || '',
      reason: 'Email notifications are disabled. Order was saved safely in Firestore.',
    });
    return;
  }

  if (!cfg.resendConfigured || !cfg.adminEmail) {
    sendJson(res, 503, {
      ok: false,
      status: 'failed',
      configured: false,
      recipient: cfg.adminEmail || 'UNCONFIGURED',
      error:
        'RESEND_API_KEY is not configured in server secrets. Order was saved safely in Firestore, but email delivery is pending configuration.',
    });
    return;
  }

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
  if (rawItems.length === 0) {
    sendJson(res, 400, {
      ok: false,
      status: 'failed',
      error: 'Order items are required to generate the notification email.',
    });
    return;
  }

  const items: OrderEmailItem[] = rawItems.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      name: String(row.name ?? 'Product').slice(0, 140),
      variant: row.variant ? String(row.variant).slice(0, 60) : undefined,
      quantity: Math.max(1, Number(row.quantity ?? 1) || 1),
      unitPrice: Math.max(0, Number(row.unitPrice ?? 0) || 0),
      gstRate: typeof row.gstRate === 'number' ? row.gstRate : undefined,
      lineTotal: Math.max(0, Number(row.lineTotal ?? 0) || 0),
    };
  });

  const payload: OrderEmailPayload = {
    orderId,
    orderNumber,
    customerName: String(body.customerName ?? 'Customer').slice(0, 100),
    customerEmail: body.customerEmail ? String(body.customerEmail).slice(0, 160) : '',
    customerPhone: String(body.customerPhone ?? '').slice(0, 24),
    addressLine: String(body.addressLine ?? '').slice(0, 240),
    city: String(body.city ?? '').slice(0, 80),
    pincode: String(body.pincode ?? '').slice(0, 10),
    paymentMethod: String(body.paymentMethod ?? 'cod').slice(0, 20),
    paymentStatus: String(body.paymentStatus ?? 'pending').slice(0, 20),
    couponCode: body.couponCode ? String(body.couponCode).slice(0, 32) : undefined,
    subtotal: Math.max(0, Number(body.subtotal ?? 0) || 0),
    discount: Math.max(0, Number(body.discount ?? 0) || 0),
    gstTotal: Math.max(0, Number(body.gstTotal ?? 0) || 0),
    deliveryFee: Math.max(0, Number(body.deliveryFee ?? 0) || 0),
    grandTotal: Math.max(0, Number(body.grandTotal ?? 0) || 0),
    orderDateFormatted: formatOrderDateIST(
      typeof body.orderDateIso === 'string' ? body.orderDateIso : undefined
    ),
    items,
  };

  try {
    const { id: providerId } = await sendResendEmail({
      apiKey: cfg.apiKey,
      from: cfg.fromEmail,
      to: cfg.adminEmail,
      subject: buildNewOrderSubject(orderNumber, false),
      html: buildNewOrderEmailHtml(payload),
      idempotencyKey: forceRetry
        ? `aasim-order-${orderId}-retry-${Date.now()}`
        : `aasim-order-${orderId}`,
    });
    sentOrderIds.add(orderId);
    console.log(`[Email Alert] Order ${orderNumber} sent via Resend (id=${providerId})`);
    sendJson(res, 200, {
      ok: true,
      status: 'sent',
      providerId,
      recipient: cfg.adminEmail,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to send email notification.';
    console.error(`[Email Alert Error] Order ${orderNumber}:`, message);
    sendJson(res, 502, {
      ok: false,
      status: 'failed',
      recipient: cfg.adminEmail,
      error: message.slice(0, 380),
    });
  }
}

// POST /api/notifications/test
export async function handleNotificationsTest(req: ApiRequest, res: ApiResponse): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  if (!decoded) {
    sendJson(res, 401, { ok: false, error: 'Sign in as administrator first.' });
    return;
  }
  if (!isVerifiedAdminToken(decoded)) {
    sendJson(res, 403, {
      ok: false,
      error: 'Only the verified store administrator can send test order notifications.',
    });
    return;
  }

  const cfg = getNotificationConfig();
  if (!cfg.enabled) {
    sendJson(res, 200, {
      ok: false,
      disabled: true,
      configured: false,
      error: 'Email notifications are disabled. No Resend email delivery was attempted.',
    });
    return;
  }

  if (!cfg.resendConfigured) {
    sendJson(res, 503, {
      ok: false,
      configured: false,
      error:
        'RESEND_API_KEY is not configured in server secrets yet. Add RESEND_API_KEY and RESEND_FROM_EMAIL, then retry.',
    });
    return;
  }

  const testNumber = `ASM-TEST-${String(Date.now()).slice(-4)}`;
  const samplePayload: OrderEmailPayload = {
    orderId: `test_${Date.now()}`,
    orderNumber: testNumber,
    customerName: 'Aasim Test Verification',
    customerEmail: cfg.adminEmail,
    customerPhone: '+91 98400 12345',
    addressLine: '42 Cathedral Road, Gopalapuram',
    city: 'Chennai',
    pincode: '600086',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    couponCode: 'WELCOME100',
    subtotal: 1250,
    discount: 100,
    gstTotal: 60,
    deliveryFee: 0,
    grandTotal: 1210,
    orderDateFormatted: formatOrderDateIST(),
    items: [
      {
        name: 'Royal Alphonso Mangoes',
        variant: '1 kg box',
        quantity: 2,
        unitPrice: 425,
        gstRate: 0,
        lineTotal: 850,
      },
      {
        name: 'Cold-Pressed Gingelly Oil',
        variant: '500 ml bottle',
        quantity: 1,
        unitPrice: 400,
        gstRate: 15,
        lineTotal: 400,
      },
    ],
    isTest: true,
  };

  try {
    const { id: providerId } = await sendResendEmail({
      apiKey: cfg.apiKey,
      from: cfg.fromEmail,
      to: cfg.adminEmail,
      subject: buildNewOrderSubject(testNumber, true),
      html: buildNewOrderEmailHtml(samplePayload),
    });
    console.log(`[Email Alert] Test email sent to ${cfg.adminEmail} (id=${providerId})`);
    sendJson(res, 200, {
      ok: true,
      providerId,
      recipient: cfg.adminEmail,
      from: cfg.fromEmail,
      orderNumber: testNumber,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Test email delivery failed.';
    console.error('[Email Alert Test Error]:', message);
    sendJson(res, 502, {
      ok: false,
      recipient: cfg.adminEmail,
      error: message.slice(0, 380),
    });
  }
}

// POST /api/pincode/check
export async function handlePincodeCheck(req: ApiRequest, res: ApiResponse): Promise<void> {
  const body = await readJsonBody(req);
  const raw = String(body.pincode ?? '').trim();
  if (!/^[0-9]{6}$/.test(raw)) {
    sendJson(res, 400, {
      serviceable: false,
      message: 'Enter a valid 6-digit Indian pincode.',
    });
    return;
  }
  const prefix2 = raw.slice(0, 2);
  const prefix3 = raw.slice(0, 3);
  if (prefix3 >= '600' && prefix3 <= '603') {
    sendJson(res, 200, {
      serviceable: true,
      city: 'Chennai Metro',
      eta: 'Same-day delivery (2–4 hours)',
      codAvailable: true,
      expressAvailable: true,
    });
    return;
  }
  if (prefix2 >= '60' && prefix2 <= '64') {
    sendJson(res, 200, {
      serviceable: true,
      city: 'Tamil Nadu',
      eta: 'Same-day or next-morning chilled delivery',
      codAvailable: true,
      expressAvailable: true,
    });
    return;
  }
  if (['56', '50', '68', '69', '40', '11', '70'].includes(prefix2)) {
    sendJson(res, 200, {
      serviceable: true,
      city: 'Major Metro',
      eta: 'Next-day express courier (1–2 days)',
      codAvailable: true,
      expressAvailable: false,
    });
    return;
  }
  sendJson(res, 200, {
    serviceable: true,
    city: 'Rest of India',
    eta: 'Standard pantry shipping (3–5 days)',
    codAvailable: true,
    expressAvailable: false,
  });
}

// POST /api/ai/search
export async function handleAiSearch(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const body = await readJsonBody(req);
    const query = String(body.query ?? '').trim();
    const language = body.language === 'ta' ? 'ta' : 'en';
    const catalog = (Array.isArray(body.catalog) ? body.catalog : []) as CatalogSummaryItem[];

    if (!query || query.length > 300) {
      sendJson(res, 400, { error: 'Please enter a valid search query (1–300 characters).' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      sendJson(res, 503, {
        error: 'Gemini AI search requires GEMINI_API_KEY configured in server secrets.',
      });
      return;
    }

    const compactCatalog = catalog.slice(0, 60).map((p) => ({
      id: p.id,
      name: p.name,
      nameTa: p.nameTa,
      category: p.categoryId,
      brand: p.brand,
      price: p.price,
      unit: p.unit,
    }));

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are the culinary merchandising engine for AASIM SUPER MARKET. Match the shopper query (which may be in English or Tamil) to the most relevant product IDs from the provided catalog JSON, suggest up to 3 relevant category slugs, and write one crisp 1-sentence recommendation in the requested language.',
      input: JSON.stringify({
        language,
        query,
        catalog: compactCatalog,
      }),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            matchedProductIds: {
              type: 'array',
              items: { type: 'string' },
            },
            suggestedCategories: {
              type: 'array',
              items: { type: 'string' },
            },
            note: { type: 'string' },
          },
          required: ['matchedProductIds', 'suggestedCategories', 'note'],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(rawText) as {
      matchedProductIds?: unknown;
      suggestedCategories?: unknown;
      note?: unknown;
    };
    sendJson(res, 200, {
      matchedProductIds: Array.isArray(parsed.matchedProductIds) ? parsed.matchedProductIds : [],
      suggestedCategories: Array.isArray(parsed.suggestedCategories)
        ? parsed.suggestedCategories
        : [],
      note: typeof parsed.note === 'string' ? parsed.note : '',
    });
  } catch (err) {
    console.error('AI search error:', err);
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Unable to complete AI product search right now.',
    });
  }
}

// POST /api/ai/assistant
export async function handleAiAssistant(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const body = await readJsonBody(req);
    const message = String(body.message ?? '').trim();
    const history = (Array.isArray(body.history) ? body.history : []).slice(-6);
    const language = body.language === 'ta' ? 'ta' : 'en';
    const catalog = (Array.isArray(body.catalog) ? body.catalog : []) as CatalogSummaryItem[];

    if (!message || message.length > 500) {
      sendJson(res, 400, { error: 'Please enter a message between 1 and 500 characters.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      sendJson(res, 503, {
        error: 'The AI concierge requires GEMINI_API_KEY configured in server secrets.',
      });
      return;
    }

    const compactCatalog = catalog.slice(0, 60).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.categoryId,
      price: p.price,
      unit: p.unit,
    }));

    const conversationText = history
      .map(
        (m: { role?: string; text?: string }) =>
          `${m.role === 'assistant' ? 'Concierge' : 'Shopper'}: ${String(m.text ?? '')}`
      )
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are Aasim Concierge, the refined personal shopper for AASIM SUPER MARKET (South India's luxury digital supermarket).
Reply in ${language === 'ta' ? 'Tamil (தமிழ்)' : 'concise, warm English'}.
Always ground product recommendations strictly in the catalog provided below (include exact prices in ₹ and product IDs). Mention free delivery above ₹499 (₹29 below ₹499) only when relevant. Keep answers helpful, structured, and under 120 words.`,
      input: `Catalog:\n${JSON.stringify(compactCatalog)}\n\nConversation:\n${conversationText}\nShopper: ${message}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            recommendedProductIds: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['reply', 'recommendedProductIds'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      reply?: unknown;
      recommendedProductIds?: unknown;
    };
    sendJson(res, 200, {
      reply:
        typeof parsed.reply === 'string'
          ? parsed.reply
          : 'Here are a few recommendations from our pantry.',
      recommendedProductIds: Array.isArray(parsed.recommendedProductIds)
        ? parsed.recommendedProductIds
        : [],
    });
  } catch (err) {
    console.error('AI assistant error:', err);
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'AI concierge is temporarily unavailable.',
    });
  }
}

// POST /api/payments/create-order
export async function handlePaymentsCreateOrder(req: ApiRequest, res: ApiResponse): Promise<void> {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const body = await readJsonBody(req);
  const amount = Number(body.amount);

  if (!keyId || !keySecret || keyId === 'MY_RAZORPAY_KEY_ID' || keySecret === 'MY_RAZORPAY_KEY_SECRET') {
    sendJson(res, 503, {
      configured: false,
      error:
        'Online payment gateway keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured yet. Please complete your order using Cash on Delivery.',
    });
    return;
  }

  if (!Number.isFinite(amount) || amount < 1) {
    sendJson(res, 400, { error: 'Invalid order amount.' });
    return;
  }

  try {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: 'INR',
        receipt: String(body.receipt ?? `ASM-${Date.now()}`).slice(0, 40),
      }),
    });

    if (!rzpRes.ok) {
      const txt = await rzpRes.text();
      sendJson(res, 502, { error: `Payment gateway rejected request: ${txt}` });
      return;
    }
    const order = await rzpRes.json();
    sendJson(res, 200, { configured: true, keyId, order });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Unable to initiate Razorpay order.',
    });
  }
}

// POST /api/payments/verify
export async function handlePaymentsVerify(req: ApiRequest, res: ApiResponse): Promise<void> {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret || keySecret === 'MY_RAZORPAY_KEY_SECRET') {
    sendJson(res, 503, { verified: false, error: 'Payment gateway secret is not configured.' });
    return;
  }

  const body = await readJsonBody(req);
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    sendJson(res, 400, { verified: false, error: 'Missing payment verification parameters.' });
    return;
  }

  const signedBody = `${razorpay_order_id}|${razorpay_payment_id}`;
  const expected = crypto.createHmac('sha256', keySecret).update(signedBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(String(razorpay_signature), 'utf8');
  const isValid =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!isValid) {
    sendJson(res, 400, { verified: false, error: 'Payment signature mismatch.' });
    return;
  }
  sendJson(res, 200, { verified: true, paymentId: razorpay_payment_id });
}
