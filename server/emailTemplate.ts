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

export type OrderEmailNotificationType =
  | 'order_placed'
  | 'order_packed'
  | 'out_for_delivery'
  | 'order_delivered';

export interface CustomerOrderEmailPayload {
  orderId: string;
  orderNumber: string;
  notificationType: OrderEmailNotificationType;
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
  orderDateFormatted: string;
  items?: OrderEmailItem[];
  isTest?: boolean;
}

export function getCustomerOrderEmailCopy(notificationType: OrderEmailNotificationType): {
  headline: string;
  message: string;
  subjectLabel: string;
  badgeText: string;
} {
  switch (notificationType) {
    case 'order_placed':
      return {
        headline: 'Order Confirmed',
        message:
          'Thank you for shopping with AASIM SUPER MARKET! Your order has been placed successfully and our team is preparing it for dispatch.',
        subjectLabel: 'Order Confirmation',
        badgeText: 'ORDER PLACED',
      };
    case 'order_packed':
      return {
        headline: 'Your Order Is Packed',
        message: 'Your order has been packed successfully.',
        subjectLabel: 'Order Packed',
        badgeText: 'PACKED',
      };
    case 'out_for_delivery':
      return {
        headline: 'Out for Delivery',
        message: 'Your order is out for delivery.',
        subjectLabel: 'Out for Delivery',
        badgeText: 'OUT FOR DELIVERY',
      };
    case 'order_delivered':
      return {
        headline: 'Order Delivered',
        message:
          'Your order has been delivered successfully. Thank you for shopping with AASIM SUPER MARKET!',
        subjectLabel: 'Order Delivered',
        badgeText: 'DELIVERED',
      };
  }
}

export function buildCustomerOrderEmailSubject(
  notificationType: OrderEmailNotificationType,
  orderNumber: string,
  isTest = false
): string {
  const prefix = isTest ? '[TEST] ' : '';
  const { subjectLabel } = getCustomerOrderEmailCopy(notificationType);
  return `${prefix}${subjectLabel} - AASIM SUPER MARKET - ${orderNumber}`;
}

