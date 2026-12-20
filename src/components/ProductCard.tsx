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
    <article className="group min-w-0 flex flex-col bg-white border border-[#E3D9F0] rounded-2xl overflow-hidden shadow-luxury transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D5C7E8] hover:shadow-luxury-hover">
      <div className="relative aspect-[4/3] w-full bg-[#EEE7F8] overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <ResilientImage
            src={product.imageUrl}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </Link>
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute top-2 right-2 sm:top-3 sm:right-3 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-white/95 backdrop-blur-sm border border-[#E3D9F0] flex items-center justify-center text-[#32105F] hover:border-[#7138B8] hover:text-[#7138B8] transition-colors shadow-sm cursor-pointer"
        >
          <Heart
            className="w-3.5 h-3.5 sm:w-4 sm:h-4"
            fill={saved ? '#7138B8' : 'none'}
            stroke={saved ? '#7138B8' : 'currentColor'}
            strokeWidth={1.75}
          />
        </button>
      </div>

      <div className="flex flex-col flex-1 min-w-0 p-2.5 sm:p-4 md:p-3.5 lg:p-5">
        <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-medium text-[#6D637E] mb-1 sm:mb-1.5 min-w-0 truncate">
          <span className="truncate">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums shrink-0">{product.unit}</span>
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="font-display text-[13px] sm:text-[15px] font-semibold text-[#1B1426] leading-snug mb-1 sm:mb-1.5 group-hover:text-[#32105F] transition-colors line-clamp-2 min-h-[2.6em]"
        >
          {displayName}
        </Link>

        <div className="text-[10px] sm:text-[11px] text-[#6D637E] mb-2 sm:mb-3.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>{product.stock === 0 ? t.outOfStock : product.stock <= 10 ? t.lowStock : `${product.rating.toFixed(1)} ★`}</span>
          {hasSavings && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#7138B8] font-semibold tabular-nums">{pctOff}% off</span>
            </>
          )}
        </div>

        <div className="mt-auto flex flex-col items-stretch sm:flex-row sm:items-center sm:justify-between md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between gap-2 pt-2.5 sm:pt-3 border-t border-[#F4EFFB]">
          <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 min-w-0">
            <span className="text-sm sm:text-base font-semibold text-[#32105F] tabular-nums">
              {formatINR(product.price)}
            </span>
            {hasSavings && (
              <span className="text-[11px] sm:text-xs text-[#6D637E] line-through tabular-nums">
                {formatINR(product.mrp)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={product.stock === 0}
            onClick={() => addToCart(product)}
            className={`inline-flex items-center justify-center gap-1 w-full sm:w-auto md:w-full lg:w-auto px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              product.stock === 0
                ? 'bg-[#EEE7F8] text-[#6D637E] cursor-not-allowed'
                : 'bg-[#32105F] text-white hover:bg-[#7138B8]'
            }`}
          >
            {product.stock > 0 && <Plus className="w-3.5 h-3.5 shrink-0" />}
            {product.stock === 0 ? t.outOfStock : t.addToBag}
          </button>
        </div>
      </div>
    </article>
  );
}
