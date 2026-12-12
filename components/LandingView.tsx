import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  COMPLIANCE_TODO_BEFORE_LAUNCH,
  SUPPORTED_LANGUAGES,
  TRAVELER_TYPES_META,
  splitDestinationsByTier,
} from '../lib/config';
import { useI18n } from '../lib/i18n';
import { hasPlaceAndLanguageSelected } from '../lib/matching';
import { UNSEEN_AP_ATTRACTIONS } from '../lib/unseenApAttractions';
import type { Destination, Review, TravelerType } from '../types/sushachaar';

export function LandingView({
  destinations,
  reviews,
  onSearchGuides,
  onSelectDestination,
  onOpenPlanner,
  onOpenGuideHub,
}: {
  destinations: Destination[];
  reviews: Review[];
  onSearchGuides: (params: {
    destinationId: string;
    languageName: string;
    travelerType: TravelerType;
  }) => void;
  onSelectDestination: (slug: string) => void;
  onOpenPlanner: () => void;
  onOpenGuideHub: () => void;
}) {
  const { t } = useI18n();
  const [selectedDestId, setSelectedDestId] = useState('');
  const [selectedLang, setSelectedLang] = useState('');
  const [selectedTravelerType, setSelectedTravelerType] = useState<TravelerType>('international');
  const [selectionPrompt, setSelectionPrompt] = useState<string | null>(null);
  const [cityTierFilter, setCityTierFilter] = useState<'all' | 'major' | 'minor'>('all');
  const [showTodo, setShowTodo] = useState(false);

  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightPaused, setSpotlightPaused] = useState(false);

  const { major: majorCities, minor: minorCities } = splitDestinationsByTier(destinations);
  const filteredDestinations =
    cityTierFilter === 'major'
      ? majorCities
      : cityTierFilter === 'minor'
        ? minorCities
        : destinations;

  useEffect(() => {
    if (spotlightPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % UNSEEN_AP_ATTRACTIONS.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [spotlightPaused]);

  const activeSpot = UNSEEN_AP_ATTRACTIONS[spotlightIndex] || UNSEEN_AP_ATTRACTIONS[0];

  const faqs = [
    {
      q: 'Are Sushachaar guides licensed ASI monument guides?',
      a: 'No. Sushachaar guides are 18+ college-verified local companion guides for language translation, navigation, food discovery, and cultural orientation. They are not officially licensed monument guides.',
    },
    {
      q: 'Can Tirupati guides arrange temple darshan tickets?',
      a: 'Never. In Tirupati, Sushachaar companions assist solely with local language translation, official APSRTC/TTD counter directions, and town navigation. Book darshan passes only on official TTD channels.',
    },
    {
      q: 'How are student guides verified?',
      a: 'Level 1 checks mobile + college email OTP. Level 2 adds private student ID + live selfie review, a safety/etiquette quiz, Code of Conduct acceptance, and human Admin approval. Level 3 Trusted is auto-awarded at 3+ completed trips with 4.0+ average rating.',
    },
    {
      q: 'Why do Araku guides say they are based in Visakhapatnam?',
      a: 'Most college students studying near Araku attend universities in Visakhapatnam (~115 km away) and lead organized day-trip packs starting from Vizag station or Maddilapalem.',
    },
  ];

  return (
    <div className="space-y-14 pb-16">
      {/* HERO SECTION — STUDENTS AS THE MAIN GUIDE FEATURE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-10 animate-sushachaar-reveal">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between bg-[#0B0B10] border border-[#24242F] rounded-2xl p-6 sm:p-10">
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#FB923C] tracking-wide mb-2 sm:mb-3">
                Students as Your Guide · 18+ College-Verified Local Companions
              </p>
              <h1
                className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#FAFAFA] leading-[1.06]"
                style={{ textWrap: 'balance' }}
              >
                {t.hero.headline}
              </h1>
              <p className="mt-3 sm:mt-4 text-base sm:text-lg font-medium text-[#D4D4DC] leading-relaxed max-w-2xl">
                {t.hero.subhead}
              </p>

              {/* Key Student Companion Highlights (clean hairline row, no pills) */}
              <div className="mt-5 pt-4 border-t border-[#22222B] grid grid-cols-3 gap-4">
                <div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono text-[#FB923C] tabular-nums">
                    18+ KYC
                  </div>
                  <div className="text-xs font-semibold text-[#A1A1B0]">
                    College ID &amp; selfie checked
                  </div>
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono text-[#FAFAFA] tabular-nums">
                    10
                  </div>
                  <div className="text-xs font-semibold text-[#A1A1B0]">
                    Languages spoken directly
                  </div>
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono text-emerald-400 tabular-nums">
                    Direct
                  </div>
                  <div className="text-xs font-semibold text-[#A1A1B0]">
                    Earnings support students
                  </div>
                </div>
              </div>
            </div>

            {/* Hero Student Guide Finder (Gated until Place + Language selected) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!hasPlaceAndLanguageSelected(selectedDestId, selectedLang)) {
                  setSelectionPrompt(
                    'Please select both a destination and your preferred guide language to view available student guides.',
                  );
                  return;
                }
                setSelectionPrompt(null);
                onSearchGuides({
                  destinationId: selectedDestId,
                  languageName: selectedLang,
                  travelerType: selectedTravelerType,
                });
              }}
              className="mt-6 pt-5 border-t border-[#24242F] space-y-3 sm:space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                <div>
                  <label
                    htmlFor="hero-dest"
                    className="block text-xs font-bold text-[#FAFAFA] mb-1.5"
                  >
                    {t.hero.destLabel}
                  </label>
                  <select
                    id="hero-dest"
                    value={selectedDestId}
                    onChange={(e) => {
                      setSelectedDestId(e.target.value);
                      if (selectionPrompt) setSelectionPrompt(null);
                    }}
                    className="w-full h-11 px-3 text-sm font-semibold bg-[#13131A] border border-[#2C2C38] rounded-lg focus:outline-none focus:border-[#FB923C] text-[#FAFAFA]"
                  >
                    <option value="">Select destination...</option>
                    <optgroup label="Major Cities">
                      {majorCities.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.stateRegion})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Minor Cities &amp; Heritage Towns">
                      {minorCities.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.stateRegion})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hero-lang"
                    className="block text-xs font-bold text-[#FAFAFA] mb-1.5"
                  >
                    {t.hero.langLabel}
                  </label>
                  <select
                    id="hero-lang"
                    value={selectedLang}
                    onChange={(e) => {
                      setSelectedLang(e.target.value);
                      if (selectionPrompt) setSelectionPrompt(null);
                    }}
                    className="w-full h-11 px-3 text-sm font-semibold bg-[#13131A] border border-[#2C2C38] rounded-lg focus:outline-none focus:border-[#FB923C] text-[#FAFAFA]"
                  >
                    <option value="">Select language...</option>
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hero-type"
                    className="block text-xs font-bold text-[#FAFAFA] mb-1.5"
                  >
                    {t.hero.typeLabel}
                  </label>
                  <select
                    id="hero-type"
                    value={selectedTravelerType}
                    onChange={(e) => setSelectedTravelerType(e.target.value as TravelerType)}
                    className="w-full h-11 px-3 text-sm font-semibold bg-[#13131A] border border-[#2C2C38] rounded-lg focus:outline-none focus:border-[#FB923C] text-[#FAFAFA]"
                  >
                    {TRAVELER_TYPES_META.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectionPrompt ? (
                <p role="alert" className="text-xs font-bold text-[#FB923C]">
                  {selectionPrompt}
                </p>
              ) : (
                <p className="text-xs font-medium text-[#A1A1B0]">
                  To protect student privacy, individual student guide profiles unlock after selecting your destination and spoken language.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#F97316] hover:to-[#EA580C] text-white text-sm font-bold transition-all whitespace-nowrap shrink-0 shadow-sm hover:-translate-y-0.5"
                >
                  <span>{t.hero.searchCta}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenGuideHub}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#14141C] border border-[#2E2E3A] hover:border-[#FB923C] text-[#FAFAFA] text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Become a Student Guide</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenPlanner}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-[#D4D4DC] hover:text-[#FB923C] text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
                  <span>{t.hero.plannerCta}</span>
                </button>
              </div>
            </form>
          </div>

          {/* UNSEEN AP ATTRACTIONS ANIMATED HERO SPOTLIGHT (NO CHARMINAR) */}
          <div
            className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#262632] min-h-[340px] lg:min-h-[480px] bg-[#08080B] flex flex-col justify-between"
            aria-label="Unseen attractions in Andhra Pradesh spotlight"
          >
            <img
              key={activeSpot.id}
              src={activeSpot.imageUrl}
              alt={`${activeSpot.name} in ${activeSpot.district}`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover animate-sushachaar-kenburns"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/55 to-[#050507]/45" />

            {/* Top Spotlight Bar */}
            <div className="relative z-10 p-5 flex items-center justify-between gap-3">
              <div className="text-xs font-bold text-[#FB923C] tracking-wide">
                Unseen Andhra Pradesh · {spotlightIndex + 1} / {UNSEEN_AP_ATTRACTIONS.length}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSpotlightIndex(
                      (prev) => (prev - 1 + UNSEEN_AP_ATTRACTIONS.length) % UNSEEN_AP_ATTRACTIONS.length,
                    )
                  }
                  aria-label="Previous unseen AP attraction"
                  className="p-2 rounded-lg bg-[#09090D]/80 border border-[#2A2A35] hover:border-[#FB923C] text-[#FAFAFA] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSpotlightPaused((v) => !v)}
                  aria-label={spotlightPaused ? 'Play attraction slideshow' : 'Pause attraction slideshow'}
                  className="p-2 rounded-lg bg-[#09090D]/80 border border-[#2A2A35] hover:border-[#FB923C] text-[#FAFAFA] transition-colors"
                >
                  {spotlightPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSpotlightIndex((prev) => (prev + 1) % UNSEEN_AP_ATTRACTIONS.length)
                  }
                  aria-label="Next unseen AP attraction"
                  className="p-2 rounded-lg bg-[#09090D]/80 border border-[#2A2A35] hover:border-[#FB923C] text-[#FAFAFA] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Spotlight Copy + Progress */}
            <div key={`caption-${activeSpot.id}`} className="relative z-10 p-6 space-y-3 animate-sushachaar-slide-fade">
              <div>
                <div className="text-xs font-bold text-[#FB923C]">
                  <span>{activeSpot.district}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{activeSpot.bestSeason}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#FAFAFA] mt-1">
                  {activeSpot.name}
                </h2>
                <p className="text-sm font-medium text-[#E4E4EB] mt-1.5 leading-relaxed max-w-xl">
                  {activeSpot.summary}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectDestination(activeSpot.hubCitySlug)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14141C]/90 border border-[#EA580C]/70 hover:bg-[#EA580C] text-[#FAFAFA] text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <span>Explore via {activeSpot.hubCityName}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <div className="flex items-center gap-1.5">
                  {UNSEEN_AP_ATTRACTIONS.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSpotlightIndex(idx)}
                      aria-label={`Show ${item.name}`}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === spotlightIndex
                          ? 'w-6 bg-[#FB923C]'
                          : 'w-2 bg-[#525260] hover:bg-[#A1A1B0]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {!spotlightPaused && (
                <div className="h-[2px] w-full bg-[#24242E] rounded-full overflow-hidden">
                  <div
                    key={`progress-${activeSpot.id}`}
                    className="h-full bg-gradient-to-r from-[#EA580C] to-[#FDBA74] animate-sushachaar-progress"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* TOP FEATURE SPOTLIGHT: STUDENTS AS YOUR LOCAL GUIDE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 animate-sushachaar-reveal">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-[#120A07] border border-[#3E1E10] rounded-2xl p-6 sm:p-8 flex flex-col justify-between text-[#FAFAFA]">
            <div>
              <p className="text-xs font-bold text-[#FB923C] tracking-wide mb-2">
                Core Platform Model
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#FAFAFA]">
                Why Local Student Guides?
              </h2>
              <ul className="mt-4 space-y-3 text-sm font-medium text-[#E4E4EB]">
                <li>
                  <span className="text-[#FB923C] font-extrabold mr-1.5">•</span>
                  Speak directly in Telugu, Hindi, Urdu, Tamil, Kannada, English, Japanese, French, German, or Arabic.
                </li>
                <li>
                  <span className="text-[#FB923C] font-extrabold mr-1.5">•</span>
                  Affordable student-friendly day rates with zero hidden shopping commissions.
                </li>
                <li>
                  <span className="text-[#FB923C] font-extrabold mr-1.5">•</span>
                  Real campus knowledge of clean eateries, metro transfers, and respectful temple customs.
                </li>
                <li>
                  <span className="text-[#FB923C] font-extrabold mr-1.5">•</span>
                  Every trip helps local college students earn safe, dignified flexible income.
                </li>
              </ul>
            </div>
            <div className="mt-6 pt-5 border-t border-[#3E1E10]">
              <h3 className="text-lg font-extrabold text-[#FDBA74]">Are you a college student (18+)?</h3>
              <p className="text-xs sm:text-sm font-medium text-[#D4D4DC] mt-1">
                Verify your college email, upload your student ID privately, pass our safety quiz, and start guiding visitors in your language.
              </p>
              <button
                type="button"
                onClick={onOpenGuideHub}
                className="mt-3 px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
              >
                Become a Student Guide
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#FAFAFA]">
                How Student Guide Matching Works
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5 pt-5 border-t border-[#22222B]">
                <div>
                  <h3 className="text-base font-extrabold text-[#FAFAFA]">
                    <span className="text-[#FB923C] font-mono mr-1.5">01.</span>Select Place &amp; Language
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm font-medium text-[#D4D4DC] leading-relaxed">
                    Student listings stay private until you choose your destination and spoken language.
                  </p>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#FAFAFA]">
                    <span className="text-[#FB923C] font-mono mr-1.5">02.</span>Compare Verified Students
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm font-medium text-[#D4D4DC] leading-relaxed">
                    Check college KYC tier, student-written intros, INR rates, and public landmark pickup.
                  </p>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#FAFAFA]">
                    <span className="text-[#FB923C] font-mono mr-1.5">03.</span>Explore Safely &amp; Review
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm font-medium text-[#D4D4DC] leading-relaxed">
                    Share live trip cards with emergency contacts and review each other after completion.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-[#22222B]">
              <h3 className="text-lg font-extrabold text-[#FAFAFA]">
                Pilgrim? Family? First Time in India?
              </h3>
              <p className="text-xs sm:text-sm font-medium text-[#A1A1B0] mt-1">
                Pick a traveler fit to match verified student companions weighted for your exact needs.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">
                {TRAVELER_TYPES_META.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedTravelerType(item.id);
                      onSearchGuides({
                        destinationId: selectedDestId,
                        languageName: selectedLang,
                        travelerType: item.id,
                      });
                    }}
                    className="text-left p-3.5 rounded-xl border border-[#24242F] hover:border-[#EA580C] bg-[#121218] hover:bg-[#191412] transition-all duration-200 hover:-translate-y-0.5"
                  >
                    <div className="text-sm font-extrabold text-[#FAFAFA]">{item.label}</div>
                    <p className="text-xs font-medium text-[#D4D4DC] mt-1 leading-relaxed">{item.summary}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ALL UNSEEN ATTRACTIONS IN ANDHRA PRADESH */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 animate-sushachaar-reveal">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#FAFAFA]">
              Unseen Attractions Across Andhra Pradesh
            </h2>
            <p className="text-sm font-medium text-[#A1A1B0] mt-1">
              Explore hidden canyons, limestone caverns, hilltop stupas, and quiet coastal bays with verified local companions.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {UNSEEN_AP_ATTRACTIONS.map((spot) => (
            <div
              key={spot.id}
              className="group bg-[#0C0C11] border border-[#24242F] hover:border-[#EA580C]/70 rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="aspect-[16/9] bg-[#14141C] overflow-hidden relative">
                  <img
                    src={spot.imageUrl}
                    alt={`${spot.name} in ${spot.district}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C0C11]/85 via-transparent to-transparent" />
                </div>
                <div className="p-5">
                  <div className="text-xs font-bold text-[#FB923C]">
                    <span>{spot.regionLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{spot.district}</span>
                  </div>
                  <h3 className="text-xl font-extrabold text-[#FAFAFA] mt-1">{spot.name}</h3>
                  <p className="text-sm font-medium text-[#D4D4DC] mt-2 line-clamp-3 leading-relaxed">
                    {spot.summary}
                  </p>
                </div>
              </div>
              <div className="px-5 pb-4 pt-3 flex items-center justify-between border-t border-[#22222B]">
                <span className="text-xs font-semibold text-[#A1A1B0]">{spot.bestSeason}</span>
                <button
                  type="button"
                  onClick={() => onSelectDestination(spot.hubCitySlug)}
                  className="text-xs sm:text-sm font-bold text-[#FB923C] hover:text-[#FDBA74] transition-colors whitespace-nowrap"
                >
                  Explore {spot.hubCityName} →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ALL MAJOR & MINOR CITY HUBS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#FAFAFA]">
              All Major &amp; Minor City Hubs
            </h2>
            <p className="text-sm font-medium text-[#A1A1B0] mt-1">
              Every major regional hub and minor cultural town across Andhra Pradesh &amp; Telangana — with student companions, circuits, phrases, and packs.
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-[#0C0C11] border border-[#24242F] p-1 gap-1" role="group" aria-label="Filter cities by tier">
            <button
              type="button"
              onClick={() => setCityTierFilter('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                cityTierFilter === 'all'
                  ? 'bg-[#EA580C] text-white'
                  : 'text-[#A1A1B0] hover:text-[#FAFAFA]'
              }`}
            >
              All Cities ({destinations.length})
            </button>
            <button
              type="button"
              onClick={() => setCityTierFilter('major')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                cityTierFilter === 'major'
                  ? 'bg-[#EA580C] text-white'
                  : 'text-[#A1A1B0] hover:text-[#FAFAFA]'
              }`}
            >
              Major ({majorCities.length})
            </button>
            <button
              type="button"
              onClick={() => setCityTierFilter('minor')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                cityTierFilter === 'minor'
                  ? 'bg-[#EA580C] text-white'
                  : 'text-[#A1A1B0] hover:text-[#FAFAFA]'
              }`}
            >
              Minor ({minorCities.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDestinations.map((dest) => (
            <div
              key={dest.id}
              className="group bg-[#0C0C11] border border-[#24242F] hover:border-[#EA580C]/70 rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="aspect-[4/3] bg-[#14141C] overflow-hidden relative">
                  <img
                    src={dest.heroImageUrl}
                    alt={`${dest.name} landmark scenery`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C0C11]/70 via-transparent to-transparent" />
                </div>
                <div className="p-5">
                  <div className="text-xs font-bold text-[#FB923C]">
                    <span>{dest.cityTier === 'minor' ? 'Minor City' : 'Major City'}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{dest.stateRegion}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{dest.bestTimeToVisit.split('(')[0].trim()}</span>
                  </div>
                  <h3 className="text-xl font-extrabold text-[#FAFAFA] mt-1">{dest.name}</h3>
                  <p className="text-sm font-medium text-[#D4D4DC] mt-2 line-clamp-3 leading-relaxed">
                    {dest.intro}
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 pt-2 flex items-center justify-between border-t border-[#22222B]">
                <button
                  type="button"
                  onClick={() => onSelectDestination(dest.slug)}
                  className="text-sm font-bold text-[#FAFAFA] hover:text-[#FB923C] transition-colors"
                >
                  Explore city &amp; phrases
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSearchGuides({
                      destinationId: dest.id,
                      languageName: selectedLang,
                      travelerType: selectedTravelerType,
                    })
                  }
                  className="text-xs sm:text-sm font-bold text-[#FB923C] hover:text-[#FDBA74] transition-colors"
                >
                  View guides →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TRUST, SAFETY & COMPLIANCE FRAMING */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#FB923C] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#FAFAFA]">
                Trust, Safety &amp; Transparent Compliance Boundaries
              </h2>
              <p className="text-sm font-semibold text-[#D4D4DC]">{t.compliance.companionNotice}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs font-medium text-[#D4D4DC]">
                <div className="p-3.5 rounded-lg bg-[#121218] border border-[#24242F]">
                  <strong className="text-[#FAFAFA] font-extrabold block mb-1">Tirupati &amp; Temple Ethics</strong>
                  {t.compliance.tirupatiNotice}
                </div>
                <div className="p-3.5 rounded-lg bg-[#121218] border border-[#24242F]">
                  <strong className="text-[#FAFAFA] font-extrabold block mb-1">Waterways &amp; Private KYC</strong>
                  {t.compliance.boatNotice} Verification IDs and selfies stay in private signed-URL storage (owner &amp; admin only; zero Aadhaar collected).
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowTodo((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FB923C] hover:text-[#FDBA74]"
                >
                  <span>Pre-Launch Compliance Verification Checklist ({COMPLIANCE_TODO_BEFORE_LAUNCH.length})</span>
                  {showTodo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showTodo && (
                  <ul className="mt-3 space-y-1.5 text-xs font-medium text-[#D4D4DC] bg-[#14141C] p-4 rounded-lg border border-[#2C2C38]">
                    {COMPLIANCE_TODO_BEFORE_LAUNCH.map((todo, i) => (
                      <li key={i}>
                        {i + 1}. {todo}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* REVIEWS & FAQ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#FAFAFA]">
            Recent Two-Way Reviews
          </h2>
          {reviews.slice(0, 3).map((rev) => (
            <div key={rev.id} className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs font-bold text-[#A1A1B0]">
                <span>
                  {rev.reviewerName} · {rev.reviewerRole === 'traveler' ? 'Traveler' : 'Student Guide'}
                </span>
                <span className="font-mono font-bold text-[#FB923C] tabular-nums">
                  {rev.rating}.0 / 5
                </span>
              </div>
              <p className="text-sm font-medium text-[#E4E4EB] mt-2 leading-relaxed">{rev.comment}</p>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#FAFAFA]">
            Frequently Asked Questions
          </h2>
          {faqs.map((item, idx) => (
            <div key={idx} className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <h3 className="text-base font-extrabold text-[#FAFAFA]">{item.q}</h3>
              <p className="text-sm font-medium text-[#D4D4DC] mt-1.5 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
