import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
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
import { auth, signOutFirebase, testFirestoreConnection } from '../lib/firebase';
import {
  fetchFirestoreGuides,
  fetchPublicReviewsFromFirestore,
  syncSignedInFirebaseUser,
} from '../lib/firestoreData';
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

function mergeByKey<T>(primary: T[], secondary: T[], getKey: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) map.set(getKey(item), item);
  for (const item of primary) map.set(getKey(item), item);
  return Array.from(map.values());
}

function SushachaarShell() {
  const { locale, setLocale, t } = useI18n();
  const [view, setView] = useState<ActiveView>({ name: 'landing' });
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [allGuides, setAllGuides] = useState<GuideProfile[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [currentUser, setCurrentUser] = useState<UserRecord | null>(null);
  const [travelerProfile, setTravelerProfile] = useState<TravelerProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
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

  const refreshCatalog = useCallback(async () => {
    try {
      const [destData, guidesData, bookingsData, fsGuides, fsReviews] = await Promise.all([
        fetch('/api/destinations').then((r) => r.json()),
        fetch('/api/guides').then((r) => r.json()),
        fetch('/api/bookings').then((r) => r.json()),
        fetchFirestoreGuides().catch(() => [] as GuideProfile[]),
        fetchPublicReviewsFromFirestore().catch(() => [] as Review[]),
      ]);
      setDestinations(destData.destinations || []);
      const seedGuides: GuideProfile[] = guidesData.guides || [];
      setAllGuides(mergeByKey(fsGuides, seedGuides, (g) => g.userId));
      const seedReviews: Review[] = bookingsData.reviews || [];
      setReviews(mergeByKey(fsReviews, seedReviews, (r) => r.id));
    } catch {
      // ignore startup catalog network errors
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && fbUser.emailVerified) {
        setFirebaseUser(fbUser);
        try {
          const synced = await syncSignedInFirebaseUser(fbUser);
          setCurrentUser(synced.user);
          setTravelerProfile(synced.travelerProfile);
          setIsFirebaseAdmin(synced.isAdmin);
          setLocale(synced.travelerProfile.uiLanguage);
        } catch (err) {
          console.error('Failed to sync Firebase user profile:', err);
        }
      } else {
        setFirebaseUser(null);
        setIsFirebaseAdmin(false);
        try {
          const demoData = await fetch('/api/users/demo-accounts').then((r) => r.json());
          if (demoData.traveler) {
            setCurrentUser(demoData.traveler);
            setTravelerProfile(demoData.travelerProfile || null);
          }
        } catch {
          // ignore
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [setLocale]);

  async function handleDemoSwitch(role: UserRole) {
    if (firebaseUser) {
      if (role === 'guide') {
        setView({ name: 'guideHub' });
        return;
      }
      if (role === 'admin') {
        setView({ name: 'admin' });
        return;
      }
      setView({ name: 'landing' });
      return;
    }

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

  async function handleFirebaseSignOut() {
    await signOutFirebase();
    setFirebaseUser(null);
    setIsFirebaseAdmin(false);
    setView({ name: 'landing' });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050507] text-[#F5F5F7]">
      {showIntro && (
        <NetflixBrandIntro tagline={t.tagline} onComplete={() => setShowIntro(false)} />
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-[#09090D]/95 backdrop-blur-md border-b border-[#22222B] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setView({ name: 'landing' });
            }}
            className="inline-flex items-center gap-2.5 text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-[#FAFAFA] hover:text-[#FB923C] transition-colors whitespace-nowrap shrink-0"
          >
            <BrandMark size={28} variant="header" />
            <span style={{ fontFamily: 'var(--font-display)' }}>Sushachaar</span>
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-bold text-[#D4D4DC]"
          >
            <button
              type="button"
              onClick={() => setView({ name: 'landing' })}
              className={`hover:text-[#FB923C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                view.name === 'landing' ? 'text-[#FB923C] font-extrabold' : ''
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
              className={`hover:text-[#FB923C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                view.name === 'matches' ? 'text-[#FB923C] font-extrabold' : ''
              }`}
            >
              {t.nav.matches}
            </button>
            <button
              type="button"
              onClick={() => setView({ name: 'planner' })}
              className={`hover:text-[#FB923C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                view.name === 'planner' ? 'text-[#FB923C] font-extrabold' : ''
              }`}
            >
              {t.nav.planner}
            </button>
            <button
              type="button"
              onClick={() => setView({ name: 'trips', sosOpen: false })}
              className={`hover:text-[#FB923C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                view.name === 'trips' && !view.sosOpen ? 'text-[#FB923C] font-extrabold' : ''
              }`}
            >
              {t.nav.trips}
            </button>
            <button
              type="button"
              onClick={() => setView({ name: 'trips', sosOpen: true })}
              className="hover:text-red-400 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 text-red-400 font-bold"
            >
              {t.nav.safety}
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              {currentUser ? currentUser.fullName.split(' ')[0] : t.nav.signIn}
            </button>
          </div>
        </div>
      </header>

      {/* Clean Utility & Workspace Switcher Strip (outside top bar) */}
      <div className="bg-[#0B0B10] border-b border-[#22222B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs font-semibold">
          <p className="hidden sm:block text-[#A1A1B0] truncate max-w-2xl">{t.compliance.sampleBanner}</p>

          <div className="flex flex-wrap items-center justify-between sm:justify-end w-full sm:w-auto gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setShowIntro(true)}
              className="text-xs font-bold text-[#FB923C] hover:text-[#FDBA74] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Opening Logo
            </button>

            <div className="flex items-center gap-1.5">
              <label htmlFor="ui-lang-select" className="text-[#D4D4DC] font-bold">
                UI:
              </label>
              <select
                id="ui-lang-select"
                value={locale}
                onChange={(e) => setLocale(e.target.value as UiLanguage)}
                className="bg-[#14141C] border border-[#2C2C38] rounded-md px-2 py-1 text-xs font-bold text-[#FAFAFA]"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-[#14141C] border border-[#2C2C38] rounded-lg">
              <button
                type="button"
                onClick={() => handleDemoSwitch('traveler')}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors whitespace-nowrap ${
                  view.name !== 'guideHub' && view.name !== 'admin'
                    ? 'bg-[#EA580C] text-white'
                    : 'text-[#D4D4DC] hover:text-[#FB923C]'
                }`}
              >
                Traveler View
              </button>
              <button
                type="button"
                onClick={() => handleDemoSwitch('guide')}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors whitespace-nowrap ${
                  view.name === 'guideHub'
                    ? 'bg-[#EA580C] text-white'
                    : 'text-[#D4D4DC] hover:text-[#FB923C]'
                }`}
              >
                {t.nav.guideHub}
              </button>
              <button
                type="button"
                onClick={() => handleDemoSwitch('admin')}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors whitespace-nowrap ${
                  view.name === 'admin'
                    ? 'bg-[#EA580C] text-white'
                    : 'text-[#D4D4DC] hover:text-[#FB923C]'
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
        className="md:hidden flex items-center justify-around bg-[#09090D] border-b border-[#22222B] py-2 px-2 text-xs font-bold text-[#D4D4DC]"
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
          className="px-2 py-1 text-red-400"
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
            allGuides={allGuides}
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
            allGuides={allGuides}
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
            defaultTravelerType={lastMatchQuery.travelerType || travelerProfile?.travelerType || 'general'}
            currentUser={currentUser}
            firebaseUser={firebaseUser}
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
            firebaseUser={firebaseUser}
            authReady={authReady}
            onSelectGuide={(guideId, packId) =>
              setView({ name: 'guideProfile', guideId, packId })
            }
          />
        )}

        {view.name === 'trips' && (
          <MyTripsAndSafetyView
            currentUser={currentUser}
            firebaseUser={firebaseUser}
            authReady={authReady}
            onRequireAuth={() => setAuthModalOpen(true)}
            showSosInitially={Boolean(view.sosOpen)}
            onReviewPosted={refreshCatalog}
          />
        )}

        {view.name === 'guideHub' && (
          <GuideDashboardView
            destinations={destinations}
            allGuides={allGuides}
            currentUser={currentUser}
            firebaseUser={firebaseUser}
            authReady={authReady}
            onGuideUpdated={refreshCatalog}
          />
        )}

        {view.name === 'admin' && (
          <AdminDashboardView
            firebaseUser={firebaseUser}
            isFirebaseAdmin={isFirebaseAdmin}
            authReady={authReady}
            onCatalogOrVerificationChanged={refreshCatalog}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#09090D] border-t border-[#22222B] py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-[#A1A1B0]">
          <div className="inline-flex items-center gap-2">
            <BrandMark size={20} variant="header" />
            <span>
              <strong className="text-[#FAFAFA] font-extrabold">Sushachaar</strong> · {t.tagline}
            </span>
          </div>
          <div className="flex flex-wrap gap-4 font-bold">
            <button type="button" onClick={() => setShowIntro(true)} className="text-[#FB923C] hover:underline">
              Replay Intro
            </button>
            <button type="button" onClick={() => setView({ name: 'landing' })} className="hover:text-[#FAFAFA]">
              Destinations
            </button>
            <button type="button" onClick={() => setView({ name: 'planner' })} className="hover:text-[#FAFAFA]">
              AI Trip Planner
            </button>
            <button type="button" onClick={() => handleDemoSwitch('guide')} className="hover:text-[#FAFAFA]">
              Student Guide Hub
            </button>
            <button type="button" onClick={() => handleDemoSwitch('admin')} className="hover:text-[#FAFAFA]">
              Admin Console
            </button>
            <button type="button" onClick={() => setView({ name: 'trips', sosOpen: true })} className="text-red-400 hover:underline">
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
        firebaseUser={firebaseUser}
        onFirebaseSignOut={handleFirebaseSignOut}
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
