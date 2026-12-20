import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  buildCustomerOrderEmailHtml,
  buildCustomerOrderEmailSubject,
  getCustomerOrderEmailCopy,
} from '../server/emailTemplate.js';
import {
  clearSimulatedRecords,
  formatMaskedEmail,
  getSmartNotificationConfig,
  getSmartNotificationStatusSummary,
  listSmartNotificationRecords,
  mapOrderStatusToEmailType,
  normalizeEmailAddress,
  resetSmartNotificationStoreForTests,
  triggerNewOrderEmailNotifications,
  triggerOrderStatusCustomerEmail,
} from '../server/smartNotifications.js';

beforeEach(() => {
  resetSmartNotificationStoreForTests();
});

describe('ASM Customer Order Email Notification System (Email Only · Safe Test Mode)', () => {
  it('stays strictly in Test Mode by default and exposes email-only Resend status summary', () => {
    const cfg = getSmartNotificationConfig();
    assert.equal(cfg.testMode, true);
    assert.equal(cfg.provider, 'resend');

    const summary = getSmartNotificationStatusSummary(true);
    assert.equal(summary.channel, 'email_only');
    assert.equal(summary.provider, 'resend');
    assert.equal(summary.testMode, true);
    assert.equal('exotelConfigured' in summary, false);
    assert.equal('adminPhoneConfigured' in summary, false);
    assert.equal('dltConfigured' in summary, false);
  });

  it('Order Placed triggers Order Confirmation email in Test Mode with masked customer email', async () => {
    const res = await triggerNewOrderEmailNotifications({
      orderId: 'ord_e1',
      orderNumber: 'ASM-200101',
      userId: 'user_1',
      customerName: 'Karthik Raman',
      customerEmail: 'Karthik.Raman@Example.com',
      addressLine: '42 Cathedral Road',
      city: 'Kadayanallur',
      pincode: '627751',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      subtotal: 1490,
      discount: 0,
      gstTotal: 0,
      deliveryFee: 0,
      grandTotal: 1490,
      items: [
        {
          name: 'Royal Alphonso Mangoes',
          variant: '1 kg box',
          quantity: 2,
          unitPrice: 745,
          gstRate: 0,
          lineTotal: 1490,
        },
      ],
      notificationConsent: true,
    });

    assert.equal(res.ok, true);
    assert.equal(res.testMode, true);
    assert.equal(res.duplicate, false);
    assert.equal(res.customerDuplicate, false);
    assert.equal(res.status, 'simulated_sent');
    assert.equal(res.customerStatus, 'simulated_sent');
    assert.equal(res.record.notificationType, 'order_placed');
    assert.equal(res.record.maskedCustomerEmail, 'ka***@example.com');
    assert.match(res.record.customerEmailSubject || '', /Order Confirmation/);
    assert.match(res.record.customerEmailSubject || '', /ASM-200101/);
  });

  it('Order status updates trigger Packed, Out for Delivery, and Delivered emails with exact messages', async () => {
    await triggerNewOrderEmailNotifications({
      orderId: 'ord_e2',
      orderNumber: 'ASM-200102',
      userId: 'user_2',
      customerName: 'Meenakshi',
      customerEmail: 'meenakshi@example.com',
      city: 'Tenkasi',
      pincode: '627811',
      grandTotal: 820,
      notificationConsent: true,
    });

    const packed = await triggerOrderStatusCustomerEmail({
      orderId: 'ord_e2',
      orderNumber: 'ASM-200102',
      customerName: 'Meenakshi',
      customerEmail: 'meenakshi@example.com',
      previousStatus: 'placed',
      nextStatus: 'packed',
      grandTotal: 820,
      notificationConsent: true,
    });
    assert.equal(packed.ok, true);
    assert.equal(packed.status, 'simulated_sent');
    assert.equal(packed.notificationType, 'order_packed');
    assert.equal(
      packed.record.customerEmailMessage,
      'Your order has been packed successfully.'
    );

    const out = await triggerOrderStatusCustomerEmail({
      orderId: 'ord_e2',
      orderNumber: 'ASM-200102',
      customerName: 'Meenakshi',
      customerEmail: 'meenakshi@example.com',
      previousStatus: 'packed',
      nextStatus: 'out_for_delivery',
      grandTotal: 820,
      notificationConsent: true,
    });
    assert.equal(out.ok, true);
    assert.equal(out.status, 'simulated_sent');
    assert.equal(out.notificationType, 'out_for_delivery');
    assert.equal(out.record.customerEmailMessage, 'Your order is out for delivery.');

    const delivered = await triggerOrderStatusCustomerEmail({
      orderId: 'ord_e2',
      orderNumber: 'ASM-200102',
      customerName: 'Meenakshi',
      customerEmail: 'meenakshi@example.com',
      previousStatus: 'out_for_delivery',
      nextStatus: 'delivered',
      grandTotal: 820,
      notificationConsent: true,
    });
    assert.equal(delivered.ok, true);
    assert.equal(delivered.status, 'simulated_sent');
    assert.equal(delivered.notificationType, 'order_delivered');
    assert.equal(
      delivered.record.customerEmailMessage,
      'Your order has been delivered successfully. Thank you for shopping with AASIM SUPER MARKET!'
    );
    assert.equal(delivered.record.attempts.customerEmail, 4);
  });

  it('prevents duplicate emails using idempotency and ignores unchanged status transitions', async () => {
    const first = await triggerNewOrderEmailNotifications({
      orderId: 'ord_dup',
      orderNumber: 'ASM-200501',
      userId: 'user_5',
      customerName: 'Fathima',
      customerEmail: 'fathima@example.com',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 600,
      notificationConsent: true,
    });
    const dup = await triggerNewOrderEmailNotifications({
      orderId: 'ord_dup',
      orderNumber: 'ASM-200501',
      userId: 'user_5',
      customerName: 'Fathima',
      customerEmail: 'fathima@example.com',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 600,
      notificationConsent: true,
    });
    assert.equal(first.duplicate, false);
    assert.equal(dup.duplicate, true);
    assert.equal(dup.customerDuplicate, true);
    assert.equal(dup.status, 'skipped_duplicate');
    assert.equal(dup.customerStatus, 'skipped_duplicate');
    assert.equal(dup.record.attempts.adminEmail, 1);
    assert.equal(dup.record.attempts.customerEmail, 1);

    const p1 = await triggerOrderStatusCustomerEmail({
      orderId: 'ord_dup',
      orderNumber: 'ASM-200501',
      customerName: 'Fathima',
      customerEmail: 'fathima@example.com',
      previousStatus: 'placed',
      nextStatus: 'packed',
      grandTotal: 600,
      notificationConsent: true,
    });
    const pSame = await triggerOrderStatusCustomerEmail({
      orderId: 'ord_dup',
      orderNumber: 'ASM-200501',
      customerName: 'Fathima',
      customerEmail: 'fathima@example.com',
      previousStatus: 'packed',
      nextStatus: 'packed',
      grandTotal: 600,
      notificationConsent: true,
    });
    const pIdemp = await triggerOrderStatusCustomerEmail({
      orderId: 'ord_dup',
      orderNumber: 'ASM-200501',
      customerName: 'Fathima',
      customerEmail: 'fathima@example.com',
      previousStatus: 'placed',
      nextStatus: 'packed',
      grandTotal: 600,
      notificationConsent: true,
    });
    assert.equal(p1.duplicate, false);
    assert.equal(pSame.duplicate, true);
    assert.equal(pSame.status, 'skipped_duplicate');
    assert.equal(pIdemp.duplicate, true);
    assert.equal(pIdemp.status, 'skipped_duplicate');
    assert.equal(pIdemp.record.attempts.byType.order_packed, 1);
  });

  it('respects consent opt-out, validates email address, and ignores unsupported statuses', async () => {
    const noConsent = await triggerNewOrderEmailNotifications({
      orderId: 'ord_nc',
      orderNumber: 'ASM-200601',
      userId: 'user_nc',
      customerName: 'Anbu',
      customerEmail: 'anbu@example.com',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 500,
      notificationConsent: false,
    });
    assert.equal(noConsent.status, 'simulated_sent');
    assert.equal(noConsent.customerStatus, 'skipped_no_consent');

    const badEmail = await triggerOrderStatusCustomerEmail({
      orderId: 'ord_bad_email',
      orderNumber: 'ASM-200602',
      customerName: 'NoEmail',
      customerEmail: 'not-an-email',
      previousStatus: 'placed',
      nextStatus: 'packed',
      grandTotal: 450,
      notificationConsent: true,
    });
    assert.equal(badEmail.ok, false);
    assert.equal(badEmail.status, 'failed');
    assert.match(badEmail.error || '', /invalid customer email/i);

    const cancelled = await triggerOrderStatusCustomerEmail({
      orderId: 'ord_nc',
      orderNumber: 'ASM-200601',
      customerName: 'Anbu',
      customerEmail: 'anbu@example.com',
      previousStatus: 'placed',
      nextStatus: 'cancelled',
      grandTotal: 500,
      notificationConsent: true,
    });
    assert.equal(cancelled.status, 'skipped_unsupported_status');
  });

  it('renders branded emerald-green (#063729) and gold (#C6A25E) HTML templates with escaped content', () => {
    assert.equal(
      getCustomerOrderEmailCopy('order_packed').message,
      'Your order has been packed successfully.'
    );
    assert.equal(
      getCustomerOrderEmailCopy('out_for_delivery').message,
      'Your order is out for delivery.'
    );
    assert.equal(
      getCustomerOrderEmailCopy('order_delivered').message,
      'Your order has been delivered successfully. Thank you for shopping with AASIM SUPER MARKET!'
    );

    const html = buildCustomerOrderEmailHtml({
      orderId: 'ord_tpl',
      orderNumber: 'ASM-300001',
      notificationType: 'order_placed',
      customerName: 'Ravi <script>alert(1)</script>',
      customerEmail: 'ravi@example.com',
      addressLine: '12 Main Street',
      city: 'Chennai',
      pincode: '600020',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      subtotal: 500,
      discount: 50,
      gstTotal: 25,
      deliveryFee: 0,
      grandTotal: 475,
      orderDateFormatted: '20 Dec 2026 IST',
      items: [
        {
          name: 'Organic Saffron',
          variant: '1 g jar',
          quantity: 1,
          unitPrice: 500,
          gstRate: 5,
          lineTotal: 500,
        },
      ],
      isTest: true,
    });

    assert.match(html, /#063729/);
    assert.match(html, /#C6A25E/);
    assert.match(html, /AASIM SUPER MARKET/);
    assert.match(html, /ASM-300001/);
    assert.match(html, /Organic Saffron/);
    assert.match(html, /TEST MODE PREVIEW/);
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
    assert.match(
      buildCustomerOrderEmailSubject('order_delivered', 'ASM-300001', true),
      /\[TEST\] Order Delivered - AASIM SUPER MARKET - ASM-300001/
    );
  });

  it('normalizes and masks emails and maps order statuses accurately', () => {
    assert.equal(normalizeEmailAddress('  USER@Example.COM '), 'user@example.com');
    assert.equal(normalizeEmailAddress('bad'), null);
    assert.equal(normalizeEmailAddress(''), null);
    assert.equal(formatMaskedEmail('karthik@gmail.com'), 'ka***@gmail.com');
    assert.equal(mapOrderStatusToEmailType('placed'), 'order_placed');
    assert.equal(mapOrderStatusToEmailType('packed'), 'order_packed');
    assert.equal(mapOrderStatusToEmailType('out_for_delivery'), 'out_for_delivery');
    assert.equal(mapOrderStatusToEmailType('delivered'), 'order_delivered');
    assert.equal(mapOrderStatusToEmailType('cancelled'), null);
  });

  it('clearSimulatedRecords removes only sim_ord_* records and preserves real order logs', async () => {
    await triggerNewOrderEmailNotifications({
      orderId: 'ord_real_1',
      orderNumber: 'ASM-999001',
      userId: 'user_real',
      customerName: 'Real Customer',
      customerEmail: 'real@example.com',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 1500,
      notificationConsent: true,
    });
    await triggerNewOrderEmailNotifications({
      orderId: 'sim_ord_1923',
      orderNumber: 'ASM-SIM-1923',
      userId: 'user_admin',
      customerName: 'Aasim Test Customer',
      customerEmail: 'test@example.com',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 1245,
      notificationConsent: true,
    });

    const removed = clearSimulatedRecords();
    assert.equal(removed, 1);
    const remaining = listSmartNotificationRecords();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].orderId, 'ord_real_1');
  });
});
