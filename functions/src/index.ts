import { getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';

if (getApps().length === 0) {
  initializeApp();
}

const FIRESTORE_DATABASE_ID = 'ai-studio-d41bfe3d-a4db-4f65-b089-77a368652c1a';
const db = getFirestore(FIRESTORE_DATABASE_ID);

// Email notifications are disabled by default (no Resend API key or custom domain required).
// Set EMAIL_NOTIFICATIONS_ENABLED=true only if you later re-enable Resend delivery.
function isEmailNotificationsEnabled(): boolean {
  return (process.env.EMAIL_NOTIFICATIONS_ENABLED ?? 'false').trim().toLowerCase() === 'true';
}

interface OrderItemDoc {
  name?: string;
  variant?: string;
  quantity?: number;
  unitPrice?: number;
  gstRate?: number;
  lineTotal?: number;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

function buildHtmlEmail(data: {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  city: string;
  pincode: string;
  paymentMethod: string;
  paymentStatus: string;
  couponCode?: string;
  subtotal: number;
  discount: number;
  gstTotal: number;
  deliveryFee: number;
  grandTotal: number;
  orderDateFormatted: string;
  items: OrderItemDoc[];
}): string {
  const rows = data.items
    .map((item) => {
      const variant = item.variant
        ? `<div style="font-size:11px;color:#666E6A;margin-top:2px;">${escapeHtml(item.variant)}${
            typeof item.gstRate === 'number' ? ` · GST ${escapeHtml(item.gstRate)}%` : ''
          }</div>`
        : '';
      return `
        <tr>
          <td style="padding:12px 10px;border-bottom:1px solid #EAE5D9;color:#161918;font-size:13px;">
            <strong>${escapeHtml(item.name || 'Item')}</strong>${variant}
          </td>
          <td style="padding:12px 10px;border-bottom:1px solid #EAE5D9;text-align:center;font-size:13px;">${escapeHtml(item.quantity ?? 1)}</td>
          <td style="padding:12px 10px;border-bottom:1px solid #EAE5D9;text-align:right;font-size:13px;color:#4B524F;">${escapeHtml(formatInr(Number(item.unitPrice ?? 0)))}</td>
          <td style="padding:12px 10px;border-bottom:1px solid #EAE5D9;text-align:right;font-size:13px;font-weight:600;color:#063729;">${escapeHtml(formatInr(Number(item.lineTotal ?? 0)))}</td>
        </tr>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head><meta charset="UTF-8" /><title>New Order Received</title></head>
<body style="margin:0;padding:0;background-color:#FAF8F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#161918;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F3;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E4DFD2;border-radius:12px;overflow:hidden;">
        <tr>
          <td style="background:#063729;padding:28px 32px;border-bottom:3px solid #C6A25E;">
            <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#C6A25E;font-weight:600;margin-bottom:6px;">AASIM SUPER MARKET</div>
            <h1 style="margin:0;font-size:24px;color:#FFFFFF;font-weight:600;">New Order Received</h1>
            <p style="margin:8px 0 0;font-size:13px;color:#DFD7C4;">Order ${escapeHtml(data.orderNumber)} · ${escapeHtml(data.orderDateFormatted)}</p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 32px 16px;">
            <p style="margin:0;font-size:14px;line-height:1.6;">
              <strong>Customer:</strong> ${escapeHtml(data.customerName)}<br />
              <strong>Phone:</strong> ${escapeHtml(data.customerPhone)}<br />
              ${data.customerEmail ? `<strong>Email:</strong> ${escapeHtml(data.customerEmail)}<br />` : ''}
              <strong>Address:</strong> ${escapeHtml(`${data.addressLine}, ${data.city} – ${data.pincode}`)}<br />
              <strong>Order Ref:</strong> ${escapeHtml(data.orderId)}<br />
              <strong>Payment:</strong> ${escapeHtml(data.paymentMethod.toUpperCase())} (${escapeHtml(data.paymentStatus)})
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:0 32px 20px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:2px solid #063729;">
              <thead>
                <tr style="background:#F2EEE4;">
                  <th align="left" style="padding:9px 10px;font-size:11px;color:#4B524F;">PRODUCT</th>
                  <th align="center" style="padding:9px 10px;font-size:11px;color:#4B524F;">QTY</th>
                  <th align="right" style="padding:9px 10px;font-size:11px;color:#4B524F;">PRICE</th>
                  <th align="right" style="padding:9px 10px;font-size:11px;color:#4B524F;">TOTAL</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:0 32px 28px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FAF8F3;border:1px solid #EAE5D9;border-radius:8px;padding:16px 20px;">
              <tr><td style="padding:3px 0;font-size:13px;color:#4B524F;">Subtotal</td><td align="right" style="font-size:13px;">${escapeHtml(formatInr(data.subtotal))}</td></tr>
              <tr><td style="padding:3px 0;font-size:13px;color:#0B4F3B;">Discount${data.couponCode ? ` (${escapeHtml(data.couponCode)})` : ''}</td><td align="right" style="font-size:13px;color:#0B4F3B;">−${escapeHtml(formatInr(data.discount))}</td></tr>
              <tr><td style="padding:3px 0;font-size:13px;color:#4B524F;">GST</td><td align="right" style="font-size:13px;">${escapeHtml(formatInr(data.gstTotal))}</td></tr>
              <tr><td style="padding:3px 0 10px;font-size:13px;color:#4B524F;">Delivery Charges</td><td align="right" style="padding-bottom:10px;font-size:13px;">${data.deliveryFee === 0 ? 'Free' : escapeHtml(formatInr(data.deliveryFee))}</td></tr>
              <tr><td style="padding-top:10px;border-top:2px solid #063729;font-size:16px;font-weight:700;color:#063729;">Final Payable Amount</td><td align="right" style="padding-top:10px;border-top:2px solid #063729;font-size:16px;font-weight:700;color:#063729;">${escapeHtml(formatInr(data.grandTotal))}</td></tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="background:#063729;padding:16px 32px;text-align:center;font-size:11px;color:#C6A25E;">
            AASIM SUPER MARKET · Automated Admin Order Alert
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export const notifyAdminOnNewOrder = onDocumentCreated(
  {
    document: 'orders/{orderId}',
    database: FIRESTORE_DATABASE_ID,
    region: 'asia-south1',
  },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;

    const orderId = event.params.orderId;
    const order = snapshot.data();
    const orderNumber = String(order.orderNumber || orderId);
    const recipient = (process.env.ADMIN_EMAIL || '').trim();
    const apiKey = (process.env.RESEND_API_KEY || '').trim();
    const fromEmail =
      (process.env.RESEND_FROM_EMAIL || '').trim() ||
      'AASIM SUPER MARKET <onboarding@resend.dev>';

    if (!isEmailNotificationsEnabled()) {
      logger.info(`Email notifications disabled; skipping admin email for order ${orderNumber}`);
      return;
    }

    const logRef = db.collection('notificationLogs').doc(orderId);

    // 1. Atomic idempotency guard: prevent duplicate sends per orderId
    const claimed = await db.runTransaction(async (tx) => {
      const existingLog = await tx.get(logRef);
      if (existingLog.exists) {
        const status = existingLog.data()?.status;
        if (status === 'sent' || status === 'sending') {
          return false;
        }
      }
      tx.set(
        logRef,
        {
          orderId,
          orderNumber,
          userId: String(order.userId || ''),
          recipient: recipient || 'UNCONFIGURED',
          status: 'sending',
          channel: 'cloud_function',
          attempts: FieldValue.increment(1),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    });

    if (!claimed) {
      logger.info(`Skipping duplicate email notification for order ${orderId}`);
      return;
    }

    // 2. Validate secret configuration without canceling the order
    if (!apiKey || !recipient) {
      const reason = 'Missing RESEND_API_KEY or ADMIN_EMAIL secret in Firebase Functions.';
      logger.error(reason, { orderId });
      await logRef.set(
        {
          status: 'failed',
          errorMessage: reason,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return;
    }

    try {
      // 3. Load line items from orders/{orderId}/items (retry once briefly for eventual consistency)
      let itemsSnap = await db.collection('orders').doc(orderId).collection('items').get();
      if (itemsSnap.empty) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        itemsSnap = await db.collection('orders').doc(orderId).collection('items').get();
      }
      const items: OrderItemDoc[] = itemsSnap.docs.map((d) => d.data() as OrderItemDoc);

      const createdDate = order.createdAt?.toDate ? order.createdAt.toDate() : new Date();
      const orderDateFormatted = new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(createdDate);

      const html = buildHtmlEmail({
        orderId,
        orderNumber,
        customerName: String(order.customerName || 'Customer'),
        customerEmail: String(order.customerEmail || ''),
        customerPhone: String(order.customerPhone || ''),
        addressLine: String(order.addressLine || ''),
        city: String(order.city || ''),
        pincode: String(order.pincode || ''),
        paymentMethod: String(order.paymentMethod || 'cod'),
        paymentStatus: String(order.paymentStatus || 'pending'),
        couponCode: order.couponCode ? String(order.couponCode) : undefined,
        subtotal: Number(order.subtotal ?? 0),
        discount: Number(order.discount ?? 0),
        gstTotal: Number(order.gstTotal ?? 0),
        deliveryFee: Number(order.deliveryFee ?? 0),
        grandTotal: Number(order.grandTotal ?? 0),
        orderDateFormatted: `${orderDateFormatted} IST`,
        items,
      });

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `aasim-order-${orderId}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipient],
          subject: `New Order Received - AASIM SUPER MARKET - ${orderNumber}`,
          html,
        }),
      });

      const body = (await res.json()) as { id?: string; message?: string };
      if (!res.ok) {
        throw new Error(body.message || `Resend returned HTTP ${res.status}`);
      }

      await logRef.set(
        {
          status: 'sent',
          providerId: body.id || '',
          errorMessage: '',
          sentAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      logger.info(`Order email sent for ${orderNumber}`, { resendId: body.id });
    } catch (err) {
      // Never delete or cancel the customer's order if email fails
      const message = err instanceof Error ? err.message : 'Unknown email delivery failure';
      logger.error(`Failed to send email for order ${orderNumber}: ${message}`);
      await logRef.set(
        {
          status: 'failed',
          errorMessage: message.slice(0, 400),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  }
);

function maskEmailForLog(raw: string): string {
  const clean = raw.trim().toLowerCase();
  const [local, domain] = clean.split('@');
  if (!local || !domain) return clean ? '***' : 'Not provided';
  return `${local.slice(0, 2)}***@${domain}`;
}

const EMAIL_STATUS_TYPES: Record<string, string> = {
  packed: 'order_packed',
  out_for_delivery: 'out_for_delivery',
  delivered: 'order_delivered',
};

const EMAIL_STATUS_SUBJECTS: Record<string, string> = {
  order_packed: 'Order Packed',
  out_for_delivery: 'Out for Delivery',
  order_delivered: 'Order Delivered',
};

/**
 * Cloud Function v2 skeleton for production Resend email-only customer status notifications.
 * Guarded by TEST MODE so no live customer emails are sent until verified and explicitly enabled.
 */
export const smartNotifyOnOrderStatusChange = onDocumentUpdated(
  {
    document: 'orders/{orderId}',
    database: FIRESTORE_DATABASE_ID,
    region: 'asia-south1',
  },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!before || !after) return;

    const nextStatus = String(after.status || '').toLowerCase();
    const prevStatus = String(before.status || '').toLowerCase();
    if (prevStatus === nextStatus) return;

    const notificationType = EMAIL_STATUS_TYPES[nextStatus];
    if (!notificationType) return;

    const orderId = event.params.orderId;
    const orderNumber = String(after.orderNumber || orderId);
    const hasConsent = Boolean(after.notificationConsent);
    if (!isEmailNotificationsEnabled()) {
      logger.info(
        `Email notifications disabled; skipping customer status email (${notificationType}) for order ${orderNumber}.`
      );
      return;
    }

    const maskedEmail = maskEmailForLog(String(after.customerEmail || ''));
    const logRef = db.collection('smartNotificationLogs').doc(orderId);
    const subject = `[TEST] ${EMAIL_STATUS_SUBJECTS[notificationType]} - AASIM SUPER MARKET - ${orderNumber}`;

    const claimed = await db.runTransaction(async (tx) => {
      const snap = await tx.get(logRef);
      if (
        snap.exists &&
        snap.data()?.notificationType === notificationType &&
        snap.data()?.customerEmailStatus !== 'pending'
      ) {
        return false;
      }
      tx.set(
        logRef,
        {
          orderId,
          orderNumber,
          userId: String(after.userId || ''),
          customerName: String(after.customerName || 'Customer').slice(0, 100),
          customerEmail: maskedEmail.slice(0, 160),
          maskedCustomerEmail: maskedEmail.slice(0, 160),
          notificationConsent: hasConsent,
          notificationType,
          adminEmailStatus: snap.exists ? snap.data()?.adminEmailStatus || 'pending' : 'pending',
          customerEmailStatus: hasConsent ? 'simulated_sent' : 'skipped_no_consent',
          customerEmailSubject: subject.slice(0, 200),
          testMode: true,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    });

    if (!claimed) {
      logger.info(`Skipping duplicate ${notificationType} email alert for order ${orderId}`);
      return;
    }

    logger.info(
      `[Safe Test Mode] Order ${orderNumber} transitioned to ${nextStatus}; customer email (${notificationType}) simulated.`,
      { hasConsent }
    );
  }
);
