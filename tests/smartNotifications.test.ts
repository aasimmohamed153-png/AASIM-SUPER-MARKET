import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  TAMIL_VOICE_NAME,
  buildAdminNewOrderSmsText,
  buildTamilFallbackSmsText,
  buildTamilVoiceScript,
  clearSimulatedRecords,
  getSmartNotificationConfig,
  listSmartNotificationRecords,
  normalizeIndianPhone,
  processExotelWebhookEvent,
  resetSmartNotificationStoreForTests,
  signWebhookPayload,
  triggerNewOrderAdminSms,
  triggerOrderPackedVoiceCall,
  verifyWebhookSignature,
} from '../server/smartNotifications.js';

beforeEach(() => {
  resetSmartNotificationStoreForTests();
});

describe('ASM Smart Order Notification System (Safe Test Mode)', () => {
  it('stays strictly in Safe Test Mode with empty credentials', () => {
    const cfg = getSmartNotificationConfig();
    assert.equal(cfg.testMode, true);
    assert.equal(cfg.exotelConfigured, false);
    assert.equal(cfg.googleTtsConfigured, false);
  });

  it('Scenario 1: New order triggers simulated Admin SMS with Order ID, name, total and location', () => {
    const res = triggerNewOrderAdminSms({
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
    assert.equal(res.status, 'simulated_sent');
    assert.equal(res.record.adminSmsStatus, 'simulated_sent');
    assert.match(res.record.adminSmsMessage || '', /ASM-100101/);
    assert.match(res.record.adminSmsMessage || '', /Karthik Raman/);
    assert.match(res.record.adminSmsMessage || '', /1490/);
    assert.match(res.record.adminSmsMessage || '', /Kadayanallur - 627751/);
    assert.equal(res.record.customerPhone, '+919840012345');
  });

  it('Scenario 2: Admin marks Packed triggers simulated Tamil AI voice call (ta-IN-Neural2-A)', () => {
    triggerNewOrderAdminSms({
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

    const call = triggerOrderPackedVoiceCall({
      orderId: 'ord_s2',
      orderNumber: 'ASM-100102',
      customerName: 'Meenakshi',
      customerPhone: '+91 98400 22222',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: true,
    });

    assert.equal(call.ok, true);
    assert.equal(call.testMode, true);
    assert.equal(call.status, 'simulated_ringing');
    assert.ok(call.voiceCallSid?.startsWith('SIM_CALL_'));
    assert.equal(call.record.voiceTtsVoice, TAMIL_VOICE_NAME);
    assert.match(call.record.voiceScriptTa || '', /AASIM SUPER MARKET/);
    assert.match(call.record.voiceScriptTa || '', /Meenakshi/);
    assert.match(call.record.voiceScriptTa || '', /ASM-100102/);
    assert.match(call.record.voiceScriptTa || '', /பேக் செய்யப்பட்டு/);
  });

  it('Scenario 3: Customer does not answer (no-answer / busy / rejected / failed) triggers automatic Tamil fallback SMS', () => {
    const failureStatuses = ['no-answer', 'busy', 'rejected', 'failed'] as const;

    failureStatuses.forEach((status, idx) => {
      const orderId = `ord_s3_${idx}`;
      const orderNumber = `ASM-10030${idx}`;
      const call = triggerOrderPackedVoiceCall({
        orderId,
        orderNumber,
        customerName: 'Senthil',
        customerPhone: '9840033333',
        previousStatus: 'placed',
        nextStatus: 'packed',
        notificationConsent: true,
      });

      const hook = processExotelWebhookEvent({
        eventType: 'voice_status',
        orderId,
        callSid: call.voiceCallSid,
        status,
      });

      assert.equal(hook.ok, true);
      assert.equal(hook.httpStatus, 200);
      assert.equal(hook.fallbackTriggered, true);
      assert.equal(hook.record?.voiceCallStatus, status);
      assert.equal(hook.record?.fallbackSmsStatus, 'simulated_sent');
      assert.equal(
        hook.record?.fallbackSmsMessage,
        `வணக்கம்! உங்கள் AASIM SUPER MARKET ஆர்டர் #${orderNumber} பேக் செய்யப்பட்டுள்ளது. விரைவில் டெலிவரி செய்யப்படும். நன்றி!`
      );
    });
  });

  it('Scenario 4: Customer answers -> NO fallback SMS is sent', () => {
    const call = triggerOrderPackedVoiceCall({
      orderId: 'ord_s4',
      orderNumber: 'ASM-100401',
      customerName: 'Priya',
      customerPhone: '9840044444',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: true,
    });

    const hook = processExotelWebhookEvent({
      eventType: 'voice_status',
      orderId: 'ord_s4',
      callSid: call.voiceCallSid,
      status: 'answered',
    });

    assert.equal(hook.ok, true);
    assert.equal(hook.fallbackTriggered, false);
    assert.equal(hook.record?.voiceCallStatus, 'answered');
    assert.equal(hook.record?.fallbackSmsStatus, 'skipped_not_needed');
    assert.equal(hook.record?.attempts.fallbackSms, 0);
  });

  it('Scenario 5: Duplicate events never send duplicate SMS or voice calls', () => {
    // Duplicate Admin SMS
    const firstSms = triggerNewOrderAdminSms({
      orderId: 'ord_s5',
      orderNumber: 'ASM-100501',
      userId: 'user_5',
      customerName: 'Fathima',
      customerPhone: '9840055555',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 600,
      notificationConsent: true,
    });
    const dupSms = triggerNewOrderAdminSms({
      orderId: 'ord_s5',
      orderNumber: 'ASM-100501',
      userId: 'user_5',
      customerName: 'Fathima',
      customerPhone: '9840055555',
      city: 'Kadayanallur',
      pincode: '627751',
      grandTotal: 600,
      notificationConsent: true,
    });
    assert.equal(firstSms.duplicate, false);
    assert.equal(dupSms.duplicate, true);
    assert.equal(dupSms.status, 'skipped_duplicate');
    assert.equal(dupSms.record.attempts.adminSms, 1);

    // Duplicate Packed voice call
    const firstCall = triggerOrderPackedVoiceCall({
      orderId: 'ord_s5',
      orderNumber: 'ASM-100501',
      customerName: 'Fathima',
      customerPhone: '9840055555',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: true,
    });
    const dupCall = triggerOrderPackedVoiceCall({
      orderId: 'ord_s5',
      orderNumber: 'ASM-100501',
      customerName: 'Fathima',
      customerPhone: '9840055555',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: true,
    });
    assert.equal(firstCall.duplicate, false);
    assert.equal(dupCall.duplicate, true);
    assert.equal(dupCall.status, 'skipped_duplicate');
    assert.equal(dupCall.record.attempts.voiceCall, 1);

    // Duplicate no-answer webhook -> only 1 fallback SMS
    const hook1 = processExotelWebhookEvent({
      eventType: 'voice_status',
      orderId: 'ord_s5',
      callSid: firstCall.voiceCallSid,
      status: 'no-answer',
    });
    const hook2 = processExotelWebhookEvent({
      eventType: 'voice_status',
      orderId: 'ord_s5',
      callSid: firstCall.voiceCallSid,
      status: 'no-answer',
    });
    const hook3 = processExotelWebhookEvent({
      eventType: 'voice_status',
      orderId: 'ord_s5',
      callSid: firstCall.voiceCallSid,
      status: 'busy',
    });
    assert.equal(hook1.fallbackTriggered, true);
    assert.equal(hook2.duplicate, true);
    assert.equal(hook2.fallbackTriggered, false);
    assert.equal(hook3.duplicate, true);
    assert.equal(hook3.fallbackTriggered, false);
    assert.equal(hook3.record?.attempts.fallbackSms, 1);
  });

  it('Enforces customer consent and ignores non-packed status transitions', () => {
    const noConsent = triggerOrderPackedVoiceCall({
      orderId: 'ord_nc',
      orderNumber: 'ASM-100601',
      customerName: 'Anbu',
      customerPhone: '9840066666',
      previousStatus: 'placed',
      nextStatus: 'packed',
      notificationConsent: false,
    });
    assert.equal(noConsent.status, 'skipped_no_consent');
    assert.equal(noConsent.record.fallbackSmsStatus, 'skipped_no_consent');

    const nonPacked = triggerOrderPackedVoiceCall({
      orderId: 'ord_np',
      orderNumber: 'ASM-100602',
      customerName: 'Anbu',
      customerPhone: '9840066666',
      previousStatus: 'packed',
      nextStatus: 'out_for_delivery',
      notificationConsent: true,
    });
    assert.equal(nonPacked.status, 'skipped_not_packed_transition');
  });

  it('Verifies HMAC-SHA256 webhook signatures strictly and normalizes Indian phone numbers', () => {
    const secret = 'test-webhook-signing-secret';
    const rawBody = JSON.stringify({ CallSid: 'SIM_CALL_1', Status: 'no-answer' });
    const sig = signWebhookPayload(rawBody, secret);

    assert.equal(verifyWebhookSignature(rawBody, sig, secret), true);
    assert.equal(verifyWebhookSignature(rawBody + ' ', sig, secret), false);
    assert.equal(verifyWebhookSignature(rawBody, 'sha256=deadbeef', secret), false);
    assert.equal(verifyWebhookSignature(rawBody, undefined, secret), false);

    assert.equal(normalizeIndianPhone('9840012345'), '+919840012345');
    assert.equal(normalizeIndianPhone('09840012345'), '+919840012345');
    assert.equal(normalizeIndianPhone('+91 98400-12345'), '+919840012345');
    assert.equal(normalizeIndianPhone('12345'), null);

    // Quick template smoke checks
    assert.match(buildAdminNewOrderSmsText({ orderNumber: 'A1', customerName: 'B', grandTotal: 99, deliveryLocation: 'Chennai' }), /Rs\.99/);
    assert.match(buildTamilVoiceScript({ orderNumber: 'A1' }), /AASIM SUPER MARKET/);
    assert.match(buildTamilFallbackSmsText('A1'), /#A1/);
  });

  it('clearSimulatedRecords removes only sim_ord_* records and preserves real order logs', () => {
    triggerNewOrderAdminSms({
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
    triggerNewOrderAdminSms({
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
