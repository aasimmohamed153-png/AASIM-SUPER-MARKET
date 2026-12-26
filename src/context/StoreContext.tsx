import {
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_INITIAL_BRANDS,
  ALL_INITIAL_PRODUCTS,
  DEFAULT_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
} from '../data/catalog';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  extractAuthErrorCode,
  formatAuthError,
  googleProvider,
  handleFirestoreError,
  isEmbeddedIframe,
  testConnection,
} from '../lib/firebase';
import { calculateCartTotals } from '../lib/format';
import {
  Brand,
  CartItem,
  Category,
  Coupon,
  Language,
  Product,
  StoreSettings,
} from '../types/store';

interface StoreContextValue {
  // Language
  language: Language;
  setLanguage: (lang: Language) => void;

  // Auth
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  sendReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;

  // Catalog (live Firestore if seeded, otherwise curated initial catalog)
  products: Product[];
  publishedProducts: Product[];
  categories: Category[];
  brands: Brand[];
  settings: StoreSettings;
  catalogSource: 'firestore' | 'initial';
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;
  seedFirestoreCatalog: () => Promise<number>;

  // Cart & Coupon
  cart: CartItem[];
  addToCart: (product: Product, variantLabel?: string, unitPrice?: number, mrp?: number, qty?: number) => void;
  updateCartQty: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  appliedCoupon: Coupon | null;
  couponError: string | null;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => void;
  totals: ReturnType<typeof calculateCartTotals>;

  // Wishlist & Recently Viewed
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  recentlyViewedIds: string[];
  markViewed: (productId: string) => void;

