import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

export type SmartApiRequest = IncomingMessage & {
  body?: unknown;
  query?: unknown;
  rawBody?: string | Buffer;
};

export type SmartApiResponse = ServerResponse & {
  status?: (code: number) => SmartApiResponse;
  json?: (data: unknown) => SmartApiResponse | void;
};

export type SmsDeliveryStatus =
  | 'pending'
  | 'simulated_sent'
  | 'sent'
  | 'failed'
  | 'skipped_duplicate'
  | 'skipped_no_consent'
  | 'skipped_unsupported_status';

export type OrderSmsNotificationType =
  | 'order_placed'
  | 'order_packed'
  | 'out_for_delivery'
  | 'order_delivered';

export type OrderSmsStatusTarget = 'packed' | 'out_for_delivery' | 'delivered';

export interface SmartNotificationEvent {
  id: string;
  orderId: string;
  orderNumber: string;
  notificationType: OrderSmsNotificationType;
  type: 'admin_sms' | 'customer_sms' | 'sms_webhook';
  status: string;
  channel: 'exotel_sms' | 'webhook';
  recipientMasked: string;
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
  maskedCustomerPhone: string;
  adminPhone: string;
  deliveryLocation: string;
  grandTotal: number;
  notificationConsent: boolean;
  notificationType: OrderSmsNotificationType;
  adminSmsStatus: SmsDeliveryStatus;
  adminSmsProviderId?: string;
  adminSmsMessage?: string;
  adminSmsError?: string;
  adminSmsAt?: string;
  customerSmsStatus: SmsDeliveryStatus;
  customerSmsProviderId?: string;
  customerSmsMessage?: string;
  customerSmsError?: string;
  customerSmsAt?: string;
  customerSmsHistory: Partial<Record<OrderSmsNotificationType, SmsDeliveryStatus>>;
  lastError?: string;
  testMode: boolean;
  attempts: {
    adminSms: number;
    customerSms: number;
    byType: Partial<Record<OrderSmsNotificationType, number>>;
  };
  events: SmartNotificationEvent[];
  updatedAt: string;
}

export interface SmartNotificationProviderConfig {
  testMode: boolean;
  adminPhone: string;
  exotelAccountSid: string;
  exotelApiKey: string;
  exotelApiToken: string;
  exotelSubdomain: string;
  exotelSmsSenderId: string;
  exotelDltEntityId: string;
  exotelDltTemplateAdminOrder: string;
  exotelDltTemplateCustomerOrderPlaced: string;
  exotelDltTemplateCustomerPacked: string;
  exotelDltTemplateCustomerOutForDelivery: string;
  exotelDltTemplateCustomerDelivered: string;
  exotelWebhookSecret: string;
  appUrl: string;
  exotelConfigured: boolean;
  adminPhoneConfigured: boolean;
}

// Ephemeral in-memory secret used ONLY in Safe Test Mode when EXOTEL_WEBHOOK_SECRET is unset
const ephemeralTestWebhookSecret = crypto.randomBytes(32).toString('hex');

// Cross-request in-memory store & idempotency locks (paired with Firestore smartNotificationLogs)
const recordsByOrderId = new Map<string, SmartNotificationRecord>();
const idempotencyKeys = new Set<string>();
const smsSidToOrderTarget = new Map<
  string,
  { orderId: string; target: 'admin' | 'customer'; notificationType: OrderSmsNotificationType }
>();

export function resetSmartNotificationStoreForTests(): void {
  recordsByOrderId.clear();
  idempotencyKeys.clear();
  smsSidToOrderTarget.clear();
}

export function clearSimulatedRecords(): number {
  let removed = 0;
  for (const [orderId, record] of Array.from(recordsByOrderId.entries())) {
    if (orderId.startsWith('sim_ord_') || record.orderNumber.startsWith('ASM-SIM-')) {
      recordsByOrderId.delete(orderId);
      removed += 1;
      for (const [sid, meta] of Array.from(smsSidToOrderTarget.entries())) {
        if (meta.orderId === orderId) {
          smsSidToOrderTarget.delete(sid);
        }
      }
      for (const key of Array.from(idempotencyKeys)) {
        if (
          key.includes(orderId) ||
          (record.adminSmsProviderId && key.includes(record.adminSmsProviderId)) ||
          (record.customerSmsProviderId && key.includes(record.customerSmsProviderId))
        ) {
          idempotencyKeys.delete(key);
        }
      }
    }
  }
  return removed;
}

