import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SUPPORTED_LANGUAGES, TRAVELER_TYPES_META } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import { useI18n } from '../lib/i18n';
import { hasPlaceAndLanguageSelected } from '../lib/matching';
import type {
  Destination,
  DietaryPreference,
  ScoredGuide,
  TravelerType,
} from '../types/sushachaar';
import { GuideAvatar, VerificationStatusText } from './GuideAvatar';

export function GuideMatchView({
  destinations,
  initialDestinationId,
  initialLanguage,
  initialTravelerType,
  onSelectGuide,
}: {
  destinations: Destination[];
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
        className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5 flex flex-col justify-between"
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <GuideAvatar name={g.fullName} color={g.avatarColor} />
              <div className="min-w-0">
                <h3 className="text-lg font-extrabold text-[#361005] truncate">{g.fullName}</h3>
                <p className="text-xs font-semibold text-[#4A2515] truncate">{g.collegeName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <VerificationStatusText level={g.verificationLevel} badge={g.verificationBadge} />
                  <span aria-hidden="true" className="text-[#D8B49B]">·</span>
                  <span className="text-xs font-mono font-bold text-[#361005] tabular-nums">
                    {g.avgRating > 0 ? `${g.avgRating.toFixed(1)}★ (${g.completedTripsCount})` : 'New guide'}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-xs font-mono font-bold text-[#9A3412] tabular-nums">
                Score {item.totalScore}/100
              </div>
              <div className="text-[11px] font-bold text-[#6B3B22]">
                {isBest ? 'Best match' : 'Alternative'}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E9CEBA] space-y-1.5 text-xs font-medium">
            <div className="text-[#361005]">
              <span className="font-bold text-[#361005]">Languages: </span>
              {g.languages.map((l) => `${l.languageName} (${l.proficiency})`).join(' · ')}
            </div>
            <div className="text-[#4A2515]">
              <span className="font-bold text-[#361005]">Options: </span>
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
              <div className="text-[#9A3412] font-semibold">{g.baseCityDisclosure}</div>
            )}
            {item.matchReasons.length > 0 && (
              <div className="text-emerald-800 font-semibold">
                Fit: {item.matchReasons.slice(0, 3).join(' · ')}
              </div>
            )}
            {item.mismatchNotes.length > 0 && (
              <div className="text-[#6B3B22] font-semibold">
                Note: {item.mismatchNotes[0]}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#E9CEBA] flex items-center justify-between gap-4">
          <div>
            <div className="text-base font-extrabold text-[#361005] tabular-nums">
              {price.inrFormatted} <span className="text-xs font-semibold text-[#6B3B22]">/ day</span>
            </div>
            <div className="text-[11px] font-semibold text-[#6B3B22] tabular-nums">
              {price.combinedApproxLine}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectGuide(g.userId)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              isBest
                ? 'bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white shadow-sm'
                : 'bg-[#9A3412] hover:bg-[#7C2D12] text-white'
            }`}
          >
            View Profile & Book
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#431407]">
          Language-First Guide Matching
        </h1>
        <p className="text-sm text-[#6B3B22] mt-1">
          Guides are scored by spoken language first, then verification tier, rating, budget, availability, and traveler fit. Non-matches stay visible below.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#431407]">
          <SlidersHorizontal className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
          <span>Match Criteria</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="match-dest" className="block text-xs font-medium text-[#4A2515] mb-1">
              Destination
            </label>
            <select
              id="match-dest"
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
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
            <label htmlFor="match-lang" className="block text-xs font-medium text-[#4A2515] mb-1">
              Preferred Guide Language
            </label>
            <select
              id="match-lang"
              value={languageName}
              onChange={(e) => setLanguageName(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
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
            <label htmlFor="match-type" className="block text-xs font-medium text-[#4A2515] mb-1">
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
              className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
            >
              {TRAVELER_TYPES_META.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="match-budget" className="block text-xs font-medium text-[#4A2515] mb-1">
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
              className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums text-[#2D1206]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center pt-1">
          <div>
            <label htmlFor="match-date" className="block text-xs font-medium text-[#4A2515] mb-1">
              Trip Date (optional)
            </label>
            <input
              id="match-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
            />
          </div>

          <div>
            <label htmlFor="match-diet" className="block text-xs font-medium text-[#4A2515] mb-1">
              Dietary Knowledge
            </label>
            <select
              id="match-diet"
              value={dietary}
              onChange={(e) => setDietary(e.target.value as DietaryPreference)}
              className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
            >
              <option value="none">Any food preference</option>
              <option value="veg">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="jain">Jain</option>
              <option value="halal">Halal</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#431407] pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={womenOnly}
              onChange={(e) => setWomenOnly(e.target.checked)}
              className="w-4 h-4 accent-[#EA580C]"
            />
            <span>Women-only guide priority</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-[#431407] pt-5 cursor-pointer">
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
        <div className="p-4 rounded-xl bg-[#FBECE0] border border-[#E9CEBA] text-xs text-[#431407]">
          {t.compliance.tirupatiNotice}
        </div>
      )}
      {currentDest?.slug === 'araku' && (
        <div className="p-4 rounded-xl bg-[#FBECE0] border border-[#E9CEBA] text-xs text-[#431407]">
          Honest disclosure: Araku Valley student guides are based in Visakhapatnam and depart from Vizag on day-trip packs.
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {!readyToShowGuides ? (
        <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-[#431407]">
              Select Place &amp; Language to View Available Guides
            </h2>
            <p className="text-sm text-[#6B3B22] mt-1">
              Student guide profiles are shown only after you choose both your destination and preferred language.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA] space-y-3">
              <div className="text-xs font-semibold text-[#431407]">
                1. Destination: {currentDest?.name || 'Not selected yet'}
              </div>
              <div className="flex flex-wrap gap-2">
                {destinations.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDestinationId(d.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      destinationId === d.id
                        ? 'bg-[#9A3412] text-white border-[#9A3412]'
                        : 'bg-[#FFFDFB] text-[#4A2515] border-[#E9CEBA] hover:border-[#C2410C]'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA] space-y-3">
              <div className="text-xs font-semibold text-[#431407]">
                2. Preferred Guide Language: {languageName || 'Not selected yet'}
              </div>
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguageName(lang)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      languageName === lang
                        ? 'bg-[#C2410C] text-white border-[#C2410C]'
                        : 'bg-[#FFFDFB] text-[#4A2515] border-[#E9CEBA] hover:border-[#C2410C]'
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
            <div key={n} className="h-48 bg-[#FBECE0] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-10">
          {/* Best Matches Section */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-bold text-[#431407]">
                {t.matching.bestTitle} ({bestMatches.length})
              </h2>
              <span className="text-xs text-[#854D32]">
                Matched on {languageName} in {currentDest?.name}
              </span>
            </div>

            {bestMatches.length === 0 ? (
              <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-6 text-sm text-[#6B3B22]">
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
              <h2 className="text-xl font-bold text-[#431407]">
                {t.matching.otherTitle} ({otherGuides.length})
              </h2>
              <p className="text-xs text-[#6B3B22] mt-0.5">
                We never hide guides in {currentDest?.name} — compare English/other language options or alternate daily rates.
              </p>
            </div>
            {otherGuides.length === 0 ? (
              <p className="text-sm text-[#854D32]">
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
