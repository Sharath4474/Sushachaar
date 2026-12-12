import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SUPPORTED_LANGUAGES, TRAVELER_TYPES_META, splitDestinationsByTier } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import { useI18n } from '../lib/i18n';
import { hasPlaceAndLanguageSelected, rankGuidesForTraveler } from '../lib/matching';
import type {
  Destination,
  DietaryPreference,
  GuideProfile,
  ScoredGuide,
  TravelerType,
} from '../types/sushachaar';
import { GuideAvatar, VerificationStatusText } from './GuideAvatar';

export function GuideMatchView({
  destinations,
  allGuides = [],
  initialDestinationId,
  initialLanguage,
  initialTravelerType,
  onSelectGuide,
}: {
  destinations: Destination[];
  allGuides?: GuideProfile[];
  initialDestinationId: string;
  initialLanguage: string;
  initialTravelerType: TravelerType;
  onSelectGuide: (guideId: string) => void;
}) {
  const { t } = useI18n();
  const [destinationId, setDestinationId] = useState(initialDestinationId || '');
  const [languageName, setLanguageName] = useState(initialLanguage || '');
  const [travelerType, setTravelerType] = useState<TravelerType>(initialTravelerType || 'international');
  const [budgetPerDayInr, setBudgetPerDayInr] = useState<number>(1600);
  const [date, setDate] = useState<string>('');
  const [womenOnly, setWomenOnly] = useState(initialTravelerType === 'solo_woman');
  const [dietary, setDietary] = useState<DietaryPreference>('none');
  const [accessibilityNeeded, setAccessibilityNeeded] = useState(false);
  const [cityTierFilter, setCityTierFilter] = useState<'all' | 'major' | 'minor'>('all');
  const { major: majorCities, minor: minorCities } = splitDestinationsByTier(destinations);
  const visibleDestinations =
    cityTierFilter === 'major'
      ? majorCities
      : cityTierFilter === 'minor'
        ? minorCities
        : destinations;

  const [bestMatches, setBestMatches] = useState<ScoredGuide[]>([]);
  const [otherGuides, setOtherGuides] = useState<ScoredGuide[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDestinationId(initialDestinationId || '');
  }, [initialDestinationId]);

  useEffect(() => {
    setLanguageName(initialLanguage || '');
  }, [initialLanguage]);

  const readyToShowGuides = hasPlaceAndLanguageSelected(destinationId, languageName);

  useEffect(() => {
    if (!readyToShowGuides) {
      setBestMatches([]);
      setOtherGuides([]);
      setLoading(false);
      setError(null);
      return;
    }

    if (allGuides.length > 0) {
      const ranked = rankGuidesForTraveler(allGuides, {
        destinationId,
        languageName,
        travelerType,
        budgetPerDayInr,
        date: date || undefined,
        womenOnly,
        dietary,
        accessibilityNeeded,
      });
      setBestMatches(ranked.bestMatches);
      setOtherGuides(ranked.otherGuides);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    fetch('/api/guides/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        destinationId,
        languageName,
        travelerType,
        budgetPerDayInr,
        date: date || undefined,
        womenOnly,
        dietary,
        accessibilityNeeded,
      }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Matching failed');
        return d;
      })
      .then((d) => {
        if (!active) return;
        setBestMatches(d.bestMatches || []);
        setOtherGuides(d.otherGuides || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to match guides');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    readyToShowGuides,
    allGuides,
    destinationId,
    languageName,
    travelerType,
    budgetPerDayInr,
    date,
    womenOnly,
    dietary,
    accessibilityNeeded,
  ]);

  const currentDest = destinations.find((d) => d.id === destinationId);

  function renderGuideCard(item: ScoredGuide, isBest: boolean) {
    const g = item.guide;
    const price = formatApproxBundle(g.pricePerDayInr);

    return (
      <div
        key={g.userId}
        className="bg-[#0C0C11] border border-[#24242F] hover:border-[#3A3A48] rounded-xl p-5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5"
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <GuideAvatar name={g.fullName} color={g.avatarColor} photoUrl={g.photoUrl} />
              <div className="min-w-0">
                <h3 className="text-lg font-extrabold text-[#FAFAFA] truncate">{g.fullName}</h3>
                <p className="text-xs font-semibold text-[#A1A1B0] truncate">{g.collegeName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <VerificationStatusText level={g.verificationLevel} badge={g.verificationBadge} />
                  <span aria-hidden="true" className="text-[#4B4B5C]">·</span>
                  <span className="text-xs font-mono font-bold text-[#FAFAFA] tabular-nums">
                    {g.avgRating > 0 ? `${g.avgRating.toFixed(1)}★ (${g.completedTripsCount})` : 'New guide'}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-xs font-mono font-bold text-[#FB923C] tabular-nums">
                Score {item.totalScore}/100
              </div>
              <div className="text-[11px] font-bold text-[#A1A1B0]">
                {isBest ? 'Best match' : 'Alternative'}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#24242F] space-y-1.5 text-xs font-medium">
            <div className="text-[#D4D4DC]">
              <span className="font-bold text-[#FAFAFA]">Languages: </span>
              {g.languages.map((l) => `${l.languageName} (${l.proficiency})`).join(' · ')}
            </div>
            <div className="text-[#D4D4DC]">
              <span className="font-bold text-[#FAFAFA]">Options: </span>
              {[
                g.womenOnlyOption ? 'Women-only option' : null,
                g.seniorFriendly ? 'Senior-friendly' : null,
                g.wheelchairSupport ? 'Wheelchair support' : null,
                g.vegFoodKnowledge ? 'Veg food knowledge' : null,
                g.pilgrimageExperience ? 'Pilgrimage nav' : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'General city companion'}
            </div>
            {g.baseCityDisclosure && (
              <div className="text-[#FB923C] font-semibold">{g.baseCityDisclosure}</div>
            )}
            {item.matchReasons.length > 0 && (
              <div className="text-emerald-400 font-semibold">
                Fit: {item.matchReasons.slice(0, 3).join(' · ')}
              </div>
            )}
            {item.mismatchNotes.length > 0 && (
              <div className="text-[#A1A1B0] font-semibold">
                Note: {item.mismatchNotes[0]}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#24242F] flex items-center justify-between gap-4">
          <div>
            <div className="text-base font-extrabold text-[#FAFAFA] tabular-nums">
              {price.inrFormatted} <span className="text-xs font-semibold text-[#A1A1B0]">/ day</span>
            </div>
            <div className="text-[11px] font-semibold text-[#A1A1B0] tabular-nums">
              {price.combinedApproxLine}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectGuide(g.userId)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              isBest
                ? 'bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white shadow-sm'
                : 'bg-[#181822] border border-[#2E2E3B] hover:border-[#FB923C] text-[#FAFAFA]'
            }`}
          >
            View Profile &amp; Book
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 sushachaar-reveal">
      <div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#FAFAFA]">
          Language-First Guide Matching
        </h1>
        <p className="text-sm text-[#A1A1B0] mt-1">
          Guides are scored by spoken language first, then verification tier, rating, budget, availability, and traveler fit. Non-matches stay visible below.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-[#FAFAFA]">
          <SlidersHorizontal className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
          <span>Match Criteria</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="match-dest" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
              Destination
            </label>
            <select
              id="match-dest"
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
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
            <label htmlFor="match-lang" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
              Preferred Guide Language
            </label>
            <select
              id="match-lang"
              value={languageName}
              onChange={(e) => setLanguageName(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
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
            <label htmlFor="match-type" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
              Traveler Type
            </label>
            <select
              id="match-type"
              value={travelerType}
              onChange={(e) => {
                const next = e.target.value as TravelerType;
                setTravelerType(next);
                if (next === 'solo_woman') setWomenOnly(true);
              }}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
            >
              {TRAVELER_TYPES_META.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="match-budget" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
              Max Daily Rate (INR)
            </label>
            <input
              id="match-budget"
              type="number"
              min={500}
              max={5000}
              step={100}
              value={budgetPerDayInr}
              onChange={(e) => setBudgetPerDayInr(Number(e.target.value) || 1500)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg tabular-nums text-[#FAFAFA]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center pt-1">
          <div>
            <label htmlFor="match-date" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
              Trip Date (optional)
            </label>
            <input
              id="match-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
            />
          </div>

          <div>
            <label htmlFor="match-diet" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
              Dietary Knowledge
            </label>
            <select
              id="match-diet"
              value={dietary}
              onChange={(e) => setDietary(e.target.value as DietaryPreference)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
            >
              <option value="none">Any food preference</option>
              <option value="veg">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="jain">Jain</option>
              <option value="halal">Halal</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#D4D4DC] pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={womenOnly}
              onChange={(e) => setWomenOnly(e.target.checked)}
              className="w-4 h-4 accent-[#EA580C]"
            />
            <span>Women-only guide priority</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#D4D4DC] pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={accessibilityNeeded}
              onChange={(e) => setAccessibilityNeeded(e.target.checked)}
              className="w-4 h-4 accent-[#EA580C]"
            />
            <span>Wheelchair / senior support</span>
          </label>
        </div>
      </div>

      {currentDest?.slug === 'tirupati' && (
        <div className="p-4 rounded-xl bg-[#14141C] border border-[#2E2E3A] text-xs text-[#D4D4DC]">
          {t.compliance.tirupatiNotice}
        </div>
      )}
      {currentDest?.slug === 'araku' && (
        <div className="p-4 rounded-xl bg-[#14141C] border border-[#2E2E3A] text-xs text-[#D4D4DC]">
          Honest disclosure: Araku Valley student guides are based in Visakhapatnam and depart from Vizag on day-trip packs.
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-[#160A0B] border border-red-900/70 text-sm text-red-300">
          {error}
        </div>
      )}

      {!readyToShowGuides ? (
        <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-xl font-extrabold text-[#FAFAFA]">
              Select Place &amp; Language to View Available Guides
            </h2>
            <p className="text-sm text-[#A1A1B0] mt-1">
              Student guide profiles are shown only after you choose both your destination and preferred language.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#FAFAFA]">
                  1. Destination: <span className="text-[#FB923C]">{currentDest?.name || 'Not selected yet'}</span>
                </div>
                <div className="inline-flex rounded-md bg-[#181822] border border-[#2C2C38] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setCityTierFilter('all')}
                    className={`px-2 py-0.5 rounded ${
                      cityTierFilter === 'all' ? 'bg-[#EA580C] text-white' : 'text-[#A1A1B0]'
                    }`}
                  >
                    All ({destinations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCityTierFilter('major')}
                    className={`px-2 py-0.5 rounded ${
                      cityTierFilter === 'major' ? 'bg-[#EA580C] text-white' : 'text-[#A1A1B0]'
                    }`}
                  >
                    Major ({majorCities.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCityTierFilter('minor')}
                    className={`px-2 py-0.5 rounded ${
                      cityTierFilter === 'minor' ? 'bg-[#EA580C] text-white' : 'text-[#A1A1B0]'
                    }`}
                  >
                    Minor ({minorCities.length})
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
                {visibleDestinations.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDestinationId(d.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      destinationId === d.id
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-[#181822] text-[#D4D4DC] border-[#2C2C38] hover:border-[#FB923C]'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F] space-y-3">
              <div className="text-xs font-bold text-[#FAFAFA]">
                2. Preferred Guide Language: <span className="text-[#FB923C]">{languageName || 'Not selected yet'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguageName(lang)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      languageName === lang
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-[#181822] text-[#D4D4DC] border-[#2C2C38] hover:border-[#FB923C]'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-48 bg-[#14141C] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-10">
          {/* Best Matches Section */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-extrabold text-[#FAFAFA]">
                {t.matching.bestTitle} ({bestMatches.length})
              </h2>
              <span className="text-xs text-[#A1A1B0]">
                Matched on {languageName} in {currentDest?.name}
              </span>
            </div>

            {bestMatches.length === 0 ? (
              <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-6 text-sm text-[#A1A1B0]">
                No guides matched every strict criterion (e.g., fluent/conversational {languageName} + strict filters). Review all other available student guides in {currentDest?.name} directly below.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {bestMatches.map((m) => renderGuideCard(m, true))}
              </div>
            )}
          </section>

          {/* Other Available Guides (Never Hidden) */}
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-extrabold text-[#FAFAFA]">
                {t.matching.otherTitle} ({otherGuides.length})
              </h2>
              <p className="text-xs text-[#A1A1B0] mt-0.5">
                We never hide guides in {currentDest?.name} — compare English/other language options or alternate daily rates.
              </p>
            </div>
            {otherGuides.length === 0 ? (
              <p className="text-sm text-[#A1A1B0]">
                All available guides in {currentDest?.name} qualified as best matches above.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {otherGuides.map((m) => renderGuideCard(m, false))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
