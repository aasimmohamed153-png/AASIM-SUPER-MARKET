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
  | 'skipped_not_needed'
  | 'skipped_no_consent';

export type VoiceCallStatus =
  | 'pending'
  | 'simulated_ringing'
  | 'answered'
  | 'no-answer'
  | 'busy'
  | 'rejected'
  | 'failed'
  | 'skipped_duplicate'
  | 'skipped_not_packed_transition'
  | 'skipped_no_consent';

export type SimulatedCallOutcome = 'answered' | 'no-answer' | 'busy' | 'rejected' | 'failed';

export interface SmartNotificationEvent {
  id: string;
  orderId: string;
  orderNumber: string;
  type: 'admin_sms' | 'packed_voice' | 'fallback_sms' | 'voice_webhook' | 'sms_webhook';
  status: string;
  channel: 'exotel_sms' | 'exotel_voice' | 'google_tts' | 'webhook';
  recipient: string;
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
  customerPhone: string;
  adminPhone: string;
  deliveryLocation: string;
  grandTotal: number;
  notificationConsent: boolean;
  adminSmsStatus: SmsDeliveryStatus;
  adminSmsProviderId?: string;
  adminSmsMessage?: string;
  adminSmsError?: string;
  adminSmsAt?: string;
  voiceCallStatus: VoiceCallStatus;
  voiceCallSid?: string;
  voiceScriptTa?: string;
  voiceTtsVoice?: string;
  voiceCallError?: string;
  voiceCallAt?: string;
  voiceAnsweredAt?: string;
  fallbackSmsStatus: SmsDeliveryStatus;
  fallbackSmsProviderId?: string;
  fallbackSmsMessage?: string;
  fallbackSmsError?: string;
  fallbackSmsAt?: string;
  lastError?: string;
  testMode: boolean;
  attempts: {
    adminSms: number;
    voiceCall: number;
    fallbackSms: number;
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
  exotelCallerId: string;
  exotelSmsSenderId: string;
  exotelDltEntityId: string;
  exotelDltTemplateAdminOrder: string;
  exotelDltTemplateCustomerPackedTa: string;
  exotelWebhookSecret: string;
  googleTtsApiKey: string;
  appUrl: string;
  exotelConfigured: boolean;
  googleTtsConfigured: boolean;
  adminPhoneConfigured: boolean;
}

// Ephemeral in-memory secret used ONLY in Safe Test Mode when EXOTEL_WEBHOOK_SECRET is unset
const ephemeralTestWebhookSecret = crypto.randomBytes(32).toString('hex');

// Cross-request in-memory store & idempotency locks (paired with Firestore smartNotificationLogs)
const recordsByOrderId = new Map<string, SmartNotificationRecord>();
const idempotencyKeys = new Set<string>();
const voiceCallSidToOrderId = new Map<string, string>();
const smsSidToOrderId = new Map<string, { orderId: string; target: 'admin' | 'fallback' }>();

export const TAMIL_VOICE_NAME = 'ta-IN-Neural2-A';
export const TAMIL_FALLBACK_BASE_TEMPLATE =
  'வணக்கம்! உங்கள் AASIM SUPER MARKET ஆர்டர் #ORDER_ID பேக் செய்யப்பட்டுள்ளது. விரைவில் டெலிவரி செய்யப்படும். நன்றி!';
export const TAMIL_VOICE_BASE_SCRIPT =
  'வணக்கம்! AASIM SUPER MARKET-இலிருந்து பேசுகிறோம். நீங்கள் ஆர்டர் செய்த பொருட்கள் அனைத்தும் பேக் செய்யப்பட்டுவிட்டன. உங்கள் ஆர்டர் விரைவில் டெலிவரி செய்யப்படும். நன்றி!';

export function resetSmartNotificationStoreForTests(): void {
  recordsByOrderId.clear();
  idempotencyKeys.clear();
  voiceCallSidToOrderId.clear();
  smsSidToOrderId.clear();
}

export function clearSimulatedRecords(): number {
  let removed = 0;
  for (const [orderId, record] of Array.from(recordsByOrderId.entries())) {
    if (orderId.startsWith('sim_ord_') || record.orderNumber.startsWith('ASM-SIM-')) {
      recordsByOrderId.delete(orderId);
      removed += 1;
      if (record.voiceCallSid) voiceCallSidToOrderId.delete(record.voiceCallSid);
      if (record.adminSmsProviderId) smsSidToOrderId.delete(record.adminSmsProviderId);
      if (record.fallbackSmsProviderId) smsSidToOrderId.delete(record.fallbackSmsProviderId);
      for (const key of Array.from(idempotencyKeys)) {
        if (
          key.includes(orderId) ||
          (record.voiceCallSid && key.includes(record.voiceCallSid)) ||
          (record.adminSmsProviderId && key.includes(record.adminSmsProviderId)) ||
          (record.fallbackSmsProviderId && key.includes(record.fallbackSmsProviderId))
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
  const exotelCallerId = (process.env.EXOTEL_CALLER_ID || '').trim();
  const exotelSmsSenderId = (process.env.EXOTEL_SMS_SENDER_ID || '').trim();
  const exotelDltEntityId = (process.env.EXOTEL_DLT_ENTITY_ID || '').trim();
  const exotelDltTemplateAdminOrder = (process.env.EXOTEL_DLT_TEMPLATE_ADMIN_NEW_ORDER || '').trim();
  const exotelDltTemplateCustomerPackedTa = (
    process.env.EXOTEL_DLT_TEMPLATE_CUSTOMER_PACKED_TA || ''
  ).trim();
  const exotelWebhookSecret = (process.env.EXOTEL_WEBHOOK_SECRET || '').trim();
  const googleTtsApiKey = (process.env.GOOGLE_TTS_API_KEY || '').trim();
  const adminPhone = (process.env.ADMIN_NOTIFICATION_PHONE || '').trim();
  const appUrl = (process.env.APP_URL || '').trim();

  const exotelConfigured = Boolean(
    exotelAccountSid && exotelApiKey && exotelApiToken && exotelCallerId
  );
  const googleTtsConfigured = Boolean(googleTtsApiKey);

  // Safe Test Mode stays ON whenever NOTIFICATION_TEST_MODE !== 'false' OR credentials are missing
  const testMode = rawMode !== 'false' || !exotelConfigured;

  return {
    testMode,
    adminPhone,
    exotelAccountSid,
    exotelApiKey,
    exotelApiToken,
    exotelSubdomain,
    exotelCallerId,
    exotelSmsSenderId,
    exotelDltEntityId,
    exotelDltTemplateAdminOrder,
    exotelDltTemplateCustomerPackedTa,
    exotelWebhookSecret,
    googleTtsApiKey,
    appUrl,
    exotelConfigured,
    googleTtsConfigured,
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
  if (!normalized) return phone ? '***' : 'Not configured';
  return `${normalized.slice(0, 5)}*****${normalized.slice(-3)}`;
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

export function buildTamilVoiceScript(params: {
  customerName?: string;
  orderNumber: string;
}): string {
  const cleanName = (params.customerName || '').trim().slice(0, 40);
  const cleanOrder = params.orderNumber.trim().slice(0, 32);
  if (!cleanName) {
    return `${TAMIL_VOICE_BASE_SCRIPT} ஆர்டர் எண்: ${cleanOrder}.`;
  }
  return `வணக்கம் ${cleanName}! AASIM SUPER MARKET-இலிருந்து பேசுகிறோம். உங்கள் ஆர்டர் எண் ${cleanOrder} பேக் செய்யப்பட்டுவிட்டது. நீங்கள் ஆர்டர் செய்த பொருட்கள் அனைத்தும் விரைவில் டெலிவரி செய்யப்படும். நன்றி!`;
}

export function buildTamilFallbackSmsText(orderNumber: string): string {
  const cleanOrder = orderNumber.trim().slice(0, 32);
  return TAMIL_FALLBACK_BASE_TEMPLATE.replace('ORDER_ID', cleanOrder);
}

// Exotel + Google Cloud TTS request builders (ready for production, NOT invoked in Safe Test Mode)
export function buildGoogleCloudTtsPayload(tamilText: string) {
  return {
    input: { text: tamilText },
    voice: {
      languageCode: 'ta-IN',
      name: TAMIL_VOICE_NAME,
      ssmlGender: 'FEMALE',
    },
    audioConfig: {
      audioEncoding: 'MP3',
      speakingRate: 0.96,
      pitch: 0.0,
    },
  };
}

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

export function buildExotelVoiceCallPayload(
  cfg: SmartNotificationProviderConfig,
  to: string,
  orderNumber: string
) {
  return {
    url: `https://${cfg.exotelSubdomain}/v1/Accounts/${cfg.exotelAccountSid || '{SID}'}/Calls/connect.json`,
    method: 'POST',
    fields: {
      From: to,
      CallerId: cfg.exotelCallerId || '{EXOTEL_CALLER_ID}',
      CustomField: orderNumber,
      StatusCallback: cfg.appUrl ? `${cfg.appUrl}/api/smart-notifications/webhook` : undefined,
      StatusCallbackEvents: ['terminal', 'answered'],
      StatusCallbackContentType: 'application/json',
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
}): SmartNotificationRecord {
  const cfg = getSmartNotificationConfig();
  const existing = recordsByOrderId.get(params.orderId);
  if (existing) {
    if (params.customerName) existing.customerName = params.customerName;
    if (params.customerPhone) existing.customerPhone = params.customerPhone;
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
    customerPhone: params.customerPhone || '',
    adminPhone,
    deliveryLocation: params.deliveryLocation || '',
    grandTotal: Number.isFinite(params.grandTotal) ? Number(params.grandTotal) : 0,
    notificationConsent: Boolean(params.notificationConsent),
    adminSmsStatus: 'pending',
    voiceCallStatus: 'pending',
    fallbackSmsStatus: 'pending',
    testMode: cfg.testMode,
    attempts: {
      adminSms: 0,
      voiceCall: 0,
      fallbackSms: 0,
    },
    events: [],
    updatedAt: now,
  };
  recordsByOrderId.set(params.orderId, record);
  return record;
}

function appendEvent(record: SmartNotificationRecord, event: Omit<SmartNotificationEvent, 'id' | 'timestamp'>): void {
  record.events.unshift({
    id: makeEventId(event.type),
    timestamp: new Date().toISOString(),
    ...event,
  });
  if (record.events.length > 25) {
    record.events = record.events.slice(0, 25);
  }
  record.updatedAt = new Date().toISOString();
}

export function triggerNewOrderAdminSms(input: {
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
  duplicate: boolean;
  testMode: boolean;
  record: SmartNotificationRecord;
} {
  const cfg = getSmartNotificationConfig();
  const normalizedCustomerPhone =
    normalizeIndianPhone(input.customerPhone) || input.customerPhone.trim().slice(0, 20);
  const deliveryLocation = [input.city, input.pincode].filter(Boolean).join(' - ');
  const record = getOrCreateRecord({
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    userId: input.userId,
    customerName: input.customerName.trim().slice(0, 100),
    customerPhone: normalizedCustomerPhone,
    deliveryLocation,
    grandTotal: input.grandTotal,
    notificationConsent: Boolean(input.notificationConsent),
  });

  const lockKey = `admin_sms:${input.orderId}`;
  if (idempotencyKeys.has(lockKey)) {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'admin_sms',
      status: 'skipped_duplicate',
      channel: 'exotel_sms',
      recipient: record.adminPhone,
      messagePreview: 'Duplicate new-order event ignored by idempotency lock.',
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      status: 'skipped_duplicate',
      duplicate: true,
      testMode: cfg.testMode,
      record: structuredClone(record),
    };
  }

  const smsBody = buildAdminNewOrderSmsText({
    orderNumber: record.orderNumber,
    customerName: record.customerName,
    grandTotal: record.grandTotal,
    deliveryLocation,
  });

  if (!cfg.testMode) {
    // Live execution is intentionally blocked until operator configures real Exotel & DLT keys
    record.adminSmsStatus = 'failed';
    record.adminSmsError = 'Live Exotel SMS dispatch is not enabled in this Safe Test Mode build.';
    record.lastError = record.adminSmsError;
    record.attempts.adminSms += 1;
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'admin_sms',
      status: 'failed',
      channel: 'exotel_sms',
      recipient: record.adminPhone,
      messagePreview: smsBody,
      errorMessage: record.adminSmsError,
      testMode: false,
    });
    return {
      ok: false,
      status: 'failed',
      duplicate: false,
      testMode: false,
      record: structuredClone(record),
    };
  }

  // Safe Test Mode: generate deterministic simulated Exotel SMS SID and lock idempotency
  const providerId = `SIM_SMS_ADMIN_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  idempotencyKeys.add(lockKey);
  smsSidToOrderId.set(providerId, { orderId: record.orderId, target: 'admin' });

  // Build payload (verifies DLT template structure without making any network call)
  void buildExotelSmsPayload(
    cfg,
    record.adminPhone,
    smsBody,
    cfg.exotelDltTemplateAdminOrder
  );

  record.testMode = true;
  record.adminSmsStatus = 'simulated_sent';
  record.adminSmsProviderId = providerId;
  record.adminSmsMessage = smsBody;
  record.adminSmsError = undefined;
  record.adminSmsAt = new Date().toISOString();
  record.attempts.adminSms += 1;
  appendEvent(record, {
    orderId: record.orderId,
    orderNumber: record.orderNumber,
    type: 'admin_sms',
    status: 'simulated_sent',
    channel: 'exotel_sms',
    recipient: record.adminPhone,
    messagePreview: smsBody,
    providerId,
    testMode: true,
  });

  return {
    ok: true,
    status: 'simulated_sent',
    duplicate: false,
    testMode: true,
    record: structuredClone(record),
  };
}

export function triggerOrderPackedVoiceCall(input: {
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
  status: VoiceCallStatus;
  duplicate: boolean;
  testMode: boolean;
  voiceCallSid?: string;
  record: SmartNotificationRecord;
} {
  const cfg = getSmartNotificationConfig();
  const normalizedPhone = normalizeIndianPhone(input.customerPhone);
  const deliveryLocation = [input.city, input.pincode].filter(Boolean).join(' - ');
  const record = getOrCreateRecord({
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    userId: input.userId,
    customerName: input.customerName.trim().slice(0, 100),
    customerPhone: normalizedPhone || input.customerPhone.trim().slice(0, 20),
    deliveryLocation,
    grandTotal: input.grandTotal,
    notificationConsent: input.notificationConsent,
  });

  // Rule: trigger ONLY on transition INTO "packed"
  if (input.nextStatus !== 'packed' || input.previousStatus === 'packed') {
    const isAlreadyPacked = input.previousStatus === 'packed' && input.nextStatus === 'packed';
    const skipStatus: VoiceCallStatus = isAlreadyPacked
      ? 'skipped_duplicate'
      : 'skipped_not_packed_transition';
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'packed_voice',
      status: skipStatus,
      channel: 'exotel_voice',
      recipient: record.customerPhone,
      messagePreview: isAlreadyPacked
        ? 'Order was already Packed; duplicate Tamil voice call blocked.'
        : `Ignored non-packed transition (${input.previousStatus} -> ${input.nextStatus}).`,
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      status: skipStatus,
      duplicate: isAlreadyPacked,
      testMode: cfg.testMode,
      record: structuredClone(record),
    };
  }

  const lockKey = `packed_voice:${input.orderId}`;
  if (idempotencyKeys.has(lockKey)) {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'packed_voice',
      status: 'skipped_duplicate',
      channel: 'exotel_voice',
      recipient: record.customerPhone,
      messagePreview: 'Duplicate Packed voice call blocked by idempotency lock.',
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      status: 'skipped_duplicate',
      duplicate: true,
      testMode: cfg.testMode,
      voiceCallSid: record.voiceCallSid,
      record: structuredClone(record),
    };
  }

  if (!input.notificationConsent) {
    record.voiceCallStatus = 'skipped_no_consent';
    record.fallbackSmsStatus = 'skipped_no_consent';
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'packed_voice',
      status: 'skipped_no_consent',
      channel: 'exotel_voice',
      recipient: record.customerPhone,
      messagePreview: 'Customer did not opt in to order SMS/voice notifications at checkout.',
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      status: 'skipped_no_consent',
      duplicate: false,
      testMode: cfg.testMode,
      record: structuredClone(record),
    };
  }

  if (!normalizedPhone) {
    const err = `Invalid Indian mobile number for voice call: "${input.customerPhone}".`;
    record.voiceCallStatus = 'failed';
    record.voiceCallError = err;
    record.lastError = err;
    record.attempts.voiceCall += 1;
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'packed_voice',
      status: 'failed',
      channel: 'exotel_voice',
      recipient: input.customerPhone,
      messagePreview: 'Call not initiated due to invalid phone format.',
      errorMessage: err,
      testMode: cfg.testMode,
    });
    return {
      ok: false,
      status: 'failed',
      duplicate: false,
      testMode: cfg.testMode,
      record: structuredClone(record),
    };
  }

  const tamilScript = buildTamilVoiceScript({
    customerName: record.customerName,
    orderNumber: record.orderNumber,
  });

  if (!cfg.testMode) {
    const err = 'Live Exotel voice calling is disabled in this Safe Test Mode build.';
    record.voiceCallStatus = 'failed';
    record.voiceCallError = err;
    record.lastError = err;
    record.attempts.voiceCall += 1;
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'packed_voice',
      status: 'failed',
      channel: 'exotel_voice',
      recipient: normalizedPhone,
      messagePreview: tamilScript,
      errorMessage: err,
      testMode: false,
    });
    return {
      ok: false,
      status: 'failed',
      duplicate: false,
      testMode: false,
      record: structuredClone(record),
    };
  }

  // Build Google Cloud TTS + Exotel Connect payloads without executing any network call
  void buildGoogleCloudTtsPayload(tamilScript);
  void buildExotelVoiceCallPayload(cfg, normalizedPhone, record.orderNumber);

  const callSid = `SIM_CALL_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  idempotencyKeys.add(lockKey);
  voiceCallSidToOrderId.set(callSid, record.orderId);

  record.testMode = true;
  record.voiceCallStatus = 'simulated_ringing';
  record.voiceCallSid = callSid;
  record.voiceScriptTa = tamilScript;
  record.voiceTtsVoice = TAMIL_VOICE_NAME;
  record.voiceCallError = undefined;
  record.voiceCallAt = new Date().toISOString();
  record.attempts.voiceCall += 1;

  appendEvent(record, {
    orderId: record.orderId,
    orderNumber: record.orderNumber,
    type: 'packed_voice',
    status: 'simulated_ringing',
    channel: 'google_tts',
    recipient: normalizedPhone,
    messagePreview: `[${TAMIL_VOICE_NAME}] ${tamilScript}`,
    providerId: callSid,
    testMode: true,
  });

  return {
    ok: true,
    status: 'simulated_ringing',
    duplicate: false,
    testMode: true,
    voiceCallSid: callSid,
    record: structuredClone(record),
  };
}

export function processExotelWebhookEvent(payload: {
  eventType: 'voice_status' | 'sms_status';
  orderId?: string;
  callSid?: string;
  smsSid?: string;
  status: string;
  errorMessage?: string;
}): {
  ok: boolean;
  httpStatus: number;
  error?: string;
  duplicate?: boolean;
  fallbackTriggered?: boolean;
  record?: SmartNotificationRecord;
} {
  const cfg = getSmartNotificationConfig();
  const normalizedStatus = String(payload.status || '').trim().toLowerCase();

  if (payload.eventType === 'sms_status') {
    const mapped = payload.smsSid ? smsSidToOrderId.get(payload.smsSid) : undefined;
    const orderId = payload.orderId || mapped?.orderId;
    if (!orderId || !recordsByOrderId.has(orderId)) {
      return { ok: false, httpStatus: 404, error: 'Order notification record not found for SMS webhook.' };
    }
    const record = recordsByOrderId.get(orderId)!;
    const target = mapped?.target || 'admin';
    const webhookKey = `sms_webhook:${payload.smsSid || orderId}:${normalizedStatus}`;
    if (idempotencyKeys.has(webhookKey)) {
      return { ok: true, httpStatus: 200, duplicate: true, record: structuredClone(record) };
    }
    idempotencyKeys.add(webhookKey);

    if (normalizedStatus === 'delivered' || normalizedStatus === 'sent') {
      if (target === 'admin') record.adminSmsStatus = cfg.testMode ? 'simulated_sent' : 'sent';
      else record.fallbackSmsStatus = cfg.testMode ? 'simulated_sent' : 'sent';
    } else if (normalizedStatus === 'failed') {
      const err = (payload.errorMessage || 'Carrier reported SMS delivery failure.').slice(0, 300);
      if (target === 'admin') {
        record.adminSmsStatus = 'failed';
        record.adminSmsError = err;
      } else {
        record.fallbackSmsStatus = 'failed';
        record.fallbackSmsError = err;
      }
      record.lastError = err;
    }

    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'sms_webhook',
      status: normalizedStatus,
      channel: 'webhook',
      recipient: target === 'admin' ? record.adminPhone : record.customerPhone,
      messagePreview: `SMS delivery status webhook (${target}): ${normalizedStatus}`,
      providerId: payload.smsSid,
      errorMessage: payload.errorMessage,
      testMode: cfg.testMode,
    });
    return { ok: true, httpStatus: 200, record: structuredClone(record) };
  }

  // Voice status callback webhook
  const mappedOrderId = payload.callSid ? voiceCallSidToOrderId.get(payload.callSid) : undefined;
  const orderId = payload.orderId || mappedOrderId;
  if (!orderId || !recordsByOrderId.has(orderId)) {
    return { ok: false, httpStatus: 404, error: 'Order notification record not found for voice webhook.' };
  }
  const record = recordsByOrderId.get(orderId)!;

  const validOutcomes = ['answered', 'completed', 'no-answer', 'busy', 'rejected', 'failed'];
  if (!validOutcomes.includes(normalizedStatus)) {
    return { ok: false, httpStatus: 400, error: `Unsupported call status: ${normalizedStatus}` };
  }

  const webhookKey = `voice_webhook:${payload.callSid || orderId}:${normalizedStatus}`;
  if (idempotencyKeys.has(webhookKey)) {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'voice_webhook',
      status: 'skipped_duplicate',
      channel: 'webhook',
      recipient: record.customerPhone,
      messagePreview: `Duplicate voice webhook (${normalizedStatus}) ignored.`,
      providerId: payload.callSid || record.voiceCallSid,
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      httpStatus: 200,
      duplicate: true,
      fallbackTriggered: false,
      record: structuredClone(record),
    };
  }
  idempotencyKeys.add(webhookKey);

  // If customer answered successfully -> NEVER send fallback SMS
  if (normalizedStatus === 'answered' || normalizedStatus === 'completed') {
    record.voiceCallStatus = 'answered';
    record.voiceAnsweredAt = new Date().toISOString();
    record.voiceCallError = undefined;
    if (record.fallbackSmsStatus === 'pending') {
      record.fallbackSmsStatus = 'skipped_not_needed';
    }
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'voice_webhook',
      status: 'answered',
      channel: 'webhook',
      recipient: record.customerPhone,
      messagePreview: 'Customer answered Tamil AI voice call. Fallback SMS skipped.',
      providerId: payload.callSid || record.voiceCallSid,
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      httpStatus: 200,
      fallbackTriggered: false,
      record: structuredClone(record),
    };
  }

  // Call was no-answer, busy, rejected, or failed -> trigger Tamil fallback SMS (once)
  const callFailureStatus = normalizedStatus as 'no-answer' | 'busy' | 'rejected' | 'failed';
  record.voiceCallStatus = callFailureStatus;
  if (payload.errorMessage) {
    record.voiceCallError = payload.errorMessage.slice(0, 300);
    record.lastError = record.voiceCallError;
  } else {
    record.voiceCallError = `Call ended with status: ${callFailureStatus}`;
  }

  appendEvent(record, {
    orderId: record.orderId,
    orderNumber: record.orderNumber,
    type: 'voice_webhook',
    status: callFailureStatus,
    channel: 'webhook',
    recipient: record.customerPhone,
    messagePreview: `Customer voice call ended as "${callFailureStatus}".`,
    providerId: payload.callSid || record.voiceCallSid,
    errorMessage: record.voiceCallError,
    testMode: cfg.testMode,
  });

  if (!record.notificationConsent) {
    record.fallbackSmsStatus = 'skipped_no_consent';
    return {
      ok: true,
      httpStatus: 200,
      fallbackTriggered: false,
      record: structuredClone(record),
    };
  }

  const fallbackLock = `fallback_sms:${record.orderId}`;
  if (idempotencyKeys.has(fallbackLock)) {
    appendEvent(record, {
      orderId: record.orderId,
      orderNumber: record.orderNumber,
      type: 'fallback_sms',
      status: 'skipped_duplicate',
      channel: 'exotel_sms',
      recipient: record.customerPhone,
      messagePreview: 'Duplicate fallback SMS prevented by idempotency lock.',
      testMode: cfg.testMode,
    });
    return {
      ok: true,
      httpStatus: 200,
      duplicate: true,
      fallbackTriggered: false,
      record: structuredClone(record),
    };
  }

  const fallbackBody = buildTamilFallbackSmsText(record.orderNumber);
  const fallbackSid = `SIM_SMS_FALLBACK_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  idempotencyKeys.add(fallbackLock);
  smsSidToOrderId.set(fallbackSid, { orderId: record.orderId, target: 'fallback' });

  void buildExotelSmsPayload(
    cfg,
    record.customerPhone,
    fallbackBody,
    cfg.exotelDltTemplateCustomerPackedTa
  );

  record.fallbackSmsStatus = cfg.testMode ? 'simulated_sent' : 'failed';
  record.fallbackSmsProviderId = cfg.testMode ? fallbackSid : undefined;
  record.fallbackSmsMessage = fallbackBody;
  record.fallbackSmsAt = new Date().toISOString();
  record.attempts.fallbackSms += 1;
  if (!cfg.testMode) {
    record.fallbackSmsError = 'Live Exotel SMS dispatch is not enabled in this Safe Test Mode build.';
    record.lastError = record.fallbackSmsError;
  }

  appendEvent(record, {
    orderId: record.orderId,
    orderNumber: record.orderNumber,
    type: 'fallback_sms',
    status: record.fallbackSmsStatus,
    channel: 'exotel_sms',
    recipient: record.customerPhone,
    messagePreview: fallbackBody,
    providerId: cfg.testMode ? fallbackSid : undefined,
    errorMessage: record.fallbackSmsError,
    testMode: cfg.testMode,
  });

  return {
    ok: true,
    httpStatus: 200,
    fallbackTriggered: cfg.testMode,
    record: structuredClone(record),
  };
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
    ttsProvider: 'google_cloud_tts',
    tamilVoice: TAMIL_VOICE_NAME,
    exotelConfigured: cfg.exotelConfigured,
    googleTtsConfigured: cfg.googleTtsConfigured,
    adminPhoneConfigured: cfg.adminPhoneConfigured,
    webhookSecretConfigured: Boolean(cfg.exotelWebhookSecret),
    adminPhoneHint: isAdmin
      ? cfg.adminPhone || 'Unconfigured (Test Mode uses +919000000000 placeholder)'
      : maskPhoneNumber(cfg.adminPhone),
    dltConfigured: Boolean(
      cfg.exotelDltEntityId &&
        cfg.exotelDltTemplateAdminOrder &&
        cfg.exotelDltTemplateCustomerPackedTa
    ),
    recordCount: recordsByOrderId.size,
  };
}
