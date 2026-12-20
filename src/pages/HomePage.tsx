import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { motion } from 'framer-motion';
import { ArrowRight, DoorOpen, MessageSquare, Play, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { useStore } from '../context/StoreContext';
import { MEDIA, TESTIMONIALS } from '../data/catalog';
import { useT } from '../i18n/translations';
import { db } from '../lib/firebase';
import { formatINR } from '../lib/format';

export function HomePage() {
  const { language, products, categories, brands, settings, setConciergeOpen } = useStore();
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
      {/* 1. Luxury Hero Split: Refined Typography + Integrated Search + Bespoke Photography */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#F8F6FC] to-[#F8F6FC] border-b border-[#E3D9F0]/60">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 flex flex-col justify-center lg:pr-4"
            >
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#7138B8] mb-4">
                {t.heroKicker}
              </p>
              <h1 className="font-display text-[clamp(2.35rem,4.3vw,3.8rem)] font-semibold text-[#1D0B38] leading-[1.06] tracking-[-0.025em] mb-5">
                {t.heroTitle}
              </h1>
              <p className="text-base text-[#4F4560] leading-relaxed max-w-xl mb-7">
                {t.heroSubtitle}
              </p>

              {/* Modern Integrated Storefront Search */}
              <form
                onSubmit={handleHeroSearch}
                className="flex items-center gap-2 p-1.5 bg-white border border-[#D5C7E8] rounded-xl shadow-luxury mb-6 max-w-lg focus-within:border-[#7138B8] transition-colors"
              >
                <Search className="w-4 h-4 text-[#7138B8] ml-3 shrink-0" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder={language === 'ta' ? 'பழங்கள், மசாலா, பால் தேடுங்கள்...' : 'Search fresh produce, spices, dairy...'}
                  className="flex-1 min-w-0 py-2 text-sm text-[#1B1426] placeholder:text-[#6D637E] bg-transparent focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#32105F] text-white text-xs font-medium rounded-lg hover:bg-[#7138B8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {language === 'ta' ? 'தேடுக' : 'Search'}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-3 mb-9">
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#32105F] text-white text-sm font-medium rounded-lg hover:bg-[#7138B8] transition-colors shadow-[0_8px_22px_-10px_rgba(50,16,95,0.6)] whitespace-nowrap"
                >
                  {t.shopCollection}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setConciergeOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-[#D5C7E8] text-[#32105F] text-sm font-medium rounded-lg hover:border-[#7138B8] hover:bg-[#F4EFFB] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-[#7138B8]" />
                  {t.askConcierge}
                </button>
                <Link
                  to="/virtual-store"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#EEE7F8] border border-[#D5C7E8] text-[#32105F] text-sm font-medium rounded-lg hover:bg-[#E3D9F0] transition-colors whitespace-nowrap"
                >
                  <DoorOpen className="w-4 h-4 text-[#7138B8]" />
                  {language === 'ta' ? '3D மெய்நிகர் கடை' : '3D Virtual Store'}
                </Link>
                <Link
                  to="/virtual-store?mode=video"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[#4F4560] hover:text-[#32105F] text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 text-[#7138B8]" />
                  {language === 'ta' ? 'கடை காணொளி' : 'Store Video'}
                </Link>
              </div>

              <div className="pt-6 border-t border-[#E3D9F0] grid grid-cols-3 gap-4 max-w-lg">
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
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
              {language === 'ta' ? 'பிரிவுகள்' : 'Departments'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-1.5">
              {t.categoriesTitle}
            </h2>
            <p className="text-sm text-[#4F4560]">{t.categoriesSub}</p>
          </div>
          <Link
            to="/shop"
            className="text-sm font-medium text-[#32105F] hover:text-[#7138B8] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
          >
            {t.viewAll} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?cat=${cat.id}`}
              className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#1D0B38] border border-[#E3D9F0] shadow-luxury hover:shadow-luxury-hover transition-shadow block"
            >
              <ResilientImage
                src={cat.imageUrl}
                alt={cat.name}
                fallbackLabel={cat.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1D0B38]/90 via-[#1D0B38]/30 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                <h3 className="font-display text-lg font-semibold leading-snug flex items-center justify-between gap-2">
                  <span>{language === 'ta' ? cat.nameTa : cat.name}</span>
                  <ArrowRight className="w-4 h-4 text-[#D8C3F5] opacity-80 group-hover:translate-x-1 transition-transform" />
                </h3>
                <p className="text-xs text-[#EDE5FA] mt-1 line-clamp-1">
                  {language === 'ta' ? cat.descriptionTa : cat.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Best-Selling Products */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 border-t border-[#E3D9F0]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
              {language === 'ta' ? 'வாடிக்கையாளர் விருப்பம்' : 'Most Loved'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-1.5">
              {t.bestsellersTitle}
            </h2>
            <p className="text-sm text-[#4F4560]">{t.bestsellersSub}</p>
          </div>
          <Link
            to="/shop"
            className="text-sm font-medium text-[#32105F] hover:text-[#7138B8] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
          >
            {t.viewAll} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
          {bestsellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4. Full-Bleed Editorial Reserve Banner */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        <div className="relative rounded-3xl overflow-hidden bg-[#1D0B38] border border-[#32105F]/20 shadow-[0_24px_60px_-24px_rgba(29,11,56,0.4)] min-h-[360px] flex items-end">
          <img
            src={MEDIA.promoReserve}
            alt="Aasim Reserve seasonal saffron and wood-pressed oil collection"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1D0B38]/95 via-[#32105F]/75 to-transparent" />
          <div className="relative max-w-xl p-8 sm:p-12 text-white">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D8C3F5] mb-3">
              {language === 'ta' ? 'ஆசிம் ரிசர்வ் தொகுப்பு' : 'Aasim Reserve Collection'}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold leading-tight mb-4">
              {language === 'ta'
                ? 'விழாக்கால சமையலுக்கு சிறந்த நறுமணங்கள்.'
                : 'Single-origin spices & wood-pressed oils.'}
            </h2>
            <p className="text-sm text-[#EDE5FA] leading-relaxed mb-7">
              {language === 'ta'
                ? 'குறைந்த அளவு சேகரிக்கப்பட்ட காஷ்மீர் குங்குமப்பூ மற்றும் குளிர் அழுத்த ஆலிவ் எண்ணெய். குறியீடு FRESH15 பயன்படுத்தி 15% சேமிக்கவும்.'
                : 'Small-batch Pampore saffron, Idukki bold cardamom, and Madurai wood-pressed oils. Use code FRESH15 for 15% off baskets above ₹999.'}
            </p>
            <Link
              to="/shop?offer=1"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#32105F] text-sm font-semibold rounded-lg hover:bg-[#EEE7F8] transition-colors"
            >
              {t.offersTitle}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Special Offers Grid */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
              {language === 'ta' ? 'சலுகைகள்' : 'Seasonal Savings'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-1.5">
              {t.offersTitle}
            </h2>
            <p className="text-sm text-[#4F4560]">{t.offersSub}</p>
          </div>
          <Link
            to="/shop?offer=1"
            className="text-sm font-medium text-[#32105F] hover:text-[#7138B8] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
          >
            {t.viewAll} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
          {offers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 6. Why Choose Aasim (Pure White Contrast Band) */}
      <section className="bg-white border-y border-[#E3D9F0]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
            {language === 'ta' ? 'எங்கள் உறுதி' : 'The Aasim Standard'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-12">
            {t.whyTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {t.whyItems.map((item) => (
              <div key={item.num} className="pt-6 border-t border-[#D5C7E8]">
                <p className="font-mono text-xs font-semibold text-[#7138B8] mb-3">{item.num}.</p>
                <h3 className="font-display text-lg font-semibold text-[#1D0B38] mb-2.5">
                  {item.title}
                </h3>
                <p className="text-sm text-[#4F4560] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Featured Partner Brands & Royal Purple Membership Card */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
              {language === 'ta' ? 'பங்குதாரர்கள்' : 'Provenance'}
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#1D0B38] mb-6">
              {language === 'ta' ? 'தேர்ந்தெடுக்கப்பட்ட கூட்டாளர் பிராண்டுகள்' : 'Featured House Brands'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              {brands.map((brand) => (
                <Link
                  key={brand.id}
                  to={`/shop?brand=${encodeURIComponent(brand.name)}`}
                  className="py-3.5 border-b border-[#E3D9F0] hover:border-[#7138B8] transition-colors group"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-base font-semibold text-[#1B1426] group-hover:text-[#32105F]">
                      {brand.name}
                    </span>
                    <span className="text-[11px] font-medium text-[#7138B8]">{brand.origin}</span>
                  </div>
                  <p className="text-xs text-[#6D637E] mt-1">{brand.specialty}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-gradient-to-br from-[#32105F] to-[#1D0B38] text-white rounded-3xl p-8 sm:p-10 flex flex-col justify-between shadow-[0_20px_50px_-24px_rgba(29,11,56,0.45)] border border-[#7138B8]/25">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D8C3F5] mb-3">
                Aasim Membership
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold leading-tight mb-4">
                {t.membershipTitle}
              </h3>
              <p className="text-sm text-[#EDE5FA] leading-relaxed mb-8">{t.membershipBody}</p>
            </div>
            <Link
              to="/account"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white text-[#32105F] text-sm font-semibold rounded-lg hover:bg-[#EEE7F8] transition-colors"
            >
              {t.membershipCta}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. Testimonials & Subtle Lavender Newsletter */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14 border-t border-[#E3D9F0]">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7138B8] mb-2">
          {language === 'ta' ? 'கருத்துக்கள்' : 'Verified Households'}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1D0B38] mb-10">
          {t.testimonialsTitle}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          {TESTIMONIALS.map((item) => (
            <blockquote key={item.id} className="bg-white border border-[#E3D9F0] rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-luxury">
              <p className="text-sm text-[#1B1426] leading-relaxed mb-6">“{item.quote}”</p>
              <footer className="pt-4 border-t border-[#F4EFFB]">
                <p className="font-display text-sm font-semibold text-[#32105F]">{item.name}</p>
                <p className="text-xs text-[#6D637E]">
                  {item.location} · {item.orderNote}
                </p>
              </footer>
            </blockquote>
          ))}
        </div>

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
                className="flex-1 px-4 py-3 text-sm bg-white border border-[#D5C7E8] rounded-lg text-[#1B1426] placeholder:text-[#6D637E] focus:outline-none focus:border-[#7138B8]"
              />
              <button
                type="submit"
                disabled={subStatus === 'saving'}
                className="px-6 py-3 bg-[#32105F] text-white text-sm font-medium rounded-lg hover:bg-[#7138B8] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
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
