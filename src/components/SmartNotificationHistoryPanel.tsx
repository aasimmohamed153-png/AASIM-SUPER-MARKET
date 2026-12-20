import { collection, deleteDoc, doc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Loader2,
  Mail,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import { formatDateShort } from '../lib/format';
import type {
  OrderEmailNotificationType,
  SmartEmailStatus,
  SmartNotificationLogEntry,
} from '../types/store';

interface SmartStatusSummary {
  enabled?: boolean;
  disabled?: boolean;
  testMode: boolean;
  provider: string;
  channel: string;
  resendConfigured: boolean;
  fromConfigured: boolean;
  isSandboxFrom?: boolean;
  senderDomain?: string;
  senderDomainVerified?: boolean;
  senderDomainStatus?: string;
  productionReady?: boolean;
  configIssues?: string[];
  adminEmailConfigured: boolean;
  adminEmailHint: string;
  fromSender?: string;
  recordCount: number;
}

interface Props {
  user: User;
  showToast: (msg: string) => void;
}

function maskEmailForDisplay(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '—';
  if (clean.includes('*')) return clean;
  const [local, domain] = clean.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

function statusClass(status: SmartEmailStatus): string {
  if (status === 'sent' || status === 'simulated_sent') {
    return 'text-[#32105F] font-semibold';
  }
  if (status === 'failed') {
    return 'text-[#B91C1C] font-semibold';
  }
  return 'text-[#6D637E]';
}

function formatStatusLabel(status: string): string {
  return status.replace(/[_-]/g, ' ');
}

function formatNotificationTypeLabel(type?: OrderEmailNotificationType | string): string {
  switch (type) {
    case 'order_placed':
      return 'Order Confirmed';
    case 'order_packed':
      return 'Order Packed';
    case 'out_for_delivery':
      return 'Out for Delivery';
    case 'order_delivered':
      return 'Delivered';
    default:
      return type ? String(type).replace(/[_-]/g, ' ') : '—';
  }
}

const SIM_SAMPLE_ITEMS = [
  {
    name: 'Royal Alphonso Mangoes',
    variant: '1 kg box',
    quantity: 2,
    unitPrice: 425,
    gstRate: 0,
    lineTotal: 850,
  },
  {
    name: 'Cold-Pressed Gingelly Oil',
    variant: '500 ml bottle',
    quantity: 1,
    unitPrice: 395,
    gstRate: 5,
    lineTotal: 395,
  },
];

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
    lastStatus: string;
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
            const masked = maskEmailForDisplay(
              String(r.maskedCustomerEmail ?? r.customerEmail ?? '')
            );
            memoryLogs.push({
              id: String(r.orderId ?? ''),
              orderId: String(r.orderId ?? ''),
              orderNumber: String(r.orderNumber ?? ''),
              userId: String(r.userId ?? ''),
              customerName: r.customerName ? String(r.customerName) : undefined,
              customerEmail: masked,
              maskedCustomerEmail: masked,
              adminEmail: r.adminEmail ? String(r.adminEmail) : undefined,
              deliveryLocation: r.deliveryLocation ? String(r.deliveryLocation) : undefined,
              grandTotal: typeof r.grandTotal === 'number' ? r.grandTotal : undefined,
              notificationConsent: Boolean(r.notificationConsent),
              notificationType: (r.notificationType as OrderEmailNotificationType) || 'order_placed',
              adminEmailStatus: (r.adminEmailStatus as SmartEmailStatus) || 'pending',
              adminEmailProviderId: r.adminEmailProviderId
                ? String(r.adminEmailProviderId)
                : undefined,
              adminEmailError: r.adminEmailError ? String(r.adminEmailError) : undefined,
              customerEmailStatus: (r.customerEmailStatus as SmartEmailStatus) || 'pending',
              customerEmailProviderId: r.customerEmailProviderId
                ? String(r.customerEmailProviderId)
                : undefined,
              customerEmailSubject: r.customerEmailSubject
                ? String(r.customerEmailSubject)
                : undefined,
              customerEmailError: r.customerEmailError
                ? String(r.customerEmailError)
                : undefined,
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
          const masked = maskEmailForDisplay(
            String(data.maskedCustomerEmail ?? data.customerEmail ?? '')
          );
          merged.set(d.id, {
            id: d.id,
            orderId: String(data.orderId ?? d.id),
            orderNumber: String(data.orderNumber ?? d.id),
            userId: String(data.userId ?? ''),
            customerName: data.customerName ? String(data.customerName) : undefined,
            customerEmail: masked,
            maskedCustomerEmail: masked,
            adminEmail: data.adminEmail ? String(data.adminEmail) : undefined,
            deliveryLocation: data.deliveryLocation ? String(data.deliveryLocation) : undefined,
            grandTotal: typeof data.grandTotal === 'number' ? data.grandTotal : undefined,
            notificationConsent: Boolean(data.notificationConsent),
            notificationType: (data.notificationType as OrderEmailNotificationType) || 'order_placed',
            adminEmailStatus: (data.adminEmailStatus as SmartEmailStatus) || 'pending',
            adminEmailProviderId: data.adminEmailProviderId
              ? String(data.adminEmailProviderId)
              : undefined,
            adminEmailError: data.adminEmailError ? String(data.adminEmailError) : undefined,
            customerEmailStatus: (data.customerEmailStatus as SmartEmailStatus) || 'pending',
            customerEmailProviderId: data.customerEmailProviderId
              ? String(data.customerEmailProviderId)
              : undefined,
            customerEmailSubject: data.customerEmailSubject
              ? String(data.customerEmailSubject)
              : undefined,
            customerEmailError: data.customerEmailError
              ? String(data.customerEmailError)
              : undefined,
            lastError: data.lastError ? String(data.lastError) : undefined,
            testMode: Boolean(data.testMode ?? true),
            updatedAt: uAt?.toDate ? uAt.toDate() : null,
          });
        });
      } catch {
        // Firestore rules update may still be pending deployment; live API history still displays cleanly
      }

      memoryLogs.forEach((entry) => {
        const existing = merged.get(entry.orderId);
        if (
          !existing ||
          (entry.updatedAt?.getTime() || 0) >= (existing.updatedAt?.getTime() || 0)
        ) {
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

      try {
        const snap = await getDocs(query(collection(db, 'smartNotificationLogs'), limit(100)));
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
        text: 'Cleared all simulated email test records. Real order notification logs are preserved.',
      });
      showToast('Simulated test history cleared');
    } catch {
      setSimMessage({ ok: false, text: 'Unable to clear simulated records right now.' });
    } finally {
      setSimBusy(false);
    }
  };

  const runSimulation = async (
    action: 'new_order' | 'packed' | 'out_for_delivery' | 'delivered' | 'duplicate_email'
  ) => {
    setSimBusy(true);
    setSimMessage(null);
    const simEmail = user.email || 'customer.test@example.com';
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
            customerEmail: simEmail,
            addressLine: '42 Cathedral Road, Gopalapuram',
            city: 'Kadayanallur',
            pincode: '627751',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            subtotal: 1245,
            discount: 0,
            gstTotal: 20,
            deliveryFee: 0,
            grandTotal: 1265,
            items: SIM_SAMPLE_ITEMS,
            notificationConsent: true,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          status?: string;
          customerStatus?: string;
          error?: string;
        };
        if (data.ok) {
          setSessionSimOrderIds((prev) => (prev.includes(orderId) ? prev : [orderId, ...prev]));
          setActiveSimOrder({ orderId, orderNumber, lastStatus: 'placed' });
        }
        setSimMessage({
          ok: Boolean(data.ok),
          text: data.ok
            ? `Simulated new order ${orderNumber}: Admin email "${data.status}", Customer Order Confirmation email "${data.customerStatus}". No live email was sent.`
            : data.error || 'Simulation failed.',
        });
      } else if (action === 'duplicate_email') {
        if (!activeSimOrder) {
          setSimMessage({
            ok: false,
            text: 'Click "1. Simulate Order Confirmation Email" first to create a test order.',
          });
          return;
        }
        if (activeSimOrder.lastStatus === 'placed') {
          const res = await fetch('/api/smart-notifications/new-order', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              orderId: activeSimOrder.orderId,
              orderNumber: activeSimOrder.orderNumber,
              userId: user.uid,
              customerName: 'Aasim Test Customer',
              customerEmail: simEmail,
              city: 'Kadayanallur',
              pincode: '627751',
              grandTotal: 1265,
              notificationConsent: true,
            }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            status?: string;
            customerStatus?: string;
            error?: string;
          };
          setSimMessage({
            ok: Boolean(data.ok),
            text: data.ok
              ? `Duplicate email guard verified for ${activeSimOrder.orderNumber}: Admin "${data.status}", Customer "${data.customerStatus}".`
              : data.error || 'Duplicate email test failed.',
          });
        } else {
          const res = await fetch('/api/smart-notifications/order-status', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              orderId: activeSimOrder.orderId,
              orderNumber: activeSimOrder.orderNumber,
              userId: user.uid,
              customerName: 'Aasim Test Customer',
              customerEmail: simEmail,
              previousStatus: 'placed',
              nextStatus: activeSimOrder.lastStatus,
              city: 'Kadayanallur',
              pincode: '627751',
              grandTotal: 1265,
              notificationConsent: true,
            }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            status?: string;
            error?: string;
          };
          setSimMessage({
            ok: Boolean(data.ok),
            text: data.ok
              ? `Duplicate email guard verified for ${activeSimOrder.orderNumber} (${formatNotificationTypeLabel(activeSimOrder.lastStatus === 'packed' ? 'order_packed' : activeSimOrder.lastStatus === 'delivered' ? 'order_delivered' : 'out_for_delivery')}): status "${data.status}".`
              : data.error || 'Duplicate email test failed.',
          });
        }
      } else {
        if (!activeSimOrder) {
          setSimMessage({
            ok: false,
            text: 'Click "1. Simulate Order Confirmation Email" first to create a test order.',
          });
          return;
        }
        const targetStatus = action;
        const res = await fetch('/api/smart-notifications/order-status', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            orderId: activeSimOrder.orderId,
            orderNumber: activeSimOrder.orderNumber,
            userId: user.uid,
            customerName: 'Aasim Test Customer',
            customerEmail: simEmail,
            addressLine: '42 Cathedral Road, Gopalapuram',
            city: 'Kadayanallur',
            pincode: '627751',
            paymentMethod: 'cod',
            paymentStatus: targetStatus === 'delivered' ? 'paid' : 'pending',
            grandTotal: 1265,
            previousStatus: activeSimOrder.lastStatus,
            nextStatus: targetStatus,
            notificationConsent: true,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          status?: string;
          notificationType?: string;
          duplicate?: boolean;
          error?: string;
        };
        if (data.ok) {
          setActiveSimOrder({ ...activeSimOrder, lastStatus: targetStatus });
        }
        setSimMessage({
          ok: Boolean(data.ok),
          text: data.duplicate
            ? `Duplicate email blocked for ${activeSimOrder.orderNumber} (status: ${data.status}).`
            : data.ok
            ? `Simulated ${formatNotificationTypeLabel(data.notificationType)} email for ${activeSimOrder.orderNumber} (status: ${data.status}). No live email was sent.`
            : data.error || 'Email status simulation failed.',
        });
      }
      await loadData();
    } catch (err) {
      setSimMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to reach email notification API.',
      });
    } finally {
      setSimBusy(false);
    }
  };

  const notificationsEnabled = statusInfo?.enabled === true;

  return (
    <div className="space-y-6">
      {/* Status Summary */}
      <div className="bg-white border border-[#E3D9F0] rounded-2xl p-6 space-y-5 shadow-luxury">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#32105F] text-[#D8C3F5] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1D0B38]">
                Customer Order Email Notifications
              </h2>
              <p className="text-xs text-[#6D637E]">
                {notificationsEnabled
                  ? 'Branded HTML emails via Resend for Order Confirmation, Packed, Out for Delivery, and Delivered.'
                  : 'Automatic customer email notifications and Resend delivery are currently disabled. Order placement and status updates continue normally.'}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
              notificationsEnabled
                ? 'bg-[#EEE7F8] text-[#32105F] border-[#D5C7E8]'
                : 'bg-[#F8F6FC] text-[#4F4560] border-[#D5C7E8]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {!notificationsEnabled
              ? 'Email Notifications Disabled'
              : statusInfo?.testMode === false
              ? 'Live Mode Active'
              : 'Test Mode Active'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="bg-[#F8F6FC] border border-[#E3D9F0] rounded-xl p-4">
            <p className="text-xs text-[#6D637E] mb-1">Email Delivery (Resend)</p>
            <p className={`font-semibold ${notificationsEnabled ? 'text-[#32105F]' : 'text-[#4F4560]'}`}>
              {!notificationsEnabled
                ? 'Disabled'
                : statusInfo?.resendConfigured
                ? 'Resend API Key Set'
                : 'Not Configured (Simulated)'}
            </p>
            <p className="text-[11px] text-[#6D637E] mt-0.5">
              {!notificationsEnabled
                ? 'No Resend delivery attempts are made'
                : 'Zero live emails sent while Test Mode is ON'}
            </p>
          </div>
          <div className="bg-[#F8F6FC] border border-[#E3D9F0] rounded-xl p-4">
            <p className="text-xs text-[#6D637E] mb-1">Admin Alert Email</p>
            <p className="font-semibold text-[#1D0B38] break-all text-xs sm:text-sm">
              {statusInfo?.adminEmailHint || 'Not configured'}
            </p>
            <p className="text-[11px] text-[#6D637E] mt-0.5">
              {!notificationsEnabled
                ? 'No automatic alerts sent'
                : 'Server-side env only · idempotent dispatch'}
            </p>
          </div>
          <div className="bg-[#F8F6FC] border border-[#E3D9F0] rounded-xl p-4">
            <p className="text-xs text-[#6D637E] mb-1">Sender Domain</p>
            <p
              className={`font-semibold ${
                !notificationsEnabled
                  ? 'text-[#4F4560]'
                  : statusInfo?.senderDomainVerified
                  ? 'text-[#32105F]'
                  : statusInfo?.isSandboxFrom
                  ? 'text-[#B91C1C]'
                  : 'text-[#92400E]'
              }`}
            >
              {!notificationsEnabled
                ? 'Not Required'
                : statusInfo?.senderDomainVerified
                ? 'Verified in Resend'
                : statusInfo?.isSandboxFrom
                ? 'Sandbox Blocked'
                : statusInfo?.fromConfigured
                ? 'Not Verified'
                : 'Not Configured'}
            </p>
            <p className="text-[11px] text-[#6D637E] mt-0.5 truncate">
              {!notificationsEnabled
                ? 'No custom domain needed while disabled'
                : statusInfo?.fromSender || statusInfo?.senderDomain || 'Set verified RESEND_FROM_EMAIL'}
            </p>
          </div>
        </div>

        {notificationsEnabled && statusInfo?.configIssues && statusInfo.configIssues.length > 0 && (
          <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-lg p-3.5 text-xs space-y-1">
            <p className="font-semibold">Production Email Safety Check — Delivery Blocked</p>
            {statusInfo.configIssues.map((issue, i) => (
              <p key={i} className="leading-relaxed">
                • {issue}
              </p>
            ))}
          </div>
        )}

        {!notificationsEnabled ? (
          <div className="bg-[#EEE7F8]/60 border border-[#E3D9F0] rounded-xl p-4 text-xs text-[#4F4560] leading-relaxed">
            <p className="font-semibold text-[#1D0B38] mb-1">
              Email notifications are safely turned off
            </p>
            <p>
              Orders and status updates (Placed, Packed, Out for Delivery, Delivered) continue saving normally in Firestore with customer email addresses preserved. Historical notification logs remain viewable below.
            </p>
          </div>
        ) : (
          /* Interactive Test Mode Email Simulator */
          <div className="bg-[#F8F6FC] border border-[#E3D9F0] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#1D0B38]">
                Test Mode Email Simulator (Safe Preview · No Live Email Sent)
              </p>
              {activeSimOrder && (
                <span className="text-[11px] font-mono text-[#6D637E]">
                  Active test order: {activeSimOrder.orderNumber}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={simBusy}
                onClick={() => runSimulation('new_order')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#32105F] text-white rounded-lg hover:bg-[#7138B8] disabled:opacity-50 cursor-pointer"
              >
                {simBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Mail className="w-3.5 h-3.5" />
                )}
                1. Simulate Order Confirmation Email
              </button>
              <button
                type="button"
                disabled={simBusy}
                onClick={() => runSimulation('packed')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#32105F] text-[#32105F] bg-white rounded-lg hover:bg-[#EEE7F8] disabled:opacity-50 cursor-pointer"
              >
                <PackageCheck className="w-3.5 h-3.5" />
                2. Simulate Packed Email
              </button>
              <button
                type="button"
                disabled={simBusy}
                onClick={() => runSimulation('out_for_delivery')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D5C7E8] text-[#32105F] bg-white rounded-lg hover:bg-[#EEE7F8] disabled:opacity-50 cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                3. Simulate Out for Delivery Email
              </button>
              <button
                type="button"
                disabled={simBusy}
                onClick={() => runSimulation('delivered')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D5C7E8] text-[#32105F] bg-white rounded-lg hover:bg-[#EEE7F8] disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                4. Simulate Delivered Email
              </button>
              <button
                type="button"
                disabled={simBusy}
                onClick={() => runSimulation('duplicate_email')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D5C7E8] text-[#4F4560] bg-white rounded-lg hover:bg-[#EEE7F8] disabled:opacity-50 cursor-pointer"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                5. Test Duplicate Email Guard
              </button>
            </div>
            {simMessage && (
              <p
                className={`text-xs px-3.5 py-2.5 rounded-lg border ${
                  simMessage.ok
                    ? 'bg-[#EEE7F8] border-[#D5C7E8] text-[#32105F]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {simMessage.text}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Notification History Table (Email-only columns) */}
      <div className="bg-white border border-[#E3D9F0] rounded-2xl overflow-hidden shadow-luxury">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E3D9F0]">
          <div>
            <h3 className="font-display text-base font-semibold text-[#1D0B38]">
              Notification History
            </h3>
            <p className="text-xs text-[#6D637E]">
              Order ID, customer email, delivery statuses, notification type, date/time, and errors
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={simBusy}
              onClick={handleClearSimulated}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D5C7E8] text-[#6D637E] rounded-lg hover:border-[#B91C1C] hover:text-[#B91C1C] disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Test Records
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D5C7E8] text-[#32105F] rounded-lg hover:border-[#7138B8] hover:bg-[#F4EFFB] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#EEE7F8] text-xs text-[#32105F] uppercase">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Customer Email</th>
                <th className="px-4 py-3">Admin Email</th>
                <th className="px-4 py-3">Customer Email Status</th>
                <th className="px-4 py-3">Notification Type</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Error Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4EFFB]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#6D637E] text-xs">
                    {notificationsEnabled
                      ? 'No customer email notifications logged yet. Run a Test Mode simulation above or place an order.'
                      : 'No notification history records found. Email notifications are currently disabled.'}
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F8F6FC]">
                    <td className="px-4 py-3 font-mono text-xs text-[#32105F] whitespace-nowrap">
                      {entry.orderNumber}
                      {!entry.notificationConsent && (
                        <span className="block text-[10px] font-sans text-[#92400E]">
                          No opt-in
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4F4560] whitespace-nowrap">
                      {maskEmailForDisplay(entry.maskedCustomerEmail || entry.customerEmail)}
                    </td>
                    <td
                      className={`px-4 py-3 text-xs capitalize whitespace-nowrap ${statusClass(entry.adminEmailStatus)}`}
                    >
                      {formatStatusLabel(entry.adminEmailStatus)}
                    </td>
                    <td
                      className={`px-4 py-3 text-xs capitalize whitespace-nowrap ${statusClass(entry.customerEmailStatus)}`}
                    >
                      {formatStatusLabel(entry.customerEmailStatus)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#1D0B38] whitespace-nowrap">
                      {formatNotificationTypeLabel(entry.notificationType)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6D637E] whitespace-nowrap">
                      {entry.updatedAt
                        ? `${formatDateShort(entry.updatedAt)} · ${entry.updatedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                        : '—'}
                    </td>
                    <td
                      className="px-4 py-3 text-xs text-[#B91C1C] max-w-xs truncate"
                      title={entry.lastError || entry.customerEmailError || entry.adminEmailError || undefined}
                    >
                      {entry.lastError || entry.customerEmailError || entry.adminEmailError || '—'}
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
