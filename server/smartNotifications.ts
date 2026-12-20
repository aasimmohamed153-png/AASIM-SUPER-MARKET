import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import {
  buildCustomerOrderEmailHtml,
  buildCustomerOrderEmailSubject,
  getCustomerOrderEmailCopy,
  type OrderEmailItem,
  type OrderEmailNotificationType,
} from './emailTemplate.js';
import {
  getNotificationConfig,
  maskEmail,
  sendResendEmail,
  verifyResendSenderDomain,
} from './handlers.js';

export type SmartApiRequest = IncomingMessage & {
  body?: unknown;
  query?: unknown;
  rawBody?: string | Buffer;
};

export type SmartApiResponse = ServerResponse & {
  status?: (code: number) => SmartApiResponse;
  json?: (data: unknown) => SmartApiResponse | void;
};

export type EmailDeliveryStatus =
  | 'disabled'
  | 'pending'
  | 'simulated_sent'
  | 'sent'
  | 'failed'
  | 'skipped_duplicate'
  | 'skipped_no_consent'
  | 'skipped_unsupported_status';

export type { OrderEmailNotificationType };

export interface SmartNotificationEvent {
  id: string;
  orderId: string;
  orderNumber: string;
  notificationType: OrderEmailNotificationType;
  type: 'admin_email' | 'customer_email';
  status: EmailDeliveryStatus;
  channel: 'resend_email';
  recipientMasked: string;
  subjectPreview: string;
  messagePreview: string;
  providerId?: string;
  errorMessage?: string;
  testMode: boolean;
  timestamp: string;
}

export interface SmartNotificationRecord {
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  maskedCustomerEmail: string;
  adminEmail: string;
  deliveryLocation: string;
  grandTotal: number;
  notificationConsent: boolean;
  notificationType: OrderEmailNotificationType;
  adminEmailStatus: EmailDeliveryStatus;
  adminEmailProviderId?: string;
  adminEmailError?: string;
  adminEmailAt?: string;
  customerEmailStatus: EmailDeliveryStatus;
  customerEmailProviderId?: string;
  customerEmailSubject?: string;
  customerEmailMessage?: string;
  customerEmailError?: string;
  customerEmailAt?: string;
  customerEmailHistory: Partial<Record<OrderEmailNotificationType, EmailDeliveryStatus>>;
  lastError?: string;
  testMode: boolean;
  attempts: {
    adminEmail: number;
    customerEmail: number;
    byType: Partial<Record<OrderEmailNotificationType, number>>;
  };
  events: SmartNotificationEvent[];
  updatedAt: string;
}

export interface SmartNotificationProviderConfig {
  enabled: boolean;
  testMode: boolean;
  rawTestMode: string;
  provider: 'resend';
  adminEmail: string;
  fromEmail: string;
  senderDomain: string;
  isSandboxFrom: boolean;
  isPlaceholderFrom: boolean;
  apiKey: string;
  resendConfigured: boolean;
  fromConfigured: boolean;
  adminEmailConfigured: boolean;
}

// Cross-request in-memory store & idempotency locks (paired with Firestore smartNotificationLogs)
const recordsByOrderId = new Map<string, SmartNotificationRecord>();
const idempotencyKeys = new Set<string>();

export function resetSmartNotificationStoreForTests(): void {
  recordsByOrderId.clear();
  idempotencyKeys.clear();
}

export function clearSimulatedRecords(): number {
  let removed = 0;
  for (const [orderId, record] of Array.from(recordsByOrderId.entries())) {
    if (orderId.startsWith('sim_ord_') || record.orderNumber.startsWith('ASM-SIM-')) {
      recordsByOrderId.delete(orderId);
      removed += 1;
      for (const key of Array.from(idempotencyKeys)) {
        if (key.includes(orderId)) {
          idempotencyKeys.delete(key);
        }
      }
    }
  }
  return removed;
}

