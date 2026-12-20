import { zodResolver } from '@hookform/resolvers/zod';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { CheckCircle2, CreditCard, MapPin, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { ResilientImage } from '../components/ResilientImage';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { ADMIN_EMAIL, OperationType, db, handleFirestoreError } from '../lib/firebase';
import { formatINR } from '../lib/format';
import { Address, PaymentMethod } from '../types/store';

const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter full name').max(100),
  customerPhone: z.string().trim().min(10, 'Enter valid phone number').max(20),
  addressLine: z.string().trim().min(5, 'Enter complete street address').max(240),
  city: z.string().trim().min(2, 'Enter city').max(80),
  pincode: z.string().regex(/^[0-9]{6}$/, 'Enter valid 6-digit pincode'),
  notificationConsent: z.boolean().optional(),
});

type CheckoutForm = z.infer<typeof checkoutSchema>;

export function CheckoutPage() {
  const {
    language,
    user,
    cart,
    totals,
    appliedCoupon,
    clearCart,
    settings,
    signInWithGoogle,
    authBusy,
    authError,
    showToast,
  } = useStore();
  const t = useT(language);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [pincodeInfo, setPincodeInfo] = useState<{
    serviceable: boolean;
    city?: string;
    eta?: string;
    message?: string;
  } | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    grandTotal: number;
    eta: string;
    city: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customerName: user?.displayName || '',
      customerPhone: '',
      addressLine: '',
      city: 'Chennai',
      pincode: '600020',
      notificationConsent: false,
    },
  });

  const watchedPincode = watch('pincode');

  useEffect(() => {
    if (user?.displayName) {
      setValue('customerName', user.displayName);
    }
  }, [user, setValue]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function loadAddresses() {
      try {
        const snap = await getDocs(query(collection(db, 'users', user!.uid, 'addresses'), limit(10)));
        if (!cancelled) {
          setSavedAddresses(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Address, 'id'>) }))
          );
        }
      } catch {
        // non-blocking
      }
    }
    loadAddresses();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const checkPincode = async () => {
    if (!/^[0-9]{6}$/.test(watchedPincode || '')) {
      setPincodeInfo({ serviceable: false, message: 'Enter a 6-digit Indian pincode.' });
      return;
    }
    try {
      const res = await fetch('/api/pincode/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pincode: watchedPincode }),
      });
      const data = await res.json();
      setPincodeInfo(data);
    } catch {
      setPincodeInfo({ serviceable: false, message: 'Unable to verify pincode right now.' });
    }
  };

  const applySavedAddress = (addr: Address) => {
    setValue('customerName', addr.recipient);
    setValue('customerPhone', addr.phone);
    setValue('addressLine', addr.line1);
    setValue('city', addr.city);
    setValue('pincode', addr.pincode);
    showToast(`Loaded ${addr.label} address`);
  };

  const onSubmit = async (values: CheckoutForm) => {
    setGatewayNotice(null);
    setOrderError(null);
    if (!user) {
      showToast('Please sign in with Google to place your order.');
      return;
    }
    if (cart.length === 0) return;

    if (paymentMethod === 'razorpay' || paymentMethod === 'upi') {
      try {
        const res = await fetch('/api/payments/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: totals.grandTotal }),
        });
        const data = await res.json();
        if (!res.ok || !data.configured) {
          setGatewayNotice(
            data.error ||
              'Online payment gateway keys are not configured yet. Please select Cash on Delivery to place your order.'
          );
          return;
        }
        setGatewayNotice(
          'Razorpay order created on server. Complete gateway checkout integration with Razorpay Checkout.js before live launch.'
        );
        return;
      } catch {
        setGatewayNotice('Unable to reach payment verification server. Please use Cash on Delivery.');
        return;
      }
    }

    setPlacing(true);
    try {
      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const orderNumber = `ASM-${String(Date.now()).slice(-6)}`;
      const commitOrderBatch = async (includeConsentFields: boolean) => {
        const batch = writeBatch(db);
        const orderRef = doc(db, 'orders', orderId);
        batch.set(orderRef, {
          orderNumber,
          userId: user.uid,
          customerName: values.customerName,
          customerEmail: user.email || '',
          customerPhone: values.customerPhone,
          addressLine: values.addressLine,
          city: values.city,
          pincode: values.pincode,
          paymentMethod: 'cod',
          paymentStatus: 'pending',
          status: 'placed',
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
          subtotal: totals.subtotal,
          discount: totals.discount,
          gstTotal: totals.gstTotal,
          deliveryFee: totals.deliveryFee,
          grandTotal: totals.grandTotal,
          itemCount: totals.itemCount,
          trackingNote: 'Awaiting dispatch preparation',
          ...(includeConsentFields
            ? {
                notificationConsent: Boolean(values.notificationConsent),
                ...(values.notificationConsent ? { notificationConsentAt: serverTimestamp() } : {}),
              }
            : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        cart.forEach((item, idx) => {
          const itemRef = doc(db, 'orders', orderId, 'items', `item_${idx + 1}`);
          batch.set(itemRef, {
            productId: item.productId,
            name: item.name.slice(0, 140),
            variant: item.variant.slice(0, 60),
            ...(item.imageUrl ? { imageUrl: item.imageUrl.slice(0, 1000) } : {}),
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            gstRate: item.gstRate,
            lineTotal: item.unitPrice * item.quantity,
          });
        });

        await batch.commit();
      };

      const orderItemsSnapshot = cart.map((item) => ({
        name: item.name.slice(0, 140),
        variant: item.variant.slice(0, 60),
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        gstRate: item.gstRate,
        lineTotal: item.unitPrice * item.quantity,
      }));
      const totalsSnapshot = { ...totals };
      const couponCodeSnapshot = appliedCoupon?.code;
      const orderDateIso = new Date().toISOString();

      try {
        await commitOrderBatch(true);
      } catch (commitErr) {
        const errCode =
          typeof commitErr === 'object' && commitErr !== null && 'code' in commitErr
            ? String((commitErr as { code?: unknown }).code || '')
            : '';
        const errMsg = commitErr instanceof Error ? commitErr.message : String(commitErr);
        const isPermDenied =
          errCode === 'permission-denied' ||
          /permission[-_ ]denied|missing or insufficient permissions/i.test(errMsg);
        if (isPermDenied) {
          console.warn(
            '[Checkout] Initial order write denied by Firestore rules; retrying without optional notificationConsent fields. Deploy updated firestore.rules to persist consent directly on orders.'
          );
          await commitOrderBatch(false);
        } else {
          throw commitErr;
        }
      }

      // Order is now safely committed in Firestore; confirm immediately to the customer.
      setConfirmedOrder({
        orderNumber,
        grandTotal: totalsSnapshot.grandTotal,
        eta: pincodeInfo?.eta || 'Same-day or next-morning delivery',
        city: values.city,
      });
      clearCart();

      // Fire real-time admin email notification (never blocks, cancels, or deletes the order).
      void (async () => {
        let logStatus: 'sent' | 'failed' | 'skipped' = 'failed';
        let recipient = ADMIN_EMAIL;
        let providerId = '';
        let errorMessage = '';
        try {
          const idToken = await user.getIdToken();
          const res = await fetch('/api/notifications/new-order', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              orderId,
              orderNumber,
              userId: user.uid,
              customerName: values.customerName,
              customerEmail: user.email || '',
              customerPhone: values.customerPhone,
              addressLine: values.addressLine,
              city: values.city,
              pincode: values.pincode,
              paymentMethod: 'cod',
              paymentStatus: 'pending',
              ...(couponCodeSnapshot ? { couponCode: couponCodeSnapshot } : {}),
              subtotal: totalsSnapshot.subtotal,
              discount: totalsSnapshot.discount,
              gstTotal: totalsSnapshot.gstTotal,
              deliveryFee: totalsSnapshot.deliveryFee,
              grandTotal: totalsSnapshot.grandTotal,
              orderDateIso,
              items: orderItemsSnapshot,
            }),
          });
          const data = (await res.json()) as {
            status?: 'sent' | 'failed' | 'skipped';
            recipient?: string;
            providerId?: string;
            error?: string;
          };
          if (data.recipient) recipient = data.recipient;
          if (data.providerId) providerId = data.providerId;
          if (data.status === 'sent' || data.status === 'skipped') {
            logStatus = data.status;
          } else {
            logStatus = 'failed';
            errorMessage = data.error || `HTTP ${res.status}`;
          }
        } catch (notifyErr) {
          logStatus = 'failed';
          errorMessage =
            notifyErr instanceof Error
              ? notifyErr.message
              : 'Notification service unreachable.';
        }

        // Record email delivery outcome for admin audit trail (create-only for customer).
        try {
          await setDoc(doc(db, 'notificationLogs', orderId), {
            orderId,
            orderNumber,
            userId: user.uid,
            recipient: recipient.slice(0, 160),
            status: logStatus,
            channel: 'server_api',
            ...(providerId ? { providerId: providerId.slice(0, 120) } : {}),
            ...(errorMessage ? { errorMessage: errorMessage.slice(0, 400) } : {}),
            attempts: 1,
            ...(logStatus === 'sent' ? { sentAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking: Cloud Function may have already created the idempotency log.
        }

        // Fire Customer Order Confirmation email via Resend (Safe Test Mode by default; never blocks or cancels order).
        try {
          const idToken = await user.getIdToken();
          const emailRes = await fetch('/api/smart-notifications/new-order', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              orderId,
              orderNumber,
              userId: user.uid,
              customerName: values.customerName,
              customerEmail: user.email || '',
              addressLine: values.addressLine,
              city: values.city,
              pincode: values.pincode,
              paymentMethod: 'cod',
              paymentStatus: 'pending',
              ...(couponCodeSnapshot ? { couponCode: couponCodeSnapshot } : {}),
              subtotal: totalsSnapshot.subtotal,
              discount: totalsSnapshot.discount,
              gstTotal: totalsSnapshot.gstTotal,
              deliveryFee: totalsSnapshot.deliveryFee,
              grandTotal: totalsSnapshot.grandTotal,
              orderDateIso,
              items: orderItemsSnapshot,
              notificationConsent: Boolean(values.notificationConsent),
            }),
          });
          const emailData = (await emailRes.json()) as {
            status?: string;
            customerStatus?: string;
            testMode?: boolean;
            record?: {
              maskedCustomerEmail?: string;
              adminEmail?: string;
              deliveryLocation?: string;
              notificationType?: string;
              adminEmailStatus?: string;
              adminEmailProviderId?: string;
              adminEmailError?: string;
              customerEmailStatus?: string;
              customerEmailProviderId?: string;
              customerEmailSubject?: string;
              customerEmailError?: string;
              lastError?: string;
            };
          };
          const rec = emailData.record;
          const rawCustomerEmail = String(user.email || '').trim().toLowerCase();
          const fallbackMaskedEmail = rawCustomerEmail.includes('@')
            ? `${rawCustomerEmail.split('@')[0].slice(0, 2)}***@${rawCustomerEmail.split('@')[1]}`
            : '***';
          const maskedEmail = String(rec?.maskedCustomerEmail || fallbackMaskedEmail).slice(0, 160);
          await setDoc(doc(db, 'smartNotificationLogs', orderId), {
            orderId,
            orderNumber,
            userId: user.uid,
            customerName: values.customerName.slice(0, 100),
            customerEmail: maskedEmail,
            maskedCustomerEmail: maskedEmail,
            adminEmail: String(rec?.adminEmail || ADMIN_EMAIL).slice(0, 160),
            deliveryLocation: String(rec?.deliveryLocation || `${values.city} - ${values.pincode}`).slice(0, 120),
            grandTotal: totalsSnapshot.grandTotal,
            notificationConsent: Boolean(values.notificationConsent),
            notificationType: rec?.notificationType || 'order_placed',
            adminEmailStatus: rec?.adminEmailStatus || (emailRes.ok ? 'simulated_sent' : 'failed'),
            ...(rec?.adminEmailProviderId ? { adminEmailProviderId: rec.adminEmailProviderId.slice(0, 120) } : {}),
            ...(rec?.adminEmailError ? { adminEmailError: rec.adminEmailError.slice(0, 400) } : {}),
            customerEmailStatus:
              rec?.customerEmailStatus ||
              (values.notificationConsent ? (emailRes.ok ? 'simulated_sent' : 'failed') : 'skipped_no_consent'),
            ...(rec?.customerEmailProviderId ? { customerEmailProviderId: rec.customerEmailProviderId.slice(0, 120) } : {}),
            ...(rec?.customerEmailSubject ? { customerEmailSubject: rec.customerEmailSubject.slice(0, 200) } : {}),
            ...(rec?.customerEmailError ? { customerEmailError: rec.customerEmailError.slice(0, 400) } : {}),
            ...(rec?.lastError ? { lastError: rec.lastError.slice(0, 400) } : {}),
            testMode: Boolean(emailData.testMode ?? true),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking: order confirmation remains unaffected if smart notification server is offline.
        }
      })();
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : 'Unable to place your order right now.';
      try {
        handleFirestoreError(error, OperationType.WRITE, 'orders');
      } catch {
        const friendlyMessage = /quota exceeded/i.test(rawMessage)
          ? 'Daily order database limit reached. Please retry shortly or call our store to place your order.'
          : /permission[-_ ]denied|missing or insufficient permissions/i.test(rawMessage)
          ? 'Unable to save your order due to a store database permission error. Please sign out and sign in again, or contact store support.'
          : `Unable to place your order: ${rawMessage}`;
        setOrderError(friendlyMessage);
        showToast('Order could not be placed. Please check the message below.');
      }
    } finally {
      setPlacing(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="bg-white border border-[#E4DFD2] rounded-2xl p-10">
          <CheckCircle2 className="w-12 h-12 text-[#063729] mx-auto mb-4" strokeWidth={1.5} />
          <p className="text-xs font-medium text-[#9E7E3E] mb-2">{confirmedOrder.orderNumber}</p>
          <h1 className="font-display text-3xl font-semibold text-[#063729] mb-3">
            {t.orderConfirmed}
          </h1>
          <p className="text-sm text-[#4B524F] mb-6 leading-relaxed">
            Your Cash on Delivery order of{' '}
            <strong className="text-[#063729] tabular-nums">
              {formatINR(confirmedOrder.grandTotal)}
            </strong>{' '}
            is now queued for dispatch to {confirmedOrder.city}. Estimated window: {confirmedOrder.eta}.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/orders"
              className="px-6 py-2.5 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B]"
            >
              Track Order
            </Link>
            <Link
              to="/shop"
              className="px-6 py-2.5 border border-[#D8D1C2] text-[#063729] text-sm font-medium rounded-lg hover:bg-[#F2EEE4]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-[#063729] mb-3">{t.emptyBag}</h1>
        <Link to="/shop" className="text-sm font-medium text-[#063729] underline">
          Return to catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <h1 className="font-display text-3xl font-semibold text-[#063729] mb-2">Secure Checkout</h1>
      <p className="text-sm text-[#4B524F] mb-8">
        Free delivery above ₹{settings.freeDeliveryThreshold} · GST invoice issued automatically.
        <span className="block text-xs text-[#666E6A] mt-1">
          Dispatched from {settings.storeAddress} · Store support:{' '}
          <a
            href={`tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`}
            className="text-[#063729] hover:underline tabular-nums"
          >
            {settings.supportPhone}
          </a>
        </span>
      </p>

      {!user && (
        <div className="mb-8 bg-[#F2EEE4] border border-[#D8D1C2] rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-display text-base font-semibold text-[#063729]">
                Sign in to place and track your order
              </p>
              <p className="text-xs text-[#4B524F]">
                Your orders and GST invoices are saved securely to your account.
              </p>
            </div>
            <button
              type="button"
              disabled={authBusy}
              onClick={signInWithGoogle}
              className="px-5 py-2.5 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {authBusy ? 'Opening Google...' : 'Continue with Google'}
            </button>
          </div>
          {authError && (
            <p role="alert" className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 leading-relaxed">
              {authError}
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* Delivery Address */}
          <div className="bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-2 text-[#063729]">
              <MapPin className="w-5 h-5" />
              <h2 className="font-display text-lg font-semibold">Delivery Details</h2>
            </div>

            {savedAddresses.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => applySavedAddress(addr)}
                    className="px-3 py-1.5 text-xs border border-[#D8D1C2] rounded-lg bg-[#FAF8F3] hover:border-[#063729] cursor-pointer"
                  >
                    {addr.label}: {addr.city} ({addr.pincode})
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4B524F] mb-1">Full Name</label>
                <input
                  {...register('customerName')}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
                />
                {errors.customerName && <p className="text-xs text-[#B91C1C] mt-1">{errors.customerName.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B524F] mb-1">Mobile Number</label>
                <input
                  {...register('customerPhone')}
                  placeholder="+91 98400 00000"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
                />
                {errors.customerPhone && <p className="text-xs text-[#B91C1C] mt-1">{errors.customerPhone.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4B524F] mb-1">Street Address / Flat / Landmark</label>
              <input
                {...register('addressLine')}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
              />
              {errors.addressLine && <p className="text-xs text-[#B91C1C] mt-1">{errors.addressLine.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-[#4B524F] mb-1">City</label>
                <input
                  {...register('city')}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
                />
                {errors.city && <p className="text-xs text-[#B91C1C] mt-1">{errors.city.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B524F] mb-1">Pincode</label>
                <input
                  {...register('pincode')}
                  maxLength={6}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums focus:outline-none focus:border-[#063729]"
                />
                {errors.pincode && <p className="text-xs text-[#B91C1C] mt-1">{errors.pincode.message}</p>}
              </div>
              <button
                type="button"
                onClick={checkPincode}
                className="px-4 py-2.5 text-xs font-medium border border-[#063729] text-[#063729] rounded-lg hover:bg-[#F2EEE4] cursor-pointer"
              >
                Check Serviceability
              </button>
            </div>

            {pincodeInfo && (
              <div
                className={`text-xs px-3.5 py-2.5 rounded-lg flex items-center gap-2 ${
                  pincodeInfo.serviceable ? 'bg-[#F2EEE4] text-[#063729]' : 'bg-[#FEF2F2] text-[#B91C1C]'
                }`}
              >
                <Truck className="w-4 h-4 shrink-0" />
                <span>
                  {pincodeInfo.serviceable
                    ? `${pincodeInfo.city} · ${pincodeInfo.eta}`
                    : pincodeInfo.message}
                </span>
              </div>
            )}

            <label className="flex items-start gap-2.5 pt-2 border-t border-[#EFEAE0] cursor-pointer">
              <input
                type="checkbox"
                {...register('notificationConsent')}
                className="mt-0.5 h-4 w-4 accent-[#063729] rounded shrink-0"
              />
              <span className="text-xs text-[#4B524F] leading-relaxed">
                {language === 'ta'
                  ? 'எனது ஆர்டர் உறுதிப்படுத்தல், பேக் செய்யப்பட்ட நிலை, டெலிவரிக்கு புறப்பட்ட நிலை மற்றும் டெலிவரி உறுதிப்படுத்தல் மின்னஞ்சல் (Email) அறிவிப்புகளை AASIM SUPER MARKET-இலிருந்து பெற சம்மதிக்கிறேன். (எப்போது வேண்டுமானாலும் நிறுத்தலாம்.)'
                  : 'I consent to receive transactional order email updates (confirmation, packed, out for delivery, and delivered) from AASIM SUPER MARKET. You can opt out anytime.'}
              </span>
            </label>
          </div>

          {/* Payment Method */}
          <div className="bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#063729]">
              <CreditCard className="w-5 h-5" />
              <h2 className="font-display text-lg font-semibold">Payment Method</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  { id: 'cod', title: 'Cash on Delivery', sub: 'Pay at doorstep' },
                  { id: 'upi', title: 'UPI / QR', sub: 'Server-verified gateway' },
                  { id: 'razorpay', title: 'Cards / Netbanking', sub: 'Razorpay integration' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(m.id);
                    setGatewayNotice(null);
                  }}
                  className={`p-4 text-left rounded-xl border transition-colors cursor-pointer ${
                    paymentMethod === m.id
                      ? 'border-[#063729] bg-[#F2EEE4]'
                      : 'border-[#E4DFD2] bg-white hover:border-[#063729]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#063729]">{m.title}</p>
                  <p className="text-xs text-[#666E6A] mt-0.5">{m.sub}</p>
                </button>
              ))}
            </div>

            {gatewayNotice && (
              <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] rounded-lg px-4 py-3">
                {gatewayNotice}
              </p>
            )}
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-5 sticky top-24">
            <h2 className="font-display text-lg font-semibold text-[#063729]">
              Order Summary ({totals.itemCount} items)
            </h2>
            <ul className="space-y-3 max-h-64 overflow-y-auto pr-1 text-sm">
              {cart.map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-md overflow-hidden bg-[#F2EEE4] shrink-0 border border-[#EAE5D9]">
                      <ResilientImage src={item.imageUrl} alt={item.name} />
                    </div>
                    <span className="text-[#353C39] truncate text-xs sm:text-sm">
                      {item.quantity} × {item.name} ({item.variant})
                    </span>
                  </div>
                  <span className="tabular-nums font-medium shrink-0 text-xs sm:text-sm">
                    {formatINR(item.unitPrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="space-y-2 pt-4 border-t border-[#E4DFD2] text-sm">
              <div className="flex justify-between text-[#4B524F]">
                <dt>{t.subtotal}</dt>
                <dd className="tabular-nums">{formatINR(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#0B4F3B]">
                  <dt>{t.discount} ({appliedCoupon?.code})</dt>
                  <dd className="tabular-nums">−{formatINR(totals.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[#4B524F]">
                <dt>{t.gst}</dt>
                <dd className="tabular-nums">{formatINR(totals.gstTotal)}</dd>
              </div>
              <div className="flex justify-between text-[#4B524F]">
                <dt>{t.delivery}</dt>
                <dd className="tabular-nums">
                  {totals.deliveryFee === 0 ? t.free : formatINR(totals.deliveryFee)}
                </dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E4DFD2] text-base font-semibold text-[#063729]">
                <dt>{t.total}</dt>
                <dd className="tabular-nums">{formatINR(totals.grandTotal)}</dd>
              </div>
            </dl>

            {orderError && (
              <p
                role="alert"
                className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5 leading-relaxed"
              >
                {orderError}
              </p>
            )}

            <button
              type="submit"
              disabled={placing || !user}
              className="w-full py-3.5 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B] transition-colors disabled:opacity-45 cursor-pointer"
            >
              {placing ? 'Placing order...' : `${t.placeOrder} · ${formatINR(totals.grandTotal)}`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