export function getSmartNotificationConfig(): SmartNotificationProviderConfig {
  const rawMode = (process.env.NOTIFICATION_TEST_MODE ?? 'true').trim().toLowerCase();
  const exotelAccountSid = (process.env.EXOTEL_ACCOUNT_SID || '').trim();
  const exotelApiKey = (process.env.EXOTEL_API_KEY || '').trim();
  const exotelApiToken = (process.env.EXOTEL_API_TOKEN || '').trim();
  const exotelSubdomain = (process.env.EXOTEL_SUBDOMAIN || 'api.in.exotel.com').trim();
  const exotelSmsSenderId = (process.env.EXOTEL_SMS_SENDER_ID || '').trim();
  const exotelDltEntityId = (process.env.EXOTEL_DLT_ENTITY_ID || '').trim();
  const exotelDltTemplateAdminOrder = (process.env.EXOTEL_DLT_TEMPLATE_ADMIN_NEW_ORDER || '').trim();
  const exotelDltTemplateCustomerOrderPlaced = (
    process.env.EXOTEL_DLT_TEMPLATE_CUSTOMER_ORDER_PLACED || ''
  ).trim();
  const exotelDltTemplateCustomerPacked = (
    process.env.EXOTEL_DLT_TEMPLATE_CUSTOMER_PACKED || ''
  ).trim();
  const exotelDltTemplateCustomerOutForDelivery = (
    process.env.EXOTEL_DLT_TEMPLATE_CUSTOMER_OUT_FOR_DELIVERY || ''
  ).trim();
  const exotelDltTemplateCustomerDelivered = (
    process.env.EXOTEL_DLT_TEMPLATE_CUSTOMER_DELIVERED || ''
  ).trim();
  const exotelWebhookSecret = (process.env.EXOTEL_WEBHOOK_SECRET || '').trim();
  const adminPhone = (process.env.ADMIN_NOTIFICATION_PHONE || '').trim();
  const appUrl = (process.env.APP_URL || '').trim();

  const exotelConfigured = Boolean(
    exotelAccountSid && exotelApiKey && exotelApiToken && exotelSmsSenderId
  );

  // Safe Test Mode stays ON whenever NOTIFICATION_TEST_MODE !== 'false' OR credentials are missing
  const testMode = rawMode !== 'false' || !exotelConfigured;

  return {
    testMode,
    adminPhone,
    exotelAccountSid,
    exotelApiKey,
    exotelApiToken,
    exotelSubdomain,
    exotelSmsSenderId,
    exotelDltEntityId,
    exotelDltTemplateAdminOrder,
    exotelDltTemplateCustomerOrderPlaced,
    exotelDltTemplateCustomerPacked,
    exotelDltTemplateCustomerOutForDelivery,
    exotelDltTemplateCustomerDelivered,
    exotelWebhookSecret,
    appUrl,
    exotelConfigured,
    adminPhoneConfigured: Boolean(normalizeIndianPhone(adminPhone)),
  };
}

export function getActiveWebhookSecret(): string {
  const cfg = getSmartNotificationConfig();
  return cfg.exotelWebhookSecret || ephemeralTestWebhookSecret;
}

export function normalizeIndianPhone(raw: unknown): string | null {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return `+${digits}`;
  }
  if (/^0[6-9]\d{9}$/.test(digits)) {
    return `+91${digits.slice(1)}`;
  }
  return null;
}

export function maskPhoneNumber(phone: string): string {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) {
    const clean = String(phone || '').trim();
    if (!clean) return 'Not provided';
    if (clean.includes('*')) return clean;
    return clean.length <= 4 ? '***' : `${clean.slice(0, 2)}*****${clean.slice(-2)}`;
  }
  return `${normalized.slice(0, 5)}*****${normalized.slice(-3)}`;
}

