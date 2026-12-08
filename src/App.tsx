import { useEffect, useState } from 'react';
import { AdminDashboardView } from '../components/AdminDashboardView';
import { AiPlannerView } from '../components/AiPlannerView';
import { AuthModal } from '../components/AuthModal';
import { BrandMark } from '../components/BrandMark';
import { DestinationDetailView } from '../components/DestinationDetailView';
import { GuideDashboardView } from '../components/GuideDashboardView';
import { GuideMatchView } from '../components/GuideMatchView';
import { GuideProfileBookingView } from '../components/GuideProfileBookingView';
import { LandingView } from '../components/LandingView';
import { MyTripsAndSafetyView } from '../components/MyTripsAndSafetyView';
import { NetflixBrandIntro } from '../components/NetflixBrandIntro';
import { I18nProvider, useI18n } from '../lib/i18n';
import { shouldSkipIntroOnLoad } from '../lib/intro';
import type {
  Destination,
  GuideProfile,
  Review,
  TravelerProfile,
  TravelerType,
  UiLanguage,
  UserRecord,
  UserRole,
} from '../types/sushachaar';

type ActiveView =
  | { name: 'landing' }
  | { name: 'destination'; slug: string }
  | { name: 'matches'; destinationId: string; languageName: string; travelerType: TravelerType }
  | { name: 'guideProfile'; guideId: string; packId?: string | null }
  | { name: 'planner' }
  | { name: 'trips'; sosOpen?: boolean }
  | { name: 'guideHub' }
  | { name: 'admin' };