  // Drawers & Toasts
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  conciergeOpen: boolean;
  setConciergeOpen: (open: boolean) => void;
  toast: string | null;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_KEY = 'aasim_cart_v1';
const LANG_KEY = 'aasim_lang_v1';
const RECENT_KEY = 'aasim_recent_v1';
const WISHLIST_KEY = 'aasim_wishlist_v1';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'ta' ? 'ta' : 'en';
    } catch {
      return 'en';
    }
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const authInFlightRef = useRef(false);
  const languageRef = useRef(language);
  languageRef.current = language;

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const [products, setProducts] = useState<Product[]>(ALL_INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [brands, setBrands] = useState<Brand[]>(ALL_INITIAL_BRANDS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [catalogSource, setCatalogSource] = useState<'firestore' | 'initial'>('initial');
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // ignore
    }
  }, [recentlyViewedIds]);

  // Startup connection validation
  useEffect(() => {
    testConnection();
  }, []);

  const syncUserProfile = useCallback(
    async (u: User) => {
      try {
        await setDoc(
          doc(db, 'users', u.uid),
          {
            userId: u.uid,
            displayName: (u.displayName || u.email?.split('@')[0] || 'Customer').slice(0, 100),
            email: u.email || '',
            language,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // ignore if profile exists with stricter keys
      }
    },
    [language]
  );

  // Handle Google redirect sign-in result once on app startup
  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then(async (res) => {
        if (!active || !res?.user) return;
        setAuthError(null);
        await syncUserProfile(res.user);
        showToast(
          languageRef.current === 'ta'
            ? 'வெற்றிகரமாக உள்நுழைந்தீர்கள்'
            : `Welcome back, ${res.user.displayName || 'Customer'}`
        );
      })
      .catch((error) => {
        if (!active) return;
        const formatted = formatAuthError(error);
        console.error('[Auth] Google redirect result failed:', formatted.code, error);
        setAuthError(formatted.message);
        showToast(formatted.message);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setIsAdminDoc(false);
      if (nextUser) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          setIsAdminDoc(adminSnap.exists());
        } catch {
          setIsAdminDoc(false);
        }
        try {
          const wlSnap = await getDocs(query(collection(db, 'users', nextUser.uid, 'wishlist'), limit(100)));
          const ids = wlSnap.docs.map((d) => d.id);
          if (ids.length > 0) setWishlistIds(ids);
        } catch {
          // keep local wishlist if unreadable
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const isAdmin = Boolean(
    user &&
      (isAdminDoc ||
        (user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && user.emailVerified))
  );

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const prodSnap = await getDocs(query(collection(db, 'products'), limit(500)));
      if (!prodSnap.empty) {
        const loadedProducts: Product[] = prodSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          const fallback = ALL_INITIAL_PRODUCTS.find((p) => p.id === d.id);
          const hasPublishedField = typeof data.published === 'boolean';
          return {
            id: d.id,
            sku: String(data.sku ?? fallback?.sku ?? d.id),
            slug: String(data.slug ?? fallback?.slug ?? d.id),
            name: String(data.name ?? fallback?.name ?? ''),
            nameTa: String(data.nameTa ?? fallback?.nameTa ?? data.name ?? ''),
            description: String(data.description ?? fallback?.description ?? ''),
            descriptionTa: String(data.descriptionTa ?? fallback?.descriptionTa ?? data.description ?? ''),
            categoryId: String(data.categoryId ?? fallback?.categoryId ?? 'daily-essentials'),
            brand: String(data.brand ?? fallback?.brand ?? 'Aasim Reserve'),
            price: Number(data.price ?? 0),
            mrp: Number(data.mrp ?? data.price ?? 0),
            gstRate: Number(data.gstRate ?? 0),
            stock: Number(data.stock ?? 0),
            unit: String(data.unit ?? fallback?.unit ?? 'Pending'),
            origin: String(data.origin ?? fallback?.origin ?? ''),
            imageUrl: String(data.imageUrl ?? fallback?.imageUrl ?? ''),
            rating: Number(data.rating ?? fallback?.rating ?? 0),
            featured: Boolean(data.featured),
            bestseller: Boolean(data.bestseller),
            specialOffer: Boolean(data.specialOffer),
            published: hasPublishedField ? Boolean(data.published) : true,
            variants: fallback?.variants,
            tags: fallback?.tags,
          };
        });
        setProducts(loadedProducts);
        setCatalogSource('firestore');
      } else {
        setProducts(ALL_INITIAL_PRODUCTS);
        setCatalogSource('initial');
      }

      const catSnap = await getDocs(query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(30)));
      if (!catSnap.empty) {
        setCategories(
          catSnap.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            const fallback = INITIAL_CATEGORIES.find((c) => c.id === d.id);
            return {
              id: d.id,
              name: String(data.name ?? fallback?.name ?? d.id),
              nameTa: String(data.nameTa ?? fallback?.nameTa ?? data.name ?? d.id),
              description: String(data.description ?? fallback?.description ?? ''),
              descriptionTa: String(fallback?.descriptionTa ?? data.description ?? ''),
              imageUrl: String(data.imageUrl ?? fallback?.imageUrl ?? ''),
              sortOrder: Number(data.sortOrder ?? 1),
            };
          })
        );
      }

      const brandSnap = await getDocs(query(collection(db, 'brands'), limit(200)));
      if (!brandSnap.empty) {
        setBrands(
          brandSnap.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              name: String(data.name ?? d.id),
              origin: String(data.origin ?? ''),
              specialty: String(data.specialty ?? ''),
            };
          })
        );
      }

      const settingsSnap = await getDoc(doc(db, 'settings', 'store'));
      if (settingsSnap.exists()) {
        const s = settingsSnap.data() as Record<string, unknown>;
        const rawPhone = String(s.supportPhone ?? '').trim();
        const rawAddress = String(s.storeAddress ?? '').trim();
        const rawAnnouncement = String(s.announcement ?? '').trim();
        const rawAnnouncementTa = String(s.announcementTa ?? '').trim();
        const isLegacyPhone = !rawPhone || rawPhone === '+91 44 4892 1530';
        const isLegacyAnn = rawAnnouncement.includes('Same-day dispatch in Chennai & Tamil Nadu');
        const isLegacyAnnTa = rawAnnouncementTa.includes('சென்னை மற்றும் தமிழ்நாடு முழுவதும்');
        setSettings({
          announcement: isLegacyAnn ? DEFAULT_SETTINGS.announcement : (rawAnnouncement || DEFAULT_SETTINGS.announcement),
          announcementTa: isLegacyAnnTa ? DEFAULT_SETTINGS.announcementTa : (rawAnnouncementTa || DEFAULT_SETTINGS.announcementTa),
          freeDeliveryThreshold: Number(s.freeDeliveryThreshold ?? DEFAULT_SETTINGS.freeDeliveryThreshold),
          deliveryFee: Number(s.deliveryFee ?? DEFAULT_SETTINGS.deliveryFee),
          supportPhone: isLegacyPhone ? DEFAULT_SETTINGS.supportPhone : rawPhone,
          supportEmail: String(s.supportEmail ?? DEFAULT_SETTINGS.supportEmail),
          storeAddress: rawAddress || DEFAULT_SETTINGS.storeAddress,
        });
      }
    } catch {
      // Keep curated catalog viewable offline or before rules deploy
      setCatalogSource('initial');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  const seedFirestoreCatalog = useCallback(async () => {
    if (!isAdmin) {
      throw new Error('Admin privileges required to sync the catalog.');
    }
    try {
      // Read existing IDs first so we NEVER overwrite or delete existing records.
      const [catSnap, brandSnap, prodSnap, settingsSnap] = await Promise.all([
        getDocs(query(collection(db, 'categories'), limit(100))),
        getDocs(query(collection(db, 'brands'), limit(300))),
        getDocs(query(collection(db, 'products'), limit(1000))),
        getDoc(doc(db, 'settings', 'store')),
      ]);

      const existingCats = new Set(catSnap.docs.map((d) => d.id));
      const existingBrands = new Set(brandSnap.docs.map((d) => d.id));
      const existingBrandNames = new Set(
        brandSnap.docs.map((d) => String((d.data() as Record<string, unknown>).name ?? '').toLowerCase())
      );
      const existingProducts = new Set(prodSnap.docs.map((d) => d.id));
      const existingProductKeys = new Set(
        prodSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return `${String(data.brand ?? '').trim().toLowerCase()}::${String(data.name ?? '').trim().toLowerCase()}`;
        })
      );

      type WriteOp = { ref: ReturnType<typeof doc>; data: Record<string, unknown> };
      const ops: WriteOp[] = [];

      INITIAL_CATEGORIES.forEach((cat) => {
        if (existingCats.has(cat.id)) return;
        ops.push({
          ref: doc(db, 'categories', cat.id),
          data: {
            name: cat.name,
            nameTa: cat.nameTa,
            description: cat.description,
            imageUrl: cat.imageUrl,
            sortOrder: cat.sortOrder,
          },
        });
      });

      ALL_INITIAL_BRANDS.forEach((b) => {
        if (existingBrands.has(b.id) || existingBrandNames.has(b.name.toLowerCase())) return;
        ops.push({
          ref: doc(db, 'brands', b.id),
          data: {
            name: b.name,
            origin: b.origin,
            specialty: b.specialty,
          },
        });
      });

      for (const c of INITIAL_COUPONS) {
        const couponSnap = await getDoc(doc(db, 'coupons', c.code));
        if (couponSnap.exists()) continue;
        ops.push({
          ref: doc(db, 'coupons', c.code),
          data: {
            code: c.code,
            type: c.type,
            value: c.value,
            minOrder: c.minOrder,
            ...(c.maxDiscount ? { maxDiscount: c.maxDiscount } : {}),
            active: c.active,
            description: c.description,
          },
        });
      }

      ALL_INITIAL_PRODUCTS.forEach((p) => {
        const dedupeKey = `${p.brand.trim().toLowerCase()}::${p.name.trim().toLowerCase()}`;
        if (existingProducts.has(p.id) || existingProductKeys.has(dedupeKey)) return;
        ops.push({
          ref: doc(db, 'products', p.id),
          data: {
            sku: p.sku,
            slug: p.slug,
            name: p.name,
            nameTa: p.nameTa,
            description: p.description,
            descriptionTa: p.descriptionTa,
            categoryId: p.categoryId,
            brand: p.brand,
            price: p.price,
            mrp: p.mrp,
            gstRate: p.gstRate,
            stock: p.stock,
            unit: p.unit,
            origin: p.origin,
            imageUrl: p.imageUrl,
            rating: p.rating,
            featured: p.featured,
            bestseller: p.bestseller,
            specialOffer: p.specialOffer,
            published: p.published ?? true,
            updatedAt: serverTimestamp(),
          },
        });
      });

      if (!settingsSnap.exists()) {
        ops.push({
          ref: doc(db, 'settings', 'store'),
          data: {
            announcement: DEFAULT_SETTINGS.announcement,
            announcementTa: DEFAULT_SETTINGS.announcementTa,
            freeDeliveryThreshold: DEFAULT_SETTINGS.freeDeliveryThreshold,
            deliveryFee: DEFAULT_SETTINGS.deliveryFee,
            supportPhone: DEFAULT_SETTINGS.supportPhone,
            supportEmail: DEFAULT_SETTINGS.supportEmail,
            storeAddress: DEFAULT_SETTINGS.storeAddress,
            updatedAt: serverTimestamp(),
          },
        });
      }

      // Commit in Firestore-safe chunks of max 400 writes per batch
      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        ops.slice(i, i + 400).forEach((op) => {
          batch.set(op.ref, op.data);
        });
        await batch.commit();
      }

      await refreshCatalog();
      return ops.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products/seed');
    }
  }, [isAdmin, refreshCatalog]);

  const signInWithGoogleRedirect = useCallback(async () => {
    setAuthError(null);
    if (isEmbeddedIframe()) {
      const msg =
        'Redirect sign-in is not available inside an embedded preview frame. Open the site in a new tab and allow popups.';
      setAuthError(msg);
      showToast(msg);
      return;
    }
    setAuthBusy(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (error) {
      const formatted = formatAuthError(error);
      console.error('[Auth] Google redirect sign-in failed:', formatted.code, error);
      setAuthError(formatted.message);
      showToast(formatted.message);
      setAuthBusy(false);
    }
  }, [showToast]);

  const signInWithGoogle = useCallback(async () => {
    if (authInFlightRef.current) return;
    authInFlightRef.current = true;
    setAuthError(null);
    setAuthBusy(true);

    try {
      // Invoke signInWithPopup immediately before any await to preserve browser user activation.
      const res = await signInWithPopup(auth, googleProvider);
      await syncUserProfile(res.user);
      showToast(
        language === 'ta'
          ? 'வெற்றிகரமாக உள்நுழைந்தீர்கள்'
          : `Welcome back, ${res.user.displayName || 'Customer'}`
      );
    } catch (error) {
      const code = extractAuthErrorCode(error);
      console.error('[Auth] Google popup sign-in failed:', code, error);

      // Automatically fall back to redirect when popups are blocked or unsupported
      // on a top-level window (such as the production Vercel domain).
      const shouldAutoRedirect =
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') &&
        !isEmbeddedIframe();

      if (shouldAutoRedirect) {
        try {
          showToast('Popup blocked — redirecting to Google Sign-In...');
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectError) {
          const formatted = formatAuthError(redirectError);
          console.error('[Auth] Google redirect fallback failed:', formatted.code, redirectError);
          setAuthError(formatted.message);
          showToast(formatted.message);
          return;
        }
      }

      const formatted = formatAuthError(error);
      setAuthError(formatted.message);
      showToast(formatted.message);
    } finally {
      authInFlightRef.current = false;
      setAuthBusy(false);
    }
  }, [language, showToast, syncUserProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      showToast(language === 'ta' ? 'உள்நுழைவு வெற்றி' : 'Signed in successfully');
    },
    [language, showToast]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string, phone?: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      const cleanPhone = phone?.trim().slice(0, 24) || '';
      try {
        await setDoc(doc(db, 'users', cred.user.uid), {
          userId: cred.user.uid,
          displayName: name.trim().slice(0, 100),
          email: email.trim(),
          ...(cleanPhone ? { phone: cleanPhone } : {}),
          language,
          membershipTier: 'standard',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
      showToast(language === 'ta' ? 'கணக்கு உருவாக்கப்பட்டது' : 'Account created');
    },
    [language, showToast]
  );

  const sendReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
    showToast(language === 'ta' ? 'வெளியேறினீர்கள்' : 'Signed out');
  }, [language, showToast]);

  const addToCart = useCallback(
    (product: Product, variantLabel?: string, unitPrice?: number, mrp?: number, qty = 1) => {
      if (product.stock <= 0) {
        showToast(language === 'ta' ? 'இந்த பொருள் கையிருப்பில் இல்லை' : 'This item is currently out of stock');
        return;
      }
      const chosenVariant = variantLabel || product.unit;
      const key = `${product.id}::${chosenVariant}`;
      const price = unitPrice ?? product.price;
      const finalMrp = mrp ?? product.mrp;

      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + qty);
          return prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            slug: product.slug,
            name: product.name,
            nameTa: product.nameTa,
            imageUrl: product.imageUrl,
            brand: product.brand,
            variant: chosenVariant,
            unitPrice: price,
            mrp: finalMrp,
            gstRate: product.gstRate,
            quantity: Math.min(product.stock, qty),
            stock: product.stock,
          },
        ];
      });
      showToast(
        language === 'ta'
          ? `${product.nameTa} பையில் சேர்க்கப்பட்டது`
          : `Added ${product.name} to bag`
      );
    },
    [language, showToast]
  );

  const updateCartQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.key === key ? { ...i, quantity: Math.min(i.stock, i.quantity + delta) } : i
        )
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
    setCouponError(null);
  }, []);

  const applyCoupon = useCallback(
    async (rawCode: string): Promise<boolean> => {
      const code = rawCode.trim().toUpperCase();
      setCouponError(null);
      if (!code || !/^[A-Z0-9_-]{2,32}$/.test(code)) {
        setCouponError('Enter a valid coupon code.');
        return false;
      }
      let found: Coupon | null = null;
      try {
        const snap = await getDoc(doc(db, 'coupons', code));
        if (snap.exists()) {
          const d = snap.data() as Record<string, unknown>;
          found = {
            id: snap.id,
            code: String(d.code ?? code),
            type: d.type === 'flat' ? 'flat' : 'percent',
            value: Number(d.value ?? 0),
            minOrder: Number(d.minOrder ?? 0),
            maxDiscount: d.maxDiscount ? Number(d.maxDiscount) : undefined,
            active: Boolean(d.active),
            description: String(d.description ?? ''),
          };
        }
      } catch {
        // fallback lookup below
      }
      if (!found) {
        found = INITIAL_COUPONS.find((c) => c.code === code) ?? null;
      }
      if (!found || !found.active) {
        setCouponError(`Coupon "${code}" is invalid or expired.`);
        return false;
      }
      const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      if (subtotal < found.minOrder) {
        setCouponError(`Add ₹${found.minOrder - subtotal} more to unlock ${code}.`);
        return false;
      }
      setAppliedCoupon(found);
      showToast(`Applied ${found.code}`);
      return true;
    },
    [cart, showToast]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    setCouponError(null);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const exists = wishlistIds.includes(productId);
      setWishlistIds((prev) =>
        exists ? prev.filter((id) => id !== productId) : [productId, ...prev]
      );
      showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      if (user) {
        const ref = doc(db, 'users', user.uid, 'wishlist', productId);
        try {
          if (exists) {
            await deleteDoc(ref);
          } else {
            await setDoc(ref, {
              userId: user.uid,
              productId,
              addedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          console.warn('Wishlist sync warning:', error);
        }
      }
    },
    [wishlistIds, user, showToast]
  );

  const markViewed = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 8));
  }, []);

  const totals = useMemo(
    () =>
      calculateCartTotals(
        cart,
        appliedCoupon,
        settings.freeDeliveryThreshold,
        settings.deliveryFee
      ),
    [cart, appliedCoupon, settings.freeDeliveryThreshold, settings.deliveryFee]
  );

  const publishedProducts = useMemo(
    () => products.filter((p) => p.published !== false),
    [products]
  );

  const value: StoreContextValue = {
    language,
    setLanguage,
    user,
    authReady,
    authBusy,
    authError,
    clearAuthError,
    isAdmin,
    signInWithGoogle,
    signInWithGoogleRedirect,
    signInWithEmail,
    registerWithEmail,
    sendReset,
    signOut,
    products,
    publishedProducts,
    categories,
    brands,
    settings,
    catalogSource,
    catalogLoading,
    refreshCatalog,
    seedFirestoreCatalog,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    appliedCoupon,
    couponError,
    applyCoupon,
    removeCoupon,
    totals,
    wishlistIds,
    toggleWishlist,
    recentlyViewedIds,
    markViewed,
    cartOpen,
    setCartOpen,
    conciergeOpen,
    setConciergeOpen,
    toast,
    showToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
