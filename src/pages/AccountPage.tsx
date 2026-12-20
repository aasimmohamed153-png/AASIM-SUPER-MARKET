import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { LogOut, MapPin, Trash2, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { db } from '../lib/firebase';
import { Address } from '../types/store';

export function AccountPage() {
  const {
    user,
    authReady,
    authBusy,
    authError: googleAuthError,
    isAdmin,
    language,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendReset,
    signOut,
    wishlistIds,
    products,
    showToast,
  } = useStore();

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrRecipient, setAddrRecipient] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('Chennai');
  const [addrPin, setAddrPin] = useState('600020');

  useEffect(() => {
    if (!user) return;
    setAddrRecipient(user.displayName || '');
    let cancelled = false;
    async function load() {
      try {
        const snap = await getDocs(query(collection(db, 'users', user!.uid, 'addresses'), limit(10)));
        if (!cancelled) {
          setAddresses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Address, 'id'>) })));
        }
      } catch {
        // non-blocking
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setBusy(true);
    try {
      if (authTab === 'login') {
        await signInWithEmail(email, password);
      } else if (authTab === 'register') {
        await registerWithEmail(name, email, password);
      } else {
        await sendReset(email);
        setAuthNotice('Password reset link sent to your email.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setAuthError(
          'Email/Password sign-in is not yet enabled in the Firebase Console. Please use Google Sign-In above, or enable Email/Password under Authentication → Sign-in method.'
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !/^[0-9]{6}$/.test(addrPin)) {
      showToast('Enter a valid 6-digit pincode.');
      return;
    }
    const id = `addr_${Date.now()}`;
    const payload = {
      userId: user.uid,
      label: addrLabel.trim().slice(0, 40) || 'Home',
      recipient: addrRecipient.trim().slice(0, 100),
      phone: addrPhone.trim().slice(0, 24),
      line1: addrLine1.trim().slice(0, 200),
      city: addrCity.trim().slice(0, 80),
      pincode: addrPin.trim(),
      isDefault: addresses.length === 0,
    };
    try {
      await setDoc(doc(db, 'users', user.uid, 'addresses', id), payload);
      setAddresses((prev) => [...prev, { id, ...payload }]);
      setAddrLine1('');
      setAddrPhone('');
      showToast('Address saved');
    } catch {
      showToast('Could not save address. Check all fields.');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!user) return;
    await deleteDoc(doc(db, 'users', user.uid, 'addresses', id));
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    showToast('Address deleted');
  };

  const handleSaveProfileLang = async () => {
    if (!user) return;
    try {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          userId: user.uid,
          displayName: (user.displayName || 'Customer').slice(0, 100),
          email: user.email || '',
          language,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Preferences synced');
    } catch {
      showToast('Unable to sync preferences right now.');
    }
  };

  if (!authReady) {
    return <div className="max-w-[960px] mx-auto px-4 py-16 text-sm text-[#4B524F]">Loading account...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-[460px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E4DFD2] rounded-2xl p-8 space-y-6">
          <div className="text-center space-y-1.5">
            <BrandMark className="w-12 h-12 mx-auto mb-2" />
            <p className="text-xs font-medium text-[#9E7E3E]">AASIM SUPER MARKET</p>
            <h1 className="font-display text-2xl font-semibold text-[#063729]">Customer Account</h1>
            <p className="text-xs text-[#4B524F] mt-1">
              Sign in for order tracking, saved addresses, and Emerald Gold benefits.
            </p>
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={signInWithGoogle}
            className="w-full py-3 bg-[#063729] text-white text-sm font-medium rounded-lg hover:bg-[#0B4F3B] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {authBusy ? 'Opening Google Sign-In...' : 'Continue with Google'}
          </button>
          {googleAuthError && (
            <p role="alert" className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 leading-relaxed">
              {googleAuthError}
            </p>
          )}

          <div className="flex items-center gap-3 text-[11px] text-[#7E8581]">
            <div className="flex-1 h-px bg-[#E4DFD2]" />
            <span>or email</span>
            <div className="flex-1 h-px bg-[#E4DFD2]" />
          </div>

          <div className="flex gap-1 p-1 bg-[#F2EEE4] rounded-lg text-xs">
            {(
              [
                { id: 'login', label: 'Sign In' },
                { id: 'register', label: 'Register' },
                { id: 'reset', label: 'Reset' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setAuthTab(tab.id);
                  setAuthError('');
                }}
                className={`flex-1 py-1.5 rounded-md font-medium cursor-pointer ${
                  authTab === tab.id ? 'bg-white text-[#063729] shadow-sm' : 'text-[#4B524F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authTab === 'register' && (
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
              />
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
            />
            {authTab !== 'reset' && (
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
              />
            )}
            {authError && <p className="text-xs text-[#B91C1C] leading-relaxed">{authError}</p>}
            {authNotice && <p className="text-xs text-[#0B4F3B]">{authNotice}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#161918] text-white text-sm font-medium rounded-lg hover:bg-[#063729] cursor-pointer disabled:opacity-50"
            >
              {busy
                ? 'Please wait...'
                : authTab === 'login'
                ? 'Sign In'
                : authTab === 'register'
                ? 'Create Account'
                : 'Send Reset Link'}
            </button>
          </form>

          <p className="text-[11px] text-[#666E6A] leading-relaxed text-center">
            Phone OTP and Email/Password providers can be enabled directly in Firebase Console → Authentication → Sign-in method.
          </p>
        </div>
      </div>
    );
  }

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="bg-white border border-[#E4DFD2] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#063729] text-[#C6A25E] flex items-center justify-center">
            <UserIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#063729]">
              {user.displayName || 'Customer'}
            </h1>
            <p className="text-xs text-[#4B524F]">
              {user.email} · {isAdmin ? 'Store Administrator' : 'Verified Customer'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveProfileLang}
            className="px-4 py-2 text-xs font-medium border border-[#D8D1C2] rounded-lg hover:border-[#063729] cursor-pointer"
          >
            Sync Preferences
          </button>
          {isAdmin && (
            <Link
              to="/admin"
              className="px-4 py-2 text-xs font-medium bg-[#C6A25E] text-[#06241B] rounded-lg"
            >
              Open Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#D8D1C2] text-[#B91C1C] rounded-lg hover:bg-[#FEF2F2] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Saved Addresses */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-[#E4DFD2] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#063729]">
            <MapPin className="w-5 h-5" />
            <h2 className="font-display text-lg font-semibold">Add Delivery Address</h2>
          </div>
          <form onSubmit={handleSaveAddress} className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <input
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Label (Home / Office)"
                className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
              />
              <input
                required
                value={addrRecipient}
                onChange={(e) => setAddrRecipient(e.target.value)}
                placeholder="Recipient Name"
                className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
              />
            </div>
            <input
              required
              value={addrPhone}
              onChange={(e) => setAddrPhone(e.target.value)}
              placeholder="Phone Number"
              className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
            />
            <input
              required
              value={addrLine1}
              onChange={(e) => setAddrLine1(e.target.value)}
              placeholder="Street Address & Landmark"
              className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder="City"
                className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg"
              />
              <input
                required
                maxLength={6}
                value={addrPin}
                onChange={(e) => setAddrPin(e.target.value)}
                placeholder="6-digit Pincode"
                className="px-3 py-2 bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#063729] text-white text-xs font-medium rounded-lg hover:bg-[#0B4F3B] cursor-pointer"
            >
              Save Address
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#063729]">Saved Addresses</h2>
          {addresses.length === 0 ? (
            <p className="text-sm text-[#666E6A]">No saved addresses yet.</p>
          ) : (
            addresses.map((a) => (
              <div
                key={a.id}
                className="bg-white border border-[#E4DFD2] rounded-xl p-5 flex items-start justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-semibold text-[#9E7E3E] mb-1">{a.label}</p>
                  <p className="font-display text-sm font-semibold text-[#063729]">{a.recipient}</p>
                  <p className="text-xs text-[#4B524F] mt-0.5">
                    {a.line1}, {a.city} – {a.pincode}
                  </p>
                  <p className="text-xs text-[#666E6A] mt-0.5 tabular-nums">{a.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(a.id)}
                  className="text-[#7E8581] hover:text-[#B91C1C] cursor-pointer"
                  aria-label="Delete address"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Wishlist */}
      <section className="pt-8 border-t border-[#E4DFD2]">
        <h2 className="font-display text-2xl font-semibold text-[#063729] mb-6">
          Saved Wishlist ({wishlistProducts.length})
        </h2>
        {wishlistProducts.length === 0 ? (
          <p className="text-sm text-[#666E6A]">
            Tap the heart icon on any product to save it for later.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {wishlistProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
