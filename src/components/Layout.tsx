import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { formatINR } from '../lib/format';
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
  const navigate = useNavigate();
  const [bannerOpen, setBannerOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = headerSearch.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const isAdminRoute = location.pathname.startsWith('/admin');
  const isVirtualStoreRoute = location.pathname.startsWith('/virtual-store');
  if (isAdminRoute || isVirtualStoreRoute) {
    return (
      <div className="min-h-screen bg-[#F8F6FC] text-[#1B1426]">
        {children}
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1D0B38] text-white border border-[#7138B8]/50 px-5 py-2.5 rounded-xl text-sm font-medium shadow-luxury">
            {toast}
          </div>
        )}
        <OfflineIndicator />
      </div>
    );
  }

  const navSearch = new URLSearchParams(location.search);
  const isNavActive = (path: string, cat?: string, offer?: string) => {
    if (location.pathname !== path) return false;
    if (cat) return navSearch.get('cat') === cat;
    if (offer) return navSearch.get('offer') === offer;
    if (path === '/shop') return !navSearch.get('cat') && !navSearch.get('offer');
    return true;
  };

  const navLinkClass = (active: boolean) =>
    `relative py-1 transition-colors whitespace-nowrap shrink-0 after:content-[""] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-full after:rounded-full after:bg-[#7138B8] after:origin-left after:transition-transform after:duration-200 ${
      active
        ? 'text-[#32105F] font-semibold after:scale-x-100'
        : 'text-[#4F4560] hover:text-[#32105F] after:scale-x-0 hover:after:scale-x-100'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6FC] text-[#1B1426]">
      {/* Slim deep-purple announcement & utility bar */}
      {bannerOpen && (
        <div className="bg-[#1D0B38] text-white text-xs no-print">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
            <p className="truncate font-normal tracking-wide text-[#EDE5FA]">
              {language === 'ta' ? settings.announcementTa : settings.announcement}
            </p>
            <div className="flex items-center gap-4 shrink-0">
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`cursor-pointer transition-colors ${language === 'en' ? 'text-[#D8C3F5] font-semibold' : 'text-[#CBBCE6] hover:text-white'}`}
                >
                  EN
                </button>
                <span aria-hidden="true" className="text-white/25">/</span>
                <button
                  type="button"
                  onClick={() => setLanguage('ta')}
                  className={`cursor-pointer font-tamil transition-colors ${language === 'ta' ? 'text-[#D8C3F5] font-semibold' : 'text-[#CBBCE6] hover:text-white'}`}
                >
                  தமிழ்
                </button>
              </div>
              <a
                href={`tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`}
                className="hidden lg:inline text-[#EDE5FA] hover:text-[#D8C3F5] transition-colors whitespace-nowrap tabular-nums"
              >
                {settings.supportPhone}
              </a>
              <Link to="/orders" className="hidden sm:inline text-[#EDE5FA] hover:text-[#D8C3F5] transition-colors whitespace-nowrap">
                {t.navOrders}
              </Link>
              <PWAInstallButton variant="header" />
              <Link to="/account" className="hidden sm:inline text-[#EDE5FA] hover:text-[#D8C3F5] transition-colors whitespace-nowrap">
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

      {/* Utility-first Sticky Grocery Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E3D9F0] shadow-[0_2px_16px_-8px_rgba(29,11,56,0.1)] no-print">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-16 sm:h-[68px] flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          {/* Zone 1: Brand Identity */}
          <Link to="/" className="flex items-center gap-2 sm:gap-3 min-w-0 shrink group">
            <BrandMark className="h-9 w-12 sm:h-11 sm:w-[60px] transition-transform duration-200 group-hover:scale-[1.03]" />
            <span className="font-display text-[13px] min-[400px]:text-[15px] sm:text-lg font-bold tracking-tight text-[#32105F] truncate">
              AASIM SUPER MARKET
            </span>
          </Link>

          {/* Zone 2: Inline Grocery Search (Desktop) */}
          <form
            onSubmit={handleHeaderSearch}
            className="hidden lg:flex items-center gap-2 flex-1 max-w-xs xl:max-w-sm px-3.5 py-2 bg-[#F8F6FC] border border-[#E3D9F0] rounded-full focus-within:bg-white focus-within:border-[#7138B8] focus-within:ring-2 focus-within:ring-[#7138B8]/12 transition-all"
          >
            <Search className="w-4 h-4 text-[#7138B8] shrink-0" />
            <input
              type="text"
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              placeholder={language === 'ta' ? 'பொருட்களை தேடு...' : 'Search groceries...'}
              aria-label="Search groceries"
              className="w-full min-w-0 text-xs text-[#1B1426] placeholder:text-[#6D637E] bg-transparent focus:outline-none"
            />
            {headerSearch && (
              <button
                type="button"
                onClick={() => setHeaderSearch('')}
                aria-label="Clear search"
                className="text-[#6D637E] hover:text-[#1B1426] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          {/* Zone 3: Primary Nav Links */}
          <nav className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium">
            <Link to="/shop" className={navLinkClass(isNavActive('/shop'))}>
              {t.navShop}
            </Link>
            <Link to="/shop?cat=fresh-produce" className={navLinkClass(isNavActive('/shop', 'fresh-produce'))}>
              {t.navProduce}
            </Link>
            <Link to="/shop?cat=pantry-spices" className={navLinkClass(isNavActive('/shop', 'pantry-spices'))}>
              {t.navPantry}
            </Link>
            <Link to="/shop?offer=1" className={navLinkClass(isNavActive('/shop', undefined, '1'))}>
              {t.navOffers}
            </Link>
            <Link to="/admin" className={navLinkClass(location.pathname.startsWith('/admin'))}>
              {isAdmin ? t.navAdmin : t.navAdmin}
            </Link>
          </nav>

          {/* Zone 4: Quick utility icons + live Cart button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/shop"
              aria-label="Search catalog"
              className="hidden sm:inline-flex lg:hidden items-center justify-center w-9 h-9 rounded-full text-[#4F4560] hover:text-[#32105F] hover:bg-[#EEE7F8] transition-colors"
            >
              <Search className="w-4 h-4" strokeWidth={1.8} />
            </Link>
            <Link
              to="/account"
              aria-label={t.navAccount}
              className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors ${
                location.pathname.startsWith('/account')
                  ? 'bg-[#EEE7F8] text-[#32105F]'
                  : 'text-[#4F4560] hover:text-[#32105F] hover:bg-[#EEE7F8]'
              }`}
            >
              <User className="w-4 h-4" strokeWidth={1.8} />
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={t.cart}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#32105F] rounded-full hover:bg-[#7138B8] active:scale-[0.98] transition-all shadow-[0_6px_18px_-8px_rgba(50,16,95,0.55)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} />
              <span className="hidden min-[430px]:inline">
                {totals.itemCount > 0 ? (
                  <span className="hidden xl:inline tabular-nums">{formatINR(totals.subtotal)}</span>
                ) : (
                  t.cart
                )}
                <span className={totals.itemCount > 0 ? 'xl:hidden' : 'hidden'}>{t.cart}</span>
              </span>
              <span className="tabular-nums text-[#D8C3F5]">({totals.itemCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden p-2 rounded-full text-[#32105F] hover:bg-[#EEE7F8] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#E3D9F0] bg-white px-4 py-3 flex flex-col gap-1 text-sm font-medium text-[#1B1426] shadow-lg">
            <div className="flex items-center gap-2.5 pb-2.5 mb-1 border-b border-[#EEE7F8]">
              <BrandMark className="h-9 w-12" />
              <div>
                <p className="font-display text-sm font-bold text-[#32105F] leading-tight">AASIM SUPER MARKET</p>
                <p className="text-[11px] text-[#6D637E]">Kadayanallur · Fresh Groceries</p>
              </div>
            </div>
            <Link to="/shop" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg hover:bg-[#F8F6FC]">{t.navShop}</Link>
            <Link to="/shop?cat=fresh-produce" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg hover:bg-[#F8F6FC]">{t.navProduce}</Link>
            <Link to="/shop?cat=pantry-spices" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg hover:bg-[#F8F6FC]">{t.navPantry}</Link>
            <Link to="/shop?offer=1" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg hover:bg-[#F8F6FC]">{t.navOffers}</Link>
            <Link to="/orders" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg hover:bg-[#F8F6FC]">{t.navOrders}</Link>
            <Link to="/account" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg hover:bg-[#F8F6FC]">{t.navAccount}</Link>
            <Link to="/contact" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg hover:bg-[#F8F6FC]">Contact & Store Address</Link>
            <Link to="/virtual-store" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg text-[#32105F] font-semibold hover:bg-[#EEE7F8]">3D Virtual Store & Video Tour</Link>
            <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="py-2.5 px-2 rounded-lg hover:bg-[#F8F6FC]">{t.navAdmin}</Link>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setConciergeOpen(true);
              }}
              className="py-2.5 px-2 rounded-lg text-left text-[#7138B8] font-medium hover:bg-[#EEE7F8] cursor-pointer"
            >
              {t.askConcierge}
            </button>
            <PWAInstallButton variant="menu" onAction={() => setMobileMenuOpen(false)} />
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Luxury Deep Purple Footer */}
      <footer className="bg-[#1D0B38] text-[#EDE5FA] border-t border-[#7138B8]/25 mt-20 no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-1 space-y-4">
            <div className="flex items-center gap-3">
              <BrandMark variant="dark" className="h-11 w-[60px]" />
              <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-white">
                AASIM SUPER MARKET
              </span>
            </div>
            <p className="text-sm text-[#CBBCE6] leading-relaxed">
              Fine produce, heirloom grains, wood-pressed oils, and artisanal dairy delivered with care across Tamil Nadu.
            </p>
            <p className="text-xs text-[#D8C3F5] font-medium">{t.freeDeliveryNote}</p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Departments</h3>
            <ul className="space-y-2.5 text-sm text-[#CBBCE6]">
              <li><Link to="/shop?cat=fresh-produce" className="hover:text-white transition-colors">Fresh Produce</Link></li>
              <li><Link to="/shop?cat=pantry-spices" className="hover:text-white transition-colors">Pantry & Spices</Link></li>
              <li><Link to="/shop?cat=dairy-bakery" className="hover:text-white transition-colors">Dairy & Bakery</Link></li>
              <li><Link to="/shop?cat=dry-fruits-nuts" className="hover:text-white transition-colors">Dry Fruits & Nuts</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Customer Care</h3>
            <ul className="space-y-2.5 text-sm text-[#CBBCE6]">
              <li><Link to="/orders" className="hover:text-white transition-colors">Track Your Order</Link></li>
              <li><Link to="/account" className="hover:text-white transition-colors">My Account & Addresses</Link></li>
              <li>
                <button type="button" onClick={() => setConciergeOpen(true)} className="hover:text-white transition-colors cursor-pointer">
                  AI Shopping Concierge
                </button>
              </li>
              <li><Link to="/cart" className="hover:text-white transition-colors">Shopping Bag & Coupons</Link></li>
              <li><Link to="/virtual-store" className="hover:text-white transition-colors">3D Virtual Store</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact & Store Address</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Concierge Desk</h3>
            <p className="text-sm text-[#CBBCE6] mb-1.5 tabular-nums">
              <a
                href={`tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`}
                className="hover:text-white transition-colors"
              >
                {settings.supportPhone}
              </a>
            </p>
            <p className="text-sm text-[#CBBCE6] mb-2">{settings.supportEmail}</p>
            {settings.storeAddress && (
              <p className="text-xs text-[#B7A6D8] leading-relaxed mb-4">
                {settings.storeAddress}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                  language === 'en' ? 'border-[#D8C3F5] bg-[#32105F] text-white' : 'border-white/20 text-[#CBBCE6] hover:border-white/40 hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-3 py-1.5 rounded-lg border transition-colors cursor-pointer font-tamil ${
                  language === 'ta' ? 'border-[#D8C3F5] bg-[#32105F] text-white' : 'border-white/20 text-[#CBBCE6] hover:border-white/40 hover:text-white'
                }`}
              >
                தமிழ்
              </button>
              <PWAInstallButton variant="footer" />
            </div>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#B7A6D8]">
            <span>© {new Date().getFullYear()} AASIM SUPER MARKET. All rights reserved.</span>
            <span>GST invoices issued on every order · Secure checkout</span>
          </div>
        </div>
      </footer>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1D0B38] text-white border border-[#7138B8]/50 px-5 py-2.5 rounded-xl text-sm font-medium shadow-luxury no-print">
          {toast}
        </div>
      )}
      <PWAInstallButton variant="banner" />
      <OfflineIndicator />
    </div>
  );
}
