import { ArrowRight, Play, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { REAL_STORE_VIDEO_POSTER } from './storeConstants';

interface LightweightStoreFallbackProps {
  onOpenVideo: () => void;
}

export function LightweightStoreFallback({ onOpenVideo }: LightweightStoreFallbackProps) {
  const { language, categories } = useStore();

  return (
    <div className="w-full h-full overflow-y-auto bg-[#F8F6FC] text-[#1B1426] p-5 sm:p-10">
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-5">
          <div className="relative aspect-[9/16] max-w-[260px] mx-auto rounded-2xl overflow-hidden border border-[#D5C7E8] shadow-lg bg-[#32105F]">
            <img
              src={REAL_STORE_VIDEO_POSTER}
              alt="AASIM SUPER MARKET interior"
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={onOpenVideo}
              className="absolute inset-0 flex flex-col items-center justify-center bg-[#1D0B38]/40 hover:bg-[#1D0B38]/30 cursor-pointer"
            >
              <span className="w-14 h-14 rounded-full bg-[#32105F] border-2 border-[#D8C3F5] flex items-center justify-center">
                <Play className="w-6 h-6 text-white ml-0.5" />
              </span>
              <span className="mt-2.5 text-xs font-medium text-white bg-[#1D0B38]/75 px-3 py-1 rounded-full">
                {language === 'ta' ? 'உண்மையான கடை காணொளி' : 'Watch Real Store Video'}
              </span>
            </button>
          </div>
        </div>

        <div className="md:col-span-7 space-y-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#7138B8]">
            {language === 'ta' ? 'இலகுரக கடை காட்சி' : 'Lightweight Store Tour'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#32105F]">
            {language === 'ta'
              ? 'AASIM SUPER MARKET-ஐ பார்வையிடவும்'
              : 'Explore AASIM SUPER MARKET'}
          </h2>
          <p className="text-sm text-[#4F4560] leading-relaxed">
            {language === 'ta'
              ? 'உங்கள் சாதனத்தில் 3D (WebGL) கிடைக்கவில்லை. கீழேயுள்ள உண்மையான கடை காணொளியை பார்க்கலாம் அல்லது நேரடியாக பொருட்களை வாங்கலாம்.'
              : '3D graphics (WebGL) are unavailable on this device. Watch our real store video walkthrough or jump straight into any department below.'}
          </p>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/shop?cat=${encodeURIComponent(cat.id)}`}
                className="px-3.5 py-2 rounded-lg bg-white border border-[#D5C7E8] hover:border-[#32105F] text-xs font-medium text-[#32105F] transition-colors"
              >
                {language === 'ta' ? cat.nameTa : cat.name}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenVideo}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#32105F] text-white text-sm font-medium hover:bg-[#7138B8] cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4 text-[#D8C3F5]" />
              {language === 'ta' ? 'உண்மையான வீடியோ' : 'Watch Real Video'}
            </button>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#D5C7E8] bg-white text-[#32105F] text-sm font-medium hover:border-[#32105F] transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              {language === 'ta' ? 'இப்போது வாங்க' : 'Shop Now'}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