function SushachaarShell() {
  const { locale, setLocale, t } = useI18n();
  const [view, setView] = useState<ActiveView>({ name: 'landing' });
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [allGuides, setAllGuides] = useState<GuideProfile[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [currentUser, setCurrentUser] = useState<UserRecord | null>(null);
  const [travelerProfile, setTravelerProfile] = useState<TravelerProfile | null>(null);
  const [lastMatchQuery, setLastMatchQuery] = useState<{
    destinationId: string;
    languageName: string;
    travelerType: TravelerType;
  }>({ destinationId: '', languageName: '', travelerType: 'international' });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return !shouldSkipIntroOnLoad(window.location.search, reduced);
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/destinations').then((r) => r.json()),
      fetch('/api/guides').then((r) => r.json()),
      fetch('/api/bookings').then((r) => r.json()),
      fetch('/api/users/demo-accounts').then((r) => r.json()),
    ])
      .then(([destData, guidesData, bookingsData, demoData]) => {
        setDestinations(destData.destinations || []);
        const guidesList: GuideProfile[] = guidesData.guides || [];
        setAllGuides(guidesList);
        setReviews(bookingsData.reviews || []);
        if (demoData.traveler) {
          setCurrentUser(demoData.traveler);
          setTravelerProfile(demoData.travelerProfile || null);
        }
      })
      .catch(() => {});
  }, []);

  async function handleDemoSwitch(role: UserRole) {
    const res = await fetch('/api/users/demo-accounts');
    const d = await res.json();
    if (role === 'traveler') {
      setCurrentUser(d.traveler);
      setTravelerProfile(d.travelerProfile);
      setView({ name: 'landing' });
    } else if (role === 'guide') {
      setCurrentUser(d.guide);
      setView({ name: 'guideHub' });
    } else {
      setCurrentUser(d.admin);
      setView({ name: 'admin' });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8F2] text-[#2D1206]">
      {showIntro && (
        <NetflixBrandIntro tagline={t.tagline} onComplete={() => setShowIntro(false)} />
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-[#FFFDFB] border-b border-[#E9CEBA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setView({ name: 'landing' });
            }}
            className="inline-flex items-center gap-2.5 text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-[#9A3412] whitespace-nowrap shrink-0"
          >
            <BrandMark size={28} variant="header" />
            <span style={{ fontFamily: 'var(--font-display)' }}>Sushachaar</span>
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-bold text-[#4A2515]"
          >
            <button
              type="button"
              onClick={() => setView({ name: 'landing' })}
              className={`hover:text-[#C2410C] hover:underline underline-offset-4 whitespace-nowrap shrink-0 ${
                view.name === 'landing' ? 'text-[#C2410C] font-extrabold' : ''
              }`}
            >
              {t.nav.explore}
            </button>
            <button
              type="button"
              onClick={() =>
                setView({
                  name: 'matches',
                  destinationId: '',
                  languageName: '',
                  travelerType: travelerProfile?.travelerType || 'international',
                })
              }
              className={`hover:text-[#C2410C] hover:underline underline-offset-4 whitespace-nowrap shrink-0 ${
                view.name === 'matches' ? 'text-[#C2410C] font-extrabold' : ''
              }`}
            >
              {t.nav.matches}
            </button>
            <button
              type="button"
              onClick={() => setView({ name: 'planner' })}
              className={`hover:text-[#C2410C] hover:underline underline-offset-4 whitespace-nowrap shrink-0 ${
                view.name === 'planner' ? 'text-[#C2410C] font-extrabold' : ''
              }`}
            >
              {t.nav.planner}
            </button>
            <button
              type="button"
              onClick={() => setView({ name: 'trips', sosOpen: false })}
              className={`hover:text-[#C2410C] hover:underline underline-offset-4 whitespace-nowrap shrink-0 ${
                view.name === 'trips' && !view.sosOpen ? 'text-[#C2410C] font-extrabold' : ''
              }`}
            >
              {t.nav.trips}
            </button>
            <button
              type="button"
              onClick={() => setView({ name: 'trips', sosOpen: true })}
              className="hover:text-red-800 hover:underline underline-offset-4 whitespace-nowrap shrink-0 text-red-700 font-bold"
            >
              {t.nav.safety}
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              {currentUser ? currentUser.fullName.split(' ')[0] : t.nav.signIn}
            </button>
          </div>
        </div>
      </header>

      {/* Clean Utility & Workspace Switcher Strip (outside top bar) */}
      <div className="bg-[#FBECE0] border-b border-[#E9CEBA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs font-semibold">
          <p className="hidden sm:block text-[#4A2515] truncate max-w-2xl">{t.compliance.sampleBanner}</p>

          <div className="flex flex-wrap items-center justify-between sm:justify-end w-full sm:w-auto gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setShowIntro(true)}
              className="text-xs font-bold text-[#C2410C] hover:text-[#9A3412] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Opening Logo
            </button>

            <div className="flex items-center gap-1.5">
              <label htmlFor="ui-lang-select" className="text-[#4A2515] font-bold">
                UI:
              </label>
              <select
                id="ui-lang-select"
                value={locale}
                onChange={(e) => setLocale(e.target.value as UiLanguage)}
                className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-md px-2 py-1 text-xs font-bold text-[#7C2D12]"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-[#FFFDFB] border border-[#E9CEBA] rounded-lg">
              <button
                type="button"
                onClick={() => handleDemoSwitch('traveler')}
                className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap ${
                  view.name !== 'guideHub' && view.name !== 'admin'
                    ? 'bg-[#C2410C] text-white'
                    : 'text-[#4A2515] hover:text-[#9A3412]'
                }`}
              >
                Traveler View
              </button>
              <button
                type="button"
                onClick={() => handleDemoSwitch('guide')}
                className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap ${
                  view.name === 'guideHub'
                    ? 'bg-[#C2410C] text-white'
                    : 'text-[#4A2515] hover:text-[#9A3412]'
                }`}
              >
                {t.nav.guideHub}
              </button>
              <button
                type="button"
                onClick={() => handleDemoSwitch('admin')}
                className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap ${
                  view.name === 'admin'
                    ? 'bg-[#C2410C] text-white'
                    : 'text-[#4A2515] hover:text-[#9A3412]'
                }`}
              >
                {t.nav.admin}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Strip */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden flex items-center justify-around bg-[#FFFDFB] border-b border-[#E9CEBA] py-2 px-2 text-xs font-bold text-[#4A2515]"
      >
        <button type="button" onClick={() => setView({ name: 'landing' })} className="px-2 py-1">
          {t.nav.explore}
        </button>
        <button
          type="button"
          onClick={() =>
            setView({
              name: 'matches',
              destinationId: '',
              languageName: '',
              travelerType: travelerProfile?.travelerType || 'international',
            })
          }
          className="px-2 py-1"
        >
          {t.nav.matches}
        </button>
        <button type="button" onClick={() => setView({ name: 'planner' })} className="px-2 py-1">
          {t.nav.planner}
        </button>
        <button
          type="button"
          onClick={() => setView({ name: 'trips', sosOpen: false })}
          className="px-2 py-1"
        >
          {t.nav.trips}
        </button>
        <button
          type="button"
          onClick={() => setView({ name: 'trips', sosOpen: true })}
          className="px-2 py-1 text-red-700"
        >
          SOS
        </button>
      </nav>

      {/* Main Content */}
      <main className="flex-1">
        {view.name === 'landing' && (
          <LandingView
            destinations={destinations}
            reviews={reviews}
            onSearchGuides={(params) => {
              setLastMatchQuery(params);
              setView({
                name: 'matches',
                destinationId: params.destinationId,
                languageName: params.languageName,
                travelerType: params.travelerType,
              });
            }}
            onSelectDestination={(slug) => setView({ name: 'destination', slug })}
            onOpenPlanner={() => setView({ name: 'planner' })}
            onOpenGuideHub={() => handleDemoSwitch('guide')}
          />
        )}

        {view.name === 'destination' && (
          <DestinationDetailView
            slug={view.slug}
            onBack={() => setView({ name: 'landing' })}
            onFindGuides={(destinationId, languageName) => {
              const params = {
                destinationId,
                languageName: languageName || '',
                travelerType: travelerProfile?.travelerType || ('international' as TravelerType),
              };
              setLastMatchQuery(params);
              setView({ name: 'matches', ...params });
            }}
            onSelectGuide={(guideId, packId) =>
              setView({ name: 'guideProfile', guideId, packId })
            }
          />
        )}

        {view.name === 'matches' && (
          <GuideMatchView
            destinations={destinations}
            initialDestinationId={view.destinationId}
            initialLanguage={view.languageName}
            initialTravelerType={view.travelerType}
            onSelectGuide={(guideId) => setView({ name: 'guideProfile', guideId })}
          />
        )}

        {view.name === 'guideProfile' && (
          <GuideProfileBookingView
            guideId={view.guideId}
            initialPackId={view.packId}
            currentUser={currentUser}
            onBack={() =>
              setView({
                name: 'matches',
                destinationId: lastMatchQuery.destinationId,
                languageName: lastMatchQuery.languageName,
                travelerType: lastMatchQuery.travelerType,
              })
            }
            onRequireAuth={() => setAuthModalOpen(true)}
            onBookingCreated={() => setView({ name: 'trips', sosOpen: false })}
          />
        )}

        {view.name === 'planner' && (
          <AiPlannerView
            destinations={destinations}
            guides={allGuides}
            currentUser={currentUser}
            onSelectGuide={(guideId, packId) =>
              setView({ name: 'guideProfile', guideId, packId })
            }
          />
        )}

        {view.name === 'trips' && (
          <MyTripsAndSafetyView
            currentUser={currentUser}
            onRequireAuth={() => setAuthModalOpen(true)}
            showSosInitially={Boolean(view.sosOpen)}
          />
        )}

        {view.name === 'guideHub' && (
          <GuideDashboardView destinations={destinations} currentUser={currentUser} />
        )}

        {view.name === 'admin' && <AdminDashboardView />}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#FFFDFB] border-t border-[#E9CEBA] py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-[#4A2515]">
          <div className="inline-flex items-center gap-2">
            <BrandMark size={20} variant="header" />
            <span>
              <strong className="text-[#9A3412] font-extrabold">Sushachaar</strong> · {t.tagline}
            </span>
          </div>
          <div className="flex flex-wrap gap-4 font-bold">
            <button type="button" onClick={() => setShowIntro(true)} className="text-[#C2410C] hover:underline">
              Replay Intro
            </button>
            <button type="button" onClick={() => setView({ name: 'landing' })} className="hover:text-[#C2410C]">
              Destinations
            </button>
            <button type="button" onClick={() => setView({ name: 'planner' })} className="hover:text-[#C2410C]">
              AI Trip Planner
            </button>
            <button type="button" onClick={() => handleDemoSwitch('guide')} className="hover:text-[#C2410C]">
              Student Guide Hub
            </button>
            <button type="button" onClick={() => handleDemoSwitch('admin')} className="hover:text-[#C2410C]">
              Admin Console
            </button>
            <button type="button" onClick={() => setView({ name: 'trips', sosOpen: true })} className="text-red-700 hover:underline">
              SOS Reference
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        currentUser={currentUser}
        travelerProfile={travelerProfile}
        onAuthenticated={(user, profile) => {
          setCurrentUser(user);
          setTravelerProfile(profile);
          if (user.role === 'guide') setView({ name: 'guideHub' });
          else if (user.role === 'admin') setView({ name: 'admin' });
        }}
        onProfileUpdated={(profile) => {
          setTravelerProfile(profile);
          setLocale(profile.uiLanguage);
        }}
        onDemoSwitch={handleDemoSwitch}
      />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <SushachaarShell />
    </I18nProvider>
  );
}
