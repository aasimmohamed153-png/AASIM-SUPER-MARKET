import { Mic, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';

export function ShopPage() {
  const { language, products, categories, brands } = useStore();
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      if (aiMatchedIds !== null) {
        if (!aiMatchedIds.includes(p.id)) return false;
      } else if (q) {
        const hay = `${p.name} ${p.nameTa} ${p.brand} ${p.description} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (selectedCat !== 'all' && p.categoryId !== selectedCat) return false;
      if (selectedBrand !== 'all' && p.brand !== selectedBrand) return false;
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
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#063729] mb-2">
          {language === 'ta' ? 'அனைத்து மளிகை பொருட்கள்' : 'The Provisions Catalog'}
        </h1>
        <p className="text-sm text-[#4B524F]">
          {filtered.length} items · Free delivery above ₹499
        </p>
      </div>

      {/* Search & AI Bar */}
      <div className="bg-white border border-[#E4DFD2] rounded-xl p-4 mb-6 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7E8581] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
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
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7E8581] hover:text-[#161918] cursor-pointer"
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                listening
                  ? 'bg-[#C6A25E] border-[#C6A25E] text-[#06241B]'
                  : 'border-[#D8D1C2] text-[#063729] hover:bg-[#F2EEE4]'
              }`}
            >
              <Mic className="w-4 h-4" />
              <span className="hidden sm:inline">{listening ? 'Listening...' : 'Voice'}</span>
            </button>
            <button
              type="button"
              onClick={handleAiSearch}
              disabled={aiLoading || !query.trim()}
              className="px-4 py-2.5 text-xs font-medium bg-[#063729] text-[#FAF8F3] rounded-lg hover:bg-[#0B4F3B] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              {aiLoading ? 'Searching...' : t.aiSearchBtn}
            </button>
          </div>
        </div>

        {aiNote && (
          <div className="flex items-center justify-between gap-2 text-xs text-[#063729] bg-[#F2EEE4] px-3.5 py-2 rounded-lg">
            <span>{aiNote}</span>
            <button
              type="button"
              onClick={() => {
                setAiMatchedIds(null);
                setAiNote('');
              }}
              className="underline shrink-0 cursor-pointer"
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
          className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCat === 'all'
              ? 'bg-[#063729] text-[#FAF8F3]'
              : 'bg-white border border-[#E4DFD2] text-[#4B524F] hover:text-[#063729]'
          }`}
        >
          {t.allCategories}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => handleCategoryChange(cat.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCat === cat.id
                ? 'bg-[#063729] text-[#FAF8F3]'
                : 'bg-white border border-[#E4DFD2] text-[#4B524F] hover:text-[#063729]'
            }`}
          >
            {language === 'ta' ? cat.nameTa : cat.name}
          </button>
        ))}
      </div>

      {/* Secondary Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-[#E4DFD2]">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#4B524F] font-medium">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filters:
          </span>
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            aria-label="Filter by brand"
            className="px-3 py-1.5 bg-white border border-[#D8D1C2] rounded-lg text-xs focus:outline-none focus:border-[#063729]"
          >
            <option value="all">{t.allBrands}</option>
            {brands.map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 bg-white border border-[#D8D1C2] rounded-lg px-3 py-1.5">
            <span className="text-[#4B524F]">Max ₹{maxPrice}</span>
            <input
              type="range"
              min={100}
              max={1500}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-24 accent-[#063729]"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#161918]">
            <input
              type="checkbox"
              checked={onlyOffers}
              onChange={(e) => setOnlyOffers(e.target.checked)}
              className="accent-[#063729]"
            />
            Special Offers
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#161918]">
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(e) => setOnlyInStock(e.target.checked)}
              className="accent-[#063729]"
            />
            In Stock Only
          </label>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="px-3 py-1.5 bg-white border border-[#D8D1C2] rounded-lg text-xs focus:outline-none focus:border-[#063729]"
          >
            <option value="featured">{t.sortFeatured}</option>
            <option value="price_asc">{t.sortPriceLow}</option>
            <option value="price_desc">{t.sortPriceHigh}</option>
            <option value="rating">{t.sortRating}</option>
          </select>
          <button
            type="button"
            onClick={clearAll}
            className="text-xs text-[#666E6A] hover:text-[#063729] underline cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4DFD2] rounded-xl p-12 text-center">
          <p className="font-display text-lg font-semibold text-[#063729] mb-2">
            No matching provisions found
          </p>
          <p className="text-sm text-[#4B524F] mb-5">
            Try widening your price range, switching categories, or using AI Search for dish ideas.
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="px-5 py-2.5 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B] cursor-pointer"
          >
            Show All Products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
