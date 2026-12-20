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
        className="fixed inset-0 bg-[#061D16]/45"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative w-full max-w-md bg-[#FAF8F3] border-l border-[#E4DFD2] h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4DFD2] bg-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#063729]" strokeWidth={1.75} />
            <h2 className="font-display text-lg font-semibold text-[#063729]">
              {t.cart} ({totals.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="p-2 rounded-lg text-[#4B524F] hover:bg-[#F2EEE4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free delivery meter */}
        {cart.length > 0 && (
          <div className="px-6 py-3 bg-[#F2EEE4] border-b border-[#E4DFD2]">
            <p className="text-xs font-medium text-[#063729] mb-1.5">
              {totals.remainingForFreeDelivery > 0
                ? `Add ${formatINR(totals.remainingForFreeDelivery)} more for free delivery (above ${formatINR(settings.freeDeliveryThreshold)}).`
                : `Unlocked: Free express delivery on this order.`}
            </p>
            <div className="w-full h-1.5 bg-[#DFD8C8] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#063729] transition-all duration-300"
                style={{
                  width: `${Math.min(100, (totals.subtotal / settings.freeDeliveryThreshold) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-[#C6A25E] mb-3" strokeWidth={1.4} />
              <p className="text-sm text-[#4B524F] mb-5">{t.emptyBag}</p>
              <Link
                to="/shop"
                onClick={() => setCartOpen(false)}
                className="px-5 py-2.5 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B] transition-colors"
              >
                {t.continueShopping}
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 pb-4 border-b border-[#E4DFD2] last:border-b-0"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#F2EEE4] shrink-0">
                  <ResilientImage src={item.imageUrl} alt={item.name} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/product/${item.slug}`}
                      onClick={() => setCartOpen(false)}
                      className="text-sm font-semibold text-[#161918] hover:text-[#063729] line-clamp-1"
                    >
                      {language === 'ta' ? item.nameTa : item.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.key)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#7E8581] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#666E6A] mb-2">
                    {item.variant} · GST {item.gstRate}%
                  </p>
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D8D1C2] rounded-lg bg-white">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, -1)}
                        aria-label="Decrease quantity"
                        className="px-2.5 py-1 text-[#063729] hover:bg-[#F2EEE4] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, 1)}
                        disabled={item.quantity >= item.stock}
                        aria-label="Increase quantity"
                        className="px-2.5 py-1 text-[#063729] hover:bg-[#F2EEE4] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#063729] tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="bg-white border-t border-[#E4DFD2] p-6 space-y-4">
            <form onSubmit={handleApply} className="flex gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t.couponPlaceholder}
                className="flex-1 px-3 py-2 text-xs bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
              />
              <button
                type="submit"
                disabled={applying}
                className="px-4 py-2 text-xs font-medium bg-[#161918] text-white rounded-lg hover:bg-[#063729] transition-colors cursor-pointer"
              >
                {t.applyCoupon}
              </button>
            </form>
            {couponError && <p className="text-xs text-[#B91C1C]">{couponError}</p>}
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-[#063729] bg-[#F2EEE4] px-3 py-1.5 rounded-md">
                <span>Coupon {appliedCoupon.code} applied</span>
                <button type="button" onClick={removeCoupon} className="underline cursor-pointer">
                  Remove
                </button>
              </div>
            )}

            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#4B524F]">
                <dt>{t.subtotal}</dt>
                <dd className="tabular-nums">{formatINR(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#0B4F3B]">
                  <dt>{t.discount}</dt>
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
              <div className="flex justify-between pt-2.5 border-t border-[#E4DFD2] text-base font-semibold text-[#063729]">
                <dt>{t.total}</dt>
                <dd className="tabular-nums">{formatINR(totals.grandTotal)}</dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/cart"
                onClick={() => setCartOpen(false)}
                className="text-center py-2.5 text-sm font-medium border border-[#063729] text-[#063729] rounded-lg hover:bg-[#F2EEE4] transition-colors"
              >
                View Bag
              </Link>
              <Link
                to="/checkout"
                onClick={() => setCartOpen(false)}
                className="text-center py-2.5 text-sm font-medium bg-[#063729] text-white rounded-lg hover:bg-[#0B4F3B] transition-colors"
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
