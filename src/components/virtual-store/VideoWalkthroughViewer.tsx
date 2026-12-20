import {
  AlertCircle,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { REAL_STORE_VIDEO_POSTER, REAL_STORE_VIDEO_SRC } from './storeConstants';

interface VideoWalkthroughViewerProps {
  onSwitchTo3D: () => void;
  onExit: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function VideoWalkthroughViewer({ onSwitchTo3D, onExit }: VideoWalkthroughViewerProps) {
  const { language, categories } = useStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true); // Muted by default for mobile/browser compliance
  const [buffering, setBuffering] = useState(false);
  const [error, setError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
  }, [muted]);

  const togglePlay = async () => {
    const v = videoRef.current;
    if (!v) return;
    setError(false);
    if (v.paused || v.ended) {
      if (v.ended) v.currentTime = 0;
      try {
        await v.play();
      } catch {
        setError(true);
      }
    } else {
      v.pause();
    }
  };

  const handleReplay = async () => {
    const v = videoRef.current;
    if (!v) return;
    setError(false);
    v.currentTime = 0;
    try {
      await v.play();
    } catch {
      setError(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const next = Number(e.target.value);
    v.currentTime = next;
    setCurrentTime(next);
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.();
    }
  };

  return (
    <div
      ref={containerRef}
      className="w-full h-full bg-[#1D0B38] text-white flex flex-col lg:flex-row items-center justify-center overflow-hidden"
    >
      {/* Portrait Video Stage (optimized for 576x1280 mobile walkthrough video) */}
      <div className="relative flex-1 w-full h-full flex items-center justify-center p-3 sm:p-5 overflow-hidden">
        <div className="relative h-full max-h-[76vh] lg:max-h-[82vh] aspect-[9/16] max-w-full rounded-2xl overflow-hidden bg-black border border-[#D8C3F5]/35 shadow-2xl">
          <video
            ref={videoRef}
            poster={REAL_STORE_VIDEO_POSTER}
            preload="metadata"
            playsInline
            muted={muted}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onWaiting={() => setBuffering(true)}
            onCanPlay={() => setBuffering(false)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
            onError={() => {
              setBuffering(false);
              setError(true);
            }}
            onClick={togglePlay}
            className="w-full h-full object-cover cursor-pointer"
          >
            <source src={REAL_STORE_VIDEO_SRC} type="video/mp4" />
          </video>

          {/* Center Play Overlay when paused */}
          {!playing && !error && !buffering && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label={language === 'ta' ? 'வீடியோவை இயக்கு' : 'Play walkthrough video'}
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/30 hover:bg-black/20 transition-colors cursor-pointer"
            >
              <span className="w-16 h-16 rounded-full bg-[#32105F]/95 border-2 border-[#D8C3F5] flex items-center justify-center shadow-xl">
                <Play className="w-7 h-7 text-white ml-1" />
              </span>
              <span className="mt-3 px-3 py-1 rounded-full bg-[#1D0B38]/80 text-xs font-medium text-white">
                {language === 'ta' ? 'உண்மையான கடை காணொளி' : 'Tap to Play Real Store Tour'}
              </span>
            </button>
          )}

          {/* Buffering Spinner */}
          {buffering && !error && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#1D0B38]/40 pointer-events-none">
              <Loader2 className="w-8 h-8 text-[#D8C3F5] animate-spin" />
            </div>
          )}

          {/* Friendly Error State */}
          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#32105F]/95 p-6 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-[#D8C3F5]" />
              <p className="text-sm font-medium">
                {language === 'ta'
                  ? 'இணைய வேகம் குறைவாக இருப்பதால் வீடியோ ஏற்ற முடியவில்லை.'
                  : 'Could not load the store video on this connection.'}
              </p>
              <button
                type="button"
                onClick={handleReplay}
                className="px-4 py-2 rounded-lg bg-[#D8C3F5] text-[#1D0B38] text-xs font-semibold cursor-pointer"
              >
                {language === 'ta' ? 'மீண்டும் முயற்சி செய்' : 'Retry Video'}
              </button>
            </div>
          )}

          {/* Bottom Video Controls */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-3 space-y-2">
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              onChange={handleSeek}
              aria-label="Seek video"
              className="w-full h-1.5 accent-[#D8C3F5] cursor-pointer"
            />
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={playing ? 'Pause' : 'Play'}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleReplay}
                  aria-label="Replay"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <span className="tabular-nums text-[11px] text-[#EDE5FA] ml-1">
                  {formatTime(currentTime)} / {formatTime(duration || 43)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleFullscreen}
                aria-label="Toggle fullscreen"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Side / Bottom Shopping Panel */}
      <aside className="w-full lg:w-[360px] bg-[#32105F] border-t lg:border-t-0 lg:border-l border-[#D8C3F5]/25 p-4 sm:p-6 shrink-0 flex flex-col gap-4 overflow-y-auto max-h-[34vh] lg:max-h-full">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-wider uppercase text-[#D8C3F5]">
            {language === 'ta' ? 'நேரடி கடை சுற்றுலா' : 'Real Store Walkthrough'}
          </p>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
            AASIM SUPER MARKET
          </h2>
          <p className="text-xs text-[#CBBCE6] leading-relaxed">
            {language === 'ta'
              ? 'எங்கள் கடையின் உண்மையான உட்புறத்தை பாருங்கள். ஒலி இயல்பாக நிறுத்தப்பட்டுள்ளது.'
              : 'Recorded inside our Kadayanallur store. Video starts muted and streams on demand to save mobile data.'}
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#CBBCE6]">
            {language === 'ta' ? 'பிரிவுகளை வாங்குக' : 'Shop Departments'}
          </p>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/shop?cat=${encodeURIComponent(cat.id)}`}
                className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 hover:border-[#D8C3F5] text-xs font-medium text-white transition-colors"
              >
                {language === 'ta' ? cat.nameTa : cat.name}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-auto pt-2 flex flex-wrap gap-2">
          <Link
            to="/shop"
            className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-white text-[#32105F] text-xs font-semibold hover:bg-[#EEE7F8] transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{language === 'ta' ? 'இப்போது வாங்க' : 'Shop Now'}</span>
          </Link>
          <button
            type="button"
            onClick={onSwitchTo3D}
            className="px-3.5 py-2.5 rounded-lg border border-white/25 text-xs font-medium text-white hover:border-[#D8C3F5] cursor-pointer"
          >
            {language === 'ta' ? '3D கடை' : '3D Store'}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 px-3 py-2.5 rounded-lg border border-white/15 text-xs text-[#EDE5FA] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{language === 'ta' ? 'வெளியேறு' : 'Exit'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
