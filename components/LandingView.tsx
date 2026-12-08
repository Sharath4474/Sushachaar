import { ArrowRight, ChevronDown, ChevronUp, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  COMPLIANCE_TODO_BEFORE_LAUNCH,
  SUPPORTED_LANGUAGES,
  TRAVELER_TYPES_META,
} from '../lib/config';
import { useI18n } from '../lib/i18n';
import { hasPlaceAndLanguageSelected } from '../lib/matching';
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
  const [showTodo, setShowTodo] = useState(false);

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
    <div className="space-y-16 pb-16">
      {/* HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 sm:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-5 sm:p-10">
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#9A3412] tracking-wide mb-2 sm:mb-3">
                Andhra Pradesh &amp; Hyderabad · 18+ College-Verified Student Companions
              </p>
              <h1
                className="text-3xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-[-0.03em] text-[#361005] leading-[1.06]"
                style={{ textWrap: 'balance' }}
              >
                {t.hero.headline}
              </h1>
              <p className="mt-3 sm:mt-4 text-base sm:text-lg font-medium text-[#4A2515] leading-relaxed max-w-2xl">
                {t.hero.subhead}
              </p>
            </div>

            {/* Hero Search Form */}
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
              className="mt-5 sm:mt-8 pt-4 sm:pt-6 border-t border-[#E9CEBA] space-y-3 sm:space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                <div>
                  <label
                    htmlFor="hero-dest"
                    className="block text-xs font-bold text-[#361005] mb-1.5"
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
                    className="w-full h-11 px-3 text-sm font-semibold bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg focus:outline-none focus:border-[#9A3412] text-[#2D1206]"
                  >
                    <option value="">Select destination...</option>
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hero-lang"
                    className="block text-xs font-bold text-[#361005] mb-1.5"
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
                    className="w-full h-11 px-3 text-sm font-semibold bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg focus:outline-none focus:border-[#9A3412] text-[#2D1206]"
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
                    className="block text-xs font-bold text-[#361005] mb-1.5"
                  >
                    {t.hero.typeLabel}
                  </label>
                  <select
                    id="hero-type"
                    value={selectedTravelerType}
                    onChange={(e) => setSelectedTravelerType(e.target.value as TravelerType)}
                    className="w-full h-11 px-3 text-sm font-semibold bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg focus:outline-none focus:border-[#9A3412] text-[#2D1206]"
                  >
                    {TRAVELER_TYPES_META.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectionPrompt && (
                <p role="alert" className="text-xs font-bold text-[#9A3412]">
                  {selectionPrompt}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-bold transition-all whitespace-nowrap shrink-0 shadow-sm"
                >
                  <span>{t.hero.searchCta}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenPlanner}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#FFF4EA] border border-[#D97736] hover:bg-[#FBECE0] text-[#7C2D12] text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                  <span>{t.hero.plannerCta}</span>
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#E9CEBA] min-h-[280px] bg-[#431407]">
            <img
              src="/src/assets/images/hero_hyderabad_charminar_1796655739871.jpg"
              alt="Charminar heritage street in Hyderabad at morning sunlight"
              referrerPolicy="no-referrer"
              className="w-full h-full lg:h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#3B1106]/92 via-[#5C1D0C]/45 to-transparent flex flex-col justify-end p-6 text-white">
              <p className="text-sm text-[#FDBA74] font-bold tracking-wide">
                {t.tagline}
              </p>
              <p className="text-sm mt-1 font-medium text-[#FFF8F2]">
                Sample data across 6 destinations · Public meeting points · Zero monument licensing claims
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="border-t border-[#E9CEBA] pt-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#361005]">
            How Sushachaar Works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-6">
              <h3 className="text-lg font-extrabold text-[#361005]">
                <span className="text-[#EA580C] font-mono mr-1.5">01.</span>Match by Language &amp; Fit
              </h3>
              <p className="mt-2 text-sm font-medium text-[#4A2515] leading-relaxed">
                Pick one of our 6 cities, your spoken language, and traveler profile (solo woman, pilgrim, senior, layover, or family). Best matches rank first, and all other guides remain visible.
              </p>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-6">
              <h3 className="text-lg font-extrabold text-[#361005]">
                <span className="text-[#EA580C] font-mono mr-1.5">02.</span>Compare Verified Students
              </h3>
              <p className="mt-2 text-sm font-medium text-[#4A2515] leading-relaxed">
                Read guide-written introductions separately from AI-translated text, check college verification level, compare INR rates with approximate USD/EUR/GBP, and pick a public meeting landmark.
              </p>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-6">
              <h3 className="text-lg font-extrabold text-[#361005]">
                <span className="text-[#EA580C] font-mono mr-1.5">03.</span>Explore Safely &amp; Review
              </h3>
              <p className="mt-2 text-sm font-medium text-[#4A2515] leading-relaxed">
                Share your trusted-contact trip card, enable check-in reminders, and leave a two-way review after completion. Students earn directly from completed trips.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SIX DESTINATIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#361005]">
              Six Curated Destinations
            </h2>
            <p className="text-sm font-medium text-[#4A2515] mt-1">
              Attractions, circuits, visitor survival guides, and fixed-price packs (sample data — verify hours &amp; fees).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {destinations.map((dest) => (
            <div
              key={dest.id}
              className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-[#FBECE0] overflow-hidden relative">
                  <img
                    src={dest.heroImageUrl}
                    alt={`${dest.name} landmark scenery`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5">
                  <div className="text-xs font-bold text-[#9A3412]">
                    <span>{dest.stateRegion}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{dest.bestTimeToVisit.split('(')[0].trim()}</span>
                  </div>
                  <h3 className="text-xl font-extrabold text-[#361005] mt-1">{dest.name}</h3>
                  <p className="text-sm font-medium text-[#4A2515] mt-2 line-clamp-3 leading-relaxed">
                    {dest.intro}
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5 pt-2 flex items-center justify-between border-t border-[#E9CEBA]">
                <button
                  type="button"
                  onClick={() => onSelectDestination(dest.slug)}
                  className="text-sm font-bold text-[#361005] hover:text-[#C2410C] transition-colors"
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
                  className="text-xs sm:text-sm font-bold text-[#C2410C] hover:text-[#9A3412] transition-colors"
                >
                  View guides →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* LANGUAGE & PLACE GATE (NO UNFILTERED GUIDE DIRECTORY) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#361005]">
              Student Guides Appear After You Choose Place &amp; Language
            </h2>
            <p className="text-sm font-medium text-[#4A2515] leading-relaxed">
              To keep matching focused and protect student privacy, Sushachaar never shows an unfiltered directory of all guides upfront. Pick your destination and spoken language first to unlock verified companions available for your trip.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <select
              aria-label="Quick select destination"
              value={selectedDestId}
              onChange={(e) => setSelectedDestId(e.target.value)}
              className="h-11 px-3 text-sm font-semibold bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
            >
              <option value="">Choose place...</option>
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Quick select language"
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="h-11 px-3 text-sm font-semibold bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
            >
              <option value="">Choose language...</option>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                onSearchGuides({
                  destinationId: selectedDestId,
                  languageName: selectedLang,
                  travelerType: selectedTravelerType,
                })
              }
              className="h-11 px-5 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-bold whitespace-nowrap transition-all"
            >
              Show Matching Guides
            </button>
          </div>
        </div>
      </section>

      {/* WHY LOCAL STUDENT GUIDES & TRAVELER TYPES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-[#4A180B] border border-[#7C2D12] rounded-2xl p-6 sm:p-8 flex flex-col justify-between text-[#FFF8F2]">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#FFF8F2]">
                Why Local Student Guides?
              </h2>
              <ul className="mt-4 space-y-3 text-sm font-medium text-[#FDE8D7]">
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
            <div className="mt-6 pt-5 border-t border-[#7C2D12]">
              <h3 className="text-lg font-extrabold text-[#FDBA74]">Are you a college student (18+)?</h3>
              <p className="text-xs sm:text-sm font-medium text-[#FDE8D7] mt-1">
                Verify your college email, upload your student ID privately, pass our safety quiz, and start guiding visitors in your language.
              </p>
              <button
                type="button"
                onClick={onOpenGuideHub}
                className="mt-3 px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-bold transition-colors"
              >
                Become a Student Guide
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 sm:p-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#361005]">
              Pilgrim? Family? First Time in India?
            </h2>
            <p className="text-sm font-medium text-[#4A2515] mt-1">
              Choose a traveler profile so matching weights accessibility, women-only options, or layover timing automatically.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
              {TRAVELER_TYPES_META.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onSearchGuides({
                      destinationId: selectedDestId,
                      languageName: selectedLang,
                      travelerType: item.id,
                    })
                  }
                  className="text-left p-4 rounded-xl border border-[#E9CEBA] hover:border-[#EA580C] bg-[#FFF7F0] hover:bg-[#FBECE0]/60 transition-colors"
                >
                  <div className="text-sm font-extrabold text-[#361005]">{item.label}</div>
                  <p className="text-xs font-medium text-[#4A2515] mt-1 leading-relaxed">{item.summary}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TRUST, SAFETY & COMPLIANCE FRAMING */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#9A3412] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#361005]">
                Trust, Safety &amp; Transparent Compliance Boundaries
              </h2>
              <p className="text-sm font-semibold text-[#4A2515]">{t.compliance.companionNotice}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs font-medium text-[#4A2515]">
                <div className="p-3.5 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA]">
                  <strong className="text-[#361005] font-extrabold block mb-1">Tirupati &amp; Temple Ethics</strong>
                  {t.compliance.tirupatiNotice}
                </div>
                <div className="p-3.5 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA]">
                  <strong className="text-[#361005] font-extrabold block mb-1">Waterways &amp; Private KYC</strong>
                  {t.compliance.boatNotice} Verification IDs and selfies stay in private signed-URL storage (owner &amp; admin only; zero Aadhaar collected).
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowTodo((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A3412] hover:text-[#EA580C]"
                >
                  <span>Pre-Launch Compliance Verification Checklist ({COMPLIANCE_TODO_BEFORE_LAUNCH.length})</span>
                  {showTodo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showTodo && (
                  <ul className="mt-3 space-y-1.5 text-xs font-medium text-[#4A2515] bg-[#FBECE0] p-4 rounded-lg border border-[#E9CEBA]">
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
          <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#361005]">
            Recent Two-Way Reviews
          </h2>
          {reviews.slice(0, 3).map((rev) => (
            <div key={rev.id} className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs font-bold text-[#7C2D12]">
                <span>
                  {rev.reviewerName} · {rev.reviewerRole === 'traveler' ? 'Traveler' : 'Student Guide'}
                </span>
                <span className="font-mono font-bold text-[#9A3412] tabular-nums">
                  {rev.rating}.0 / 5
                </span>
              </div>
              <p className="text-sm font-medium text-[#361005] mt-2 leading-relaxed">{rev.comment}</p>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#361005]">
            Frequently Asked Questions
          </h2>
          {faqs.map((item, idx) => (
            <div key={idx} className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <h3 className="text-base font-extrabold text-[#361005]">{item.q}</h3>
              <p className="text-sm font-medium text-[#4A2515] mt-1.5 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
