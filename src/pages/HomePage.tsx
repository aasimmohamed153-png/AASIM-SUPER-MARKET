import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { motion } from 'framer-motion';
import { ArrowRight, DoorOpen, MessageSquare, Play, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { useStore } from '../context/StoreContext';
import { MEDIA } from '../data/catalog';
import { useT } from '../i18n/translations';
import { db } from '../lib/firebase';
import { formatINR } from '../lib/format';

export function HomePage() {
  const { language, publishedProducts: products, categories, settings, setConciergeOpen } = useStore();
  const t = useT(language);
  const navigate = useNavigate();

  const [heroSearch, setHeroSearch] = useState('');
  const [email, setEmail] = useState('');
  const [subStatus, setSubStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [subError, setSubError] = useState('');

  const bestsellers = products.filter((p) => p.bestseller).slice(0, 8);
  const offers = products.filter((p) => p.specialOffer).slice(0, 4);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleaned)) {
      setSubError('Please enter a valid email address.');
      return;
    }
    setSubError('');
    setSubStatus('saving');
    try {
      const subId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await setDoc(doc(db, 'newsletter', subId), {
        email: cleaned,
        language,
        createdAt: serverTimestamp(),
      });
      setSubStatus('done');
      setEmail('');
    } catch {
      setSubStatus('error');
      setSubError('Could not save your subscription right now. Please try again.');
    }
  };

  return (
    <div className="bg-[#F8F6FC]">
      {/* 1. Luxury Hero Split: Monumental ASM Wordmark + Integrated Search + Bespoke Photography */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#F8F6FC] to-[#F8F6FC] border-b border-[#E3D9F0]/60">
        <div className="pointer-events-none absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-[#EEE7F8]/70 blur-3xl" aria-hidden="true" />
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 flex flex-col items-center text-center justify-center min-w-0"
            >
              <div className="w-full flex items-center justify-center mb-7 sm:mb-8">
                <h1 className="font-display font-extrabold text-[#32105F] whitespace-nowrap leading-[0.88] tracking-[-0.03em] text-[clamp(4.75rem,18vw,9.25rem)] lg:text-[clamp(6.75rem,10.5vw,10.25rem)] drop-shadow-[0_12px_28px_rgba(50,16,95,0.14)]">
                  ASM
                </h1>
              </div>

              {/* Modern Integrated Storefront Search */}
              <form
                onSubmit={handleHeroSearch}
                className="flex items-center gap-2 p-1.5 pl-4 bg-white border border-[#D5C7E8] rounded-full shadow-luxury mb-6 w-full max-w-lg focus-within:border-[#7138B8] focus-within:shadow-[0_10px_28px_-12px_rgba(113,56,184,0.3)] transition-all"
              >
                <Search className="w-4 h-4 text-[#7138B8] shrink-0" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder={language === 'ta' ? 'பழங்கள், மசாலா, பால் தேடுங்கள்...' : 'Search fresh produce, spices, dairy...'}
                  className="flex-1 min-w-0 py-2 text-sm text-[#1B1426] placeholder:text-[#6D637E] bg-transparent focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#32105F] text-white text-xs font-semibold rounded-full hover:bg-[#7138B8] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {language === 'ta' ? 'தேடுக' : 'Search'}
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-center gap-3 mb-5">
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#32105F] text-white text-sm font-semibold rounded-xl hover:bg-[#7138B8] active:scale-[0.98] transition-all shadow-[0_10px_24px_-10px_rgba(50,16,95,0.58)] whitespace-nowrap"
                >
                  {t.shopCollection}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setConciergeOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-[#D5C7E8] text-[#32105F] text-sm font-medium rounded-xl hover:border-[#7138B8] hover:bg-[#F4EFFB] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-[#7138B8]" />
                  {t.askConcierge}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 mb-8 text-xs font-medium text-[#4F4560]">
                <Link
                  to="/virtual-store"
                  className="inline-flex items-center gap-1.5 text-[#32105F] hover:text-[#7138B8] transition-colors whitespace-nowrap"
                >
                  <DoorOpen className="w-3.5 h-3.5 text-[#7138B8]" />
                  {language === 'ta' ? '3D மெய்நிகர் கடை' : '3D Virtual Store'}
                </Link>
                <Link
                  to="/virtual-store?mode=video"
                  className="inline-flex items-center gap-1.5 hover:text-[#32105F] transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 text-[#7138B8]" />
                  {language === 'ta' ? 'கடை காணொளி' : 'Watch Store Video'}
                </Link>
              </div>

              <div className="pt-6 border-t border-[#E3D9F0] grid grid-cols-3 gap-4 w-full max-w-lg">
                <div>
                  <p className="font-display text-xl font-semibold text-[#1D0B38] tabular-nums">
                    {formatINR(settings.freeDeliveryThreshold)}
                  </p>
                  <p className="text-xs text-[#6D637E]">Free delivery threshold</p>
                </div>
                <div>
                  <p className="font-display text-xl font-semibold text-[#1D0B38] tabular-nums">
                    {products.length}+
                  </p>
                  <p className="text-xs text-[#6D637E]">Curated provisions</p>
                </div>
                <div>
                  <p className="font-display text-xl font-semibold text-[#1D0B38]">EN / தமிழ்</p>
                  <p className="text-xs text-[#6D637E]">Bilingual shopping</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.05 }}
              className="lg:col-span-6"
            >
              <div className="relative aspect-[4/3] lg:aspect-[5/4] rounded-3xl overflow-hidden border border-[#E3D9F0] bg-[#1D0B38] shadow-[0_24px_60px_-24px_rgba(29,11,56,0.35)]">
                <ResilientImage
                  src={MEDIA.heroPurple}
                  alt="AASIM SUPER MARKET luxury fresh groceries on marble with royal purple silk"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1D0B38]/95 via-[#1D0B38]/65 to-transparent p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D8C3F5] mb-1">
                      {language === 'ta' ? 'கடையநல்லூர் கடை' : 'Kadayanallur Flagship'}
                    </p>
                    <p className="font-display text-lg font-semibold text-white leading-snug">
                      {language === 'ta'
                        ? 'எங்கள் 3D கடை & உண்மையான காணொளியை பாருங்கள்'
                        : 'Explore our new Virtual Store & real video tour'}
                    </p>
                  </div>
                  <Link
                    to="/virtual-store"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-white text-[#32105F] text-xs font-semibold hover:bg-[#EEE7F8] transition-colors whitespace-nowrap shrink-0"
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span>{language === 'ta' ? 'உள்ளே செல்ல' : 'Enter Store'}</span>
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-1.5">
              {language === 'ta' ? 'பிரிவுகள்' : 'Departments'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-1">
              {t.categoriesTitle}
            </h2>
            <p className="text-sm text-[#4F4560]">{t.categoriesSub}</p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E3D9F0] text-xs font-semibold text-[#32105F] hover:border-[#7138B8] hover:bg-[#F4EFFB] transition-all whitespace-nowrap self-start sm:self-auto"
          >
            {t.viewAll} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4 lg:gap-5">
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <Link
                key={cat.id}
                to={`/shop?cat=${encodeURIComponent(cat.id)}`}
                className="group min-w-0 flex flex-col h-full bg-white border border-[#E3D9F0] rounded-2xl overflow-hidden shadow-luxury transition-all duration-200 hover:-translate-y-1 hover:border-[#CBBCE6] hover:shadow-luxury-hover"
              >
                <div className="p-1.5 sm:p-2.5 pb-0">
                  <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#F8F6FC]">
                    <ResilientImage
                      src={cat.imageUrl}
                      alt={language === 'ta' ? cat.nameTa : cat.name}
                      fallbackLabel={cat.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center px-1.5 py-2.5 sm:px-3 sm:py-3.5 text-center gap-0.5">
                  <h3 className="font-display text-[11px] sm:text-[13px] lg:text-sm font-semibold text-[#1D0B38] leading-snug group-hover:text-[#7138B8] transition-colors line-clamp-2">
                    {language === 'ta' ? cat.nameTa : cat.name}
                  </h3>
                  {count > 0 && (
                    <span className="text-[10px] sm:text-[11px] font-medium text-[#6D637E] tabular-nums">
                      {count} {language === 'ta' ? 'பொருட்கள்' : count === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Best-Selling Products */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16 border-t border-[#E3D9F0]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-1.5">
              {language === 'ta' ? 'வாடிக்கையாளர் விருப்பம்' : 'Most Loved'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-1">
              {t.bestsellersTitle}
            </h2>
            <p className="text-sm text-[#4F4560]">{t.bestsellersSub}</p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E3D9F0] text-xs font-semibold text-[#32105F] hover:border-[#7138B8] hover:bg-[#F4EFFB] transition-all whitespace-nowrap self-start sm:self-auto"
          >
            {t.viewAll} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
          {bestsellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4. Dual Bento Editorial Promotional Showcase */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          <div className="lg:col-span-7 relative rounded-3xl overflow-hidden bg-[#1D0B38] border border-[#32105F]/20 shadow-[0_24px_60px_-24px_rgba(29,11,56,0.38)] min-h-[320px] flex items-end group">
            <img
              src={MEDIA.promoReserve}
              alt="Aasim Reserve seasonal saffron and wood-pressed oil collection"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1D0B38]/95 via-[#32105F]/75 to-transparent" />
            <div className="relative max-w-lg p-7 sm:p-10 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D8C3F5] mb-2.5">
                {language === 'ta' ? 'ஆசிம் ரிசர்வ் தொகுப்பு' : 'Aasim Reserve Collection'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight mb-3">
                {language === 'ta'
                  ? 'விழாக்கால சமையலுக்கு சிறந்த நறுமணங்கள்.'
                  : 'Single-origin spices & wood-pressed oils.'}
              </h2>
              <p className="text-sm text-[#EDE5FA] leading-relaxed mb-6">
                {language === 'ta'
                  ? 'குறியீடு FRESH15 பயன்படுத்தி ₹999க்கு மேல் ஆர்டர்களில் 15% சேமிக்கவும்.'
                  : 'Small-batch Pampore saffron, Idukki cardamom, and Madurai wood-pressed oils. Code FRESH15 saves 15% above ₹999.'}
              </p>
              <Link
                to="/shop?offer=1"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#32105F] text-sm font-semibold rounded-xl hover:bg-[#EEE7F8] active:scale-[0.98] transition-all"
              >
                {t.offersTitle}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <Link
            to="/shop?cat=fresh-produce"
            className="lg:col-span-5 relative rounded-3xl overflow-hidden bg-[#1D0B38] border border-[#E3D9F0] shadow-[0_20px_50px_-24px_rgba(29,11,56,0.3)] min-h-[260px] flex items-end group"
          >
            <ResilientImage
              src={MEDIA.produce}
              alt={language === 'ta' ? 'புதிய காய்கறி & பழங்கள்' : 'Fresh daily produce'}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1D0B38]/92 via-[#1D0B38]/40 to-transparent" />
            <div className="relative p-7 sm:p-9 text-white w-full">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D8C3F5] mb-2">
                {language === 'ta' ? 'தினசரி அறுவடை' : 'Daily Market'}
              </p>
              <h3 className="font-display text-2xl font-semibold leading-tight mb-2">
                {language === 'ta' ? 'புதிய காய்கறி & பழங்கள்' : 'Fresh Produce & Greens'}
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EDE5FA] group-hover:text-white transition-colors">
                {language === 'ta' ? 'இப்போது பார்க்க' : 'Explore department'}
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        </div>
      </section>

      {/* 5. Special Offers Grid */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-1.5">
              {language === 'ta' ? 'சலுகைகள்' : 'Seasonal Savings'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-1">
              {t.offersTitle}
            </h2>
            <p className="text-sm text-[#4F4560]">{t.offersSub}</p>
          </div>
          <Link
            to="/shop?offer=1"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E3D9F0] text-xs font-semibold text-[#32105F] hover:border-[#7138B8] hover:bg-[#F4EFFB] transition-all whitespace-nowrap self-start sm:self-auto"
          >
            {t.viewAll} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
          {offers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 6. Newsletter */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 pb-8">
        <div className="bg-[#EEE7F8] border border-[#E3D9F0] rounded-3xl p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-lg">
            <h2 className="font-display text-2xl font-semibold text-[#1D0B38] mb-2">
              {t.newsletterTitle}
            </h2>
            <p className="text-sm text-[#4F4560]">{t.newsletterBody}</p>
          </div>

          <form onSubmit={handleSubscribe} className="w-full max-w-md space-y-2">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.newsletterPlaceholder}
                className="flex-1 px-4 py-3 text-sm bg-white border border-[#D5C7E8] rounded-xl text-[#1B1426] placeholder:text-[#6D637E] focus:outline-none focus:border-[#7138B8] focus:ring-2 focus:ring-[#7138B8]/15 transition-all"
              />
              <button
                type="submit"
                disabled={subStatus === 'saving'}
                className="px-6 py-3 bg-[#32105F] text-white text-sm font-semibold rounded-xl hover:bg-[#7138B8] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {subStatus === 'saving' ? 'Saving...' : t.newsletterBtn}
              </button>
            </div>
            {subStatus === 'done' && (
              <p className="text-xs font-medium text-[#32105F]">{t.newsletterDone}</p>
            )}
            {subError && <p className="text-xs text-[#B91C1C]">{subError}</p>}
          </form>
        </div>
      </section>
    </div>
  );
}
