import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { formatINR } from '../lib/format';
import { ResilientImage } from './ResilientImage';

export function CartDrawer() {
  const {
    language,
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    appliedCoupon,
    couponError,
    applyCoupon,
    removeCoupon,
    totals,
    settings,
  } = useStore();
  const t = useT(language);
  const [code, setCode] = useState('');
  const [applying, setApplying] = useState(false);

  if (!cartOpen) return null;

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setApplying(true);
    const ok = await applyCoupon(code);
    if (ok) setCode('');
    setApplying(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div
        className="fixed inset-0 bg-[#1D0B38]/45 backdrop-blur-[2px] animate-fade-in"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative w-full max-w-md bg-[#F8F6FC] border-l border-[#E3D9F0] h-full flex flex-col shadow-2xl animate-drawer-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3D9F0] bg-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#32105F]" strokeWidth={1.75} />
            <h2 className="font-display text-lg font-semibold text-[#1D0B38]">
              {t.cart} ({totals.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="p-2 rounded-lg text-[#4F4560] hover:bg-[#EEE7F8] hover:text-[#32105F] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free delivery meter */}
        {cart.length > 0 && (
          <div className="px-6 py-3 bg-[#EEE7F8] border-b border-[#E3D9F0]">
            <p className="text-xs font-medium text-[#32105F] mb-1.5">
              {totals.remainingForFreeDelivery > 0
                ? `Add ${formatINR(totals.remainingForFreeDelivery)} more for free delivery (above ${formatINR(settings.freeDeliveryThreshold)}).`
                : `Unlocked: Free express delivery on this order.`}
            </p>
            <div className="w-full h-1.5 bg-[#D5C7E8] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#7138B8] transition-all duration-300"
                style={{
                  width: `${Math.min(100, (totals.subtotal / settings.freeDeliveryThreshold) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-[#EEE7F8] flex items-center justify-center mb-4">
                <ShoppingBag className="w-8 h-8 text-[#7138B8]" strokeWidth={1.5} />
              </div>
              <p className="text-sm font-medium text-[#1D0B38] mb-1">{t.emptyBag}</p>
              <p className="text-xs text-[#6D637E] mb-6 max-w-[240px]">
                Add fresh produce, pantry staples, or daily essentials to get started.
              </p>
              <Link
                to="/shop"
                onClick={() => setCartOpen(false)}
                className="px-5 py-2.5 bg-[#32105F] text-white text-sm font-semibold rounded-xl hover:bg-[#7138B8] transition-colors"
              >
                {t.continueShopping}
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 p-3 bg-white border border-[#E3D9F0] rounded-2xl shadow-luxury"
              >
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#F8F6FC] border border-[#E3D9F0] shrink-0">
                  <ResilientImage src={item.imageUrl} alt={item.name} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/product/${item.slug}`}
                      onClick={() => setCartOpen(false)}
                      className="text-sm font-semibold text-[#1B1426] hover:text-[#32105F] line-clamp-1"
                    >
                      {language === 'ta' ? item.nameTa : item.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.key)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#6D637E] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#6D637E] mb-2">
                    {item.variant} · GST {item.gstRate}%
                  </p>
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D5C7E8] rounded-lg bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, -1)}
                        aria-label="Decrease quantity"
                        className="px-2.5 py-1 text-[#32105F] hover:bg-[#EEE7F8] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold text-[#1D0B38] tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, 1)}
                        disabled={item.quantity >= item.stock}
                        aria-label="Increase quantity"
                        className="px-2.5 py-1 text-[#32105F] hover:bg-[#EEE7F8] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#32105F] tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="bg-white border-t border-[#E3D9F0] p-6 space-y-4">
            <form onSubmit={handleApply} className="flex gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t.couponPlaceholder}
                className="flex-1 px-3.5 py-2 text-xs bg-[#F8F6FC] border border-[#D5C7E8] rounded-xl text-[#1B1426] placeholder:text-[#6D637E] focus:outline-none focus:border-[#7138B8] focus:bg-white transition-all"
              />
              <button
                type="submit"
                disabled={applying}
                className="px-4 py-2 text-xs font-semibold bg-[#1D0B38] text-white rounded-xl hover:bg-[#32105F] active:scale-[0.98] transition-all cursor-pointer"
              >
                {t.applyCoupon}
              </button>
            </form>
            {couponError && <p className="text-xs text-[#B91C1C]">{couponError}</p>}
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-[#32105F] bg-[#EEE7F8] px-3.5 py-2 rounded-xl">
                <span>Coupon {appliedCoupon.code} applied</span>
                <button type="button" onClick={removeCoupon} className="underline font-medium cursor-pointer">
                  Remove
                </button>
              </div>
            )}

            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#4F4560]">
                <dt>{t.subtotal}</dt>
                <dd className="tabular-nums">{formatINR(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#7138B8] font-medium">
                  <dt>{t.discount}</dt>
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
              <div className="flex justify-between pt-2.5 border-t border-[#E3D9F0] text-base font-semibold text-[#1D0B38]">
                <dt>{t.total}</dt>
                <dd className="tabular-nums">{formatINR(totals.grandTotal)}</dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/cart"
                onClick={() => setCartOpen(false)}
                className="text-center py-2.5 text-sm font-semibold border border-[#32105F] text-[#32105F] rounded-xl hover:bg-[#EEE7F8] active:scale-[0.98] transition-all"
              >
                View Bag
              </Link>
              <Link
                to="/checkout"
                onClick={() => setCartOpen(false)}
                className="text-center py-2.5 text-sm font-semibold bg-[#32105F] text-white rounded-xl hover:bg-[#7138B8] active:scale-[0.98] transition-all shadow-[0_8px_20px_-10px_rgba(50,16,95,0.55)]"
              >
                {t.checkout}
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
