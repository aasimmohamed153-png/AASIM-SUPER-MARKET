import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  buildAdminNewOrderSmsText,
  buildCustomerOrderSmsText,
  clearSimulatedRecords,
  getSmartNotificationConfig,
  getSmartNotificationStatusSummary,
  listSmartNotificationRecords,
  maskPhoneNumber,
  normalizeIndianPhone,
  processExotelSmsWebhookEvent,
  resetSmartNotificationStoreForTests,
  signWebhookPayload,
  triggerNewOrderSmsNotifications,
  triggerOrderStatusCustomerSms,
  verifyWebhookSignature,
} from '../server/smartNotifications.js';

beforeEach(() => {
  resetSmartNotificationStoreForTests();
});

describe('ASM Order SMS Notification System (SMS Only · Safe Test Mode)', () => {
  it('stays strictly in Test Mode with empty credentials and exposes SMS-only status summary', () => {
    const cfg = getSmartNotificationConfig();
    assert.equal(cfg.testMode, true);
    assert.equal(cfg.exotelConfigured, false);

    const summary = getSmartNotificationStatusSummary(true);
    assert.equal(summary.channel, 'sms_only');
    assert.equal(summary.testMode, true);
    assert.equal('tamilVoice' in summary, false);
    assert.equal('ttsProvider' in summary, false);
  });

  it('Order Placed triggers Admin SMS + Customer order confirmation SMS with masked phone', () => {
    const res = triggerNewOrderSmsNotifications({
      orderId: 'ord_s1',
      orderNumber: 'ASM-100101',
      userId: 'user_1',
      customerName: 'Karthik Raman',
      customerPhone: '9840012345',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 1490,
      notificationConsent: true,
    });

    assert.equal(res.ok, true);
    assert.equal(res.testMode, true);
    assert.equal(res.duplicate, false);
    assert.equal(res.customerDuplicate, false);
    assert.equal(res.status, 'simulated_sent');
    assert.equal(res.customerStatus, 'simulated_sent');
    assert.equal(res.record.notificationType, 'order_placed');
    assert.equal(res.record.maskedCustomerPhone, '+9198*****345');
    assert.match(res.record.adminSmsMessage || '', /ASM-100101/);
    assert.match(res.record.adminSmsMessage || '', /Karthik Raman/);
    assert.match(res.record.adminSmsMessage || '', /1490/);
    assert.match(res.record.adminSmsMessage || '', /Kadayanallur - 627751/);
    assert.match(res.record.customerSmsMessage || '', /ASM-100101/);
    assert.match(res.record.customerSmsMessage || '', /confirmed/i);
  });

  it('Order lifecycle status updates trigger Packed, Out for Delivery, and Delivered SMS', () => {
    triggerNewOrderSmsNotifications({
      orderId: 'ord_s2',
      orderNumber: 'ASM-100102',
      userId: 'user_2',
      customerName: 'Meenakshi',
      customerPhone: '+91 98400 22222',
      city: 'Tenkasi',
      pincode: '627811',
      grandTotal: 820,
      notificationConsent: true,
    });

    const packed = triggerOrderStatusCustomerSms({
      orderId: 'ord_s2',
      orderNumber: 'ASM-100102',
      customerName: 'Meenakshi',
      customerPhone: '+91 98400 22222',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: true,
    });
    assert.equal(packed.ok, true);
    assert.equal(packed.status, 'simulated_sent');
    assert.equal(packed.notificationType, 'order_packed');
    assert.match(packed.record.customerSmsMessage || '', /packed/i);

    const out = triggerOrderStatusCustomerSms({
      orderId: 'ord_s2',
      orderNumber: 'ASM-100102',
      customerName: 'Meenakshi',
      customerPhone: '+91 98400 22222',
      previousStatus: 'packed',
      nextStatus: 'out_for_delivery',
      notificationConsent: true,
    });
    assert.equal(out.ok, true);
    assert.equal(out.status, 'simulated_sent');
    assert.equal(out.notificationType, 'out_for_delivery');
    assert.match(out.record.customerSmsMessage || '', /out for delivery/i);

    const delivered = triggerOrderStatusCustomerSms({
      orderId: 'ord_s2',
      orderNumber: 'ASM-100102',
      customerName: 'Meenakshi',
      customerPhone: '+91 98400 22222',
      previousStatus: 'out_for_delivery',
      nextStatus: 'delivered',
      notificationConsent: true,
    });
    assert.equal(delivered.ok, true);
    assert.equal(delivered.status, 'simulated_sent');
    assert.equal(delivered.notificationType, 'order_delivered');
    assert.match(delivered.record.customerSmsMessage || '', /delivered/i);
    assert.equal(delivered.record.attempts.customerSms, 4);
  });

  it('prevents duplicate Admin SMS and duplicate Customer SMS per notification type', () => {
    const first = triggerNewOrderSmsNotifications({
      orderId: 'ord_dup',
      orderNumber: 'ASM-100501',
      userId: 'user_5',
      customerName: 'Fathima',
      customerPhone: '9840055555',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 600,
      notificationConsent: true,
    });
    const dup = triggerNewOrderSmsNotifications({
      orderId: 'ord_dup',
      orderNumber: 'ASM-100501',
      userId: 'user_5',
      customerName: 'Fathima',
      customerPhone: '9840055555',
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
    assert.equal(dup.record.attempts.adminSms, 1);
    assert.equal(dup.record.attempts.customerSms, 1);

    const p1 = triggerOrderStatusCustomerSms({
      orderId: 'ord_dup',
      orderNumber: 'ASM-100501',
      customerName: 'Fathima',
      customerPhone: '9840055555',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: true,
    });
    const p2 = triggerOrderStatusCustomerSms({
      orderId: 'ord_dup',
      orderNumber: 'ASM-100501',
      customerName: 'Fathima',
      customerPhone: '9840055555',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: true,
    });
    assert.equal(p1.duplicate, false);
    assert.equal(p2.duplicate, true);
    assert.equal(p2.status, 'skipped_duplicate');
    assert.equal(p2.record.attempts.byType.order_packed, 1);
  });

  it('respects customer SMS consent opt-out and ignores unsupported status transitions', () => {
    const orderNoConsent = triggerNewOrderSmsNotifications({
      orderId: 'ord_nc',
      orderNumber: 'ASM-100601',
      userId: 'user_nc',
      customerName: 'Anbu',
      customerPhone: '9840066666',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 500,
      notificationConsent: false,
    });
    // Admin alert still sends for operational fulfillment; customer SMS is skipped
    assert.equal(orderNoConsent.status, 'simulated_sent');
    assert.equal(orderNoConsent.customerStatus, 'skipped_no_consent');

    const packedNoConsent = triggerOrderStatusCustomerSms({
      orderId: 'ord_nc',
      orderNumber: 'ASM-100601',
      customerName: 'Anbu',
      customerPhone: '9840066666',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: false,
    });
    assert.equal(packedNoConsent.status, 'skipped_no_consent');

    const cancelled = triggerOrderStatusCustomerSms({
      orderId: 'ord_nc',
      orderNumber: 'ASM-100601',
      customerName: 'Anbu',
      customerPhone: '9840066666',
      previousStatus: 'placed',
      nextStatus: 'cancelled',
      notificationConsent: true,
    });
    assert.equal(cancelled.status, 'skipped_unsupported_status');
  });

  it('verifies HMAC-SHA256 SMS delivery webhooks and rejects invalid statuses', () => {
    const secret = 'test-webhook-signing-secret';
    const rawBody = JSON.stringify({ SmsSid: 'SIM_SMS_CUST_1', Status: 'delivered' });
    const sig = signWebhookPayload(rawBody, secret);

    assert.equal(verifyWebhookSignature(rawBody, sig, secret), true);
    assert.equal(verifyWebhookSignature(rawBody + ' ', sig, secret), false);
    assert.equal(verifyWebhookSignature(rawBody, 'sha256=deadbeef', secret), false);
    assert.equal(verifyWebhookSignature(rawBody, undefined, secret), false);

    const created = triggerNewOrderSmsNotifications({
      orderId: 'ord_wh',
      orderNumber: 'ASM-100701',
      userId: 'user_wh',
      customerName: 'Selvi',
      customerPhone: '9840077777',
      city: 'Chennai',
      pincode: '600020',
      grandTotal: 900,
      notificationConsent: true,
    });

    const bad = processExotelSmsWebhookEvent({
      orderId: 'ord_wh',
      smsSid: created.record.customerSmsProviderId,
      status: 'no-answer',
    });
    assert.equal(bad.ok, false);
    assert.equal(bad.httpStatus, 400);

    const failHook = processExotelSmsWebhookEvent({
      orderId: 'ord_wh',
      smsSid: created.record.customerSmsProviderId,
      status: 'failed',
      errorMessage: 'DLT template mismatch',
    });
    assert.equal(failHook.ok, true);
    assert.equal(failHook.record?.customerSmsStatus, 'failed');
    assert.equal(failHook.record?.lastError, 'DLT template mismatch');

    const dupHook = processExotelSmsWebhookEvent({
      orderId: 'ord_wh',
      smsSid: created.record.customerSmsProviderId,
      status: 'failed',
    });
    assert.equal(dupHook.duplicate, true);
  });

  it('normalizes and masks Indian phone numbers and generates SMS templates cleanly', () => {
    assert.equal(normalizeIndianPhone('9840012345'), '+919840012345');
    assert.equal(normalizeIndianPhone('09840012345'), '+919840012345');
    assert.equal(normalizeIndianPhone('+91 98400-12345'), '+919840012345');
    assert.equal(normalizeIndianPhone('12345'), null);
    assert.equal(maskPhoneNumber('9840012345'), '+9198*****345');

    assert.match(
      buildAdminNewOrderSmsText({
        orderNumber: 'A1',
        customerName: 'B',
        grandTotal: 99,
        deliveryLocation: 'Chennai',
      }),
      /Rs\.99/
    );
    assert.match(buildCustomerOrderSmsText('order_placed', 'A1'), /confirmed/i);
    assert.match(buildCustomerOrderSmsText('order_packed', 'A1'), /packed/i);
    assert.match(buildCustomerOrderSmsText('out_for_delivery', 'A1'), /out for delivery/i);
    assert.match(buildCustomerOrderSmsText('order_delivered', 'A1'), /delivered/i);
  });

  it('clearSimulatedRecords removes only sim_ord_* records and preserves real order logs', () => {
    triggerNewOrderSmsNotifications({
      orderId: 'ord_real_1',
      orderNumber: 'ASM-999001',
      userId: 'user_real',
      customerName: 'Real Customer',
      customerPhone: '9840099999',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 1500,
      notificationConsent: true,
    });
    triggerNewOrderSmsNotifications({
      orderId: 'sim_ord_1923',
      orderNumber: 'ASM-SIM-1923',
      userId: 'user_admin',
      customerName: 'Aasim Test Customer',
      customerPhone: '9840012345',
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
