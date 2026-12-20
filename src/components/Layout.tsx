import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { BrandMark } from './BrandMark';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    language,
    setLanguage,
    settings,
    totals,
    setCartOpen,
    setConciergeOpen,
    toast,
    user,
    isAdmin,
  } = useStore();
  const t = useT(language);
  const location = useLocation();
  const [bannerOpen, setBannerOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdminRoute = location.pathname.startsWith('/admin');
  const isVirtualStoreRoute = location.pathname.startsWith('/virtual-store');
  if (isAdminRoute || isVirtualStoreRoute) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] text-[#161918]">
        {children}
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#063729] text-[#FAF8F3] px-5 py-2.5 rounded-lg text-sm font-medium shadow-lg">
            {toast}
          </div>
        )}
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#161918]">
      {/* Slim announcement + quiet utility bar */}
      {bannerOpen && (
        <div className="bg-[#063729] text-[#FAF8F3] text-xs no-print">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
            <p className="truncate font-normal tracking-wide text-[#EFE9DC]">
              {language === 'ta' ? settings.announcementTa : settings.announcement}
            </p>
            <div className="flex items-center gap-4 shrink-0">
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`cursor-pointer ${language === 'en' ? 'text-[#C6A25E] font-semibold' : 'text-[#D6D2C6] hover:text-white'}`}
                >
                  EN
                </button>
                <span aria-hidden="true" className="text-white/30">/</span>
                <button
                  type="button"
                  onClick={() => setLanguage('ta')}
                  className={`cursor-pointer font-tamil ${language === 'ta' ? 'text-[#C6A25E] font-semibold' : 'text-[#D6D2C6] hover:text-white'}`}
                >
                  தமிழ்
                </button>
              </div>
              <a
                href={`tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`}
                className="hidden lg:inline text-[#EFE9DC] hover:text-[#C6A25E] whitespace-nowrap tabular-nums"
              >
                {settings.supportPhone}
              </a>
              <Link to="/orders" className="hidden sm:inline text-[#EFE9DC] hover:text-[#C6A25E] whitespace-nowrap">
                {t.navOrders}
              </Link>
              <PWAInstallButton variant="header" />
              <Link to="/account" className="hidden sm:inline text-[#EFE9DC] hover:text-[#C6A25E] whitespace-nowrap">
                {user ? user.displayName?.split(' ')[0] || t.navAccount : t.navAccount}
              </Link>
              <button
                type="button"
                onClick={() => setBannerOpen(false)}
                aria-label="Dismiss announcement"
                className="text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 border-b border-[#E4DFD2] no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <BrandMark className="w-9 h-9 shrink-0" />
            <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#063729]">
              AASIM SUPER MARKET
            </span>
          </Link>

          {/* Zone 2: 5 clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B524F]">
            <Link to="/shop" className="hover:text-[#063729] transition-colors whitespace-nowrap shrink-0">
              {t.navShop}
            </Link>
            <Link to="/shop?cat=fresh-produce" className="hover:text-[#063729] transition-colors whitespace-nowrap shrink-0">
              {t.navProduce}
            </Link>
            <Link to="/shop?cat=pantry-spices" className="hover:text-[#063729] transition-colors whitespace-nowrap shrink-0">
              {t.navPantry}
            </Link>
            <Link to="/shop?offer=1" className="hover:text-[#063729] transition-colors whitespace-nowrap shrink-0">
              {t.navOffers}
            </Link>
            <Link to="/admin" className="hover:text-[#063729] transition-colors whitespace-nowrap shrink-0">
              {isAdmin ? t.navAdmin : t.navAdmin}
            </Link>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FAF8F3] bg-[#063729] rounded-lg hover:bg-[#0B4F3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>{t.cart}</span>
              <span className="tabular-nums text-[#C6A25E]">({totals.itemCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden p-2 rounded-lg text-[#063729] hover:bg-[#F2EEE4] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#E4DFD2] bg-white px-4 py-3 flex flex-col gap-2 text-sm font-medium text-[#161918]">
            <Link to="/shop" onClick={() => setMobileMenuOpen(false)} className="py-2">{t.navShop}</Link>
            <Link to="/shop?cat=fresh-produce" onClick={() => setMobileMenuOpen(false)} className="py-2">{t.navProduce}</Link>
            <Link to="/shop?cat=pantry-spices" onClick={() => setMobileMenuOpen(false)} className="py-2">{t.navPantry}</Link>
            <Link to="/shop?offer=1" onClick={() => setMobileMenuOpen(false)} className="py-2">{t.navOffers}</Link>
            <Link to="/orders" onClick={() => setMobileMenuOpen(false)} className="py-2">{t.navOrders}</Link>
            <Link to="/account" onClick={() => setMobileMenuOpen(false)} className="py-2">{t.navAccount}</Link>
            <Link to="/contact" onClick={() => setMobileMenuOpen(false)} className="py-2">Contact & Store Address</Link>
            <Link to="/virtual-store" onClick={() => setMobileMenuOpen(false)} className="py-2 text-[#063729] font-semibold">3D Virtual Store & Video Tour</Link>
            <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="py-2">{t.navAdmin}</Link>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setConciergeOpen(true);
              }}
              className="py-2 text-left text-[#063729]"
            >
              {t.askConcierge}
            </button>
            <PWAInstallButton variant="menu" onAction={() => setMobileMenuOpen(false)} />
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Clean Premium Footer */}
      <footer className="bg-[#063729] text-[#EFE9DC] border-t border-[#0F523E] mt-20 no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-1 space-y-4">
            <div className="flex items-center gap-2.5">
              <BrandMark className="w-9 h-9" />
              <span className="font-display text-base font-semibold tracking-tight text-white">
                AASIM SUPER MARKET
              </span>
            </div>
            <p className="text-sm text-[#CFC8B7] leading-relaxed">
              Fine produce, heirloom grains, wood-pressed oils, and artisanal dairy delivered with care across Tamil Nadu.
            </p>
            <p className="text-xs text-[#C6A25E]">{t.freeDeliveryNote}</p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Departments</h3>
            <ul className="space-y-2.5 text-sm text-[#CFC8B7]">
              <li><Link to="/shop?cat=fresh-produce" className="hover:text-[#C6A25E]">Fresh Produce</Link></li>
              <li><Link to="/shop?cat=pantry-spices" className="hover:text-[#C6A25E]">Pantry & Spices</Link></li>
              <li><Link to="/shop?cat=dairy-bakery" className="hover:text-[#C6A25E]">Dairy & Bakery</Link></li>
              <li><Link to="/shop?cat=dry-fruits-nuts" className="hover:text-[#C6A25E]">Dry Fruits & Nuts</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Customer Care</h3>
            <ul className="space-y-2.5 text-sm text-[#CFC8B7]">
              <li><Link to="/orders" className="hover:text-[#C6A25E]">Track Your Order</Link></li>
              <li><Link to="/account" className="hover:text-[#C6A25E]">My Account & Addresses</Link></li>
              <li>
                <button type="button" onClick={() => setConciergeOpen(true)} className="hover:text-[#C6A25E] cursor-pointer">
                  AI Shopping Concierge
                </button>
              </li>
              <li><Link to="/cart" className="hover:text-[#C6A25E]">Shopping Bag & Coupons</Link></li>
              <li><Link to="/virtual-store" className="hover:text-[#C6A25E]">3D Virtual Store</Link></li>
              <li><Link to="/contact" className="hover:text-[#C6A25E]">Contact & Store Address</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Concierge Desk</h3>
            <p className="text-sm text-[#CFC8B7] mb-1.5 tabular-nums">
              <a
                href={`tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`}
                className="hover:text-[#C6A25E]"
              >
                {settings.supportPhone}
              </a>
            </p>
            <p className="text-sm text-[#CFC8B7] mb-2">{settings.supportEmail}</p>
            {settings.storeAddress && (
              <p className="text-xs text-[#BFB8A6] leading-relaxed mb-4">
                {settings.storeAddress}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 rounded-md border cursor-pointer ${
                  language === 'en' ? 'border-[#C6A25E] text-[#C6A25E]' : 'border-white/20 text-[#CFC8B7]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-3 py-1.5 rounded-md border cursor-pointer font-tamil ${
                  language === 'ta' ? 'border-[#C6A25E] text-[#C6A25E]' : 'border-white/20 text-[#CFC8B7]'
                }`}
              >
                தமிழ்
              </button>
              <PWAInstallButton variant="footer" />
            </div>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#BFB8A6]">
            <span>© {new Date().getFullYear()} AASIM SUPER MARKET. All rights reserved.</span>
            <span>GST invoices issued on every order · Secure checkout</span>
          </div>
        </div>
      </footer>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#063729] text-[#FAF8F3] px-5 py-2.5 rounded-lg text-sm font-medium shadow-lg no-print">
          {toast}
        </div>
      )}
      <PWAInstallButton variant="banner" />
      <OfflineIndicator />
    </div>
  );
}
