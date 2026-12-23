import { Mic, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';

export function ShopPage() {
  const { language, publishedProducts: products, categories, brands } = useStore();
  const t = useT(language);
  const [params, setParams] = useSearchParams();

  const [query, setQuery] = useState(params.get('q') || '');
  const [selectedCat, setSelectedCat] = useState(params.get('cat') || 'all');
  const [selectedBrand, setSelectedBrand] = useState(params.get('brand') || 'all');
  const [onlyOffers, setOnlyOffers] = useState(params.get('offer') === '1');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState(1500);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating'>('featured');

  const [aiMatchedIds, setAiMatchedIds] = useState<string[] | null>(null);
  const [aiNote, setAiNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [listening, setListening] = useState(false);

  useEffect(() => {
    setQuery(params.get('q') || '');
    setSelectedCat(params.get('cat') || 'all');
    setSelectedBrand(params.get('brand') || 'all');
    setOnlyOffers(params.get('offer') === '1');
  }, [params]);

  const handleCategoryChange = (catId: string) => {
    setSelectedCat(catId);
    setAiMatchedIds(null);
    setAiNote('');
    const next = new URLSearchParams(params);
    if (catId === 'all') next.delete('cat');
    else next.set('cat', catId);
    setParams(next);
  };

  const handleAiSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          language,
          catalog: products.map((p) => ({
            id: p.id,
            name: p.name,
            nameTa: p.nameTa,
            categoryId: p.categoryId,
            brand: p.brand,
            price: p.price,
            unit: p.unit,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI search unavailable.');
      } else {
        setAiMatchedIds(Array.isArray(data.matchedProductIds) ? data.matchedProductIds : []);
        setAiNote(data.note || '');
      }
    } catch {
      setAiError('Unable to connect to AI search right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleVoiceSearch = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setAiError('Voice search is not supported in this browser.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const text = event.results?.[0]?.[0]?.transcript || '';
      setQuery(text);
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const brandOptions = useMemo(() => {
    const map = new Map<string, string>();
    brands.forEach((b) => {
      const name = b.name.trim();
      if (name) map.set(name.toLowerCase(), name);
    });
    products.forEach((p) => {
      const name = p.brand.trim();
      if (name) map.set(name.toLowerCase(), name);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [brands, products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    let list = products.filter((p) => {
      if (aiMatchedIds !== null) {
        if (!aiMatchedIds.includes(p.id)) return false;
      } else if (tokens.length > 0) {
        const hay = `${p.name} ${p.nameTa} ${p.brand} ${p.description} ${p.categoryId} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!tokens.every((tok) => hay.includes(tok))) return false;
      }
      if (selectedCat !== 'all' && p.categoryId !== selectedCat) return false;
      if (selectedBrand !== 'all' && p.brand.toLowerCase() !== selectedBrand.toLowerCase()) return false;
      if (onlyOffers && !p.specialOffer) return false;
      if (onlyInStock && p.stock <= 0) return false;
      if (p.price > maxPrice) return false;
      return true;
    });

    if (sortBy === 'price_asc') list = [...list].sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') list = [...list].sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating') list = [...list].sort((a, b) => b.rating - a.rating);
    else list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));

    return list;
  }, [products, query, aiMatchedIds, selectedCat, selectedBrand, onlyOffers, onlyInStock, maxPrice, sortBy]);

  const clearAll = () => {
    setQuery('');
    setSelectedCat('all');
    setSelectedBrand('all');
    setOnlyOffers(false);
    setOnlyInStock(false);
    setMaxPrice(1500);
    setAiMatchedIds(null);
    setAiNote('');
    setAiError('');
    setParams({});
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
          {language === 'ta' ? 'மளிகை பட்டியல்' : 'Storefront'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1D0B38] mb-2">
          {language === 'ta' ? 'அனைத்து மளிகை பொருட்கள்' : 'The Provisions Catalog'}
        </h1>
        <p className="text-sm text-[#4F4560]">
          {filtered.length} items · Free delivery above ₹499
        </p>
      </div>

      {/* Search & AI Bar */}
      <div className="bg-white border border-[#E3D9F0] rounded-2xl p-4 mb-6 space-y-3 shadow-luxury">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7138B8] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (aiMatchedIds !== null) {
                  setAiMatchedIds(null);
                  setAiNote('');
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim().split(' ').length >= 3) {
                  handleAiSearch();
                }
              }}
              placeholder={t.searchPlaceholder}
              className="w-full pl-11 pr-10 py-2.5 text-sm bg-[#F8F6FC] border border-[#D5C7E8] rounded-xl text-[#1B1426] placeholder:text-[#6D637E] focus:outline-none focus:border-[#7138B8] focus:ring-2 focus:ring-[#7138B8]/15 focus:bg-white transition-all"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setAiMatchedIds(null);
                  setAiNote('');
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6D637E] hover:text-[#1B1426] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleVoiceSearch}
              aria-label={t.voiceSearch}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-xl border transition-all active:scale-[0.97] cursor-pointer ${
                listening
                  ? 'bg-[#7138B8] border-[#7138B8] text-white'
                  : 'border-[#D5C7E8] text-[#32105F] hover:bg-[#EEE7F8]'
              }`}
            >
              <Mic className="w-4 h-4" />
              <span className="hidden sm:inline">{listening ? 'Listening...' : 'Voice'}</span>
            </button>
            <button
              type="button"
              onClick={handleAiSearch}
              disabled={aiLoading || !query.trim()}
              className="px-4 py-2.5 text-xs font-medium bg-[#32105F] text-white rounded-xl hover:bg-[#7138B8] transition-all active:scale-[0.97] disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              {aiLoading ? 'Searching...' : t.aiSearchBtn}
            </button>
          </div>
        </div>

        {aiNote && (
          <div className="flex items-center justify-between gap-2 text-xs text-[#32105F] bg-[#EEE7F8] px-3.5 py-2 rounded-lg">
            <span>{aiNote}</span>
            <button
              type="button"
              onClick={() => {
                setAiMatchedIds(null);
                setAiNote('');
              }}
              className="underline font-medium shrink-0 cursor-pointer"
            >
              Reset AI
            </button>
          </div>
        )}
        {aiError && <p className="text-xs text-[#B91C1C]">{aiError}</p>}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6">
        <button
          type="button"
          onClick={() => handleCategoryChange('all')}
          className={`px-4 py-2 text-xs font-medium rounded-full transition-all active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCat === 'all'
              ? 'bg-[#32105F] text-white shadow-sm'
              : 'bg-white border border-[#E3D9F0] text-[#4F4560] hover:border-[#7138B8]/50 hover:text-[#32105F]'
          }`}
        >
          {t.allCategories}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => handleCategoryChange(cat.id)}
            className={`px-4 py-2 text-xs font-medium rounded-full transition-all active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCat === cat.id
                ? 'bg-[#32105F] text-white shadow-sm'
                : 'bg-white border border-[#E3D9F0] text-[#4F4560] hover:border-[#7138B8]/50 hover:text-[#32105F]'
            }`}
          >
            {language === 'ta' ? cat.nameTa : cat.name}
          </button>
        ))}
      </div>

      {/* Secondary Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-[#E3D9F0]">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#4F4560] font-medium">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#7138B8]" /> Filters:
          </span>
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            aria-label="Filter by brand"
            className="px-3 py-1.5 bg-white border border-[#D5C7E8] rounded-lg text-xs text-[#1B1426] focus:outline-none focus:border-[#7138B8]"
          >
            <option value="all">{t.allBrands}</option>
            {brandOptions.map((brandName) => (
              <option key={brandName} value={brandName}>
                {brandName}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 bg-white border border-[#D5C7E8] rounded-lg px-3 py-1.5">
            <span className="text-[#4F4560] tabular-nums">Max ₹{maxPrice}</span>
            <input
              type="range"
              min={100}
              max={1500}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-24 accent-[#7138B8]"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#1B1426]">
            <input
              type="checkbox"
              checked={onlyOffers}
              onChange={(e) => setOnlyOffers(e.target.checked)}
              className="accent-[#32105F]"
            />
            Special Offers
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#1B1426]">
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(e) => setOnlyInStock(e.target.checked)}
              className="accent-[#32105F]"
            />
            In Stock Only
          </label>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="px-3 py-1.5 bg-white border border-[#D5C7E8] rounded-lg text-xs text-[#1B1426] focus:outline-none focus:border-[#7138B8]"
          >
            <option value="featured">{t.sortFeatured}</option>
            <option value="price_asc">{t.sortPriceLow}</option>
            <option value="price_desc">{t.sortPriceHigh}</option>
            <option value="rating">{t.sortRating}</option>
          </select>
          <button
            type="button"
            onClick={clearAll}
            className="text-xs text-[#6D637E] hover:text-[#32105F] underline cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E3D9F0] rounded-2xl p-12 text-center shadow-luxury">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#EEE7F8] flex items-center justify-center">
            <Search className="w-6 h-6 text-[#7138B8]" strokeWidth={1.6} />
          </div>
          <p className="font-display text-lg font-semibold text-[#1D0B38] mb-2">
            No matching provisions found
          </p>
          <p className="text-sm text-[#4F4560] mb-5 max-w-md mx-auto">
            Try widening your price range, switching categories, or using AI Search for dish ideas.
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="px-5 py-2.5 bg-[#32105F] text-white text-sm font-medium rounded-xl hover:bg-[#7138B8] transition-all active:scale-[0.97] cursor-pointer"
          >
            Show All Products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
