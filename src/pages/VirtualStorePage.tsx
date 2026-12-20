import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  LogOut,
  Play,
  RotateCcw,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { LightweightStoreFallback } from '../components/virtual-store/LightweightStoreFallback';
import {
  STORE_STOPS,
  type StoreMode,
  type StoreViewPhase,
} from '../components/virtual-store/storeConstants';
import { StoreScene3D } from '../components/virtual-store/StoreScene3D';
import { VideoWalkthroughViewer } from '../components/virtual-store/VideoWalkthroughViewer';
import { useStore } from '../context/StoreContext';

export default function VirtualStorePage() {
  const { language, categories, products } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialMode: StoreMode = searchParams.get('mode') === 'video' ? 'video' : '3d';
  const [mode, setMode] = useState<StoreMode>(initialMode);
  const [phase, setPhase] = useState<StoreViewPhase>('exterior');
  const [activeStopId, setActiveStopId] = useState<string>('entrance');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  const selectedProductCount = useMemo(() => {
    if (!selectedCategoryId) return 0;
    return products.filter((p) => p.categoryId === selectedCategoryId).length;
  }, [products, selectedCategoryId]);

  const handleEnterStore = () => {
    setSelectedCategoryId(null);
    setActiveStopId('entrance');
    setPhase('entering');
  };

  const handleEntered = useCallback(() => {
    setPhase('interior');
  }, []);

  const handleExitToExterior = () => {
    setSelectedCategoryId(null);
    setActiveStopId('entrance');
    setPhase('exterior');
  };

  const handleResetView = () => {
    setSelectedCategoryId(null);
    setResetSignal((n) => n + 1);
  };

  const handleSelectCategory = useCallback((categoryId: string) => {
    setActiveStopId(categoryId);
    setSelectedCategoryId(categoryId);
  }, []);

  const handleNavigateStop = (stopId: string, categoryId?: string) => {
    setActiveStopId(stopId);
    setSelectedCategoryId(categoryId || null);
    if (phase === 'exterior') {
      setPhase('entering');
    }
  };

  const handleWebGLUnavailable = useCallback(() => {
    setWebglFailed(true);
  }, []);

  return (
    <ErrorBoundary>
      <div className="fixed inset-0 z-40 bg-[#041F17] flex flex-col overflow-hidden">
        {/* Minimal Top Header Bar (solid/rgba surface, zero backdrop-blur over WebGL) */}
        <header className="h-14 shrink-0 bg-[#063729] border-b border-[#C6A25E]/30 px-3 sm:px-5 flex items-center justify-between gap-2 text-[#FAF8F3] z-30">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Back to storefront"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{language === 'ta' ? 'முகப்பு' : 'Home'}</span>
            </button>
            <BrandMark className="w-8 h-8 shrink-0 hidden sm:inline-flex" />
            <div className="min-w-0">
              <p className="font-display text-xs sm:text-sm font-semibold truncate leading-tight">
                AASIM SUPER MARKET
              </p>
              <p className="text-[10px] text-[#C6A25E] truncate leading-tight">
                {mode === 'video'
                  ? language === 'ta'
                    ? 'உண்மையான கடை காணொளி'
                    : 'Real Store Walkthrough'
                  : language === 'ta'
                  ? '3D மெய்நிகர் கடை (கருத்து காட்சி)'
                  : 'Interactive 3D Concept Tour'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex bg-[#04241B] border border-white/15 rounded-lg p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setMode('3d')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  mode === '3d' ? 'bg-[#C6A25E] text-[#063729]' : 'text-[#D6D2C6] hover:text-white'
                }`}
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => setMode('video')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  mode === 'video' ? 'bg-[#C6A25E] text-[#063729]' : 'text-[#D6D2C6] hover:text-white'
                }`}
              >
                <Play className="w-3 h-3" />
                <span>{language === 'ta' ? 'வீடியோ' : 'Video'}</span>
              </button>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A25E] text-[#063729] text-xs font-semibold hover:bg-[#D4B373] whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{language === 'ta' ? 'வாங்க' : 'Shop Now'}</span>
            </Link>
          </div>
        </header>

        {/* Main Viewport */}
        <div className="relative flex-1 min-h-0 overflow-hidden">
          {mode === 'video' ? (
            <VideoWalkthroughViewer
              onSwitchTo3D={() => setMode('3d')}
              onExit={() => navigate('/')}
            />
          ) : webglFailed ? (
            <LightweightStoreFallback onOpenVideo={() => setMode('video')} />
          ) : (
            <>
              <StoreScene3D
                phase={phase}
                activeStopId={activeStopId}
                resetSignal={resetSignal}
                language={language}
                onEntered={handleEntered}
                onSelectCategory={handleSelectCategory}
                onWebGLUnavailable={handleWebGLUnavailable}
              />

              {/* Subtle helper badge for touch/drag */}
              <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#063729]/88 border border-[#C6A25E]/40 text-[11px] text-[#FAF8F3] whitespace-nowrap">
                {phase === 'exterior'
                  ? language === 'ta'
                    ? 'பார்க்க இழுக்கவும் · உள்ளே செல்ல பொத்தானை அழுத்தவும்'
                    : 'Drag to orbit exterior · Tap ENTER STORE'
                  : phase === 'entering'
                  ? language === 'ta'
                    ? 'கடை திறக்கிறது...'
                    : 'Opening doors & entering store...'
                  : language === 'ta'
                  ? 'சுற்றி பார்க்க இழுக்கவும் · பிரிவைத் தட்டவும்'
                  : 'Drag to look around · Tap a department label'}
              </div>

              {/* Exterior Call-To-Action */}
              {phase === 'exterior' && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-col sm:flex-row items-center gap-2.5 w-[92vw] max-w-md justify-center">
                  <button
                    type="button"
                    onClick={handleEnterStore}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#063729] text-[#FAF8F3] border-2 border-[#C6A25E] text-sm font-semibold tracking-wide shadow-2xl hover:bg-[#0B4F3B] transition-colors cursor-pointer"
                  >
                    <DoorOpen className="w-4 h-4 text-[#C6A25E]" />
                    <span>{language === 'ta' ? 'கடைக்குள் செல்லவும்' : 'ENTER STORE'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('video')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#FAF8F3] text-[#063729] border border-[#D8D1C2] text-sm font-semibold shadow-xl hover:bg-white transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 text-[#063729]" />
                    <span>{language === 'ta' ? 'உண்மையான வீடியோ' : 'Real Video Tour'}</span>
                  </button>
                </div>
              )}

              {/* Selected Category Preview Card (wired directly to existing catalog!) */}
              {phase === 'interior' && selectedCategory && (
                <div className="absolute top-12 right-3 sm:right-5 z-20 w-[calc(100vw-24px)] max-w-[290px] bg-[#FAF8F3] text-[#161918] border border-[#C6A25E] rounded-xl p-4 shadow-2xl">
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9E7E3E]">
                        {language === 'ta' ? 'பிரிவு' : 'Department'}
                      </p>
                      <h3 className="font-display text-base font-semibold text-[#063729] leading-tight">
                        {language === 'ta' ? selectedCategory.nameTa : selectedCategory.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId(null)}
                      aria-label="Close category card"
                      className="p-1 text-[#666E6A] hover:text-[#063729] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#4B524F] leading-relaxed mb-3">
                    {language === 'ta' ? selectedCategory.descriptionTa : selectedCategory.description}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#666E6A] tabular-nums">
                      {selectedProductCount}{' '}
                      {language === 'ta' ? 'பொருட்கள்' : 'items available'}
                    </span>
                    <Link
                      to={`/shop?cat=${encodeURIComponent(selectedCategory.id)}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#063729] text-white text-xs font-medium hover:bg-[#0B4F3B]"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-[#C6A25E]" />
                      {language === 'ta' ? 'இப்போது வாங்க' : 'Shop Category'}
                    </Link>
                  </div>
                </div>
              )}

              {/* Unified Collapsible Bottom Control Dock (Interior Mode) */}
              {phase === 'interior' && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-[920px] flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => setControlsCollapsed((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#063729] border border-b-0 border-[#C6A25E]/40 text-[11px] font-medium text-[#FAF8F3] cursor-pointer"
                  >
                    {controlsCollapsed ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5 text-[#C6A25E]" />
                        <span>{language === 'ta' ? 'வழிசெலுத்தல் காட்டு' : 'Show Controls'}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5 text-[#C6A25E]" />
                        <span>{language === 'ta' ? 'மறை' : 'Hide Controls'}</span>
                      </>
                    )}
                  </button>

                  {!controlsCollapsed && (
                    <div className="w-full bg-[#063729]/95 border border-[#C6A25E]/40 rounded-xl p-2.5 shadow-2xl space-y-2">
                      {/* Horizontal scrollable aisle buttons for mobile Android friendliness */}
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        {STORE_STOPS.map((stop) => {
                          const isActive = activeStopId === stop.id;
                          return (
                            <button
                              key={stop.id}
                              type="button"
                              onClick={() => handleNavigateStop(stop.id, stop.categoryId)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                isActive
                                  ? 'bg-[#C6A25E] text-[#063729]'
                                  : 'bg-white/10 text-[#FAF8F3] hover:bg-white/20'
                              }`}
                            >
                              {language === 'ta' ? stop.labelTa : stop.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Utility actions row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleResetView}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-[#FAF8F3] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{language === 'ta' ? 'மீட்டமை' : 'Reset View'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setMode('video')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-[#FAF8F3] cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 text-[#C6A25E]" />
                            <span>{language === 'ta' ? 'உண்மையான வீடியோ' : 'Walkthrough Video'}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Link
                            to="/shop"
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C6A25E] text-[#063729] text-xs font-semibold hover:bg-[#D4B373]"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>{language === 'ta' ? 'வாங்க' : 'Shop Now'}</span>
                          </Link>
                          <button
                            type="button"
                            onClick={handleExitToExterior}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 hover:bg-white/10 text-xs text-[#FAF8F3] cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>{language === 'ta' ? 'வெளியேறு' : 'Exit Store'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </ErrorBoundary>
  );
}
