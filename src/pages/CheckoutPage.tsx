import { zodResolver } from '@hookform/resolvers/zod';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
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
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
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
      const commitOrderBatch = async () => {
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

      const totalsSnapshot = { ...totals };
      await commitOrderBatch();

      // Order is now safely committed in Firestore; confirm immediately to the customer.
      // Email notifications are disabled — customerEmail remains saved on the order document.
      setConfirmedOrder({
        orderNumber,
        grandTotal: totalsSnapshot.grandTotal,
        eta: pincodeInfo?.eta || 'Same-day or next-morning delivery',
        city: values.city,
      });
      clearCart();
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
        <div className="bg-white border border-[#E3D9F0] rounded-3xl p-10 shadow-luxury">
          <CheckCircle2 className="w-12 h-12 text-[#7138B8] mx-auto mb-4" strokeWidth={1.5} />
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7138B8] mb-2">{confirmedOrder.orderNumber}</p>
          <h1 className="font-display text-3xl font-semibold text-[#1D0B38] mb-3">
            {t.orderConfirmed}
          </h1>
          <p className="text-sm text-[#4F4560] mb-6 leading-relaxed">
            Your Cash on Delivery order of{' '}
            <strong className="text-[#32105F] tabular-nums">
              {formatINR(confirmedOrder.grandTotal)}
            </strong>{' '}
            is now queued for dispatch to {confirmedOrder.city}. Estimated window: {confirmedOrder.eta}.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/orders"
              className="px-6 py-2.5 bg-[#32105F] text-white text-sm font-medium rounded-lg hover:bg-[#7138B8] transition-colors"
            >
              Track Order
            </Link>
            <Link
              to="/shop"
              className="px-6 py-2.5 border border-[#D5C7E8] text-[#32105F] text-sm font-medium rounded-lg hover:bg-[#EEE7F8] transition-colors"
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
        <h1 className="font-display text-2xl font-semibold text-[#1D0B38] mb-3">{t.emptyBag}</h1>
        <Link to="/shop" className="text-sm font-medium text-[#32105F] hover:text-[#7138B8] underline">
          Return to catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
        Checkout
      </p>
      <h1 className="font-display text-3xl font-semibold text-[#1D0B38] mb-2">Secure Checkout</h1>
      <p className="text-sm text-[#4F4560] mb-8">
        Free delivery above ₹{settings.freeDeliveryThreshold} · GST invoice issued automatically.
        <span className="block text-xs text-[#6D637E] mt-1">
          Dispatched from {settings.storeAddress} · Store support:{' '}
          <a
            href={`tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`}
            className="text-[#32105F] hover:underline tabular-nums"
          >
            {settings.supportPhone}
          </a>
        </span>
      </p>

      {!user && (
        <div className="mb-8 bg-[#EEE7F8] border border-[#D5C7E8] rounded-2xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-display text-base font-semibold text-[#1D0B38]">
                Sign in to place and track your order
              </p>
              <p className="text-xs text-[#4F4560]">
                Your orders and GST invoices are saved securely to your account.
              </p>
            </div>
            <button
              type="button"
              disabled={authBusy}
              onClick={signInWithGoogle}
              className="px-5 py-2.5 bg-[#32105F] text-white text-sm font-medium rounded-lg hover:bg-[#7138B8] transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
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
          <div className="bg-white border border-[#E3D9F0] rounded-2xl p-6 space-y-5 shadow-luxury">
            <div className="flex items-center gap-2 text-[#1D0B38]">
              <MapPin className="w-5 h-5 text-[#7138B8]" />
              <h2 className="font-display text-lg font-semibold">Delivery Details</h2>
            </div>

            {savedAddresses.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => applySavedAddress(addr)}
                    className="px-3 py-1.5 text-xs border border-[#D5C7E8] rounded-lg bg-[#F8F6FC] text-[#32105F] hover:border-[#7138B8] hover:bg-[#EEE7F8] transition-colors cursor-pointer"
                  >
                    {addr.label}: {addr.city} ({addr.pincode})
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4F4560] mb-1">Full Name</label>
                <input
                  {...register('customerName')}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg text-[#1B1426] focus:outline-none focus:border-[#7138B8]"
                />
                {errors.customerName && <p className="text-xs text-[#B91C1C] mt-1">{errors.customerName.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4F4560] mb-1">Mobile Number</label>
                <input
                  {...register('customerPhone')}
                  placeholder="+91 98400 00000"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg text-[#1B1426] focus:outline-none focus:border-[#7138B8]"
                />
                {errors.customerPhone && <p className="text-xs text-[#B91C1C] mt-1">{errors.customerPhone.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4F4560] mb-1">Street Address / Flat / Landmark</label>
              <input
                {...register('addressLine')}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg text-[#1B1426] focus:outline-none focus:border-[#7138B8]"
              />
              {errors.addressLine && <p className="text-xs text-[#B91C1C] mt-1">{errors.addressLine.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-[#4F4560] mb-1">City</label>
                <input
                  {...register('city')}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg text-[#1B1426] focus:outline-none focus:border-[#7138B8]"
                />
                {errors.city && <p className="text-xs text-[#B91C1C] mt-1">{errors.city.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4F4560] mb-1">Pincode</label>
                <input
                  {...register('pincode')}
                  maxLength={6}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6FC] border border-[#D5C7E8] rounded-lg text-[#1B1426] tabular-nums focus:outline-none focus:border-[#7138B8]"
                />
                {errors.pincode && <p className="text-xs text-[#B91C1C] mt-1">{errors.pincode.message}</p>}
              </div>
              <button
                type="button"
                onClick={checkPincode}
                className="px-4 py-2.5 text-xs font-medium border border-[#32105F] text-[#32105F] rounded-lg hover:bg-[#EEE7F8] transition-colors cursor-pointer"
              >
                Check Serviceability
              </button>
            </div>

            {pincodeInfo && (
              <div
                className={`text-xs px-3.5 py-2.5 rounded-lg flex items-center gap-2 ${
                  pincodeInfo.serviceable ? 'bg-[#EEE7F8] text-[#32105F]' : 'bg-[#FEF2F2] text-[#B91C1C]'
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

          </div>

          {/* Payment Method */}
          <div className="bg-white border border-[#E3D9F0] rounded-2xl p-6 space-y-4 shadow-luxury">
            <div className="flex items-center gap-2 text-[#1D0B38]">
              <CreditCard className="w-5 h-5 text-[#7138B8]" />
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
                  className={`p-4 text-left rounded-xl border transition-all cursor-pointer ${
                    paymentMethod === m.id
                      ? 'border-[#7138B8] ring-1 ring-[#7138B8] bg-[#EEE7F8]'
                      : 'border-[#E3D9F0] bg-white hover:border-[#7138B8]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1D0B38]">{m.title}</p>
                  <p className="text-xs text-[#6D637E] mt-0.5">{m.sub}</p>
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
          <div className="bg-white border border-[#E3D9F0] rounded-2xl p-6 space-y-5 sticky top-24 shadow-luxury">
            <h2 className="font-display text-lg font-semibold text-[#1D0B38]">
              Order Summary ({totals.itemCount} items)
            </h2>
            <ul className="space-y-3 max-h-64 overflow-y-auto pr-1 text-sm">
              {cart.map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#EEE7F8] shrink-0 border border-[#E3D9F0]">
                      <ResilientImage src={item.imageUrl} alt={item.name} />
                    </div>
                    <span className="text-[#4F4560] truncate text-xs sm:text-sm">
                      {item.quantity} × {item.name} ({item.variant})
                    </span>
                  </div>
                  <span className="tabular-nums font-medium text-[#1D0B38] shrink-0 text-xs sm:text-sm">
                    {formatINR(item.unitPrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="space-y-2 pt-4 border-t border-[#E3D9F0] text-sm">
              <div className="flex justify-between text-[#4F4560]">
                <dt>{t.subtotal}</dt>
                <dd className="tabular-nums">{formatINR(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#7138B8] font-medium">
                  <dt>{t.discount} ({appliedCoupon?.code})</dt>
                  <dd className="tabular-nums">−{formatINR(totals.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[#4F4560]">
                <dt>{t.gst}</dt>
                <dd className="tabular-nums">{formatINR(totals.gstTotal)}</dd>
              </div>
              <div className="flex justify-between text-[#4F4560]">
                <dt>{t.delivery}</dt>
                <dd className="tabular-nums">
                  {totals.deliveryFee === 0 ? t.free : formatINR(totals.deliveryFee)}
                </dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E3D9F0] text-base font-semibold text-[#1D0B38]">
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
              className="w-full py-3.5 bg-[#32105F] text-white text-sm font-medium rounded-lg hover:bg-[#7138B8] transition-colors shadow-[0_8px_22px_-10px_rgba(50,16,95,0.55)] disabled:opacity-45 cursor-pointer"
            >
              {placing ? 'Placing order...' : `${t.placeOrder} · ${formatINR(totals.grandTotal)}`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
