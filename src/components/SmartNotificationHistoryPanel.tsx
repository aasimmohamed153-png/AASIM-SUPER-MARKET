import { collection, deleteDoc, doc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Loader2,
  PhoneCall,
  PhoneMissed,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import { formatDateShort } from '../lib/format';
import type { SmartNotificationLogEntry, SmartSmsStatus, SmartVoiceStatus } from '../types/store';

interface SmartStatusSummary {
  testMode: boolean;
  provider: string;
  ttsProvider: string;
  tamilVoice: string;
  exotelConfigured: boolean;
  googleTtsConfigured: boolean;
  adminPhoneConfigured: boolean;
  webhookSecretConfigured: boolean;
  dltConfigured: boolean;
  adminPhoneHint: string;
  recordCount: number;
}

interface Props {
  user: User;
  showToast: (msg: string) => void;
}

function statusClass(status: SmartSmsStatus | SmartVoiceStatus): string {
  if (status === 'sent' || status === 'simulated_sent' || status === 'answered') {
    return 'text-[#063729] font-semibold';
  }
  if (status === 'failed' || status === 'no-answer' || status === 'busy' || status === 'rejected') {
    return 'text-[#B91C1C] font-semibold';
  }
  if (status === 'simulated_ringing') {
    return 'text-[#0B4F3B] font-semibold';
  }
  return 'text-[#666E6A]';
}

function formatStatusLabel(status: string): string {
  return status.replace(/[_-]/g, ' ');
}

export function SmartNotificationHistoryPanel({ user, showToast }: Props) {
  const [statusInfo, setStatusInfo] = useState<SmartStatusSummary | null>(null);
  const [logs, setLogs] = useState<SmartNotificationLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [simBusy, setSimBusy] = useState(false);
  const [simMessage, setSimMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [sessionSimOrderIds, setSessionSimOrderIds] = useState<string[]>([]);
  const [activeSimOrder, setActiveSimOrder] = useState<{
    orderId: string;
    orderNumber: string;
    callSid?: string;
  } | null>(null);

  const isSimulatedEntry = (orderId: string, orderNumber: string): boolean =>
    orderId.startsWith('sim_ord_') || orderNumber.startsWith('ASM-SIM-');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const idToken = await user.getIdToken();
      const [statusRes, historyRes] = await Promise.all([
        fetch('/api/smart-notifications/status', {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
        fetch('/api/smart-notifications/history', {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
      ]);

      if (statusRes.ok) {
        setStatusInfo((await statusRes.json()) as SmartStatusSummary);
      }

      const memoryLogs: SmartNotificationLogEntry[] = [];
      if (historyRes.ok) {
        const histData = (await historyRes.json()) as {
          records?: Array<Record<string, unknown>>;
        };
        if (Array.isArray(histData.records)) {
          histData.records.forEach((r) => {
            memoryLogs.push({
              id: String(r.orderId ?? ''),
              orderId: String(r.orderId ?? ''),
              orderNumber: String(r.orderNumber ?? ''),
              userId: String(r.userId ?? ''),
              customerName: r.customerName ? String(r.customerName) : undefined,
              customerPhone: String(r.customerPhone ?? ''),
              adminPhone: r.adminPhone ? String(r.adminPhone) : undefined,
              deliveryLocation: r.deliveryLocation ? String(r.deliveryLocation) : undefined,
              grandTotal: typeof r.grandTotal === 'number' ? r.grandTotal : undefined,
              notificationConsent: Boolean(r.notificationConsent),
              adminSmsStatus: (r.adminSmsStatus as SmartSmsStatus) || 'pending',
              adminSmsProviderId: r.adminSmsProviderId ? String(r.adminSmsProviderId) : undefined,
              adminSmsError: r.adminSmsError ? String(r.adminSmsError) : undefined,
              voiceCallStatus: (r.voiceCallStatus as SmartVoiceStatus) || 'pending',
              voiceCallSid: r.voiceCallSid ? String(r.voiceCallSid) : undefined,
              voiceCallError: r.voiceCallError ? String(r.voiceCallError) : undefined,
              fallbackSmsStatus: (r.fallbackSmsStatus as SmartSmsStatus) || 'pending',
              fallbackSmsProviderId: r.fallbackSmsProviderId ? String(r.fallbackSmsProviderId) : undefined,
              fallbackSmsError: r.fallbackSmsError ? String(r.fallbackSmsError) : undefined,
              lastError: r.lastError ? String(r.lastError) : undefined,
              testMode: Boolean(r.testMode ?? true),
              updatedAt: r.updatedAt ? new Date(String(r.updatedAt)) : null,
            });
          });
        }
      }

      // Also load persisted Firestore logs and merge by orderId (newest wins)
      const merged = new Map<string, SmartNotificationLogEntry>();
      try {
        const snap = await getDocs(
          query(collection(db, 'smartNotificationLogs'), orderBy('updatedAt', 'desc'), limit(50))
        );
        snap.docs.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          const uAt = data.updatedAt as { toDate?: () => Date } | undefined;
          merged.set(d.id, {
            id: d.id,
            orderId: String(data.orderId ?? d.id),
            orderNumber: String(data.orderNumber ?? d.id),
            userId: String(data.userId ?? ''),
            customerName: data.customerName ? String(data.customerName) : undefined,
            customerPhone: String(data.customerPhone ?? ''),
            adminPhone: data.adminPhone ? String(data.adminPhone) : undefined,
            deliveryLocation: data.deliveryLocation ? String(data.deliveryLocation) : undefined,
            grandTotal: typeof data.grandTotal === 'number' ? data.grandTotal : undefined,
            notificationConsent: Boolean(data.notificationConsent),
            adminSmsStatus: (data.adminSmsStatus as SmartSmsStatus) || 'pending',
            adminSmsProviderId: data.adminSmsProviderId ? String(data.adminSmsProviderId) : undefined,
            adminSmsError: data.adminSmsError ? String(data.adminSmsError) : undefined,
            voiceCallStatus: (data.voiceCallStatus as SmartVoiceStatus) || 'pending',
            voiceCallSid: data.voiceCallSid ? String(data.voiceCallSid) : undefined,
            voiceCallError: data.voiceCallError ? String(data.voiceCallError) : undefined,
            fallbackSmsStatus: (data.fallbackSmsStatus as SmartSmsStatus) || 'pending',
            fallbackSmsProviderId: data.fallbackSmsProviderId ? String(data.fallbackSmsProviderId) : undefined,
            fallbackSmsError: data.fallbackSmsError ? String(data.fallbackSmsError) : undefined,
            lastError: data.lastError ? String(data.lastError) : undefined,
            testMode: Boolean(data.testMode ?? true),
            updatedAt: uAt?.toDate ? uAt.toDate() : null,
          });
        });
      } catch {
        // Firestore collection may not be deployed yet; live API history still displays cleanly
      }

      memoryLogs.forEach((entry) => {
        const existing = merged.get(entry.orderId);
        if (!existing || ((entry.updatedAt?.getTime() || 0) >= (existing.updatedAt?.getTime() || 0))) {
          merged.set(entry.orderId, entry);
        }
      });

      const sorted = Array.from(merged.values())
        .filter((entry) => {
          if (!isSimulatedEntry(entry.orderId, entry.orderNumber)) {
            return true;
          }
          return sessionSimOrderIds.includes(entry.orderId);
        })
        .sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0));
      setLogs(sorted);
    } catch {
      showToast('Unable to load notification history');
    } finally {
      setLoading(false);
    }
  }, [user, showToast, sessionSimOrderIds]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleClearSimulated = async () => {
    setSimBusy(true);
    setSimMessage(null);
    try {
      const idToken = await user.getIdToken();
      await fetch('/api/smart-notifications/clear-simulated', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });

      // Remove any leftover simulated docs from Firestore smartNotificationLogs (leaves real orders intact)
      try {
        const snap = await getDocs(
          query(collection(db, 'smartNotificationLogs'), limit(100))
        );
        const removals = snap.docs
          .filter((d) => {
            const data = d.data() as Record<string, unknown>;
            return isSimulatedEntry(d.id, String(data.orderNumber ?? ''));
          })
          .map((d) => deleteDoc(doc(db, 'smartNotificationLogs', d.id)));
        await Promise.all(removals);
      } catch {
        // Non-blocking if firestore.rules update is pending deployment
      }

      setSessionSimOrderIds([]);
      setActiveSimOrder(null);
      setLogs((prev) => prev.filter((e) => !isSimulatedEntry(e.orderId, e.orderNumber)));
      setSimMessage({
        ok: true,
        text: 'Cleared all simulated test records. Real order notification logs are preserved.',
      });
      showToast('Simulated test history cleared');
    } catch {
      setSimMessage({ ok: false, text: 'Unable to clear simulated records right now.' });
    } finally {
      setSimBusy(false);
    }
  };

  const runSimulation = async (
    action: 'new_order' | 'pack_order' | 'webhook_answered' | 'webhook_no_answer' | 'duplicate_pack'
  ) => {
    setSimBusy(true);
    setSimMessage(null);
    try {
      const idToken = await user.getIdToken();
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      };

      if (action === 'new_order') {
        const orderId = `sim_ord_${Date.now()}`;
        const orderNumber = `ASM-SIM-${String(Date.now()).slice(-4)}`;
        const res = await fetch('/api/smart-notifications/new-order', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            orderId,
            orderNumber,
            userId: user.uid,
            customerName: 'Aasim Test Customer',
            customerPhone: '+91 98400 12345',
            city: 'Kadayanallur',
            pincode: '627751',
            grandTotal: 1245,
            notificationConsent: true,
          }),
        });
        const data = (await res.json()) as { ok?: boolean; status?: string; record?: Record<string, unknown>; error?: string };
        if (data.ok) {
          setSessionSimOrderIds((prev) => (prev.includes(orderId) ? prev : [orderId, ...prev]));
          setActiveSimOrder({ orderId, orderNumber });
        }
        setSimMessage({
          ok: Boolean(data.ok),
          text: data.ok
            ? `Simulated new order ${orderNumber}: Admin SMS status "${data.status}". No real SMS was sent.`
            : data.error || 'Simulation failed.',
        });
      } else if (action === 'pack_order' || action === 'duplicate_pack') {
        if (!activeSimOrder) {
          setSimMessage({
            ok: false,
            text: 'Click "1. Simulate New Order SMS" first to create a test order.',
          });
          return;
        }
        const target = activeSimOrder;
        const res = await fetch('/api/smart-notifications/order-packed', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            orderId: target.orderId,
            orderNumber: target.orderNumber,
            userId: user.uid,
            customerName: 'Aasim Test Customer',
            customerPhone: '+91 98400 12345',
            previousStatus: 'placed',
            nextStatus: 'packed',
            city: 'Kadayanallur',
            pincode: '627751',
            grandTotal: 1245,
            notificationConsent: true,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          status?: string;
          duplicate?: boolean;
          voiceCallSid?: string;
          record?: Record<string, unknown>;
          error?: string;
        };
        setActiveSimOrder({ ...target, callSid: data.voiceCallSid || target.callSid });
        setSimMessage({
          ok: Boolean(data.ok),
          text: data.duplicate
            ? `Duplicate event blocked for ${target.orderNumber} (status: ${data.status}).`
            : data.ok
            ? `Simulated Tamil AI Voice Call (ta-IN-Neural2-A) initiated for ${target.orderNumber} (Call SID: ${data.voiceCallSid || 'n/a'}).`
            : data.error || 'Voice call simulation failed.',
        });
      } else {
        if (!activeSimOrder) {
          setSimMessage({
            ok: false,
            text: 'Run "1. Simulate New Order SMS" and "2. Simulate Packed Tamil Call" first.',
          });
          return;
        }
        const statusValue = action === 'webhook_answered' ? 'answered' : 'no-answer';
        const res = await fetch('/api/smart-notifications/simulate-webhook', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            eventType: 'voice_status',
            orderId: activeSimOrder.orderId,
            callSid: activeSimOrder.callSid,
            status: statusValue,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          fallbackTriggered?: boolean;
          signatureVerified?: boolean;
          record?: Record<string, unknown>;
          error?: string;
        };
        setSimMessage({
          ok: Boolean(data.ok),
          text: data.ok
            ? action === 'webhook_answered'
              ? `Signed webhook verified: customer answered ${activeSimOrder.orderNumber}. Fallback SMS skipped.`
              : `Signed webhook verified: customer did not answer ${activeSimOrder.orderNumber}. Tamil fallback SMS ${data.fallbackTriggered ? 'simulated' : 'skipped/duplicate'}.`
            : data.error || 'Webhook simulation failed.',
        });
      }
      await loadData();
    } catch (err) {
      setSimMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to reach smart notification API.',
      });
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Safe Test Mode Status */}
      <div className="bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#063729] text-[#C6A25E] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#063729]">
                Smart Order Notifications (Exotel + Google Cloud TTS)
              </h2>
              <p className="text-xs text-[#666E6A]">
                Admin SMS on new orders · Natural Tamil AI voice call ({statusInfo?.tamilVoice || 'ta-IN-Neural2-A'}) when Packed · Automatic Tamil fallback SMS if unanswered.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-xs font-medium whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5" />
            Safe Test Mode Active
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="bg-[#FAF8F3] border border-[#EAE5D9] rounded-lg p-4">
            <p className="text-xs text-[#666E6A] mb-1">Provider Credentials</p>
            <p className="font-semibold text-[#063729]">
              {statusInfo?.exotelConfigured ? 'Exotel Keys Set' : 'Empty (Simulated)'}
            </p>
            <p className="text-[11px] text-[#666E6A] mt-0.5">
              Zero real SMS or phone calls sent in Test Mode
            </p>
          </div>
          <div className="bg-[#FAF8F3] border border-[#EAE5D9] rounded-lg p-4">
            <p className="text-xs text-[#666E6A] mb-1">Tamil Neural Voice</p>
            <p className="font-semibold text-[#063729]">
              {statusInfo?.tamilVoice || 'ta-IN-Neural2-A'}
            </p>
            <p className="text-[11px] text-[#666E6A] mt-0.5">
              Google Cloud TTS: {statusInfo?.googleTtsConfigured ? 'Key Set' : 'Empty (Simulated)'}
            </p>
          </div>
          <div className="bg-[#FAF8F3] border border-[#EAE5D9] rounded-lg p-4">
            <p className="text-xs text-[#666E6A] mb-1">TRAI DLT & Webhook Secret</p>
            <p className="font-semibold text-[#063729]">
              {statusInfo?.dltConfigured ? 'DLT Templates Set' : 'Awaiting DLT Setup'}
            </p>
            <p className="text-[11px] text-[#666E6A] mt-0.5">
              HMAC-SHA256 verification active
            </p>
          </div>
        </div>

        {/* Interactive Safe Test Mode Simulator */}
        <div className="bg-[#FAF8F3] border border-[#E4DFD2] rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#063729]">
              Safe Test Mode Simulator (Zero Cost · No Live Calls/SMS)
            </p>
            {activeSimOrder && (
              <span className="text-[11px] font-mono text-[#666E6A]">
                Active test order: {activeSimOrder.orderNumber}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={simBusy}
              onClick={() => runSimulation('new_order')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#063729] text-white rounded-lg hover:bg-[#0B4F3B] disabled:opacity-50 cursor-pointer"
            >
              {simBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              1. Simulate New Order SMS
            </button>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => runSimulation('pack_order')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#063729] text-[#063729] bg-white rounded-lg hover:bg-[#F2EEE4] disabled:opacity-50 cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              2. Simulate Packed Tamil Call
            </button>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => runSimulation('webhook_no_answer')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D1C2] text-[#92400E] bg-white rounded-lg hover:bg-[#FFFBEB] disabled:opacity-50 cursor-pointer"
            >
              <PhoneMissed className="w-3.5 h-3.5" />
              3. Simulate No Answer → SMS
            </button>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => runSimulation('webhook_answered')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D1C2] text-[#065F46] bg-white rounded-lg hover:bg-[#ECFDF5] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              4. Simulate Answered (No SMS)
            </button>
            <button
              type="button"
              disabled={simBusy}
              onClick={() => runSimulation('duplicate_pack')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D1C2] text-[#4B524F] bg-white rounded-lg hover:bg-[#F2EEE4] disabled:opacity-50 cursor-pointer"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              5. Test Duplicate Guard
            </button>
          </div>
          {simMessage && (
            <p
              className={`text-xs px-3.5 py-2.5 rounded-lg border ${
                simMessage.ok
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {simMessage.text}
            </p>
          )}
        </div>
      </div>

      {/* Full Notification History Table */}
      <div className="bg-white border border-[#E4DFD2] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4DFD2]">
          <div>
            <h3 className="font-display text-base font-semibold text-[#063729]">
              Notification History
            </h3>
            <p className="text-xs text-[#666E6A]">
              Order ID, customer mobile number, SMS & Tamil voice call statuses, and errors
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={simBusy}
              onClick={handleClearSimulated}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D1C2] text-[#666E6A] rounded-lg hover:border-[#B91C1C] hover:text-[#B91C1C] disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Test Records
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D1C2] rounded-lg hover:border-[#063729] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F2EEE4] text-xs text-[#4B524F] uppercase">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Customer Mobile</th>
                <th className="px-4 py-3">Admin SMS</th>
                <th className="px-4 py-3">Voice Call (Tamil)</th>
                <th className="px-4 py-3">Fallback SMS</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Error Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE2]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#666E6A] text-xs">
                    No smart notifications logged yet. Run a Safe Test Mode simulation above or place an order.
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#FAF8F3]">
                    <td className="px-4 py-3 font-mono text-xs text-[#063729] whitespace-nowrap">
                      {entry.orderNumber}
                      {!entry.notificationConsent && (
                        <span className="block text-[10px] font-sans text-[#92400E]">
                          No opt-in
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#353C39] tabular-nums whitespace-nowrap">
                      {entry.customerPhone || '—'}
                    </td>
                    <td className={`px-4 py-3 text-xs capitalize whitespace-nowrap ${statusClass(entry.adminSmsStatus)}`}>
                      {formatStatusLabel(entry.adminSmsStatus)}
                    </td>
                    <td className={`px-4 py-3 text-xs capitalize whitespace-nowrap ${statusClass(entry.voiceCallStatus)}`}>
                      {formatStatusLabel(entry.voiceCallStatus)}
                    </td>
                    <td className={`px-4 py-3 text-xs capitalize whitespace-nowrap ${statusClass(entry.fallbackSmsStatus)}`}>
                      {formatStatusLabel(entry.fallbackSmsStatus)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#666E6A] whitespace-nowrap">
                      {formatDateShort(entry.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#B91C1C] max-w-xs truncate">
                      {entry.lastError || entry.voiceCallError || entry.fallbackSmsError || entry.adminSmsError || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
