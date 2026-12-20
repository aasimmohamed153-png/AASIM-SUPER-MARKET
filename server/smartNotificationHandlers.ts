import {
  enforceMethod,
  getHeader,
  isVerifiedAdminToken,
  readJsonBody,
  sendJson,
  verifyFirebaseIdToken,
  type ApiRequest,
  type ApiResponse,
} from './handlers.js';
import {
  clearSimulatedRecords,
  getActiveWebhookSecret,
  getSmartNotificationConfig,
  getSmartNotificationStatusSummary,
  listSmartNotificationRecords,
  processExotelSmsWebhookEvent,
  signWebhookPayload,
  triggerNewOrderSmsNotifications,
  triggerOrderStatusCustomerSms,
  verifyWebhookSignature,
  type SmartApiRequest,
} from './smartNotifications.js';

export { enforceMethod };

async function readRawBody(req: SmartApiRequest): Promise<string> {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  if (typeof req.body === 'string') return req.body;
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return JSON.stringify(req.body);
  }
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 512 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new Error('Webhook payload too large');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString('utf8');
}

// GET /api/smart-notifications/status
export async function handleSmartNotificationsStatus(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  const isAdmin = Boolean(decoded && isVerifiedAdminToken(decoded));
  sendJson(res, 200, getSmartNotificationStatusSummary(isAdmin));
}

// GET /api/smart-notifications/history (admin only)
export async function handleSmartNotificationsHistory(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  if (!decoded) {
    sendJson(res, 401, { ok: false, error: 'Authentication required.' });
    return;
  }
  if (!isVerifiedAdminToken(decoded)) {
    sendJson(res, 403, { ok: false, error: 'Administrator access required.' });
    return;
  }
  sendJson(res, 200, {
    ok: true,
    testMode: getSmartNotificationConfig().testMode,
    records: listSmartNotificationRecords(),
  });
}

// POST /api/smart-notifications/new-order (authenticated order owner or admin)
// Sends Admin new-order SMS + Customer order confirmation SMS (respects consent & idempotency)
export async function handleSmartNotificationsNewOrder(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  if (!decoded) {
    sendJson(res, 401, { ok: false, error: 'Authentication required.' });
    return;
  }

  const body = await readJsonBody(req);
  const orderId = String(body.orderId ?? '').trim();
  const orderNumber = String(body.orderNumber ?? '').trim().slice(0, 40);
  const userId = String(body.userId ?? '').trim();

  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(orderId) || !orderNumber) {
    sendJson(res, 400, { ok: false, error: 'Invalid orderId or orderNumber.' });
    return;
  }

  const isAdmin = isVerifiedAdminToken(decoded);
  if (!isAdmin && decoded.sub !== userId) {
    sendJson(res, 403, {
      ok: false,
      error: 'Caller is not authorized for this order notification.',
    });
    return;
  }

  const result = triggerNewOrderSmsNotifications({
    orderId,
    orderNumber,
    userId: userId || decoded.sub,
    customerName: String(body.customerName ?? 'Customer'),
    customerPhone: String(body.customerPhone ?? ''),
    city: String(body.city ?? ''),
    pincode: String(body.pincode ?? ''),
    grandTotal: Math.max(0, Number(body.grandTotal ?? 0) || 0),
    notificationConsent: Boolean(body.notificationConsent),
  });

  sendJson(res, result.ok ? 200 : 503, result);
}

// POST /api/smart-notifications/order-status (verified admin only)
// Triggers customer SMS for packed, out_for_delivery, or delivered transitions
export async function handleSmartNotificationsOrderStatus(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  if (!decoded) {
    sendJson(res, 401, { ok: false, error: 'Administrator sign-in required.' });
    return;
  }
  if (!isVerifiedAdminToken(decoded)) {
    sendJson(res, 403, {
      ok: false,
      error: 'Only the verified administrator can trigger customer order-status SMS updates.',
    });
    return;
  }

  const body = await readJsonBody(req);
  const orderId = String(body.orderId ?? '').trim();
  const orderNumber = String(body.orderNumber ?? '').trim().slice(0, 40);

  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(orderId) || !orderNumber) {
    sendJson(res, 400, { ok: false, error: 'Invalid orderId or orderNumber.' });
    return;
  }

  const result = triggerOrderStatusCustomerSms({
    orderId,
    orderNumber,
    userId: body.userId ? String(body.userId) : undefined,
    customerName: String(body.customerName ?? 'Customer'),
    customerPhone: String(body.customerPhone ?? ''),
    previousStatus: String(body.previousStatus ?? 'placed'),
    nextStatus: String(body.nextStatus ?? ''),
    city: body.city ? String(body.city) : undefined,
    pincode: body.pincode ? String(body.pincode) : undefined,
    grandTotal:
      typeof body.grandTotal === 'number' ? body.grandTotal : Number(body.grandTotal ?? 0) || 0,
    notificationConsent: Boolean(body.notificationConsent),
  });

  sendJson(res, result.ok ? 200 : 400, result);
}