export function getSmartNotificationConfig(): SmartNotificationProviderConfig {
  const emailCfg = getNotificationConfig();
  // Email notifications are disabled by default (EMAIL_NOTIFICATIONS_ENABLED=false).
  const defaultMode = process.env.NODE_ENV === 'production' ? 'false' : 'true';
  const rawTestMode = (process.env.NOTIFICATION_TEST_MODE ?? defaultMode).trim().toLowerCase();
  const testMode = rawTestMode !== 'false';

  return {
    enabled: emailCfg.enabled,
    testMode,
    rawTestMode,
    provider: 'resend',
    adminEmail: emailCfg.adminEmail,
    fromEmail: emailCfg.fromEmail,
    senderDomain: emailCfg.senderDomain,
    isSandboxFrom: emailCfg.isSandboxFrom,
    isPlaceholderFrom: emailCfg.isPlaceholderFrom,
    apiKey: emailCfg.apiKey,
    resendConfigured: emailCfg.resendConfigured,
    fromConfigured: emailCfg.fromConfigured,
    adminEmailConfigured: emailCfg.adminEmailConfigured,
  };
}

export function normalizeEmailAddress(raw: unknown): string | null {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!email || email.length > 160) return null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  return email;
}

export function formatMaskedEmail(raw: string): string {
  const normalized = normalizeEmailAddress(raw);
  if (!normalized) {
    const clean = String(raw || '').trim();
    if (!clean) return 'Not provided';
    if (clean.includes('*')) return clean;
    return '***';
  }
  return maskEmail(normalized);
}

