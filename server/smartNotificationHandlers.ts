import type { OrderEmailItem } from './emailTemplate.js';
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
  getSmartNotificationConfig,
  getSmartNotificationStatusSummary,
  listSmartNotificationRecords,
  triggerNewOrderEmailNotifications,
  triggerOrderStatusCustomerEmail,
} from './smartNotifications.js';

export { enforceMethod };

function sanitizeEmailItems(raw: unknown): OrderEmailItem[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  return raw.slice(0, 100).map((item) => {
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
}

// GET /api/smart-notifications/status
export async function handleSmartNotificationsStatus(
  req: ApiRequest,
  res: ApiResponse
): Promise<void> {
  const decoded = await verifyFirebaseIdToken(getHeader(req, 'authorization'));
  const isAdmin = Boolean(decoded && isVerifiedAdminToken(decoded));
  sendJson(res, 200, await getSmartNotificationStatusSummary(isAdmin));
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
  const cfg = getSmartNotificationConfig();
  sendJson(res, 200, {
    ok: true,
    enabled: cfg.enabled,
    testMode: cfg.enabled ? cfg.testMode : false,
    records: listSmartNotificationRecords(),
  });
}

// POST /api/smart-notifications/new-order (authenticated order owner or admin)
// Sends customer Order Confirmation email via Resend (Safe Test Mode by default)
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

  const result = await triggerNewOrderEmailNotifications({
    orderId,
    orderNumber,
    userId: userId || decoded.sub,
    customerName: String(body.customerName ?? 'Customer'),
    customerEmail: String(body.customerEmail ?? '').trim() || String(decoded.email ?? '').trim(),
    addressLine: body.addressLine ? String(body.addressLine) : undefined,
    city: body.city ? String(body.city) : undefined,
    pincode: body.pincode ? String(body.pincode) : undefined,
    paymentMethod: body.paymentMethod ? String(body.paymentMethod) : undefined,
    paymentStatus: body.paymentStatus ? String(body.paymentStatus) : undefined,
    couponCode: body.couponCode ? String(body.couponCode) : undefined,
    subtotal: typeof body.subtotal === 'number' ? body.subtotal : undefined,
    discount: typeof body.discount === 'number' ? body.discount : undefined,
    gstTotal: typeof body.gstTotal === 'number' ? body.gstTotal : undefined,
    deliveryFee: typeof body.deliveryFee === 'number' ? body.deliveryFee : undefined,
    grandTotal: Math.max(0, Number(body.grandTotal ?? 0) || 0),
    orderDateIso: typeof body.orderDateIso === 'string' ? body.orderDateIso : undefined,
    items: sanitizeEmailItems(body.items),
    notificationConsent: Boolean(body.notificationConsent),
  });

  sendJson(res, result.ok ? 200 : result.blockedByConfig ? 503 : 502, result);
}

// POST /api/smart-notifications/order-status (verified admin only)
// Triggers customer email for packed, out_for_delivery, or delivered transitions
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
      error: 'Only the verified administrator can trigger customer order-status email updates.',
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

  const result = await triggerOrderStatusCustomerEmail({
    orderId,
    orderNumber,
    userId: body.userId ? String(body.userId) : undefined,
    customerName: String(body.customerName ?? 'Customer'),
    customerEmail: String(body.customerEmail ?? ''),
    addressLine: body.addressLine ? String(body.addressLine) : undefined,
    city: body.city ? String(body.city) : undefined,
    pincode: body.pincode ? String(body.pincode) : undefined,
    paymentMethod: body.paymentMethod ? String(body.paymentMethod) : undefined,
    paymentStatus: body.paymentStatus ? String(body.paymentStatus) : undefined,
    couponCode: body.couponCode ? String(body.couponCode) : undefined,
    subtotal: typeof body.subtotal === 'number' ? body.subtotal : undefined,
    discount: typeof body.discount === 'number' ? body.discount : undefined,
    gstTotal: typeof body.gstTotal === 'number' ? body.gstTotal : undefined,
    deliveryFee: typeof body.deliveryFee === 'number' ? body.deliveryFee : undefined,
    grandTotal:
      typeof body.grandTotal === 'number' ? body.grandTotal : Number(body.grandTotal ?? 0) || 0,
    orderDateIso: typeof body.orderDateIso === 'string' ? body.orderDateIso : undefined,
    items: sanitizeEmailItems(body.items),
    previousStatus: String(body.previousStatus ?? 'placed'),
    nextStatus: String(body.nextStatus ?? ''),
    notificationConsent: Boolean(body.notificationConsent),
  });

  sendJson(res, result.ok ? 200 : result.blockedByConfig ? 503 : 400, result);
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