// POST /api/smart-notifications/webhook (HMAC-SHA256 verified SMS delivery webhook only)
export async function handleSmartNotificationsWebhook(
  req: SmartApiRequest,
  res: ApiResponse
): Promise<void> {
  let rawBody = '';
  try {
    rawBody = await readRawBody(req);
  } catch {
    sendJson(res, 413, { ok: false, error: 'Webhook payload too large.' });
    return;
  }

  const sigHeader = getHeader(req, 'x-exotel-signature');
  const secret = getActiveWebhookSecret();
  if (!verifyWebhookSignature(rawBody, sigHeader, secret)) {
    sendJson(res, 401, {
      ok: false,
      error: 'Invalid or missing X-Exotel-Signature header.',
    });
    return;
  }

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(rawBody || '{}') as Record<string, unknown>;
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid JSON webhook body.' });
    return;
  }

  if (parsed.eventType === 'voice_status' || parsed.CallSid || parsed.callSid) {
    sendJson(res, 400, {
      ok: false,
      error: 'Voice call webhooks are disabled. Only SMS delivery status webhooks are supported.',
    });
    return;
  }

  const result = processExotelSmsWebhookEvent({
    orderId: parsed.orderId ? String(parsed.orderId) : undefined,
    smsSid: parsed.SmsSid ? String(parsed.SmsSid) : parsed.smsSid ? String(parsed.smsSid) : undefined,
    status: String(parsed.Status ?? parsed.status ?? ''),
    errorMessage: parsed.errorMessage ? String(parsed.errorMessage) : undefined,
  });

  sendJson(res, result.httpStatus, result);
}

// POST /api/smart-notifications/simulate-webhook (verified admin only, Safe Test Mode, SMS only)
export async function handleSmartNotificationsSimulateWebhook(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  if (!decoded) {
    sendJson(res, 401, { ok: false, error: 'Administrator sign-in required.' });
    return;
  }
  if (!isVerifiedAdminToken(decoded)) {
    sendJson(res, 403, { ok: false, error: 'Administrator access required.' });
    return;
  }

  const cfg = getSmartNotificationConfig();
  if (!cfg.testMode) {
    sendJson(res, 403, {
      ok: false,
      error: 'Webhook simulation is disabled outside Safe Test Mode.',
    });
    return;
  }

  const body = await readJsonBody(req);
  if (body.eventType === 'voice_status') {
    sendJson(res, 400, {
      ok: false,
      error: 'Voice call simulation has been removed. Use SMS notifications only.',
    });
    return;
  }

  const webhookPayload = {
    eventType: 'sms_status',
    orderId: body.orderId ? String(body.orderId) : undefined,
    SmsSid: body.smsSid ? String(body.smsSid) : undefined,
    Status: String(body.status ?? 'delivered'),
    errorMessage: body.errorMessage ? String(body.errorMessage) : undefined,
    simulatedAt: new Date().toISOString(),
  };

  const rawBody = JSON.stringify(webhookPayload);
  const signature = signWebhookPayload(rawBody, getActiveWebhookSecret());
  const verified = verifyWebhookSignature(rawBody, signature, getActiveWebhookSecret());
  if (!verified) {
    sendJson(res, 500, { ok: false, error: 'Internal webhook signature verification failure.' });
    return;
  }

  const result = processExotelSmsWebhookEvent({
    orderId: webhookPayload.orderId,
    smsSid: webhookPayload.SmsSid,
    status: webhookPayload.Status,
    errorMessage: webhookPayload.errorMessage,
  });

  sendJson(res, result.httpStatus, {
    ...result,
    signatureVerified: true,
  });
}

// DELETE /api/smart-notifications/clear-simulated (verified admin only)
export async function handleSmartNotificationsClearSimulated(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  if (!decoded) {
    sendJson(res, 401, { ok: false, error: 'Administrator sign-in required.' });
    return;
  }
  if (!isVerifiedAdminToken(decoded)) {
    sendJson(res, 403, { ok: false, error: 'Administrator access required.' });
    return;
  }
  const removed = clearSimulatedRecords();
  sendJson(res, 200, { ok: true, removed });
}