export function mapOrderStatusToEmailType(status: string): OrderEmailNotificationType | null {
  switch (String(status || '').trim().toLowerCase()) {
    case 'placed':
      return 'order_placed';
    case 'packed':
      return 'order_packed';
    case 'out_for_delivery':
      return 'out_for_delivery';
    case 'delivered':
      return 'order_delivered';
    default:
      return null;
  }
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

function makeEventId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function getOrCreateRecord(params: {
  orderId: string;
  orderNumber: string;
  userId?: string;
  customerName?: string;
  customerEmail?: string;
  deliveryLocation?: string;
  grandTotal?: number;
  notificationConsent?: boolean;
  notificationType: OrderEmailNotificationType;
}): SmartNotificationRecord {
  const cfg = getSmartNotificationConfig();
  const normalizedCustomerEmail = normalizeEmailAddress(params.customerEmail) || '';
  const maskedCustomer = formatMaskedEmail(params.customerEmail || '');
  const existing = recordsByOrderId.get(params.orderId);
  if (existing) {
    if (params.customerName) existing.customerName = params.customerName;
    if (params.customerEmail) {
      existing.customerEmail = normalizedCustomerEmail || params.customerEmail.trim().slice(0, 160);
      existing.maskedCustomerEmail = maskedCustomer;
    }
    if (params.deliveryLocation) existing.deliveryLocation = params.deliveryLocation;
    if (typeof params.grandTotal === 'number') existing.grandTotal = params.grandTotal;
    if (typeof params.notificationConsent === 'boolean') {
      existing.notificationConsent = params.notificationConsent;
    }
    if (params.userId) existing.userId = params.userId;
    return existing;
  }

  const now = new Date().toISOString();
  const record: SmartNotificationRecord = {
    orderId: params.orderId,
    orderNumber: params.orderNumber,
    userId: params.userId || '',
    customerName: params.customerName || 'Customer',
    customerEmail: normalizedCustomerEmail || String(params.customerEmail || '').trim().slice(0, 160),
    maskedCustomerEmail: maskedCustomer,
    adminEmail: formatMaskedEmail(cfg.adminEmail),
    deliveryLocation: params.deliveryLocation || '',
    grandTotal: Number.isFinite(params.grandTotal) ? Number(params.grandTotal) : 0,
    notificationConsent: Boolean(params.notificationConsent),
    notificationType: params.notificationType,
    adminEmailStatus: 'pending',
    customerEmailStatus: 'pending',
    customerEmailHistory: {},
    testMode: cfg.testMode,
    attempts: {
      adminEmail: 0,
      customerEmail: 0,
      byType: {},
    },
    events: [],
    updatedAt: now,
  };
  recordsByOrderId.set(params.orderId, record);
  return record;
}

function appendEvent(
  record: SmartNotificationRecord,
  event: Omit<SmartNotificationEvent, 'id' | 'timestamp'>
): void {
  record.events.unshift({
    id: makeEventId(event.type),
    timestamp: new Date().toISOString(),
    ...event,
  });
  if (record.events.length > 30) {
    record.events = record.events.slice(0, 30);
  }
  record.updatedAt = new Date().toISOString();
}

export interface OrderEmailDispatchInput {
  orderId: string;
  orderNumber: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  addressLine?: string;
  city?: string;
  pincode?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  couponCode?: string;
  subtotal?: number;
  discount?: number;
  gstTotal?: number;
  deliveryFee?: number;
  grandTotal: number;
  orderDateIso?: string;
  items?: OrderEmailItem[];
  notificationConsent: boolean;
}

async function dispatchCustomerEmail(params: {
  record: SmartNotificationRecord;
  cfg: SmartNotificationProviderConfig;
  input: OrderEmailDispatchInput;
  notificationType: OrderEmailNotificationType;
}): Promise<{
  status: EmailDeliveryStatus;
  duplicate: boolean;
  providerId?: string;
  subject?: string;
  message?: string;
  errorMessage?: string;
  blockedByConfig?: boolean;
}> {
  const { record, cfg, input, notificationType } = params;
  const normalizedEmail = normalizeEmailAddress(input.customerEmail);
  record.notificationType = notificationType;
  record.maskedCustomerEmail = formatMaskedEmail(input.customerEmail);

  if (!cfg.enabled) {
    record.customerEmailStatus = 'disabled';
    record.customerEmailError = undefined;
    record.customerEmailHistory[notificationType] = 'disabled';
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_email',
      status: 'disabled',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: buildCustomerOrderEmailSubject(notificationType, record.orderNumber, false),
      messagePreview: 'Email notifications are disabled. No delivery attempted.',
      testMode: false,
    });
    return { status: 'disabled', duplicate: false };
  }

  const lockKey = `customer_email:${record.orderId}:${notificationType}`;
  if (idempotencyKeys.has(lockKey)) {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_email',
      status: 'skipped_duplicate',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: buildCustomerOrderEmailSubject(notificationType, record.orderNumber, cfg.testMode),
      messagePreview: `Duplicate ${notificationType} customer email blocked by idempotency lock.`,
      testMode: cfg.testMode,
    });
    return {
      status: 'skipped_duplicate',
      duplicate: true,
      providerId: record.customerEmailProviderId,
      subject: record.customerEmailSubject,
      message: record.customerEmailMessage,
    };
  }

  if (!input.notificationConsent) {
    record.customerEmailStatus = 'skipped_no_consent';
    record.customerEmailHistory[notificationType] = 'skipped_no_consent';
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_email',
      status: 'skipped_no_consent',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: buildCustomerOrderEmailSubject(notificationType, record.orderNumber, cfg.testMode),
      messagePreview: 'Customer has not opted in to transactional order email updates.',
      testMode: cfg.testMode,
    });
    return { status: 'skipped_no_consent', duplicate: false };
  }

  if (!normalizedEmail) {
    const err = 'Missing or invalid customer email address for order email notification.';
    record.customerEmailStatus = 'failed';
    record.customerEmailError = err;
    record.customerEmailHistory[notificationType] = 'failed';
    record.lastError = err;
    record.attempts.customerEmail += 1;
    record.attempts.byType[notificationType] = (record.attempts.byType[notificationType] || 0) + 1;
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_email',
      status: 'failed',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: buildCustomerOrderEmailSubject(notificationType, record.orderNumber, cfg.testMode),
      messagePreview: 'Customer email skipped due to missing or invalid email address.',
      errorMessage: err,
      testMode: cfg.testMode,
    });
    return { status: 'failed', duplicate: false, errorMessage: err };
  }

  const copy = getCustomerOrderEmailCopy(notificationType);
  const subject = buildCustomerOrderEmailSubject(notificationType, record.orderNumber, cfg.testMode);
  const html = buildCustomerOrderEmailHtml({
    orderId: record.orderId,
    orderNumber: record.orderNumber,
    notificationType,
    customerName: input.customerName.trim().slice(0, 100) || 'Customer',
    customerEmail: normalizedEmail,
    addressLine: input.addressLine ? input.addressLine.trim().slice(0, 240) : undefined,
    city: input.city ? input.city.trim().slice(0, 80) : undefined,
    pincode: input.pincode ? input.pincode.trim().slice(0, 10) : undefined,
    paymentMethod: input.paymentMethod ? input.paymentMethod.trim().slice(0, 20) : undefined,
    paymentStatus: input.paymentStatus ? input.paymentStatus.trim().slice(0, 20) : undefined,
    couponCode: input.couponCode ? input.couponCode.trim().slice(0, 32) : undefined,
    subtotal: input.subtotal,
    discount: input.discount,
    gstTotal: input.gstTotal,
    deliveryFee: input.deliveryFee,
    grandTotal: input.grandTotal,
    orderDateFormatted: formatOrderDateIST(input.orderDateIso),
    items: input.items,
    isTest: cfg.testMode,
  });

  if (cfg.testMode) {
    // Safe Test Mode: render & validate template without making any Resend network call
    void html;
    const providerId = `SIM_EMAIL_CUST_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    idempotencyKeys.add(lockKey);

    record.testMode = true;
    record.customerEmailStatus = 'simulated_sent';
    record.customerEmailProviderId = providerId;
    record.customerEmailSubject = subject;
    record.customerEmailMessage = copy.message;
    record.customerEmailError = undefined;
    record.customerEmailAt = new Date().toISOString();
    record.customerEmailHistory[notificationType] = 'simulated_sent';
    record.attempts.customerEmail += 1;
    record.attempts.byType[notificationType] = (record.attempts.byType[notificationType] || 0) + 1;

    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_email',
      status: 'simulated_sent',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: subject,
      messagePreview: copy.message,
      providerId,
      testMode: true,
    });

    return {
      status: 'simulated_sent',
      duplicate: false,
      providerId,
      subject,
      message: copy.message,
    };
  }

  // Live mode: enforce strict production safety check before attempting delivery
  const verification = await verifyResendSenderDomain();
  if (!verification.ready) {
    const errMsg = verification.issues.join(' ').slice(0, 380) || 'Resend production email configuration is incomplete.';
    record.testMode = false;
    record.customerEmailStatus = 'failed';
    record.customerEmailError = errMsg;
    record.customerEmailSubject = subject;
    record.customerEmailMessage = copy.message;
    record.customerEmailHistory[notificationType] = 'failed';
    record.lastError = errMsg;
    record.attempts.customerEmail += 1;
    record.attempts.byType[notificationType] = (record.attempts.byType[notificationType] || 0) + 1;

    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_email',
      status: 'failed',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: subject,
      messagePreview: 'Blocked by production safety check before delivery attempt.',
      errorMessage: errMsg,
      testMode: false,
    });

    return {
      status: 'failed',
      duplicate: false,
      subject,
      message: copy.message,
      errorMessage: errMsg,
      blockedByConfig: true,
    };
  }

  try {
    const { id: providerId } = await sendResendEmail({
      apiKey: cfg.apiKey,
      from: cfg.fromEmail,
      to: normalizedEmail,
      subject,
      html,
      idempotencyKey: `aasim-customer-${record.orderId}-${notificationType}`,
    });
    idempotencyKeys.add(lockKey);

    record.testMode = false;
    record.customerEmailStatus = 'sent';
    record.customerEmailProviderId = providerId;
    record.customerEmailSubject = subject;
    record.customerEmailMessage = copy.message;
    record.customerEmailError = undefined;
    record.customerEmailAt = new Date().toISOString();
    record.customerEmailHistory[notificationType] = 'sent';
    record.attempts.customerEmail += 1;
    record.attempts.byType[notificationType] = (record.attempts.byType[notificationType] || 0) + 1;

    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_email',
      status: 'sent',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: subject,
      messagePreview: copy.message,
      providerId,
      testMode: false,
    });

    return {
      status: 'sent',
      duplicate: false,
      providerId,
      subject,
      message: copy.message,
    };
  } catch (err) {
    const errMsg = (
      err instanceof Error ? err.message : 'Unable to send customer email via Resend.'
    ).slice(0, 380);
    record.testMode = false;
    record.customerEmailStatus = 'failed';
    record.customerEmailError = errMsg;
    record.customerEmailSubject = subject;
    record.customerEmailMessage = copy.message;
    record.customerEmailHistory[notificationType] = 'failed';
    record.lastError = errMsg;
    record.attempts.customerEmail += 1;
    record.attempts.byType[notificationType] = (record.attempts.byType[notificationType] || 0) + 1;

    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_email',
      status: 'failed',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: subject,
      messagePreview: copy.message,
      errorMessage: errMsg,
      testMode: false,
    });

    return {
      status: 'failed',
      duplicate: false,
      subject,
      message: copy.message,
      errorMessage: errMsg,
    };
  }
}

export async function triggerNewOrderEmailNotifications(
  input: OrderEmailDispatchInput & { userId: string }
): Promise<{
  ok: boolean;
  status: EmailDeliveryStatus;
  customerStatus: EmailDeliveryStatus;
  duplicate: boolean;
  customerDuplicate: boolean;
  testMode: boolean;
  error?: string;
  blockedByConfig?: boolean;
  record: SmartNotificationRecord;
}> {
  const cfg = getSmartNotificationConfig();
  const deliveryLocation = [input.city, input.pincode].filter(Boolean).join(' - ');
  const record = getOrCreateRecord({
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    userId: input.userId,
    customerName: input.customerName.trim().slice(0, 100),
    customerEmail: input.customerEmail,
    deliveryLocation,
    grandTotal: input.grandTotal,
    notificationConsent: Boolean(input.notificationConsent),
    notificationType: 'order_placed',
  });

  // Track admin alert status (actual admin alert is dispatched via /api/notifications/new-order)
  const adminLockKey = `admin_email:${input.orderId}`;
  let adminDuplicate = false;
  let adminResultStatus: EmailDeliveryStatus = record.adminEmailStatus;

  if (!cfg.enabled) {
    adminResultStatus = 'disabled';
    record.adminEmailStatus = 'disabled';
    record.adminEmailProviderId = undefined;
    record.adminEmailError = undefined;
    record.lastError = undefined;
    record.testMode = false;
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType: 'order_placed',
      type: 'admin_email',
      status: 'disabled',
      channel: 'resend_email',
      recipientMasked: record.adminEmail,
      subjectPreview: `New Order Received - ${record.orderNumber}`,
      messagePreview: 'Email notifications are disabled. No delivery attempted.',
      testMode: false,
    });
  } else if (idempotencyKeys.has(adminLockKey)) {
    adminDuplicate = true;
    adminResultStatus = 'skipped_duplicate';
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType: 'order_placed',
      type: 'admin_email',
      status: 'skipped_duplicate',
      channel: 'resend_email',
      recipientMasked: record.adminEmail,
      subjectPreview: `New Order Received - ${record.orderNumber}`,
      messagePreview: 'Duplicate admin order email tracked by idempotency lock.',
      testMode: cfg.testMode,
    });
  } else {
    idempotencyKeys.add(adminLockKey);
    const adminProviderId = cfg.testMode
      ? `SIM_EMAIL_ADMIN_${crypto.randomBytes(5).toString('hex').toUpperCase()}`
      : 'delegated_resend_api';
    adminResultStatus = cfg.testMode ? 'simulated_sent' : 'pending';
    record.adminEmailStatus = adminResultStatus;
    record.adminEmailProviderId = adminProviderId;
    record.adminEmailError = undefined;
    record.adminEmailAt = new Date().toISOString();
    record.attempts.adminEmail += 1;
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType: 'order_placed',
      type: 'admin_email',
      status: adminResultStatus,
      channel: 'resend_email',
      recipientMasked: record.adminEmail,
      subjectPreview: `New Order Received - ${record.orderNumber}`,
      messagePreview: cfg.testMode
        ? 'Admin new-order alert email simulated in Safe Test Mode.'
        : 'Admin new-order alert handled by /api/notifications/new-order.',
      providerId: adminProviderId,
      testMode: cfg.testMode,
    });
  }

  const customerRes = await dispatchCustomerEmail({
    record,
    cfg,
    input,
    notificationType: 'order_placed',
  });

  const ok = customerRes.status !== 'failed';
  return {
    ok,
    status: adminResultStatus,
    customerStatus: customerRes.status,
    duplicate: adminDuplicate,
    customerDuplicate: customerRes.duplicate,
    testMode: cfg.testMode,
    error: customerRes.errorMessage,
    blockedByConfig: customerRes.blockedByConfig,
    record: structuredClone(record),
  };
}

export async function triggerOrderStatusCustomerEmail(
  input: OrderEmailDispatchInput & {
    previousStatus: string;
    nextStatus: string;
  }
): Promise<{
  ok: boolean;
  status: EmailDeliveryStatus;
  notificationType: OrderEmailNotificationType | null;
  duplicate: boolean;
  testMode: boolean;
  providerId?: string;
  error?: string;
  blockedByConfig?: boolean;
  record: SmartNotificationRecord;
}> {
  const cfg = getSmartNotificationConfig();
  const nextLower = String(input.nextStatus || '').trim().toLowerCase();
  const prevLower = String(input.previousStatus || '').trim().toLowerCase();
  const targetType = mapOrderStatusToEmailType(nextLower);

  const deliveryLocation = [input.city, input.pincode].filter(Boolean).join(' - ');
  const record = getOrCreateRecord({
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    userId: input.userId,
    customerName: input.customerName.trim().slice(0, 100),
    customerEmail: input.customerEmail,
    deliveryLocation,
    grandTotal: input.grandTotal,
    notificationConsent: input.notificationConsent,
    notificationType: targetType || 'order_placed',
  });

  // Only packed, out_for_delivery, and delivered trigger status-change customer emails
  if (!targetType || targetType === 'order_placed') {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType: record.notificationType,
      type: 'customer_email',
      status: 'skipped_unsupported_status',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: `Status changed to ${nextLower || 'unknown'}`,
      messagePreview: `Ignored non-email status transition (${prevLower} -> ${nextLower}).`,
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      status: 'skipped_unsupported_status',
      notificationType: null,
      duplicate: false,
      testMode: cfg.testMode,
      record: structuredClone(record),
    };
  }

  if (prevLower === nextLower) {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType: targetType,
      type: 'customer_email',
      status: 'skipped_duplicate',
      channel: 'resend_email',
      recipientMasked: record.maskedCustomerEmail,
      subjectPreview: buildCustomerOrderEmailSubject(targetType, record.orderNumber, cfg.testMode),
      messagePreview: `Order was already "${nextLower}"; duplicate email blocked.`,
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      status: 'skipped_duplicate',
      notificationType: targetType,
      duplicate: true,
      testMode: cfg.testMode,
      providerId: record.customerEmailProviderId,
      record: structuredClone(record),
    };
  }

  const res = await dispatchCustomerEmail({
    record,
    cfg,
    input,
    notificationType: targetType,
  });

  return {
    ok: res.status !== 'failed',
    status: res.status,
    notificationType: targetType,
    duplicate: res.duplicate,
    testMode: cfg.testMode,
    providerId: res.providerId,
    error: res.errorMessage,
    blockedByConfig: res.blockedByConfig,
    record: structuredClone(record),
  };
}

export function listSmartNotificationRecords(): SmartNotificationRecord[] {
  return Array.from(recordsByOrderId.values())
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 100)
    .map((r) => structuredClone(r));
}

export async function getSmartNotificationStatusSummary(isAdmin: boolean) {
  const cfg = getSmartNotificationConfig();
  const verification = await verifyResendSenderDomain();
  return {
    enabled: cfg.enabled,
    disabled: !cfg.enabled,
    testMode: cfg.enabled ? cfg.testMode : false,
    provider: 'resend',
    channel: 'email_only',
    resendConfigured: cfg.enabled && cfg.resendConfigured,
    fromConfigured: cfg.enabled && cfg.fromConfigured,
    isSandboxFrom: cfg.enabled ? cfg.isSandboxFrom : false,
    senderDomain: isAdmin && cfg.enabled ? cfg.senderDomain : undefined,
    senderDomainVerified: verification.verified,
    senderDomainStatus: verification.status,
    productionReady: cfg.enabled && !cfg.testMode && verification.ready,
    configIssues: verification.issues,
    adminEmailConfigured: cfg.adminEmailConfigured,
    adminEmailHint: isAdmin ? cfg.adminEmail : formatMaskedEmail(cfg.adminEmail),
    fromSender: isAdmin && cfg.enabled ? cfg.fromEmail : undefined,
    recordCount: recordsByOrderId.size,
  };
}
