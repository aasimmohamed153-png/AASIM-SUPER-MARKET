import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Package, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ResilientImage } from '../components/ResilientImage';
import { useStore } from '../context/StoreContext';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { ORDER_STATUS_META, formatDateShort, formatINR } from '../lib/format';
import { Order, OrderItem, OrderStatus } from '../types/store';

export function OrdersPage() {
  const { user, authReady, authBusy, authError, language, products, signInWithGoogle, showToast } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedItems, setExpandedItems] = useState<Record<string, OrderItem[]>>({});

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function loadOrders() {
      setLoading(true);
      try {
        const q = query(
          collection(db, 'orders'),
          where('userId', '==', user!.uid),
          orderBy('createdAt', 'desc'),
          limit(30)
        );
        const snap = await getDocs(q);
        if (!cancelled) {
          setOrders(
            snap.docs.map((d) => {
              const data = d.data() as Record<string, unknown>;
              const cAt = data.createdAt as { toDate?: () => Date } | undefined;
              const uAt = data.updatedAt as { toDate?: () => Date } | undefined;
              return {
                id: d.id,
                orderNumber: String(data.orderNumber ?? d.id),
                userId: String(data.userId ?? ''),
                customerName: String(data.customerName ?? ''),
                customerEmail: String(data.customerEmail ?? ''),
                customerPhone: String(data.customerPhone ?? ''),
                addressLine: String(data.addressLine ?? ''),
                city: String(data.city ?? ''),
                pincode: String(data.pincode ?? ''),
                paymentMethod: (data.paymentMethod as Order['paymentMethod']) || 'cod',
                paymentStatus: (data.paymentStatus as Order['paymentStatus']) || 'pending',
                status: (data.status as OrderStatus) || 'placed',
                couponCode: data.couponCode ? String(data.couponCode) : undefined,
                subtotal: Number(data.subtotal ?? 0),
                discount: Number(data.discount ?? 0),
                gstTotal: Number(data.gstTotal ?? 0),
                deliveryFee: Number(data.deliveryFee ?? 0),
                grandTotal: Number(data.grandTotal ?? 0),
                itemCount: Number(data.itemCount ?? 0),
                trackingNote: data.trackingNote ? String(data.trackingNote) : undefined,
                createdAt: cAt?.toDate ? cAt.toDate() : null,
                updatedAt: uAt?.toDate ? uAt.toDate() : null,
              };
            })
          );
        }
      } catch (error) {
        console.warn('Orders query note:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadOrders();
    return () => {
      cancelled = true;
    };
  }, [user, authReady]);

  const loadOrderItems = async (orderId: string) => {
    if (expandedItems[orderId]) return;
    try {
      const snap = await getDocs(collection(db, 'orders', orderId, 'items'));
      setExpandedItems((prev) => ({
        ...prev,
        [orderId]: snap.docs.map((d) => ({ id: d.id, ...(d.data() as OrderItem) })),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/items`);
    }
  };

  const handleCancelOrder = async (order: Order) => {
    if (order.status !== 'placed') return;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: 'cancelled' } : o))
      );
      showToast(`Order ${order.orderNumber} cancelled`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  if (!user && authReady) {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-6 py-20 text-center">
        <Package className="w-10 h-10 text-[#7138B8] mx-auto mb-4" strokeWidth={1.4} />
        <h1 className="font-display text-2xl font-semibold text-[#1D0B38] mb-3">
          Sign in to view your orders
        </h1>
        <p className="text-sm text-[#4F4560] mb-6">
          Track live delivery status and download GST invoices for your past baskets.
        </p>
        <button
          type="button"
          disabled={authBusy}
          onClick={signInWithGoogle}
          className="px-6 py-2.5 bg-[#32105F] text-white text-sm font-medium rounded-lg hover:bg-[#7138B8] transition-colors disabled:opacity-60 cursor-pointer"
        >
          {authBusy ? 'Opening Google...' : 'Continue with Google'}
        </button>
        {authError && (
          <p role="alert" className="mt-4 text-left text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 leading-relaxed">
            {authError}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex items-center justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
            Orders
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1D0B38]">Order History</h1>
          <p className="text-sm text-[#4F4560]">Live fulfillment tracking and GST invoices.</p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#D5C7E8] text-[#32105F] rounded-lg bg-white hover:border-[#7138B8] hover:bg-[#F4EFFB] transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4" /> Print Invoices
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 bg-white border border-[#E3D9F0] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#E3D9F0] rounded-2xl p-12 text-center shadow-luxury">
          <p className="font-display text-lg font-semibold text-[#1D0B38] mb-2">No orders yet</p>
          <p className="text-sm text-[#4F4560] mb-6">
            Your placed orders and tracking updates will appear here.
          </p>
          <Link
            to="/shop"
            className="inline-flex px-5 py-2.5 bg-[#32105F] text-white text-sm font-medium rounded-lg hover:bg-[#7138B8] transition-colors"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const steps = ['placed', 'packed', 'out_for_delivery', 'delivered'] as const;
            const items = expandedItems[order.id];

            return (
              <article key={order.id} className="bg-white border border-[#E3D9F0] rounded-2xl p-6 space-y-5 shadow-luxury">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F4EFFB]">
                  <div>
                    <p className="font-mono text-xs font-medium text-[#7138B8]">{order.orderNumber}</p>
                    <p className="font-display text-base font-semibold text-[#1D0B38]">
                      {language === 'ta' ? meta.labelTa : meta.label} · {formatINR(order.grandTotal)}
                    </p>
                    <p className="text-xs text-[#6D637E]">
                      {formatDateShort(order.createdAt)} · {order.itemCount} items · {order.city} ({order.pincode}) ·{' '}
                      {order.paymentMethod.toUpperCase()} ({order.paymentStatus})
                    </p>
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => loadOrderItems(order.id)}
                      className="px-3 py-1.5 text-xs font-medium border border-[#D5C7E8] text-[#32105F] rounded-lg hover:border-[#7138B8] hover:bg-[#F4EFFB] transition-colors cursor-pointer"
                    >
                      {items ? 'Items Loaded' : 'View Items'}
                    </button>
                    {order.status === 'placed' && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order)}
                        className="px-3 py-1.5 text-xs font-medium text-[#B91C1C] border border-[#FECACA] rounded-lg hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Tracker */}
                {order.status !== 'cancelled' && (
                  <div className="grid grid-cols-4 gap-2">
                    {steps.map((s, idx) => {
                      const active = meta.step >= idx + 1;
                      return (
                        <div key={s} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${active ? 'bg-[#7138B8]' : 'bg-[#EEE7F8]'}`}
                          />
                          <p className={`text-[11px] ${active ? 'text-[#32105F] font-medium' : 'text-[#6D637E]'}`}>
                            {ORDER_STATUS_META[s].label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {order.trackingNote && (
                  <p className="text-xs text-[#4F4560]">Note: {order.trackingNote}</p>
                )}

                {items && (
                  <div className="pt-3 border-t border-[#F4EFFB] space-y-2.5 text-xs">
                    {items.map((it, idx) => {
                      const imgSrc =
                        it.imageUrl ||
                        products.find((p) => p.id === it.productId)?.imageUrl ||
                        '';
                      return (
                        <div key={it.id || idx} className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#EEE7F8] border border-[#E3D9F0] shrink-0">
                              <ResilientImage src={imgSrc} alt={it.name} />
                            </div>
                            <span className="text-[#4F4560] truncate">
                              {it.quantity} × {it.name} {it.variant ? `(${it.variant})` : ''}
                            </span>
                          </div>
                          <span className="tabular-nums font-medium text-[#1D0B38] shrink-0">
                            {formatINR(it.lineTotal)}
                          </span>
                        </div>
                      );
                    })}
                    <div className="pt-2 border-t border-[#F4EFFB] flex justify-between text-[#4F4560]">
                      <span>GST {formatINR(order.gstTotal)} · Delivery {order.deliveryFee === 0 ? 'Free' : formatINR(order.deliveryFee)}</span>
                      <span className="font-semibold text-[#32105F] tabular-nums">
                        Total {formatINR(order.grandTotal)}
                      </span>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
