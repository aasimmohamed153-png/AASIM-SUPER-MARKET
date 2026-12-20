import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_KEY = 'aasim_pwa_prompt_dismissed_v1';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu' | 'footer' | 'banner';
  onAction?: () => void;
}

export function PWAInstallButton({ variant = 'header', onAction }: PWAInstallButtonProps) {
  const { language } = useStore();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (isInstalled) {
    return null;
  }

  const label = language === 'ta' ? 'செயலியை நிறுவுக' : 'Install App';
  const iosLabel = language === 'ta' ? 'முகப்புத் திரையில் சேர்' : 'Install App';

  const handleInstall = async () => {
    if (isInstallable) {
      await install();
      onAction?.();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const handleDismissBanner = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const iosModal = showIOSGuide ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E4DFD2] p-6 shadow-xl text-[#161918]">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="AASIM STORE"
              className="w-10 h-10 rounded-xl shrink-0"
            />
            <div>
              <h3 id="ios-install-title" className="font-display text-base font-semibold text-[#063729]">
                {language === 'ta' ? 'AASIM STORE-ஐ நிறுவுக' : 'Install AASIM STORE'}
              </h3>
              <p className="text-[11px] text-[#666E6A]">iPhone / iPad Safari</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            aria-label="Close"
            className="p-1 text-[#666E6A] hover:text-[#063729] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="space-y-2.5 text-sm text-[#4B524F] leading-relaxed my-4">
          <li className="flex items-start gap-2">
            <span className="font-semibold text-[#063729]">1.</span>
            <span>
              {language === 'ta' ? 'Safari கீழே உள்ள ' : 'Tap the '}
              <strong className="inline-flex items-center gap-1 text-[#063729]">
                <Share className="w-3.5 h-3.5" /> Share
              </strong>
              {language === 'ta' ? ' பொத்தானை அழுத்தவும்.' : ' button in your Safari toolbar.'}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-semibold text-[#063729]">2.</span>
            <span>
              {language === 'ta'
                ? 'கீழே நகர்த்தி "Add to Home Screen" என்பதைத் தேர்ந்தெடுக்கவும்.'
                : 'Scroll down and tap "Add to Home Screen".'}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-semibold text-[#063729]">3.</span>
            <span>
              {language === 'ta' ? '"Add" என்பதைத் தட்டவும்.' : 'Tap "Add" to launch AASIM STORE like an app.'}
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={() => setShowIOSGuide(false)}
          className="w-full py-2.5 rounded-lg bg-[#063729] text-[#FAF8F3] text-sm font-medium hover:bg-[#0B4F3B] cursor-pointer"
        >
          {language === 'ta' ? 'புரிந்தது' : 'Got it'}
        </button>
      </div>
    </div>
  ) : null;

  // Floating Android/Chromium install banner (only shown when browser signals installability)
  if (variant === 'banner') {
    if (!isInstallable || dismissed) return null;
    return (
      <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-[360px] z-40 no-print">
        <div className="bg-[#063729] text-[#FAF8F3] border border-[#C6A25E]/40 rounded-2xl p-3.5 shadow-xl flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt="AASIM STORE"
            className="w-11 h-11 rounded-xl shrink-0 border border-white/10"
          />
          <div className="flex-1 min-w-0">
            <p className="font-display text-sm font-semibold leading-tight truncate">
              AASIM SUPER MARKET
            </p>
            <p className="text-[11px] text-[#D6D2C6] leading-snug mt-0.5">
              {language === 'ta'
                ? 'வேகமான ஷாப்பிங்கிற்காக உங்கள் மொபைலில் நிறுவவும்.'
                : 'Install for quick home-screen access.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C6A25E] text-[#063729] text-xs font-semibold hover:bg-[#D4B373] transition-colors shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{language === 'ta' ? 'நிறுவு' : 'Install'}</span>
          </button>
          <button
            type="button"
            onClick={handleDismissBanner}
            aria-label="Dismiss install prompt"
            className="p-1 text-white/60 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  if (variant === 'menu') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstall}
          className="mt-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#063729] text-[#FAF8F3] text-sm font-medium hover:bg-[#0B4F3B] cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#C6A25E]" />
          <span>{isInstallable ? label : iosLabel}</span>
        </button>
        {iosModal}
      </>
    );
  }

  if (variant === 'footer') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstall}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#C6A25E]/60 text-[#C6A25E] hover:bg-[#C6A25E]/10 text-xs font-medium transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isInstallable ? label : iosLabel}</span>
        </button>
        {iosModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#C6A25E] hover:text-white whitespace-nowrap cursor-pointer"
      >
        <Download className="w-3 h-3" />
        <span>{isInstallable ? label : iosLabel}</span>
      </button>
      {iosModal}
    </>
  );
}
