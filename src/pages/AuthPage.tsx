import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { extractAuthErrorCode } from '../lib/firebase';

type AuthMode = 'signin' | 'join' | 'forgot';

function friendlyAuthError(err: unknown): string {
  const code = extractAuthErrorCode(err);
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network connection issue. Please check your internet and retry.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete your request. Please try again.';
  }
}

export function AuthPage() {
  const {
    user,
    authReady,
    authBusy,
    authError: googleAuthError,
    clearAuthError,
    language,
    setLanguage,
    signInWithEmail,
    registerWithEmail,
    signInWithGoogle,
    sendReset,
  } = useStore();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [focusedField, setFocusedField] = useState<number>(0);

  // Shared / Sign In fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Join fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Smooth redirect for already authenticated sessions or after successful auth
  useEffect(() => {
    if (authReady && user) {
      navigate('/', { replace: true });
    }
  }, [authReady, user, navigate]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setNotice('');
    clearAuthError();
    setFocusedField(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    clearAuthError();

    const cleanEmail = email.trim();
    const emailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail);

    if (mode === 'forgot') {
      if (!emailValid) {
        setError('Please enter a valid email address.');
        return;
      }
      setBusy(true);
      try {
        await sendReset(cleanEmail);
        setNotice('Password reset link sent. Please check your inbox and spam folder.');
      } catch (err) {
        setError(friendlyAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signin') {
      if (!emailValid) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!password) {
        setError('Please enter your password.');
        return;
      }
      setBusy(true);
      try {
        await signInWithEmail(cleanEmail, password);
        navigate('/', { replace: true });
      } catch (err) {
        setError(friendlyAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    // Join / Registration validation
    const cleanName = fullName.trim();
    const cleanMobile = mobile.trim();
    const digitsOnly = cleanMobile.replace(/\D/g, '');

    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!emailValid) {
      setError('Please enter a valid email address.');
      return;
    }
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      setError('Please enter a valid mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await registerWithEmail(cleanName, cleanEmail, password, cleanMobile);
      navigate('/', { replace: true });
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen w-full neu-bg flex items-center justify-center px-4">
        <div className="relative w-28 h-28 rounded-full neu-inset flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full neu-ring-fast"
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="51"
              fill="none"
              stroke="#C5A56A"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="68 255"
            />
          </svg>
          <div className="w-[74px] h-[74px] rounded-full neu-raised flex items-center justify-center p-3.5">
            <img
              src="/asm-logo-mark.png"
              alt="AASIM SUPER MARKET"
              width={640}
              height={474}
              className="w-full h-full object-contain brightness-0 opacity-85"
            />
          </div>
        </div>
      </div>
    );
  }

  const displayError = error || googleAuthError || '';
  const isWorking = busy || authBusy;

  const heading =
    mode === 'signin'
      ? language === 'ta'
        ? 'மீண்டும் வருக'
        : 'Welcome Back'
      : mode === 'join'
      ? language === 'ta'
        ? 'கணக்கை உருவாக்கு'
        : 'Create Account'
      : language === 'ta'
      ? 'கடவுச்சொல் மீட்பு'
      : 'Reset Password';

  const subtitle =
    mode === 'signin'
      ? language === 'ta'
        ? 'உங்கள் ஆசிம் சூப்பர் மார்க்கெட் கணக்கில் உள்நுழையவும்'
        : 'Sign in to your AASIM SUPER MARKET account'
      : mode === 'join'
      ? language === 'ta'
        ? 'ஆசிம் சூப்பர் மார்க்கெட்டில் இன்று இணையுங்கள்'
        : 'Join AASIM SUPER MARKET for fresh delivery'
      : language === 'ta'
      ? 'மீட்பு இணைப்பைப் பெற மின்னஞ்சலை உள்ளிடவும்'
      : 'Enter your email to receive a secure reset link';

  return (
    <div className="min-h-screen w-full overflow-x-hidden neu-bg relative flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      {/* Subtle floating top-right language toggle pill echoing the reference screenshot */}
      <div className="w-full max-w-[440px] flex justify-end mb-5 sm:mb-6">
        <div
          className="neu-inset rounded-full p-1 inline-flex items-center gap-0.5 text-[11px] font-medium"
          role="group"
          aria-label="Language"
        >
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
              language === 'en' ? 'neu-raised-sm text-[#222222] font-semibold' : 'text-[#888888] hover:text-[#222222]'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLanguage('ta')}
            className={`px-3 py-1 rounded-full transition-all cursor-pointer font-tamil ${
              language === 'ta' ? 'neu-raised-sm text-[#222222] font-semibold' : 'text-[#888888] hover:text-[#222222]'
            }`}
          >
            தமிழ்
          </button>
        </div>
      </div>

      {/* Main Soft Neumorphic Card */}
      <motion.main
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[440px] rounded-[36px] neu-card px-6 py-8 sm:px-9 sm:py-10"
      >
        {/* Top Segmented Toggle: Sign In / Join */}
        <div
          className="relative grid grid-cols-2 p-1.5 rounded-full neu-inset max-w-[260px] mx-auto mb-8"
          role="tablist"
          aria-label="Authentication mode"
        >
          <motion.div
            layout
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`absolute top-1.5 bottom-1.5 w-[calc(50%-6px)] rounded-full neu-raised-sm ${
              mode === 'join' ? 'left-[calc(50%+3px)]' : 'left-1.5'
            }`}
          />
          <button
            type="button"
            role="tab"
            aria-selected={mode !== 'join'}
            onClick={() => switchMode('signin')}
            className={`relative z-10 py-2 text-xs sm:text-[13px] tracking-tight rounded-full transition-colors cursor-pointer ${
              mode !== 'join' ? 'text-[#222222] font-semibold' : 'text-[#888888] font-medium hover:text-[#555555]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'join'}
            onClick={() => switchMode('join')}
            className={`relative z-10 py-2 text-xs sm:text-[13px] tracking-tight rounded-full transition-colors cursor-pointer ${
              mode === 'join' ? 'text-[#222222] font-semibold' : 'text-[#888888] font-medium hover:text-[#555555]'
            }`}
          >
            Join
          </button>
        </div>

        {/* Circular 3D Neumorphic ASM Emblem with Subtle Rotating Champagne Gold Arc */}
        <div className="flex justify-center mb-7">
          <div className="relative w-[132px] h-[132px] sm:w-[144px] sm:h-[144px] rounded-full neu-inset flex items-center justify-center">
            <svg
              viewBox="0 0 144 144"
              className={`absolute inset-0 w-full h-full ${isWorking ? 'neu-ring-fast' : 'neu-ring-slow'}`}
              aria-hidden="true"
            >
              <circle
                cx="72"
                cy="72"
                r="62"
                fill="none"
                stroke="#C5A56A"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray="66 324"
              />
            </svg>
            <div className="relative w-[90px] h-[90px] sm:w-[98px] sm:h-[98px] rounded-full neu-raised flex items-center justify-center p-4">
              <img
                src="/asm-logo-mark.png"
                alt="AASIM SUPER MARKET logo"
                width={640}
                height={474}
                className="w-full h-full object-contain brightness-0 opacity-[0.88] select-none"
                decoding="async"
              />
            </div>
          </div>
        </div>

        {/* Heading & Subtitle */}
        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="text-center mb-7"
          >
            <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] text-[#222222] leading-tight mb-1.5">
              {heading}
            </h1>
            <p className="text-[13px] text-[#888888] leading-relaxed">
              {subtitle}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-3.5"
            >
              {mode === 'join' && (
                <div className="neu-inset neu-inset-focus rounded-2xl px-4 py-3 flex items-center gap-3 transition-shadow">
                  <UserIcon className="w-[18px] h-[18px] text-[#888888] shrink-0" strokeWidth={1.6} />
                  <div className="flex-1 min-w-0">
                    <label htmlFor="auth-name" className="block text-[10px] font-medium text-[#888888] leading-none mb-1">
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onFocus={() => setFocusedField(0)}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full bg-transparent text-sm font-medium text-[#222222] placeholder:text-[#B0AEA8] neu-input-focus"
                    />
                  </div>
                </div>
              )}

              {/* Email Field */}
              <div className="neu-inset neu-inset-focus rounded-2xl px-4 py-3 flex items-center gap-3 transition-shadow">
                <Mail className="w-[18px] h-[18px] text-[#888888] shrink-0" strokeWidth={1.6} />
                <div className="flex-1 min-w-0">
                  <label htmlFor="auth-email" className="block text-[10px] font-medium text-[#888888] leading-none mb-1">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onFocus={() => setFocusedField(mode === 'join' ? 1 : 0)}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-transparent text-sm font-medium text-[#222222] placeholder:text-[#B0AEA8] neu-input-focus"
                  />
                </div>
              </div>

              {mode === 'join' && (
                <div className="neu-inset neu-inset-focus rounded-2xl px-4 py-3 flex items-center gap-3 transition-shadow">
                  <Phone className="w-[18px] h-[18px] text-[#888888] shrink-0" strokeWidth={1.6} />
                  <div className="flex-1 min-w-0">
                    <label htmlFor="auth-mobile" className="block text-[10px] font-medium text-[#888888] leading-none mb-1">
                      Mobile Number
                    </label>
                    <input
                      id="auth-mobile"
                      type="tel"
                      autoComplete="tel"
                      value={mobile}
                      onFocus={() => setFocusedField(1)}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full bg-transparent text-sm font-medium text-[#222222] placeholder:text-[#B0AEA8] neu-input-focus tabular-nums"
                    />
                  </div>
                </div>
              )}

              {mode !== 'forgot' && (
                <div className="neu-inset neu-inset-focus rounded-2xl px-4 py-3 flex items-center gap-3 transition-shadow">
                  <Lock className="w-[18px] h-[18px] text-[#888888] shrink-0" strokeWidth={1.6} />
                  <div className="flex-1 min-w-0">
                    <label htmlFor="auth-password" className="block text-[10px] font-medium text-[#888888] leading-none mb-1">
                      Password
                    </label>
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'join' ? 'new-password' : 'current-password'}
                      value={password}
                      onFocus={() => setFocusedField(mode === 'join' ? 2 : 1)}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'join' ? 'Minimum 6 characters' : 'Enter password'}
                      className="w-full bg-transparent text-sm font-medium text-[#222222] placeholder:text-[#B0AEA8] neu-input-focus"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="p-1 text-[#888888] hover:text-[#222222] transition-colors cursor-pointer shrink-0"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {mode === 'join' && (
                <div className="neu-inset neu-inset-focus rounded-2xl px-4 py-3 flex items-center gap-3 transition-shadow">
                  <Lock className="w-[18px] h-[18px] text-[#888888] shrink-0" strokeWidth={1.6} />
                  <div className="flex-1 min-w-0">
                    <label htmlFor="auth-confirm" className="block text-[10px] font-medium text-[#888888] leading-none mb-1">
                      Confirm Password
                    </label>
                    <input
                      id="auth-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onFocus={() => setFocusedField(2)}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full bg-transparent text-sm font-medium text-[#222222] placeholder:text-[#B0AEA8] neu-input-focus"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="p-1 text-[#888888] hover:text-[#222222] transition-colors cursor-pointer shrink-0"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Forgot Password / Back link */}
          <div className="flex items-center justify-end px-1">
            {mode === 'signin' && (
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="text-xs font-medium text-[#888888] hover:text-[#A8894F] transition-colors cursor-pointer"
              >
                Forgot password?
              </button>
            )}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#888888] hover:text-[#222222] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            )}
          </div>

          {/* Feedback messages */}
          {displayError && (
            <p
              role="alert"
              className="text-xs text-[#9B4444] bg-[#EFE9E6] border border-[#DFCFCB] rounded-xl px-3.5 py-2.5 text-center leading-relaxed"
            >
              {displayError}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="text-xs text-[#6B5A37] bg-[#F2EEE4] border border-[#DFD5BC] rounded-xl px-3.5 py-2.5 text-center leading-relaxed"
            >
              {notice}
            </p>
          )}

          {/* Reference Signature Minimal 3-Dot Indicator */}
          <div className="flex items-center justify-center gap-1.5 pt-2 pb-1" aria-hidden="true">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-[4px] rounded-full transition-all duration-300 ${
                  idx === focusedField ? 'w-4 bg-[#C5A56A]' : 'w-1.5 bg-[#D4D1CA]'
                }`}
              />
            ))}
          </div>

          {/* Submit Control */}
          <div className="flex flex-col items-center pt-2 gap-4">
            {mode === 'join' ? (
              <button
                type="submit"
                disabled={isWorking}
                className="w-full h-[54px] rounded-full neu-btn-pill text-sm font-semibold text-[#222222] inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#C5A56A]" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <span>Create Account</span>
                    <ArrowRight className="w-4 h-4 text-[#A8894F]" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="submit"
                disabled={isWorking}
                aria-label={mode === 'signin' ? 'Sign In' : 'Send Reset Link'}
                className="w-[72px] h-[72px] rounded-full neu-btn-circle flex items-center justify-center text-[#222222] disabled:opacity-60 cursor-pointer"
              >
                {busy ? (
                  <Loader2 className="w-6 h-6 animate-spin text-[#C5A56A]" strokeWidth={2} />
                ) : (
                  <ArrowRight className="w-6 h-6" strokeWidth={1.85} />
                )}
              </button>
            )}

            {/* Existing Google customer accounts preserved discreetly */}
            {mode !== 'forgot' && (
              <button
                type="button"
                disabled={isWorking}
                onClick={signInWithGoogle}
                className="text-xs font-medium text-[#777777] hover:text-[#222222] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <span className="w-4 h-4 rounded-full border border-[#D4D1CA] inline-flex items-center justify-center text-[10px] font-bold text-[#444444]">
                  G
                </span>
                <span>{authBusy ? 'Connecting...' : 'Continue with Google'}</span>
              </button>
            )}
          </div>
        </form>

        {/* Privacy & Security micro footer */}
        <div className="mt-7 pt-5 border-t border-[#E1DFD9] text-center space-y-2">
          <p className="inline-flex items-center justify-center gap-1.5 text-[11px] text-[#888888]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C5A56A] shrink-0" />
            <span>Protected by Firebase Authentication · Private & encrypted</span>
          </p>
          <div>
            <Link
              to="/admin"
              className="text-[11px] text-[#9A9892] hover:text-[#222222] transition-colors"
            >
              Admin Console
            </Link>
          </div>
        </div>
      </motion.main>
    </div>
  );
}