export function buildCustomerOrderEmailHtml(order: CustomerOrderEmailPayload): string {
  const copy = getCustomerOrderEmailCopy(order.notificationType);
  const safeSubject = escapeHtml(
    buildCustomerOrderEmailSubject(order.notificationType, order.orderNumber, order.isTest)
  );
  const safeOrderNumber = escapeHtml(order.orderNumber);
  const safeOrderId = escapeHtml(order.orderId);
  const safeName = escapeHtml(order.customerName || 'Valued Customer');
  const safeEmail = escapeHtml(order.customerEmail);
  const safeDate = escapeHtml(order.orderDateFormatted);
  const addressParts = [order.addressLine, order.city, order.pincode].filter(
    (p) => typeof p === 'string' && p.trim().length > 0
  );
  const safeAddress =
    addressParts.length > 0
      ? escapeHtml(
          order.addressLine
            ? `${order.addressLine}${order.city ? `, ${order.city}` : ''}${order.pincode ? ` – ${order.pincode}` : ''}`
            : [order.city, order.pincode].filter(Boolean).join(' – ')
        )
      : '';
  const safePaymentMethod = order.paymentMethod
    ? escapeHtml(order.paymentMethod.toUpperCase())
    : '';
  const safePaymentStatus = order.paymentStatus ? escapeHtml(order.paymentStatus) : '';

  const steps: Array<{ key: OrderEmailNotificationType; label: string }> = [
    { key: 'order_placed', label: 'Placed' },
    { key: 'order_packed', label: 'Packed' },
    { key: 'out_for_delivery', label: 'Out for Delivery' },
    { key: 'order_delivered', label: 'Delivered' },
  ];
  const activeIdx = steps.findIndex((s) => s.key === order.notificationType);

  const progressCells = steps
    .map((step, idx) => {
      const reached = idx <= activeIdx;
      const bg = reached ? '#063729' : '#EAE5D9';
      const textColor = reached ? '#063729' : '#7E8581';
      return `
        <td align="center" style="width:25%;padding:0 4px;vertical-align:top;">
          <div style="height:4px;background-color:${bg};border-radius:2px;margin-bottom:6px;"></div>
          <div style="font-size:10px;font-weight:${reached ? '700' : '500'};color:${textColor};text-transform:uppercase;letter-spacing:0.4px;">
            ${escapeHtml(step.label)}
          </div>
        </td>`;
    })
    .join('');

  const items = Array.isArray(order.items) ? order.items : [];
  const itemsSection =
    items.length > 0
      ? `
            <!-- Ordered Items -->
            <tr>
              <td style="padding:0 32px 20px;">
                <h2 style="margin:0 0 10px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.8px;color:#9E7E3E;">
                  Order Items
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
                    ${items
                      .map((item) => {
                        const variantHtml = item.variant
                          ? `<div style="font-size:11px;color:#666E6A;margin-top:2px;">${escapeHtml(item.variant)}${
                              typeof item.gstRate === 'number'
                                ? ` · GST ${escapeHtml(item.gstRate)}%`
                                : ''
                            }</div>`
                          : '';
                        return `
                          <tr>
                            <td style="padding:11px 10px;border-bottom:1px solid #EAE5D9;color:#161918;font-size:13px;line-height:1.4;">
                              <strong>${escapeHtml(item.name)}</strong>${variantHtml}
                            </td>
                            <td style="padding:11px 10px;border-bottom:1px solid #EAE5D9;color:#161918;font-size:13px;text-align:center;font-variant-numeric:tabular-nums;">
                              ${escapeHtml(item.quantity)}
                            </td>
                            <td style="padding:11px 10px;border-bottom:1px solid #EAE5D9;color:#4B524F;font-size:13px;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;">
                              ${escapeHtml(formatInr(item.unitPrice))}
                            </td>
                            <td style="padding:11px 10px;border-bottom:1px solid #EAE5D9;color:#063729;font-size:13px;font-weight:600;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;">
                              ${escapeHtml(formatInr(item.lineTotal))}
                            </td>
                          </tr>`;
                      })
                      .join('')}
                  </tbody>
                </table>
              </td>
            </tr>`
      : '';

  const hasBreakdown =
    typeof order.subtotal === 'number' ||
    typeof order.discount === 'number' ||
    typeof order.gstTotal === 'number' ||
    typeof order.deliveryFee === 'number';

  const totalsSection = `
            <tr>
              <td style="padding:0 32px 24px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F3;border:1px solid #EAE5D9;border-radius:8px;padding:16px 20px;">
                  ${
                    hasBreakdown
                      ? `
                  <tr>
                    <td style="padding:4px 0;font-size:13px;color:#4B524F;">Subtotal</td>
                    <td align="right" style="padding:4px 0;font-size:13px;color:#161918;font-variant-numeric:tabular-nums;">${escapeHtml(formatInr(order.subtotal ?? order.grandTotal))}</td>
                  </tr>
                  ${
                    (order.discount ?? 0) > 0
                      ? `<tr>
                          <td style="padding:4px 0;font-size:13px;color:#0B4F3B;">Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ''}</td>
                          <td align="right" style="padding:4px 0;font-size:13px;color:#0B4F3B;font-variant-numeric:tabular-nums;">−${escapeHtml(formatInr(order.discount ?? 0))}</td>
                        </tr>`
                      : ''
                  }
                  ${
                    typeof order.gstTotal === 'number'
                      ? `<tr>
                          <td style="padding:4px 0;font-size:13px;color:#4B524F;">GST</td>
                          <td align="right" style="padding:4px 0;font-size:13px;color:#161918;font-variant-numeric:tabular-nums;">${escapeHtml(formatInr(order.gstTotal))}</td>
                        </tr>`
                      : ''
                  }
                  ${
                    typeof order.deliveryFee === 'number'
                      ? `<tr>
                          <td style="padding:4px 0 10px;font-size:13px;color:#4B524F;">Delivery Charges</td>
                          <td align="right" style="padding:4px 0 10px;font-size:13px;color:#161918;font-variant-numeric:tabular-nums;">${order.deliveryFee === 0 ? 'Free' : escapeHtml(formatInr(order.deliveryFee))}</td>
                        </tr>`
                      : ''
                  }`
                      : ''
                  }
                  <tr>
                    <td style="padding:${hasBreakdown ? '12px' : '2px'} 0 2px;${hasBreakdown ? 'border-top:2px solid #063729;' : ''}font-size:15px;font-weight:700;color:#063729;">Order Total</td>
                    <td align="right" style="padding:${hasBreakdown ? '12px' : '2px'} 0 2px;${hasBreakdown ? 'border-top:2px solid #063729;' : ''}font-size:15px;font-weight:700;color:#063729;font-variant-numeric:tabular-nums;">${escapeHtml(formatInr(order.grandTotal))}</td>
                  </tr>
                </table>
              </td>
            </tr>`;

  const testBanner = order.isTest
    ? `<tr>
        <td style="background:#F2EAD8;color:#063729;font-size:12px;font-weight:600;text-align:center;padding:8px 24px;border-bottom:1px solid #E4DFD2;">
          TEST MODE PREVIEW — No live email was dispatched to the customer
        </td>
      </tr>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>${safeSubject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FAF8F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#161918;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F3;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #E4DFD2;border-radius:12px;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td style="background-color:#063729;padding:28px 32px;border-bottom:3px solid #C6A25E;">
                <div style="font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:#C6A25E;font-weight:600;margin-bottom:6px;">
                  AASIM SUPER MARKET
                </div>
                <div style="display:inline-block;padding:3px 10px;border:1px solid #C6A25E;border-radius:4px;font-size:10px;letter-spacing:1px;color:#F2EAD8;font-weight:600;margin-bottom:10px;">
                  ${escapeHtml(copy.badgeText)}
                </div>
                <h1 style="margin:0;font-size:24px;line-height:1.25;color:#FFFFFF;font-weight:600;">
                  ${escapeHtml(copy.headline)}
                </h1>
                <p style="margin:8px 0 0;font-size:13px;color:#DFD7C4;">
                  Order ${safeOrderNumber} &nbsp;·&nbsp; ${safeDate}
                </p>
              </td>
            </tr>
            ${testBanner}

            <!-- Greeting & Status Message -->
            <tr>
              <td style="padding:26px 32px 18px;">
                <p style="margin:0 0 10px;font-size:14px;color:#161918;">
                  Hello <strong>${safeName}</strong>,
                </p>
                <p style="margin:0;font-size:15px;line-height:1.6;color:#063729;font-weight:500;">
                  ${escapeHtml(copy.message)}
                </p>
              </td>
            </tr>

            <!-- Progress Stepper -->
            <tr>
              <td style="padding:4px 28px 22px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    ${progressCells}
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Order Reference Strip -->
            <tr>
              <td style="padding:0 32px 20px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F3;border:1px solid #EAE5D9;border-radius:8px;">
                  <tr>
                    <td style="padding:14px 16px;width:50%;vertical-align:top;border-right:1px solid #EAE5D9;">
                      <div style="font-size:11px;color:#666E6A;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:4px;">Order ID</div>
                      <div style="font-size:14px;font-weight:600;color:#063729;font-family:monospace;">${safeOrderNumber}</div>
                      <div style="font-size:11px;color:#7E8581;margin-top:2px;">Ref: ${safeOrderId}</div>
                    </td>
                    <td style="padding:14px 16px;width:50%;vertical-align:top;">
                      <div style="font-size:11px;color:#666E6A;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:4px;">Details</div>
                      <div style="font-size:13px;font-weight:600;color:#063729;">${safePaymentMethod || 'Order Update'}${safePaymentStatus ? ` · ${safePaymentStatus}` : ''}</div>
                      <div style="font-size:11px;color:#666E6A;margin-top:2px;word-break:break-word;">${safeEmail}</div>
                    </td>
                  </tr>
                </table>
                ${
                  safeAddress
                    ? `<p style="margin:12px 2px 0;font-size:12px;color:#4B524F;line-height:1.5;">
                        <strong style="color:#9E7E3E;text-transform:uppercase;letter-spacing:0.5px;font-size:11px;">Delivery Location:</strong>&nbsp; ${safeAddress}
                      </p>`
                    : ''
                }
              </td>
            </tr>

            ${itemsSection}
            ${totalsSection}

            <!-- Footer -->
            <tr>
              <td style="background-color:#063729;padding:20px 32px;text-align:center;border-top:2px solid #C6A25E;">
                <p style="margin:0;font-size:11px;color:#C6A25E;letter-spacing:0.6px;font-weight:600;">
                  AASIM SUPER MARKET
                </p>
                <p style="margin:6px 0 0;font-size:11px;color:#DFD7C4;line-height:1.5;">
                  Thank you for choosing us for your everyday essentials &amp; gourmet pantry.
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

