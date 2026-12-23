import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ResilientImage } from '../components/ResilientImage';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { formatINR } from '../lib/format';

export function CartPage() {
  const {
    language,
    cart,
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

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const ok = await applyCoupon(code);
    if (ok) setCode('');
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-[560px] mx-auto px-4 sm:px-6 py-20">
        <div className="bg-white border border-[#E3D9F0] rounded-3xl p-10 sm:p-12 text-center shadow-luxury">
          <div className="w-16 h-16 rounded-2xl bg-[#EEE7F8] flex items-center justify-center mx-auto mb-5">
            <ShoppingBag className="w-8 h-8 text-[#7138B8]" strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-2.5">{t.emptyBag}</h1>
          <p className="text-sm text-[#4F4560] mb-8 max-w-sm mx-auto leading-relaxed">
            Explore our fresh produce, heirloom grains, and artisanal dairy to fill your bag.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center px-6 py-3 bg-[#32105F] text-white text-sm font-semibold rounded-xl hover:bg-[#7138B8] transition-colors shadow-[0_8px_22px_-10px_rgba(50,16,95,0.5)]"
          >
            {t.continueShopping}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
        Your Bag
      </p>
      <h1 className="font-display text-3xl font-semibold text-[#1D0B38] mb-4">Shopping Bag</h1>
      <div className="mb-8 bg-white border border-[#E3D9F0] rounded-2xl p-4 sm:px-5 max-w-xl shadow-luxury">
        <div className="flex items-center justify-between gap-3 text-xs font-medium text-[#32105F] mb-2">
          <span>
            {totals.remainingForFreeDelivery > 0
              ? `Add ${formatINR(totals.remainingForFreeDelivery)} more for free express delivery`
              : 'Free express delivery unlocked'}
          </span>
          <span className="tabular-nums text-[#6D637E]">{totals.itemCount} items</span>
        </div>
        <div className="w-full h-1.5 bg-[#EEE7F8] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#7138B8] rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, (totals.subtotal / Math.max(1, settings.freeDeliveryThreshold)) * 100)}%`,
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-white border border-[#E3D9F0] rounded-2xl divide-y divide-[#E3D9F0] shadow-luxury overflow-hidden">
          {cart.map((item) => (
            <div key={item.key} className="p-5 flex gap-4 sm:gap-5 items-center">
              <div className="w-24 h-20 rounded-xl overflow-hidden bg-[#EEE7F8] border border-[#E3D9F0] shrink-0">
                <ResilientImage src={item.imageUrl} alt={item.name} />
              </div>
              <div className="flex-1 min-w-0">
                <Link
                  to={`/product/${item.slug}`}
                  className="font-display text-base font-semibold text-[#1D0B38] hover:text-[#32105F] hover:underline line-clamp-1"
                >
                  {language === 'ta' ? item.nameTa : item.name}
                </Link>
                <p className="text-xs text-[#6D637E] mt-0.5">
                  {item.brand} · {item.variant} · GST {item.gstRate}%
                </p>
                <p className="text-sm font-semibold text-[#32105F] mt-2 tabular-nums">
                  {formatINR(item.unitPrice)} each
                </p>
              </div>
              <div className="flex flex-col items-end gap-3 shrink-0">
                <div className="inline-flex items-center border border-[#D5C7E8] rounded-xl overflow-hidden bg-[#F8F6FC]">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.key, -1)}
                    className="px-2.5 py-1.5 text-[#32105F] hover:bg-[#EEE7F8] transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-xs font-semibold text-[#1D0B38] tabular-nums">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.key, 1)}
                    disabled={item.quantity >= item.stock}
                    className="px-2.5 py-1.5 text-[#32105F] hover:bg-[#EEE7F8] transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-[#32105F] tabular-nums">
                    {formatINR(item.unitPrice * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.key)}
                    aria-label="Remove item"
                    className="text-[#6D637E] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E3D9F0] rounded-2xl p-6 space-y-5 shadow-luxury lg:sticky lg:top-24">
            <h2 className="font-display text-lg font-semibold text-[#1D0B38]">Order Summary</h2>
            <form onSubmit={handleCoupon} className="flex gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t.couponPlaceholder}
                className="flex-1 px-3.5 py-2 text-xs bg-[#F8F6FC] border border-[#D5C7E8] rounded-xl text-[#1B1426] placeholder:text-[#6D637E] focus:outline-none focus:border-[#7138B8] focus:bg-white transition-all"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#1D0B38] text-white rounded-xl hover:bg-[#32105F] active:scale-[0.98] transition-all cursor-pointer"
              >
                {t.applyCoupon}
              </button>
            </form>
            {couponError && <p className="text-xs text-[#B91C1C]">{couponError}</p>}
            {appliedCoupon && (
              <div className="flex justify-between text-xs bg-[#EEE7F8] text-[#32105F] px-3.5 py-2 rounded-xl">
                <span>{appliedCoupon.code} applied</span>
                <button type="button" onClick={removeCoupon} className="underline font-medium cursor-pointer">
                  Remove
                </button>
              </div>
            )}

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-[#4F4560]">
                <dt>{t.subtotal}</dt>
                <dd className="tabular-nums">{formatINR(totals.subtotal)}</dd>
              </div>
              {totals.mrpSavings > 0 && (
                <div className="flex justify-between text-[#7138B8] font-medium">
                  <dt>MRP Savings</dt>
                  <dd className="tabular-nums">−{formatINR(totals.mrpSavings)}</dd>
                </div>
              )}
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
                <dt>{t.delivery} (Free &gt; ₹{settings.freeDeliveryThreshold})</dt>
                <dd className="tabular-nums">
                  {totals.deliveryFee === 0 ? t.free : formatINR(totals.deliveryFee)}
                </dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E3D9F0] text-base font-semibold text-[#1D0B38]">
                <dt>{t.total}</dt>
                <dd className="tabular-nums">{formatINR(totals.grandTotal)}</dd>
              </div>
            </dl>

            <Link
              to="/checkout"
              className="block w-full text-center py-3 bg-[#32105F] text-white text-sm font-semibold rounded-xl hover:bg-[#7138B8] active:scale-[0.98] transition-all shadow-[0_8px_22px_-10px_rgba(50,16,95,0.55)]"
            >
              {t.checkout}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
