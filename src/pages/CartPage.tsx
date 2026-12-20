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
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-24 text-center">
        <ShoppingBag className="w-12 h-12 text-[#C6A25E] mx-auto mb-4" strokeWidth={1.3} />
        <h1 className="font-display text-3xl font-semibold text-[#063729] mb-3">{t.emptyBag}</h1>
        <p className="text-sm text-[#4B524F] mb-8">
          Explore our farm-fresh produce, heirloom grains, and artisanal dairy to fill your bag.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center px-6 py-3 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B]"
        >
          {t.continueShopping}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <h1 className="font-display text-3xl font-semibold text-[#063729] mb-2">Shopping Bag</h1>
      <p className="text-sm text-[#4B524F] mb-8">
        {totals.itemCount} items ·{' '}
        {totals.remainingForFreeDelivery > 0
          ? `Add ${formatINR(totals.remainingForFreeDelivery)} more for free delivery`
          : 'Free express delivery unlocked'}
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-white border border-[#E4DFD2] rounded-xl divide-y divide-[#E4DFD2]">
          {cart.map((item) => (
            <div key={item.key} className="p-5 flex gap-4 sm:gap-5 items-center">
              <div className="w-24 h-20 rounded-lg overflow-hidden bg-[#F2EEE4] shrink-0">
                <ResilientImage src={item.imageUrl} alt={item.name} />
              </div>
              <div className="flex-1 min-w-0">
                <Link
                  to={`/product/${item.slug}`}
                  className="font-display text-base font-semibold text-[#063729] hover:underline line-clamp-1"
                >
                  {language === 'ta' ? item.nameTa : item.name}
                </Link>
                <p className="text-xs text-[#666E6A] mt-0.5">
                  {item.brand} · {item.variant} · GST {item.gstRate}%
                </p>
                <p className="text-sm font-semibold text-[#063729] mt-2 tabular-nums">
                  {formatINR(item.unitPrice)} each
                </p>
              </div>
              <div className="flex flex-col items-end gap-3 shrink-0">
                <div className="inline-flex items-center border border-[#D8D1C2] rounded-lg">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.key, -1)}
                    className="px-2.5 py-1.5 hover:bg-[#F2EEE4] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-xs font-semibold tabular-nums">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.key, 1)}
                    disabled={item.quantity >= item.stock}
                    className="px-2.5 py-1.5 hover:bg-[#F2EEE4] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-[#063729] tabular-nums">
                    {formatINR(item.unitPrice * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.key)}
                    aria-label="Remove item"
                    className="text-[#7E8581] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-[#063729]">Order Summary</h2>
            <form onSubmit={handleCoupon} className="flex gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t.couponPlaceholder}
                className="flex-1 px-3 py-2 text-xs bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#161918] text-white rounded-lg hover:bg-[#063729] cursor-pointer"
              >
                {t.applyCoupon}
              </button>
            </form>
            {couponError && <p className="text-xs text-[#B91C1C]">{couponError}</p>}
            {appliedCoupon && (
              <div className="flex justify-between text-xs bg-[#F2EEE4] text-[#063729] px-3 py-2 rounded-lg">
                <span>{appliedCoupon.code} applied</span>
                <button type="button" onClick={removeCoupon} className="underline cursor-pointer">
                  Remove
                </button>
              </div>
            )}

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-[#4B524F]">
                <dt>{t.subtotal}</dt>
                <dd className="tabular-nums">{formatINR(totals.subtotal)}</dd>
              </div>
              {totals.mrpSavings > 0 && (
                <div className="flex justify-between text-[#9E7E3E]">
                  <dt>MRP Savings</dt>
                  <dd className="tabular-nums">−{formatINR(totals.mrpSavings)}</dd>
                </div>
              )}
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
                <dt>{t.delivery} (Free &gt; ₹{settings.freeDeliveryThreshold})</dt>
                <dd className="tabular-nums">
                  {totals.deliveryFee === 0 ? t.free : formatINR(totals.deliveryFee)}
                </dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E4DFD2] text-base font-semibold text-[#063729]">
                <dt>{t.total}</dt>
                <dd className="tabular-nums">{formatINR(totals.grandTotal)}</dd>
              </div>
            </dl>

            <Link
              to="/checkout"
              className="block w-full text-center py-3 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B] transition-colors"
            >
              {t.checkout}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
