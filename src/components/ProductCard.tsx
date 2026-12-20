import { Heart, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { formatINR } from '../lib/format';
import { Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

export function ProductCard({ product }: { product: Product }) {
  const { language, addToCart, wishlistIds, toggleWishlist } = useStore();
  const t = useT(language);
  const saved = wishlistIds.includes(product.id);
  const displayName = language === 'ta' ? product.nameTa : product.name;
  const hasSavings = product.mrp > product.price;
  const pctOff = hasSavings ? Math.round(((product.mrp - product.price) / product.mrp) * 100) : 0;

  return (
    <article className="group flex flex-col bg-white border border-[#E4DFD2] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-12px_rgba(6,55,41,0.16)]">
      <div className="relative aspect-[4/3] bg-[#F2EEE4] overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <ResilientImage
            src={product.imageUrl}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 border border-[#E4DFD2] flex items-center justify-center text-[#063729] hover:border-[#063729] transition-colors cursor-pointer"
        >
          <Heart
            className="w-4 h-4"
            fill={saved ? '#063729' : 'none'}
            strokeWidth={1.75}
          />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#666E6A] mb-1.5 truncate">
          <span className="truncate">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums shrink-0">{product.unit}</span>
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="font-display text-[15px] font-semibold text-[#161918] leading-snug mb-1 group-hover:text-[#063729] transition-colors line-clamp-2 min-h-[2.6em]"
        >
          {displayName}
        </Link>

        <div className="text-[11px] text-[#666E6A] mb-3 flex items-center gap-1.5">
          <span>{product.stock === 0 ? t.outOfStock : product.stock <= 10 ? t.lowStock : `${product.rating.toFixed(1)} ★`}</span>
          {hasSavings && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#9E7E3E] font-medium tabular-nums">{pctOff}% off</span>
            </>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2 border-t border-[#F0ECE2]">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-semibold text-[#063729] tabular-nums">
              {formatINR(product.price)}
            </span>
            {hasSavings && (
              <span className="text-xs text-[#7E8581] line-through tabular-nums">
                {formatINR(product.mrp)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={product.stock === 0}
            onClick={() => addToCart(product)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              product.stock === 0
                ? 'bg-[#EAE6DC] text-[#7A817E] cursor-not-allowed'
                : 'bg-[#063729] text-[#FAF8F3] hover:bg-[#0B4F3B]'
            }`}
          >
            {product.stock > 0 && <Plus className="w-3.5 h-3.5" />}
            {product.stock === 0 ? t.outOfStock : t.addToBag}
          </button>
        </div>
      </div>
    </article>
  );
}
