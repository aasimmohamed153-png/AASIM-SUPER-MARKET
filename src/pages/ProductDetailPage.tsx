import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { ChevronRight, Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { db } from '../lib/firebase';
import { formatDateShort, formatINR } from '../lib/format';
import { Review } from '../types/store';

export function ProductDetailPage() {
  const { slug } = useParams();
  const {
    language,
    publishedProducts: products,
    categories,
    cart,
    addToCart,
    wishlistIds,
    toggleWishlist,
    recentlyViewedIds,
    markViewed,
    user,
    settings,
    showToast,
  } = useStore();
  const t = useT(language);

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug]
  );

  const [variantIdx, setVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setVariantIdx(0);
    setQty(1);
    if (product) {
      markViewed(product.id);
    }
  }, [product?.id, markViewed]);

  useEffect(() => {
    if (!product) return;
    let cancelled = false;
    async function loadReviews() {
      try {
        const q = query(
          collection(db, 'reviews'),
          where('productId', '==', product!.id),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
        const snap = await getDocs(q);
        if (!cancelled) {
          setReviews(
            snap.docs.map((d) => {
              const data = d.data() as Record<string, unknown>;
              const ts = data.createdAt as { toDate?: () => Date } | undefined;
              return {
                id: d.id,
                productId: String(data.productId ?? ''),
                authorId: String(data.authorId ?? ''),
                authorName: String(data.authorName ?? 'Customer'),
                rating: Number(data.rating ?? 5),
                comment: String(data.comment ?? ''),
                createdAt: ts?.toDate ? ts.toDate() : null,
              };
            })
          );
        }
      } catch {
        // leave empty if no index or unseeded
      }
    }
    loadReviews();
    return () => {
      cancelled = true;
    };
  }, [product]);

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-[#1D0B38] mb-3">Product not found</h1>
        <Link to="/shop" className="text-sm font-medium text-[#32105F] hover:text-[#7138B8] underline">
          Return to catalog
        </Link>
      </div>
    );
  }

  const activeVariant = product.variants?.[variantIdx];
  const displayPrice = Math.max(1, product.price + (activeVariant?.priceDelta ?? 0));
  const displayMrp = Math.max(displayPrice, product.mrp + (activeVariant?.mrpDelta ?? 0));
  const variantLabel = activeVariant ? activeVariant.label : product.unit;
  const inBagItem = cart.find((item) => item.key === `${product.id}::${variantLabel}`);
  const category = categories.find((c) => c.id === product.categoryId);
  const saved = wishlistIds.includes(product.id);
  const related = products.filter((p) => p.categoryId === product.categoryId && p.id !== product.id).slice(0, 4);
  const recent = recentlyViewedIds
    .filter((id) => id !== product.id)
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean)
    .slice(0, 4);

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to post a review.');
      return;
    }
    if (reviewText.trim().length < 3) return;
    setSubmitting(true);
    try {
      const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'reviews', reviewId), {
        productId: product.id,
        authorId: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 80),
        rating: reviewRating,
        comment: reviewText.trim().slice(0, 500),
        createdAt: serverTimestamp(),
      });
      setReviews((prev) => [
        {
          id: reviewId,
          productId: product.id,
          authorId: user.uid,
          authorName: user.displayName || 'Customer',
          rating: reviewRating,
          comment: reviewText.trim(),
          createdAt: new Date(),
        },
        ...prev,
      ]);
      setReviewText('');
      showToast('Review published');
    } catch {
      showToast('Verify your email account to post reviews.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#6D637E] mb-6 sm:mb-8">
        <Link to="/" className="hover:text-[#32105F] transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#B7A6D8]" />
        <Link to="/shop" className="hover:text-[#32105F] transition-colors">
          {t.navShop}
        </Link>
        {category && (
          <>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#B7A6D8]" />
            <Link
              to={`/shop?cat=${encodeURIComponent(category.id)}`}
              className="hover:text-[#32105F] transition-colors"
            >
              {language === 'ta' ? category.nameTa : category.name}
            </Link>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#B7A6D8]" />
        <span className="text-[#1D0B38] font-medium truncate max-w-[200px] sm:max-w-xs">
          {language === 'ta' ? product.nameTa : product.name}
        </span>
      </nav>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 mb-16">
        <div className="lg:col-span-6">
          <div className="sticky top-24 bg-white border border-[#E3D9F0] rounded-3xl p-3 sm:p-4 shadow-luxury">
            <div className="aspect-[4/3] bg-[#F8F6FC] rounded-2xl overflow-hidden">
              <ResilientImage
                src={product.imageUrl}
                alt={product.name}
                fallbackLabel={product.name}
                fallbackBrand={product.brand}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#7138B8] mb-2">
            {product.brand} · {product.origin} · SKU {product.sku}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1D0B38] leading-tight mb-2">
            {language === 'ta' ? product.nameTa : product.name}
          </h1>
          <p className="text-xs text-[#6D637E] mb-5">
            {product.rating.toFixed(1)} ★ · GST {product.gstRate}% ·{' '}
            {product.stock === 0 ? t.outOfStock : `${product.stock} units available`}
          </p>

          <div className="flex items-baseline gap-3 mb-6 pb-6 border-b border-[#E3D9F0]">
            <span className="font-display text-3xl font-semibold text-[#32105F] tabular-nums">
              {formatINR(displayPrice)}
            </span>
            {displayMrp > displayPrice && (
              <>
                <span className="text-base text-[#6D637E] line-through tabular-nums">
                  {formatINR(displayMrp)}
                </span>
                <span className="text-xs font-semibold text-[#7138B8] tabular-nums">
                  Save {formatINR(displayMrp - displayPrice)}
                </span>
              </>
            )}
          </div>

          <p className="text-sm text-[#4F4560] leading-relaxed mb-7">
            {language === 'ta' ? product.descriptionTa : product.description}
          </p>

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="mb-7">
              <p className="text-xs font-semibold text-[#1B1426] mb-2.5">Select Pack Size</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v, i) => (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => setVariantIdx(i)}
                    className={`px-4 py-2 text-xs font-medium rounded-full border transition-all active:scale-[0.97] cursor-pointer ${
                      variantIdx === i
                        ? 'bg-[#32105F] text-white border-[#32105F] shadow-sm'
                        : 'bg-white text-[#1B1426] border-[#D5C7E8] hover:border-[#7138B8]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {inBagItem && (
            <p className="text-xs font-medium text-[#32105F] bg-[#EEE7F8] border border-[#E3D9F0] rounded-xl px-3.5 py-2 mb-4 w-fit tabular-nums">
              Already in your bag: {inBagItem.quantity} × {inBagItem.variant}
            </p>
          )}

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3 mb-8">
            <div className="inline-flex items-center border border-[#D5C7E8] rounded-xl bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 py-3 text-[#32105F] hover:bg-[#EEE7F8] transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-semibold text-[#1D0B38] tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                className="px-3.5 py-3 text-[#32105F] hover:bg-[#EEE7F8] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock === 0}
              onClick={() => addToCart(product, variantLabel, displayPrice, displayMrp, qty)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#32105F] text-white text-sm font-semibold rounded-xl hover:bg-[#7138B8] active:scale-[0.98] transition-all shadow-[0_8px_22px_-10px_rgba(50,16,95,0.55)] disabled:opacity-40 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              {product.stock === 0 ? t.outOfStock : `${t.addToBag} · ${formatINR(displayPrice * qty)}`}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className="p-3 rounded-xl border border-[#D5C7E8] bg-white text-[#32105F] hover:border-[#7138B8] hover:text-[#7138B8] active:scale-95 transition-all cursor-pointer"
            >
              <Heart className="w-5 h-5" fill={saved ? '#7138B8' : 'none'} stroke={saved ? '#7138B8' : 'currentColor'} />
            </button>
          </div>

          <div className="bg-[#EEE7F8] border border-[#E3D9F0] rounded-2xl p-5 text-xs text-[#4F4560] space-y-2">
            <p><strong className="text-[#1D0B38]">Delivery:</strong> Free express shipping on orders above ₹{settings.freeDeliveryThreshold} (₹{settings.deliveryFee} below ₹{settings.freeDeliveryThreshold}).</p>
            <p><strong className="text-[#1D0B38]">Dispatch Store:</strong> {settings.storeAddress || '39J3+2H3, Irasaliyapuram St, Ayyapuram, Kadayanallur, Tamil Nadu 627751'} · Phone: <a href={`tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`} className="text-[#32105F] font-medium underline tabular-nums">{settings.supportPhone}</a></p>
            <p><strong className="text-[#1D0B38]">Tax Slab:</strong> GST {product.gstRate}% calculated transparently at checkout with downloadable invoice.</p>
            <p><strong className="text-[#1D0B38]">Freshness Promise:</strong> Direct farm-to-dispatch handling with temperature-controlled packaging.</p>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="py-12 border-t border-[#E3D9F0]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold text-[#1D0B38] mb-2">
              Customer Reviews
            </h2>
            <p className="text-sm text-[#4F4560] mb-6">
              Share your experience with {product.name}.
            </p>
            <form onSubmit={handleAddReview} className="bg-white border border-[#E3D9F0] rounded-2xl p-5 space-y-4 shadow-luxury">
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className="w-5 h-5 text-[#7138B8]"
                      fill={star <= reviewRating ? '#7138B8' : 'none'}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder={user ? 'Write your review...' : 'Sign in to leave a verified review.'}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6FC] border border-[#D5C7E8] rounded-xl text-[#1B1426] placeholder:text-[#6D637E] focus:outline-none focus:border-[#7138B8] focus:ring-2 focus:ring-[#7138B8]/15 focus:bg-white transition-all"
              />
              <button
                type="submit"
                disabled={submitting || !reviewText.trim()}
                className="px-5 py-2.5 bg-[#32105F] text-white text-xs font-semibold rounded-xl hover:bg-[#7138B8] active:scale-[0.98] transition-all disabled:opacity-40 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#6D637E] py-6">
                No customer reviews posted yet. Be the first to review this provision.
              </p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="bg-white border border-[#E3D9F0] rounded-2xl p-5 shadow-luxury">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-display text-sm font-semibold text-[#32105F]">
                      {r.authorName}
                    </span>
                    <span className="text-xs text-[#6D637E]">
                      {r.rating}.0 ★ · {formatDateShort(r.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-[#4F4560] leading-relaxed">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="py-12 border-t border-[#E3D9F0]">
          <h2 className="font-display text-2xl font-semibold text-[#1D0B38] mb-8">Related Provisions</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recent.length > 0 && (
        <section className="py-12 border-t border-[#E3D9F0]">
          <h2 className="font-display text-2xl font-semibold text-[#1D0B38] mb-8">Recently Viewed</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
            {recent.map((p) =>
              p ? <ProductCard key={p.id} product={p} /> : null
            )}
          </div>
        </section>
      )}
    </div>
  );
}
