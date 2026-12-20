export interface OrderEmailItem {
  name: string;
  variant?: string;
  quantity: number;
  unitPrice: number;
  gstRate?: number;
  lineTotal: number;
}

export interface OrderEmailPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail?: string;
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
  items: OrderEmailItem[];
  isTest?: boolean;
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

export function buildNewOrderSubject(orderNumber: string, isTest = false): string {
  const prefix = isTest ? '[TEST] ' : '';
  return `${prefix}New Order Received - AASIM SUPER MARKET - ${orderNumber}`;
}

export function buildNewOrderEmailHtml(order: OrderEmailPayload): string {
  const safeOrderNumber = escapeHtml(order.orderNumber);
  const safeOrderId = escapeHtml(order.orderId);
  const safeName = escapeHtml(order.customerName);
  const safePhone = escapeHtml(order.customerPhone);
  const safeEmail = order.customerEmail ? escapeHtml(order.customerEmail) : '';
  const safeAddress = escapeHtml(`${order.addressLine}, ${order.city} – ${order.pincode}`);
  const safePaymentMethod = escapeHtml(order.paymentMethod.toUpperCase());
  const safePaymentStatus = escapeHtml(order.paymentStatus);
  const safeDate = escapeHtml(order.orderDateFormatted);

  const itemRows = order.items
    .map((item) => {
      const variantHtml = item.variant
        ? `<div style="font-size:11px;color:#666E6A;margin-top:2px;">${escapeHtml(item.variant)}${
            typeof item.gstRate === 'number' ? ` · GST ${escapeHtml(item.gstRate)}%` : ''
          }</div>`
        : '';
      return `
        <tr>
          <td style="padding:12px 10px;border-bottom:1px solid #EAE5D9;color:#161918;font-size:13px;line-height:1.4;">
            <strong>${escapeHtml(item.name)}</strong>${variantHtml}
          </td>
          <td style="padding:12px 10px;border-bottom:1px solid #EAE5D9;color:#161918;font-size:13px;text-align:center;font-variant-numeric:tabular-nums;">
            ${escapeHtml(item.quantity)}
          </td>
          <td style="padding:12px 10px;border-bottom:1px solid #EAE5D9;color:#4B524F;font-size:13px;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;">
            ${escapeHtml(formatInr(item.unitPrice))}
          </td>
          <td style="padding:12px 10px;border-bottom:1px solid #EAE5D9;color:#063729;font-size:13px;font-weight:600;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;">
            ${escapeHtml(formatInr(item.lineTotal))}
          </td>
        </tr>`;
    })
    .join('');

  const testBanner = order.isTest
    ? `<tr>
        <td style="background:#F2EAD8;color:#063729;font-size:12px;font-weight:600;text-align:center;padding:8px 24px;border-bottom:1px solid #E4DFD2;">
          TEST NOTIFICATION — Sample order preview for inbox verification
        </td>
      </tr>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>${escapeHtml(buildNewOrderSubject(order.orderNumber, order.isTest))}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FAF8F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#161918;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F3;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #E4DFD2;border-radius:12px;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td style="background-color:#063729;padding:28px 32px;border-bottom:3px solid #C6A25E;">
                <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#C6A25E;font-weight:600;margin-bottom:6px;">
                  AASIM SUPER MARKET
                </div>
                <h1 style="margin:0;font-size:24px;line-height:1.25;color:#FFFFFF;font-weight:600;">
                  New Order Received
                </h1>
                <p style="margin:8px 0 0;font-size:13px;color:#DFD7C4;">
                  Order ${safeOrderNumber} &nbsp;·&nbsp; ${safeDate}
                </p>
              </td>
            </tr>
            ${testBanner}

            <!-- Order Summary Strip -->
            <tr>
              <td style="padding:24px 32px 12px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F3;border:1px solid #EAE5D9;border-radius:8px;">
                  <tr>
                    <td style="padding:14px 16px;width:50%;vertical-align:top;border-right:1px solid #EAE5D9;">
                      <div style="font-size:11px;color:#666E6A;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:4px;">Order ID</div>
                      <div style="font-size:14px;font-weight:600;color:#063729;font-family:monospace;">${safeOrderNumber}</div>
                      <div style="font-size:11px;color:#7E8581;margin-top:2px;">Ref: ${safeOrderId}</div>
                    </td>
                    <td style="padding:14px 16px;width:50%;vertical-align:top;">
                      <div style="font-size:11px;color:#666E6A;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:4px;">Payment</div>
                      <div style="font-size:14px;font-weight:600;color:#063729;">${safePaymentMethod}</div>
                      <div style="font-size:11px;color:#9E7E3E;margin-top:2px;">Status: ${safePaymentStatus}</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Customer & Delivery -->
            <tr>
              <td style="padding:12px 32px 20px;">
                <h2 style="margin:0 0 10px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.6px;color:#9E7E3E;">
                  Customer &amp; Delivery Address
                </h2>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="font-size:14px;color:#161918;line-height:1.6;">
                      <strong>${safeName}</strong><br />
                      Phone: <a href="tel:${safePhone}" style="color:#063729;text-decoration:none;font-weight:500;">${safePhone}</a><br />
                      ${safeEmail ? `Email: ${safeEmail}<br />` : ''}
                      Address: ${safeAddress}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Ordered Items -->
            <tr>
              <td style="padding:0 32px 20px;">
                <h2 style="margin:0 0 10px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.6px;color:#9E7E3E;">
                  Ordered Items
                </h2>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:2px solid #063729;">
                  <thead>
                    <tr style="background-color:#F2EEE4;">
                      <th align="left" style="padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#4B524F;">Product</th>
                      <th align="center" style="padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#4B524F;">Qty</th>
                      <th align="right" style="padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#4B524F;">Price</th>
                      <th align="right" style="padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#4B524F;">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemRows}
                  </tbody>
                </table>
              </td>
            </tr>

            <!-- Totals Breakdown -->
            <tr>
              <td style="padding:0 32px 28px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F3;border:1px solid #EAE5D9;border-radius:8px;padding:16px 20px;">
                  <tr>
                    <td style="padding:4px 0;font-size:13px;color:#4B524F;">Subtotal</td>
                    <td align="right" style="padding:4px 0;font-size:13px;color:#161918;font-variant-numeric:tabular-nums;">${escapeHtml(formatInr(order.subtotal))}</td>
                  </tr>
                  <tr>
                    <td style="padding:4px 0;font-size:13px;color:#0B4F3B;">Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ''}</td>
                    <td align="right" style="padding:4px 0;font-size:13px;color:#0B4F3B;font-variant-numeric:tabular-nums;">−${escapeHtml(formatInr(order.discount))}</td>
                  </tr>
                  <tr>
                    <td style="padding:4px 0;font-size:13px;color:#4B524F;">GST</td>
                    <td align="right" style="padding:4px 0;font-size:13px;color:#161918;font-variant-numeric:tabular-nums;">${escapeHtml(formatInr(order.gstTotal))}</td>
                  </tr>
                  <tr>
                    <td style="padding:4px 0 10px;font-size:13px;color:#4B524F;">Delivery Charges</td>
                    <td align="right" style="padding:4px 0 10px;font-size:13px;color:#161918;font-variant-numeric:tabular-nums;">${order.deliveryFee === 0 ? 'Free' : escapeHtml(formatInr(order.deliveryFee))}</td>
                  </tr>
                  <tr>
                    <td style="padding:12px 0 2px;border-top:2px solid #063729;font-size:16px;font-weight:700;color:#063729;">Final Payable Amount</td>
                    <td align="right" style="padding:12px 0 2px;border-top:2px solid #063729;font-size:16px;font-weight:700;color:#063729;font-variant-numeric:tabular-nums;">${escapeHtml(formatInr(order.grandTotal))}</td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background-color:#063729;padding:18px 32px;text-align:center;">
                <p style="margin:0;font-size:11px;color:#C6A25E;letter-spacing:0.4px;">
                  AASIM SUPER MARKET · Automated Order Dispatch Alert
                </p>
                <p style="margin:6px 0 0;font-size:11px;color:#CFC8B7;">
                  Review and update fulfillment status in your Admin Operations Suite.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
