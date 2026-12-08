import { AlertCircle, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SUPPORTED_LANGUAGES, TRAVELER_TYPES_META } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import type {
  Destination,
  DietaryPreference,
  ExperiencePack,
  GuideProfile,
  TravelerType,
  TripPlan,
  UserRecord,
} from '../types/sushachaar';
import { LeafletMap, type MapMarkerPoint } from './LeafletMap';

const INTEREST_OPTIONS = ['heritage', 'food', 'pilgrimage', 'nature', 'culture', 'museums'];

export function AiPlannerView({
  destinations,
  guides,
  currentUser,
  onSelectGuide,
}: {
  destinations: Destination[];
  guides: GuideProfile[];
  currentUser: UserRecord | null;
  onSelectGuide: (guideId: string, packId?: string) => void;
}) {
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>([
    destinations[0]?.id || 'dest-hyd',
  ]);
  const [startDate, setStartDate] = useState('2026-12-18');
  const [endDate, setEndDate] = useState('2026-12-19');
  const [budgetAmount, setBudgetAmount] = useState(6000);
  const [budgetCurrency, setBudgetCurrency] = useState<'INR' | 'USD'>('INR');
  const [groupSize, setGroupSize] = useState(2);
  const [interests, setInterests] = useState<string[]>(['heritage', 'food']);
  const [dietary, setDietary] = useState<DietaryPreference>('veg');
  const [accessibilityNeeds, setAccessibilityNeeds] = useState('');
  const [travelerType, setTravelerType] = useState<TravelerType>('international');
  const [outputLanguage, setOutputLanguage] = useState('English');

  const [trip, setTrip] = useState<TripPlan | null>(null);
  const [generating, setGenerating] = useState(false);
  const [regenDayNum, setRegenDayNum] = useState<number | null>(null);
  const [dayFeedbackByDay, setDayFeedbackByDay] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  // Add stop inline state
  const [addingDayNum, setAddingDayNum] = useState<number | null>(null);
  const [newStopTitle, setNewStopTitle] = useState('');
  const [newStopSlot, setNewStopSlot] = useState('16:00 - 17:30');
  const [newStopCost, setNewStopCost] = useState(200);
  const [packs, setPacks] = useState<ExperiencePack[]>([]);

  useEffect(() => {
    const firstId = selectedDestIds[0];
    if (!firstId) return;
    fetch(`/api/destinations/${encodeURIComponent(firstId)}`)
      .then((r) => r.json())
      .then((d) => setPacks(d.experiencePacks || []))
      .catch(() => {});
  }, [selectedDestIds]);

  function toggleDest(id: string) {
    setSelectedDestIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id],
    );
  }

  function toggleInterest(tag: string) {
    setInterests((prev) =>
      prev.includes(tag)
        ? prev.length > 1
          ? prev.filter((x) => x !== tag)
          : prev
        : [...prev, tag],
    );
  }

  async function handleGeneratePlan(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch('/api/ai/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          travelerId: currentUser?.id || 'user-traveler-demo',
          destinationIds: selectedDestIds,
          startDate,
          endDate,
          budgetAmount,
          budgetCurrency,
          groupSize,
          interests,
          dietary,
          accessibilityNeeds,
          travelerType,
          outputLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate itinerary');
      setTrip(data.trip);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gemini request failed');
    } finally {
      setGenerating(false);
    }
  }

  async function handleRegenerateDay(dayNumber: number) {
    if (!trip) return;
    setError(null);
    setRegenDayNum(dayNumber);
    try {
      const feedbackText = (dayFeedbackByDay[dayNumber] || '').trim();
      const res = await fetch('/api/ai/plan/regenerate-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripId: trip.id,
          dayNumber,
          feedback: feedbackText || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not regenerate day');
      setTrip(data.trip);
      setDayFeedbackByDay((prev) => ({ ...prev, [dayNumber]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Regeneration failed');
    } finally {
      setRegenDayNum(null);
    }
  }

  async function persistTripPatch(patch: Record<string, unknown>) {
    if (!trip) return;
    const res = await fetch(`/api/trips/${trip.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && data.trip) {
      setTrip(data.trip);
    }
  }

  async function handleRemoveStop(dayNumber: number, stopIndex: number) {
    if (!trip) return;
    const updatedDays = trip.days.map((d) =>
      d.dayNumber === dayNumber
        ? { ...d, stops: d.stops.filter((_, i) => i !== stopIndex) }
        : d,
    );
    await persistTripPatch({ days: updatedDays });
  }

  async function handleAddStop(dayNumber: number) {
    if (!trip || !newStopTitle.trim()) return;
    const updatedDays = trip.days.map((d) =>
      d.dayNumber === dayNumber
        ? {
            ...d,
            stops: [
              ...d.stops,
              {
                placeId: null,
                title: newStopTitle.trim(),
                timeSlot: newStopSlot,
                entryInr: 0,
                foodInr: newStopCost,
                transportInr: 100,
                costBasis: 'per_person' as const,
                note: 'Custom traveler stop (estimated)',
                isSuggestionOnly: false,
              },
            ],
          }
        : d,
    );
    await persistTripPatch({ days: updatedDays });
    setNewStopTitle('');
    setAddingDayNum(null);
  }

  const mapMarkers: MapMarkerPoint[] = trip
    ? trip.days.flatMap((d) =>
        d.stops
          .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
          .map((s, idx) => ({
            id: `${d.id}-${idx}`,
            title: `Day ${d.dayNumber}: ${s.title}`,
            subtitle: `${s.timeSlot} · ${s.note}`,
            lat: s.lat as number,
            lng: s.lng as number,
            tone: s.isSuggestionOnly ? ('muted' as const) : ('primary' as const),
          })),
      )
    : [];

  const matchingGuides = guides.filter((g) => selectedDestIds.includes(g.destinationId));
  const totalMoney = trip ? formatApproxBundle(trip.computedTotalInr) : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#431407]">
          AI Trip Planner (Gemini Assistant)
        </h1>
        <p className="text-sm text-[#6B3B22] mt-1">
          Generates a structured day-by-day route in your preferred language. All budget totals are computed deterministically on the server — AI never guesses final sums.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Planner Inputs */}
        <form
          onSubmit={handleGeneratePlan}
          className="lg:col-span-5 bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[#431407] mb-2">
              Destinations (select 1 or more)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {destinations.map((d) => {
                const active = selectedDestIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDest(d.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border text-left transition-colors ${
                      active
                        ? 'bg-[#9A3412] text-white border-[#9A3412]'
                        : 'bg-[#FFF7F0] text-[#4A2515] border-[#E9CEBA]'
                    }`}
                  >
                    {d.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-start" className="block text-xs font-medium text-[#4A2515] mb-1">
                Start Date
              </label>
              <input
                id="plan-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
              />
            </div>
            <div>
              <label htmlFor="plan-end" className="block text-xs font-medium text-[#4A2515] mb-1">
                End Date
              </label>
              <input
                id="plan-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="plan-budget" className="block text-xs font-medium text-[#4A2515] mb-1">
                Total Budget
              </label>
              <input
                id="plan-budget"
                type="number"
                min={50}
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(Number(e.target.value) || 500)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums text-[#2D1206]"
              />
            </div>
            <div>
              <label htmlFor="plan-curr" className="block text-xs font-medium text-[#4A2515] mb-1">
                Currency
              </label>
              <select
                id="plan-curr"
                value={budgetCurrency}
                onChange={(e) => setBudgetCurrency(e.target.value as 'INR' | 'USD')}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <div>
              <label htmlFor="plan-group" className="block text-xs font-medium text-[#4A2515] mb-1">
                Group Size
              </label>
              <input
                id="plan-group"
                type="number"
                min={1}
                max={20}
                value={groupSize}
                onChange={(e) => setGroupSize(Number(e.target.value) || 1)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums text-[#2D1206]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#431407] mb-1.5">Interests</label>
            <div className="flex flex-wrap gap-1.5">
              {INTEREST_OPTIONS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleInterest(tag)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border capitalize ${
                    interests.includes(tag)
                      ? 'bg-[#C2410C] text-white border-[#C2410C]'
                      : 'bg-[#FFF7F0] text-[#4A2515] border-[#E9CEBA]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-diet" className="block text-xs font-medium text-[#4A2515] mb-1">
                Dietary
              </label>
              <select
                id="plan-diet"
                value={dietary}
                onChange={(e) => setDietary(e.target.value as DietaryPreference)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
              >
                <option value="none">None</option>
                <option value="veg">Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="jain">Jain</option>
                <option value="halal">Halal</option>
              </select>
            </div>
            <div>
              <label htmlFor="plan-outlang" className="block text-xs font-medium text-[#4A2515] mb-1">
                Output Language
              </label>
              <select
                id="plan-outlang"
                value={outputLanguage}
                onChange={(e) => setOutputLanguage(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-type" className="block text-xs font-medium text-[#4A2515] mb-1">
                Traveler Type
              </label>
              <select
                id="plan-type"
                value={travelerType}
                onChange={(e) => setTravelerType(e.target.value as TravelerType)}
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
              <label htmlFor="plan-access" className="block text-xs font-medium text-[#4A2515] mb-1">
                Accessibility Notes
              </label>
              <input
                id="plan-access"
                type="text"
                value={accessibilityNeeds}
                onChange={(e) => setAccessibilityNeeds(e.target.value)}
                placeholder="e.g., wheelchair ramp"
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full py-3 px-4 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{generating ? 'Generating with Gemini...' : 'Generate Day-by-Day Plan'}</span>
          </button>
        </form>

        {/* Right: Itinerary Output, Budget Math & Guide Attachment */}
        <div className="lg:col-span-7 space-y-6">
          {!trip ? (
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-10 text-center space-y-2">
              <h2 className="text-lg font-bold text-[#431407]">
                Your Custom Itinerary Appears Here
              </h2>
              <p className="text-sm text-[#6B3B22] max-w-md mx-auto">
                Select destinations, budget, and output language on the left. After generation, you can edit stops, regenerate any single day, or attach a language-matched student guide.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary & Budget Bar */}
              <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#854D32]">
                      Output language: {trip.outputLanguage} · Group of {trip.groupSize} · Estimates only
                    </div>
                    <h2 className="text-xl font-bold text-[#431407] mt-0.5">{trip.title}</h2>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-[#431407] tabular-nums">
                      Total Est: {totalMoney?.inrFormatted}
                    </div>
                    <div className="text-xs text-[#854D32] tabular-nums">
                      {totalMoney?.combinedApproxLine}
                    </div>
                  </div>
                </div>

                {trip.overBudget && (
                  <div className="p-3.5 rounded-xl bg-[#FFF3E6] border border-[#F0B482] text-xs text-[#7C2D12] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-[#C2410C] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong>Over Target Budget:</strong> Estimated stop total ({totalMoney?.inrFormatted}) exceeds your {trip.budgetAmount} {trip.budgetCurrency} target. Remove a stop or increase budget below.
                    </div>
                  </div>
                )}

                {/* Quick Budget Adjuster */}
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E9CEBA] text-xs">
                  <label className="font-semibold text-[#431407]">Adjust Budget:</label>
                  <input
                    type="number"
                    value={trip.budgetAmount}
                    onChange={(e) =>
                      persistTripPatch({ budgetAmount: Number(e.target.value) || 5000 })
                    }
                    className="w-28 h-8 px-2 bg-[#FFF7F0] border border-[#E9CEBA] rounded-md tabular-nums"
                  />
                  <span className="text-[#854D32]">{trip.budgetCurrency}</span>
                </div>
              </div>

              {/* Map of generated stops */}
              {mapMarkers.length > 0 && (
                <LeafletMap
                  center={{ lat: mapMarkers[0].lat, lng: mapMarkers[0].lng }}
                  zoom={12}
                  markers={mapMarkers}
                  heightClass="h-64"
                  ariaLabel="Planned itinerary stops map"
                />
              )}

              {/* Day Cards */}
              {trip.days.map((day) => (
                <div key={day.id} className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E9CEBA]">
                    <div>
                      <div className="text-xs text-[#854D32]">
                        Day {day.dayNumber} · Server-computed day total:{' '}
                        <span className="font-mono font-semibold text-[#9A3412] tabular-nums">
                          ₹{day.dayTotalInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#431407]">{day.theme}</h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={dayFeedbackByDay[day.dayNumber] || ''}
                        onChange={(e) =>
                          setDayFeedbackByDay((prev) => ({
                            ...prev,
                            [day.dayNumber]: e.target.value,
                          }))
                        }
                        placeholder="Optional note for this day..."
                        className="h-8 px-2.5 text-xs bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg w-44"
                      />
                      <button
                        type="button"
                        disabled={regenDayNum === day.dayNumber}
                        onClick={() => handleRegenerateDay(day.dayNumber)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {regenDayNum === day.dayNumber
                            ? 'Regenerating...'
                            : `Regenerate Day ${day.dayNumber}`}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {day.stops.map((stop, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA] flex items-start justify-between gap-4"
                      >
                        <div>
                          <div className="text-xs text-[#854D32]">
                            <span>{stop.timeSlot}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono">
                              {stop.costBasis === 'per_person' ? 'Per person estimate' : 'Per group estimate'}
                            </span>
                            {stop.isSuggestionOnly && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-[#C2410C] font-semibold">
                                  Suggestion only (not bookable)
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-sm font-bold text-[#431407] mt-0.5">{stop.title}</div>
                          <p className="text-xs text-[#6B3B22] mt-1">{stop.note}</p>
                          <div className="text-[11px] font-mono text-[#854D32] mt-1 tabular-nums">
                            Entry ₹{stop.entryInr} · Food ₹{stop.foodInr} · Transport ₹{stop.transportInr}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveStop(day.dayNumber, idx)}
                          aria-label={`Remove ${stop.title}`}
                          className="p-1.5 rounded-lg text-[#A16849] hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {addingDayNum === day.dayNumber ? (
                    <div className="p-3 rounded-xl bg-[#FBECE0] border border-[#E9CEBA] grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        placeholder="Stop name"
                        value={newStopTitle}
                        onChange={(e) => setNewStopTitle(e.target.value)}
                        className="sm:col-span-2 h-9 px-2.5 text-xs bg-white border border-[#E9CEBA] rounded-lg"
                      />
                      <input
                        type="number"
                        placeholder="Food INR"
                        value={newStopCost}
                        onChange={(e) => setNewStopCost(Number(e.target.value) || 0)}
                        className="h-9 px-2.5 text-xs bg-white border border-[#E9CEBA] rounded-lg tabular-nums"
                      />
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleAddStop(day.dayNumber)}
                          className="flex-1 h-9 rounded-lg bg-[#C2410C] text-white text-xs font-semibold"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingDayNum(null)}
                          className="px-2 h-9 rounded-lg border border-[#E9CEBA] text-xs bg-white text-[#4A2515]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingDayNum(day.dayNumber)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:text-[#EA580C]"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add place or meal stop to Day {day.dayNumber}</span>
                    </button>
                  )}
                </div>
              ))}

              {/* Attach Guide or Experience Pack */}
              <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4">
                <h3 className="text-lg font-bold text-[#431407]">
                  Attach a Matching Student Guide or Experience Pack
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4A2515] mb-1">
                      Matching Guide
                    </label>
                    <select
                      value={trip.attachedGuideId || ''}
                      onChange={(e) =>
                        persistTripPatch({ attachedGuideId: e.target.value || null })
                      }
                      className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
                    >
                      <option value="">Select a student companion...</option>
                      {matchingGuides.map((g) => (
                        <option key={g.userId} value={g.userId}>
                          {g.fullName} — ₹{g.pricePerDayInr}/day ({g.languages.map((l) => l.languageName).join(', ')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A2515] mb-1">
                      Optional Experience Pack
                    </label>
                    <select
                      value={trip.attachedPackId || ''}
                      onChange={(e) =>
                        persistTripPatch({ attachedPackId: e.target.value || null })
                      }
                      className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
                    >
                      <option value="">No pack attached</option>
                      {packs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} (₹{p.basePriceInr + p.platformFeeInr})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {trip.attachedGuideId && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectGuide(trip.attachedGuideId!, trip.attachedPackId || undefined)
                    }
                    className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-xs font-semibold transition-all shadow-sm"
                  >
                    Proceed to Book Attached Guide →
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
