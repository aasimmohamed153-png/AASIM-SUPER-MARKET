import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { motion } from 'framer-motion';
import { ArrowRight, DoorOpen, MessageSquare, Play } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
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

  const [email, setEmail] = useState('');
  const [subStatus, setSubStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [subError, setSubError] = useState('');

  const bestsellers = products.filter((p) => p.bestseller).slice(0, 8);
  const offers = products.filter((p) => p.specialOffer).slice(0, 4);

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
    <div className="bg-[#FAF8F3]">
      {/* 1. Hero Split: Editorial Copy Left + Curated Visual Right */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8 pb-16 lg:pt-12 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 flex flex-col justify-center py-4 lg:pr-6"
          >
            <p className="text-xs font-medium tracking-wide text-[#9E7E3E] mb-4">
              {t.heroKicker}
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4.1vw,3.6rem)] font-semibold text-[#063729] leading-[1.08] tracking-tight mb-5">
              {t.heroTitle}
            </h1>
            <p className="text-base text-[#4B524F] leading-relaxed max-w-xl mb-8">
              {t.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-10">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#063729] text-[#FAF8F3] text-sm font-medium rounded-lg hover:bg-[#0B4F3B] transition-colors whitespace-nowrap"
              >
                {t.shopCollection}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => setConciergeOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-[#D8D1C2] text-[#063729] text-sm font-medium rounded-lg hover:border-[#063729] transition-colors whitespace-nowrap cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[#9E7E3E]" />
                {t.askConcierge}
              </button>
              <Link
                to="/virtual-store"
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#F2EEE4] border border-[#C6A25E] text-[#063729] text-sm font-medium rounded-lg hover:bg-[#EAE3D2] transition-colors whitespace-nowrap"
              >
                <DoorOpen className="w-4 h-4 text-[#063729]" />
                {language === 'ta' ? '3D மெய்நிகர் கடை' : '3D Virtual Store'}
              </Link>
              <Link
                to="/virtual-store?mode=video"
                className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-[#D8D1C2] text-[#063729] text-sm font-medium rounded-lg hover:border-[#C6A25E] transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 text-[#9E7E3E]" />
                {language === 'ta' ? 'கடை காணொளி' : 'Store Video'}
              </Link>
            </div>

            <div className="pt-6 border-t border-[#E4DFD2] grid grid-cols-3 gap-4 max-w-lg">
              <div>
                <p className="font-display text-xl font-semibold text-[#063729] tabular-nums">
                  {formatINR(settings.freeDeliveryThreshold)}
                </p>
                <p className="text-xs text-[#666E6A]">Free delivery threshold</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold text-[#063729] tabular-nums">
                  {products.length}+
                </p>
                <p className="text-xs text-[#666E6A]">Curated provisions</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold text-[#063729]">EN / தமிழ்</p>
                <p className="text-xs text-[#666E6A]">Bilingual shopping</p>
              </div>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[340px] sm:min-h-[420px] rounded-2xl overflow-hidden border border-[#E4DFD2] bg-[#063729] shadow-lg">
              <ResilientImage
                src={MEDIA.hero}
                alt="AASIM SUPER MARKET curated fresh groceries"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#063729]/95 via-[#063729]/70 to-transparent p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C6A25E]">
                    {language === 'ta' ? 'கடையநல்லூர் கடை' : 'Kadayanallur Flagship'}
                  </p>
                  <p className="font-display text-lg font-semibold text-[#FAF8F3] leading-snug">
                    {language === 'ta'
                      ? 'எங்கள் 3D கடை & உண்மையான காணொளியை பாருங்கள்'
                      : 'Explore our new Virtual Store & real video tour'}
                  </p>
                </div>
                <Link
                  to="/virtual-store"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A25E] text-[#063729] text-xs font-semibold hover:bg-[#D5B474] whitespace-nowrap shrink-0"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>{language === 'ta' ? 'உள்ளே செல்ல' : 'Enter Store'}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14 border-t border-[#E4DFD2]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#063729] mb-2">
              {t.categoriesTitle}
            </h2>
            <p className="text-sm text-[#4B524F]">{t.categoriesSub}</p>
          </div>
          <Link
            to="/shop"
            className="text-sm font-medium text-[#063729] hover:text-[#9E7E3E] inline-flex items-center gap-1 whitespace-nowrap"
          >
            {t.viewAll} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?cat=${cat.id}`}
              className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#063729] block"
            >
              <ResilientImage
                src={cat.imageUrl}
                alt={cat.name}
                fallbackLabel={cat.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06241B]/85 via-[#06241B]/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 text-[#FAF8F3]">
                <h3 className="font-display text-lg font-semibold leading-snug">
                  {language === 'ta' ? cat.nameTa : cat.name}
                </h3>
                <p className="text-xs text-[#E8DFC8] mt-1 line-clamp-1">
                  {language === 'ta' ? cat.descriptionTa : cat.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Best-Selling Products */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14 border-t border-[#E4DFD2]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#063729] mb-2">
              {t.bestsellersTitle}
            </h2>
            <p className="text-sm text-[#4B524F]">{t.bestsellersSub}</p>
          </div>
          <Link
            to="/shop"
            className="text-sm font-medium text-[#063729] hover:text-[#9E7E3E] inline-flex items-center gap-1 whitespace-nowrap"
          >
            {t.viewAll} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {bestsellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4. Full-Bleed Editorial Harvest Banner */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        <div className="relative rounded-2xl overflow-hidden bg-[#063729] min-h-[340px] flex items-end">
          <img
            src={MEDIA.hero}
            alt="Aasim Reserve seasonal saffron and olive oil collection"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06241B]/90 via-[#06241B]/65 to-transparent" />
          <div className="relative max-w-xl p-8 sm:p-12 text-[#FAF8F3]">
            <p className="text-xs font-medium text-[#C6A25E] mb-3">
              {language === 'ta' ? 'ஆசிம் ரிசர்வ் தொகுப்பு' : 'Aasim Reserve Collection'}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold leading-tight mb-4">
              {language === 'ta'
                ? 'விழாக்கால சமையலுக்கு சிறந்த நறுமணங்கள்.'
                : 'Single-origin spices & wood-pressed oils.'}
            </h2>
            <p className="text-sm text-[#E8DFC8] leading-relaxed mb-6">
              {language === 'ta'
                ? 'குறைந்த அளவு சேகரிக்கப்பட்ட காஷ்மீர் குங்குமப்பூ மற்றும் குளிர் அழுத்த ஆலிவ் எண்ணெய். குறியீடு FRESH15 பயன்படுத்தி 15% சேமிக்கவும்.'
                : 'Small-batch Pampore saffron, Idukki bold cardamom, and Madurai wood-pressed oils. Use code FRESH15 for 15% off baskets above ₹999.'}
            </p>
            <Link
              to="/shop?offer=1"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C6A25E] text-[#06241B] text-sm font-semibold rounded-lg hover:bg-[#D4B374] transition-colors"
            >
              {t.offersTitle}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Special Offers Grid */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#063729] mb-2">
              {t.offersTitle}
            </h2>
            <p className="text-sm text-[#4B524F]">{t.offersSub}</p>
          </div>
          <Link
            to="/shop?offer=1"
            className="text-sm font-medium text-[#063729] hover:text-[#9E7E3E] inline-flex items-center gap-1 whitespace-nowrap"
          >
            {t.viewAll} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {offers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 6. Why Choose Aasim (Editorial Numbered Columns) */}
      <section className="bg-white border-y border-[#E4DFD2]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#063729] mb-10">
            {t.whyTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {t.whyItems.map((item) => (
              <div key={item.num} className="pt-5 border-t border-[#D8D1C2]">
                <p className="font-mono text-xs font-medium text-[#9E7E3E] mb-3">{item.num}.</p>
                <h3 className="font-display text-lg font-semibold text-[#063729] mb-2.5">
                  {item.title}
                </h3>
                <p className="text-sm text-[#4B524F] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Featured Partner Brands & Membership */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <h2 className="font-display text-2xl font-semibold text-[#063729] mb-6">
              {language === 'ta' ? 'தேர்ந்தெடுக்கப்பட்ட கூட்டாளர் பிராண்டுகள்' : 'Featured House Brands'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              {brands.map((brand) => (
                <Link
                  key={brand.id}
                  to={`/shop?brand=${encodeURIComponent(brand.name)}`}
                  className="py-3 border-b border-[#E4DFD2] hover:border-[#063729] transition-colors group"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-base font-semibold text-[#161918] group-hover:text-[#063729]">
                      {brand.name}
                    </span>
                    <span className="text-[11px] text-[#9E7E3E]">{brand.origin}</span>
                  </div>
                  <p className="text-xs text-[#666E6A] mt-1">{brand.specialty}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#063729] text-[#FAF8F3] rounded-2xl p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#C6A25E] mb-3">Aasim Membership</p>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold leading-tight mb-4">
                {t.membershipTitle}
              </h3>
              <p className="text-sm text-[#DFD7C4] leading-relaxed mb-8">{t.membershipBody}</p>
            </div>
            <Link
              to="/account"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#C6A25E] text-[#06241B] text-sm font-semibold rounded-lg hover:bg-[#D4B374] transition-colors"
            >
              {t.membershipCta}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. Testimonials & Newsletter */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 border-t border-[#E4DFD2]">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#063729] mb-10">
          {t.testimonialsTitle}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          {TESTIMONIALS.map((item) => (
            <blockquote key={item.id} className="bg-white border border-[#E4DFD2] rounded-xl p-6 flex flex-col justify-between">
              <p className="text-sm text-[#2A302E] leading-relaxed mb-6">“{item.quote}”</p>
              <footer className="pt-4 border-t border-[#F0ECE2]">
                <p className="font-display text-sm font-semibold text-[#063729]">{item.name}</p>
                <p className="text-xs text-[#666E6A]">
                  {item.location} · {item.orderNote}
                </p>
              </footer>
            </blockquote>
          ))}
        </div>

        <div className="bg-[#F2EEE4] border border-[#E4DFD2] rounded-2xl p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-lg">
            <h2 className="font-display text-2xl font-semibold text-[#063729] mb-2">
              {t.newsletterTitle}
            </h2>
            <p className="text-sm text-[#4B524F]">{t.newsletterBody}</p>
          </div>

          <form onSubmit={handleSubscribe} className="w-full max-w-md space-y-2">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.newsletterPlaceholder}
                className="flex-1 px-4 py-3 text-sm bg-white border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
              />
              <button
                type="submit"
                disabled={subStatus === 'saving'}
                className="px-6 py-3 bg-[#063729] text-[#FAF8F3] text-sm font-medium rounded-lg hover:bg-[#0B4F3B] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {subStatus === 'saving' ? 'Saving...' : t.newsletterBtn}
              </button>
            </div>
            {subStatus === 'done' && (
              <p className="text-xs font-medium text-[#0B4F3B]">{t.newsletterDone}</p>
            )}
            {subError && <p className="text-xs text-[#B91C1C]">{subError}</p>}
          </form>
        </div>
      </section>
    </div>
  );
}