export function mapOrderStatusToSmsType(status: string): OrderSmsNotificationType | null {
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

export function buildAdminNewOrderSmsText(params: {
  orderNumber: string;
  customerName: string;
  grandTotal: number;
  deliveryLocation: string;
}): string {
  const safeName = params.customerName.trim().slice(0, 40) || 'Customer';
  const safeOrder = params.orderNumber.trim().slice(0, 32);
  const safeLoc = params.deliveryLocation.trim().slice(0, 60) || 'India';
  const safeTotal = Number.isFinite(params.grandTotal) ? Math.round(params.grandTotal) : 0;
  return `AASIM SUPER MARKET: New Order #${safeOrder} | Customer: ${safeName} | Total: Rs.${safeTotal} | Delivery: ${safeLoc}`;
}

export function buildCustomerOrderSmsText(
  notificationType: OrderSmsNotificationType,
  orderNumber: string
): string {
  const safeOrder = orderNumber.trim().slice(0, 32);
  switch (notificationType) {
    case 'order_placed':
      return `AASIM SUPER MARKET: Order #${safeOrder} confirmed! Thank you for shopping with us. We will update you by SMS as soon as it is packed.`;
    case 'order_packed':
      return `AASIM SUPER MARKET: Your order #${safeOrder} has been packed and is getting ready for dispatch.`;
    case 'out_for_delivery':
      return `AASIM SUPER MARKET: Your order #${safeOrder} is out for delivery and will reach you soon.`;
    case 'order_delivered':
      return `AASIM SUPER MARKET: Your order #${safeOrder} has been delivered. Thank you for choosing AASIM SUPER MARKET!`;
  }
}

function getDltTemplateForType(
  cfg: SmartNotificationProviderConfig,
  notificationType: OrderSmsNotificationType
): string {
  switch (notificationType) {
    case 'order_placed':
      return cfg.exotelDltTemplateCustomerOrderPlaced;
    case 'order_packed':
      return cfg.exotelDltTemplateCustomerPacked;
    case 'out_for_delivery':
      return cfg.exotelDltTemplateCustomerOutForDelivery;
    case 'order_delivered':
      return cfg.exotelDltTemplateCustomerDelivered;
  }
}

// Exotel transactional SMS payload builder (ready for production, NOT invoked in Safe Test Mode)
export function buildExotelSmsPayload(
  cfg: SmartNotificationProviderConfig,
  to: string,
  body: string,
  dltTemplateId: string
) {
  return {
    url: `https://${cfg.exotelSubdomain}/v1/Accounts/${cfg.exotelAccountSid || '{SID}'}/Sms/send.json`,
    method: 'POST',
    fields: {
      From: cfg.exotelSmsSenderId || '{SENDER_ID}',
      To: to,
      Body: body,
      DltEntityId: cfg.exotelDltEntityId || '{DLT_ENTITY_ID}',
      DltTemplateId: dltTemplateId || '{DLT_TEMPLATE_ID}',
      SmsType: 'transactional',
      StatusCallback: cfg.appUrl ? `${cfg.appUrl}/api/smart-notifications/webhook` : undefined,
    },
  };
}

// HMAC-SHA256 webhook signature helpers (constant-time verification on raw body)
export function signWebhookPayload(rawBody: string | Buffer, secret: string): string {
  const mac = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return `sha256=${mac}`;
}

export function verifyWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = signWebhookPayload(rawBody, secret);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signatureHeader.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

function makeEventId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function getOrCreateRecord(params: {
  orderId: string;
  orderNumber: string;
  userId?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryLocation?: string;
  grandTotal?: number;
  notificationConsent?: boolean;
  notificationType: OrderSmsNotificationType;
}): SmartNotificationRecord {
  const cfg = getSmartNotificationConfig();
  const maskedPhone = maskPhoneNumber(params.customerPhone || '');
  const existing = recordsByOrderId.get(params.orderId);
  if (existing) {
    if (params.customerName) existing.customerName = params.customerName;
    if (params.customerPhone) existing.maskedCustomerPhone = maskedPhone;
    if (params.deliveryLocation) existing.deliveryLocation = params.deliveryLocation;
    if (typeof params.grandTotal === 'number') existing.grandTotal = params.grandTotal;
    if (typeof params.notificationConsent === 'boolean') {
      existing.notificationConsent = params.notificationConsent;
    }
    if (params.userId) existing.userId = params.userId;
    return existing;
  }

  const now = new Date().toISOString();
  const adminPhone =
    normalizeIndianPhone(cfg.adminPhone) || (cfg.testMode ? '+919000000000 (TEST)' : 'UNCONFIGURED');
  const record: SmartNotificationRecord = {
    orderId: params.orderId,
    orderNumber: params.orderNumber,
    userId: params.userId || '',
    customerName: params.customerName || 'Customer',
    maskedCustomerPhone: maskedPhone,
    adminPhone: maskPhoneNumber(adminPhone) + (adminPhone.includes('(TEST)') ? ' (TEST)' : ''),
    deliveryLocation: params.deliveryLocation || '',
    grandTotal: Number.isFinite(params.grandTotal) ? Number(params.grandTotal) : 0,
    notificationConsent: Boolean(params.notificationConsent),
    notificationType: params.notificationType,
    adminSmsStatus: 'pending',
    customerSmsStatus: 'pending',
    customerSmsHistory: {},
    testMode: cfg.testMode,
    attempts: {
      adminSms: 0,
      customerSms: 0,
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

export function triggerNewOrderSmsNotifications(input: {
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  city: string;
  pincode: string;
  grandTotal: number;
  notificationConsent?: boolean;
}): {
  ok: boolean;
  status: SmsDeliveryStatus;
  customerStatus: SmsDeliveryStatus;
  duplicate: boolean;
  customerDuplicate: boolean;
  testMode: boolean;
  record: SmartNotificationRecord;
} {
  const cfg = getSmartNotificationConfig();
  const normalizedCustomerPhone = normalizeIndianPhone(input.customerPhone);
  const deliveryLocation = [input.city, input.pincode].filter(Boolean).join(' - ');
  const record = getOrCreateRecord({
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    userId: input.userId,
    customerName: input.customerName.trim().slice(0, 100),
    customerPhone: normalizedCustomerPhone || input.customerPhone.trim().slice(0, 20),
    deliveryLocation,
    grandTotal: input.grandTotal,
    notificationConsent: Boolean(input.notificationConsent),
    notificationType: 'order_placed',
  });

  // 1) Admin new-order alert SMS (idempotent per orderId)
  const adminLockKey = `admin_sms:${input.orderId}`;
  let adminDuplicate = false;
  let adminResultStatus: SmsDeliveryStatus = record.adminSmsStatus;

  if (idempotencyKeys.has(adminLockKey)) {
    adminDuplicate = true;
    adminResultStatus = 'skipped_duplicate';
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType: 'order_placed',
      type: 'admin_sms',
      status: 'skipped_duplicate',
      channel: 'exotel_sms',
      recipientMasked: record.adminPhone,
      messagePreview: 'Duplicate admin new-order SMS ignored by idempotency lock.',
      testMode: cfg.testMode,
    });
  } else {
    const adminSmsBody = buildAdminNewOrderSmsText({
      orderNumber: record.orderNumber,
      customerName: record.customerName,
      grandTotal: record.grandTotal,
      deliveryLocation,
    });

    if (!cfg.testMode) {
      record.adminSmsStatus = 'failed';
      record.adminSmsError = 'Live Exotel SMS dispatch is not enabled in this Safe Test Mode build.';
      record.lastError = record.adminSmsError;
      record.attempts.adminSms += 1;
      adminResultStatus = 'failed';
      appendEvent(record, {
        orderId: record.orderId,
        orderNumber: record.orderNumber,
        notificationType: 'order_placed',
        type: 'admin_sms',
        status: 'failed',
        channel: 'exotel_sms',
        recipientMasked: record.adminPhone,
        messagePreview: adminSmsBody,
        errorMessage: record.adminSmsError,
        testMode: false,
      });
    } else {
      const adminTarget =
        normalizeIndianPhone(cfg.adminPhone) || '+919000000000';
      const providerId = `SIM_SMS_ADMIN_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
      idempotencyKeys.add(adminLockKey);
      smsSidToOrderTarget.set(providerId, {
        orderId: record.orderId,
        target: 'admin',
        notificationType: 'order_placed',
      });

      void buildExotelSmsPayload(
        cfg,
        adminTarget,
        adminSmsBody,
        cfg.exotelDltTemplateAdminOrder
      );

      record.testMode = true;
      record.adminSmsStatus = 'simulated_sent';
      record.adminSmsProviderId = providerId;
      record.adminSmsMessage = adminSmsBody;
      record.adminSmsError = undefined;
      record.adminSmsAt = new Date().toISOString();
      record.attempts.adminSms += 1;
      adminResultStatus = 'simulated_sent';
      appendEvent(record, {
        orderId: record.orderId,
        orderNumber: record.orderNumber,
        notificationType: 'order_placed',
        type: 'admin_sms',
        status: 'simulated_sent',
        channel: 'exotel_sms',
        recipientMasked: record.adminPhone,
        messagePreview: adminSmsBody,
        providerId,
        testMode: true,
      });
    }
  }

  // 2) Customer order confirmation SMS (respects consent & idempotent per orderId + order_placed)
  const customerRes = dispatchCustomerSms({
    record,
    cfg,
    rawPhone: input.customerPhone,
    notificationType: 'order_placed',
    notificationConsent: Boolean(input.notificationConsent),
  });

  const ok = adminResultStatus !== 'failed' && customerRes.status !== 'failed';
  return {
    ok,
    status: adminResultStatus,
    customerStatus: customerRes.status,
    duplicate: adminDuplicate,
    customerDuplicate: customerRes.duplicate,
    testMode: cfg.testMode,
    record: structuredClone(record),
  };
}

function dispatchCustomerSms(params: {
  record: SmartNotificationRecord;
  cfg: SmartNotificationProviderConfig;
  rawPhone: string;
  notificationType: OrderSmsNotificationType;
  notificationConsent: boolean;
}): {
  status: SmsDeliveryStatus;
  duplicate: boolean;
  providerId?: string;
} {
  const { record, cfg, rawPhone, notificationType, notificationConsent } = params;
  const normalizedPhone = normalizeIndianPhone(rawPhone);
  record.notificationType = notificationType;
  record.maskedCustomerPhone = maskPhoneNumber(rawPhone);

  const lockKey = `customer_sms:${record.orderId}:${notificationType}`;
  if (idempotencyKeys.has(lockKey)) {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_sms',
      status: 'skipped_duplicate',
      channel: 'exotel_sms',
      recipientMasked: record.maskedCustomerPhone,
      messagePreview: `Duplicate ${notificationType} customer SMS blocked by idempotency lock.`,
      testMode: cfg.testMode,
    });
    return {
      status: 'skipped_duplicate',
      duplicate: true,
      providerId: record.customerSmsProviderId,
    };
  }

  if (!notificationConsent) {
    record.customerSmsStatus = 'skipped_no_consent';
    record.customerSmsHistory[notificationType] = 'skipped_no_consent';
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_sms',
      status: 'skipped_no_consent',
      channel: 'exotel_sms',
      recipientMasked: record.maskedCustomerPhone,
      messagePreview: 'Customer has not opted in to transactional order SMS updates.',
      testMode: cfg.testMode,
    });
    return { status: 'skipped_no_consent', duplicate: false };
  }

  if (!normalizedPhone) {
    const err = 'Invalid Indian mobile number format for customer SMS.';
    record.customerSmsStatus = 'failed';
    record.customerSmsError = err;
    record.customerSmsHistory[notificationType] = 'failed';
    record.lastError = err;
    record.attempts.customerSms += 1;
    record.attempts.byType[notificationType] = (record.attempts.byType[notificationType] || 0) + 1;
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_sms',
      status: 'failed',
      channel: 'exotel_sms',
      recipientMasked: record.maskedCustomerPhone,
      messagePreview: 'Customer SMS skipped due to invalid phone number format.',
      errorMessage: err,
      testMode: cfg.testMode,
    });
    return { status: 'failed', duplicate: false };
  }

  const smsBody = buildCustomerOrderSmsText(notificationType, record.orderNumber);
  if (!cfg.testMode) {
    const err = 'Live Exotel SMS dispatch is not enabled in this Safe Test Mode build.';
    record.customerSmsStatus = 'failed';
    record.customerSmsError = err;
    record.customerSmsHistory[notificationType] = 'failed';
    record.lastError = err;
    record.attempts.customerSms += 1;
    record.attempts.byType[notificationType] = (record.attempts.byType[notificationType] || 0) + 1;
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'customer_sms',
      status: 'failed',
      channel: 'exotel_sms',
      recipientMasked: record.maskedCustomerPhone,
      messagePreview: smsBody,
      errorMessage: err,
      testMode: false,
    });
    return { status: 'failed', duplicate: false };
  }

  // Safe Test Mode: validate DLT payload structure without any network call
  void buildExotelSmsPayload(
    cfg,
    normalizedPhone,
    smsBody,
    getDltTemplateForType(cfg, notificationType)
  );

  const providerId = `SIM_SMS_CUST_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  idempotencyKeys.add(lockKey);
  smsSidToOrderTarget.set(providerId, {
    orderId: record.orderId,
    target: 'customer',
    notificationType,
  });

  record.testMode = true;
  record.customerSmsStatus = 'simulated_sent';
  record.customerSmsProviderId = providerId;
  record.customerSmsMessage = smsBody;
  record.customerSmsError = undefined;
  record.customerSmsAt = new Date().toISOString();
  record.customerSmsHistory[notificationType] = 'simulated_sent';
  record.attempts.customerSms += 1;
  record.attempts.byType[notificationType] = (record.attempts.byType[notificationType] || 0) + 1;

  appendEvent(record, {
    orderId: record.orderId,
    orderNumber: record.orderNumber,
    notificationType,
    type: 'customer_sms',
    status: 'simulated_sent',
    channel: 'exotel_sms',
    recipientMasked: record.maskedCustomerPhone,
    messagePreview: smsBody,
    providerId,
    testMode: true,
  });

  return {
    status: 'simulated_sent',
    duplicate: false,
    providerId,
  };
}

export function triggerOrderStatusCustomerSms(input: {
  orderId: string;
  orderNumber: string;
  userId?: string;
  customerName: string;
  customerPhone: string;
  previousStatus: string;
  nextStatus: string;
  city?: string;
  pincode?: string;
  grandTotal?: number;
  notificationConsent: boolean;
}): {
  ok: boolean;
  status: SmsDeliveryStatus;
  notificationType: OrderSmsNotificationType | null;
  duplicate: boolean;
  testMode: boolean;
  providerId?: string;
  record: SmartNotificationRecord;
} {
  const cfg = getSmartNotificationConfig();
  const nextLower = String(input.nextStatus || '').trim().toLowerCase();
  const prevLower = String(input.previousStatus || '').trim().toLowerCase();
  const targetType = mapOrderStatusToSmsType(nextLower);

  const deliveryLocation = [input.city, input.pincode].filter(Boolean).join(' - ');
  const record = getOrCreateRecord({
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    userId: input.userId,
    customerName: input.customerName.trim().slice(0, 100),
    customerPhone: input.customerPhone.trim().slice(0, 20),
    deliveryLocation,
    grandTotal: input.grandTotal,
    notificationConsent: input.notificationConsent,
    notificationType: targetType || 'order_placed',
  });

  // Only packed, out_for_delivery, and delivered trigger status-change SMS
  if (!targetType || targetType === 'order_placed') {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType: record.notificationType,
      type: 'customer_sms',
      status: 'skipped_unsupported_status',
      channel: 'exotel_sms',
      recipientMasked: record.maskedCustomerPhone,
      messagePreview: `Ignored non-SMS status transition (${prevLower} -> ${nextLower}).`,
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
      type: 'customer_sms',
      status: 'skipped_duplicate',
      channel: 'exotel_sms',
      recipientMasked: record.maskedCustomerPhone,
      messagePreview: `Order was already "${nextLower}"; duplicate SMS blocked.`,
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      status: 'skipped_duplicate',
      notificationType: targetType,
      duplicate: true,
      testMode: cfg.testMode,
      providerId: record.customerSmsProviderId,
      record: structuredClone(record),
    };
  }

  const res = dispatchCustomerSms({
    record,
    cfg,
    rawPhone: input.customerPhone,
    notificationType: targetType,
    notificationConsent: input.notificationConsent,
  });

  return {
    ok: res.status !== 'failed',
    status: res.status,
    notificationType: targetType,
    duplicate: res.duplicate,
    testMode: cfg.testMode,
    providerId: res.providerId,
    record: structuredClone(record),
  };
}

export function processExotelSmsWebhookEvent(payload: {
  orderId?: string;
  smsSid?: string;
  status: string;
  errorMessage?: string;
}): {
  ok: boolean;
  httpStatus: number;
  error?: string;
  duplicate?: boolean;
  record?: SmartNotificationRecord;
} {
  const cfg = getSmartNotificationConfig();
  const normalizedStatus = String(payload.status || '').trim().toLowerCase();
  const validStatuses = ['delivered', 'sent', 'failed'];
  if (!validStatuses.includes(normalizedStatus)) {
    return {
      ok: false,
      httpStatus: 400,
      error: `Unsupported SMS delivery status: ${normalizedStatus || 'empty'}.`,
    };
  }

  const mapped = payload.smsSid ? smsSidToOrderTarget.get(payload.smsSid) : undefined;
  const orderId = payload.orderId || mapped?.orderId;
  if (!orderId || !recordsByOrderId.has(orderId)) {
    return {
      ok: false,
      httpStatus: 404,
      error: 'Order SMS notification record not found for webhook.',
    };
  }
  const record = recordsByOrderId.get(orderId)!;
  const target = mapped?.target || 'customer';
  const notificationType = mapped?.notificationType || record.notificationType;

  const webhookKey = `sms_webhook:${payload.smsSid || orderId}:${normalizedStatus}`;
  if (idempotencyKeys.has(webhookKey)) {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      notificationType,
      type: 'sms_webhook',
      status: 'skipped_duplicate',
      channel: 'webhook',
      recipientMasked: target === 'admin' ? record.adminPhone : record.maskedCustomerPhone,
      messagePreview: `Duplicate SMS webhook (${normalizedStatus}) ignored.`,
      providerId: payload.smsSid,
      testMode: cfg.testMode,
    });
    return { ok: true, httpStatus: 200, duplicate: true, record: structuredClone(record) };
  }
  idempotencyKeys.add(webhookKey);

  if (normalizedStatus === 'delivered' || normalizedStatus === 'sent') {
    const nextStatus: SmsDeliveryStatus = cfg.testMode ? 'simulated_sent' : 'sent';
    if (target === 'admin') {
      record.adminSmsStatus = nextStatus;
      record.adminSmsError = undefined;
    } else {
      record.customerSmsStatus = nextStatus;
      record.customerSmsError = undefined;
      record.customerSmsHistory[notificationType] = nextStatus;
    }
  } else {
    const err = (payload.errorMessage || 'Carrier reported SMS delivery failure.').slice(0, 300);
    if (target === 'admin') {
      record.adminSmsStatus = 'failed';
      record.adminSmsError = err;
    } else {
      record.customerSmsStatus = 'failed';
      record.customerSmsError = err;
      record.customerSmsHistory[notificationType] = 'failed';
    }
    record.lastError = err;
  }

  appendEvent(record, {
    orderId: record.orderId,
    orderNumber: record.orderNumber,
    notificationType,
    type: 'sms_webhook',
    status: normalizedStatus,
    channel: 'webhook',
    recipientMasked: target === 'admin' ? record.adminPhone : record.maskedCustomerPhone,
    messagePreview: `SMS delivery status webhook (${target}): ${normalizedStatus}`,
    providerId: payload.smsSid,
    errorMessage: payload.errorMessage,
    testMode: cfg.testMode,
  });

  return { ok: true, httpStatus: 200, record: structuredClone(record) };
}

export function listSmartNotificationRecords(): SmartNotificationRecord[] {
  return Array.from(recordsByOrderId.values())
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 100)
    .map((r) => structuredClone(r));
}

export function getSmartNotificationStatusSummary(isAdmin: boolean) {
  const cfg = getSmartNotificationConfig();
  return {
    testMode: cfg.testMode,
    provider: 'exotel',
    channel: 'sms_only',
    exotelConfigured: cfg.exotelConfigured,
    adminPhoneConfigured: cfg.adminPhoneConfigured,
    webhookSecretConfigured: Boolean(cfg.exotelWebhookSecret),
    adminPhoneHint: isAdmin
      ? cfg.adminPhone
        ? maskPhoneNumber(cfg.adminPhone)
        : 'Unconfigured (Test Mode uses masked placeholder)'
      : maskPhoneNumber(cfg.adminPhone),
    dltConfigured: Boolean(
      cfg.exotelDltEntityId &&
        cfg.exotelDltTemplateAdminOrder &&
        cfg.exotelDltTemplateCustomerOrderPlaced &&
        cfg.exotelDltTemplateCustomerPacked &&
        cfg.exotelDltTemplateCustomerOutForDelivery &&
        cfg.exotelDltTemplateCustomerDelivered
    ),
    recordCount: recordsByOrderId.size,
  };
}
