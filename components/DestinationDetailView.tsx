import { ArrowLeft, Calendar, Info, MapPin, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import { filterGuidesByLanguage } from '../lib/matching';
import type {
  Circuit,
  Destination,
  ExperiencePack,
  GuideProfile,
  Place,
} from '../types/sushachaar';
import { GuideAvatar, VerificationStatusText } from './GuideAvatar';
import { LeafletMap } from './LeafletMap';
import { LocalNumbersVoiceCard } from './LocalNumbersVoiceCard';

export function DestinationDetailView({
  slug,
  onBack,
  onFindGuides,
  onSelectGuide,
}: {
  slug: string;
  onBack: () => void;
  onFindGuides: (destinationId: string, languageName?: string) => void;
  onSelectGuide: (guideId: string, packId?: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [circuits, setCircuits] = useState<Circuit[]>([]);
  const [packs, setPacks] = useState<ExperiencePack[]>([]);
  const [guides, setGuides] = useState<GuideProfile[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState<string>('');
  const [supportTab, setSupportTab] = useState<'essentials' | 'phrases' | 'layover'>('essentials');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/destinations/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Failed to load destination');
        return d;
      })
      .then((d) => {
        if (!active) return;
        setDestination(d.destination);
        setPlaces(d.places || []);
        setCircuits(d.circuits || []);
        setPacks(d.experiencePacks || []);
        setGuides(d.guides || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Error loading destination');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  function speakPhrase(text: string, langCode: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-8 w-48 bg-[#FBECE0] rounded-lg animate-pulse" />
        <div className="h-64 bg-[#FBECE0] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !destination) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-red-700 font-medium">{error || 'Destination not found'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-[#9A3412] text-white text-sm font-semibold"
        >
          Back to Explore
        </button>
      </div>
    );
  }

  const mapMarkers = places.map((p) => ({
    id: p.id,
    title: p.name,
    subtitle: `${p.category} · ${p.suggestionOnly ? 'Suggestion only (not bookable)' : p.hoursNote}`,
    lat: p.lat,
    lng: p.lng,
    tone: p.suggestionOnly ? ('muted' as const) : ('primary' as const),
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9A3412] hover:text-[#EA580C]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>All Destinations</span>
      </button>

      {/* City Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-[#9A3412]">
              <span>{destination.stateRegion}</span>
              <span aria-hidden="true"> · </span>
              <span>Sample Data (verify hours &amp; fees)</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-[#361005] mt-1">
              {destination.name}
            </h1>
            <p className="mt-3 text-base font-medium text-[#4A2515] leading-relaxed">{destination.intro}</p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
                <div className="font-extrabold text-[#361005] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>Best Time to Visit</span>
                </div>
                <p className="mt-1 font-medium text-[#4A2515]">{destination.bestTimeToVisit}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FFF3E6] border border-[#F0B482]">
                <div className="font-extrabold text-[#9A3412] flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Festival &amp; Event Notes (Verify Dates)</span>
                </div>
                <p className="mt-1 font-medium text-[#7C2D12]">{destination.festivalNotes}</p>
              </div>
            </div>

            {destination.slug === 'tirupati' && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#FBECE0] border border-[#E9CEBA] text-xs font-medium text-[#361005]">
                <strong>Tirupati Companion Policy:</strong> Student guides here provide language and navigation assistance only. They never sell, arrange, or expedite temple darshan tickets.
              </div>
            )}
            {destination.slug === 'araku' && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#FBECE0] border border-[#E9CEBA] text-xs font-medium text-[#361005]">
                <strong>Day-Trip Origin Note:</strong> Araku guides are based in Visakhapatnam (~115 km away) and operate organized Araku Valley day-trip packs.
              </div>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-[#E9CEBA] flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onFindGuides(destination.id)}
              className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-bold transition-all shadow-sm"
            >
              Select Language &amp; Match Guides
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#E9CEBA] min-h-[260px]">
          <img
            src={destination.heroImageUrl}
            alt={destination.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Places + Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-2xl font-extrabold text-[#361005]">
            Notable Attractions ({places.length} Sample Stops)
          </h2>
          <div className="space-y-3">
            {places.map((p, idx) => (
              <div key={p.id} className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#9A3412]">
                      <span>Stop {idx + 1}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{p.category}</span>
                      {p.suggestionOnly && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#C2410C] font-extrabold">
                            Suggestion only (not bookable)
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-[#361005] mt-0.5">{p.name}</h3>
                    <p className="text-sm font-medium text-[#4A2515] mt-1">{p.description}</p>
                    <p className="text-xs font-semibold text-[#6B3B22] mt-1.5">{p.hoursNote}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-semibold text-[#9A3412] tabular-nums">
                      {p.estEntryInr > 0 ? `~₹${p.estEntryInr}` : 'Free entry'}
                    </div>
                    <div className="text-[11px] text-[#854D32] tabular-nums">
                      ~{p.estDurationMins} mins
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-[#431407] mb-3">
              OpenStreetMap Landmark Overview
            </h2>
            <LeafletMap
              center={{ lat: destination.lat, lng: destination.lng }}
              zoom={11}
              markers={mapMarkers}
              heightClass="h-80"
              ariaLabel={`${destination.name} attractions map`}
            />
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-bold text-[#431407]">Curated Circuits</h2>
            {circuits.map((c) => (
              <div key={c.id} className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-4">
                <div className="text-xs text-[#854D32]">
                  <span>{c.theme}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{c.durationLabel}</span>
                  <span aria-hidden="true"> · </span>
                  <span>Recommended start {c.recommendedStartTime}</span>
                </div>
                <h3 className="text-base font-bold text-[#431407] mt-1">{c.title}</h3>
                <p className="text-sm text-[#6B3B22] mt-1">{c.summary}</p>
                <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-[#4A2515]">
                  {c.stops.map((st) => {
                    const placeName = places.find((p) => p.id === st.placeId)?.name || 'Stop';
                    return (
                      <span key={st.id}>
                        {st.stopOrder}. {placeName}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Fixed-Price Experience Packs */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#431407]">Fixed-Price Experience Packs</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {packs.map((pack) => {
            const totalInr = pack.basePriceInr + pack.platformFeeInr;
            const money = formatApproxBundle(totalInr);
            return (
              <div
                key={pack.id}
                className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs text-[#854D32]">
                    <span>{pack.durationHours} hrs</span>
                    <span aria-hidden="true"> · </span>
                    <span>Meet at {pack.meetingPointName}</span>
                    {pack.isLayoverFriendly && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="font-semibold text-[#C2410C]">Airport Layover Pack</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-[#431407] mt-1">{pack.title}</h3>
                  <p className="text-sm text-[#6B3B22] mt-1.5">{pack.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#E9CEBA] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-[#431407] tabular-nums">
                      {money.inrFormatted}{' '}
                      <span className="text-xs font-normal text-[#854D32]">
                        (includes ₹{pack.platformFeeInr} platform fee)
                      </span>
                    </div>
                    <div className="text-[11px] text-[#854D32] tabular-nums">
                      {money.combinedApproxLine}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const matched = selectedLanguage
                        ? filterGuidesByLanguage(guides, selectedLanguage)[0]
                        : undefined;
                      if (matched) {
                        onSelectGuide(matched.userId, pack.id);
                      } else {
                        onFindGuides(destination.id);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    {selectedLanguage ? 'Book Pack' : 'Select Language to Book'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* First-Time Visitor Support + Useful Phrases */}
      <section className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-[#361005]">
              First-Time Visitor Support &amp; Etiquette ({destination.name})
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#4A2515] mt-0.5">
              Practical arrival, dress code, food, health, and phrase basics.
            </p>
          </div>
          <div className="flex gap-1 p-1 bg-[#FBECE0] rounded-lg">
            <button
              type="button"
              onClick={() => setSupportTab('essentials')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${
                supportTab === 'essentials' ? 'bg-white text-[#9A3412]' : 'text-[#4A2515]'
              }`}
            >
              Travel Essentials
            </button>
              <button
                type="button"
                onClick={() => setSupportTab('phrases')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${
                  supportTab === 'phrases' ? 'bg-white text-[#9A3412]' : 'text-[#4A2515]'
                }`}
              >
                Phrases &amp; Numbers (Audio)
              </button>
            <button
              type="button"
              onClick={() => setSupportTab('layover')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${
                supportTab === 'layover' ? 'bg-white text-[#9A3412]' : 'text-[#4A2515]'
              }`}
            >
              Etiquette &amp; Layover
            </button>
          </div>
        </div>

        {supportTab === 'essentials' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
              <h3 className="font-extrabold text-[#361005]">Arrival &amp; Airport/Rail</h3>
              <p className="text-[#4A2515] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.arrivalTips}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
              <h3 className="font-extrabold text-[#361005]">Local Transport</h3>
              <p className="text-[#4A2515] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.localTransport}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
              <h3 className="font-extrabold text-[#361005]">Temple Dress Code</h3>
              <p className="text-[#4A2515] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.templeDressCode}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
              <h3 className="font-extrabold text-[#361005]">Food &amp; Spice Guide</h3>
              <p className="text-[#4A2515] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.foodAndSpiceGuide}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
              <h3 className="font-extrabold text-[#361005]">Water &amp; Health Basics</h3>
              <p className="text-[#4A2515] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.waterAndHealth}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
              <h3 className="font-extrabold text-[#361005]">Common Scams to Avoid</h3>
              <p className="text-[#4A2515] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.commonScams}
              </p>
            </div>
          </div>
        )}

        {supportTab === 'phrases' && (
          <div className="space-y-4">
            <LocalNumbersVoiceCard />
            {destination.visitorSupport.usefulPhrases.map((phrase, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA] grid grid-cols-1 md:grid-cols-3 gap-4 items-center"
              >
                <div>
                  <div className="text-xs font-bold text-[#9A3412]">English</div>
                  <div className="text-sm font-extrabold text-[#361005]">{phrase.english}</div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#9A3412]">Telugu · {phrase.teluguTranslit}</div>
                    <div className="text-base font-bold text-[#361005]">{phrase.telugu}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakPhrase(phrase.telugu, 'te-IN')}
                    aria-label={`Play Telugu pronunciation for ${phrase.english}`}
                    className="p-2 rounded-lg border border-[#E9CEBA] bg-white hover:border-[#9A3412] text-[#9A3412]"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#9A3412]">Hindi · {phrase.hindiTranslit}</div>
                    <div className="text-base font-bold text-[#361005]">{phrase.hindi}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakPhrase(phrase.hindi, 'hi-IN')}
                    aria-label={`Play Hindi pronunciation for ${phrase.english}`}
                    className="p-2 rounded-lg border border-[#E9CEBA] bg-white hover:border-[#9A3412] text-[#9A3412]"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {supportTab === 'layover' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
              <h3 className="font-bold text-[#431407]">Local Etiquette Tips</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-[#4A2515]">
                {destination.etiquetteTips.map((tip, i) => (
                  <li key={i}>• {tip}</li>
                ))}
              </ul>
              <p className="text-xs text-[#6B3B22] mt-3">
                {destination.visitorSupport.etiquetteSummary}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
              <h3 className="font-bold text-[#431407]">Airport Arrival & Layover Support</h3>
              <p className="text-xs text-[#6B3B22] mt-2 leading-relaxed">
                {destination.visitorSupport.airportLayoverInfo ||
                  `Dedicated airport layover express packs are currently offered in Hyderabad (RGIA) and Visakhapatnam (VTZ). For ${destination.name}, guides meet at main rail/bus transit plazas.`}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Language-Gated Guides in this city */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#431407]">
              Student Companions in {destination.name}
            </h2>
            <p className="text-xs text-[#6B3B22] mt-0.5">
              Select your preferred language below to reveal matching verified student guides in {destination.name}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label={`Select preferred guide language for ${destination.name}`}
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
            >
              <option value="">Choose language...</option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onFindGuides(destination.id, selectedLanguage)}
              className="text-sm font-semibold text-[#C2410C] hover:text-[#9A3412] whitespace-nowrap"
            >
              Full language matcher →
            </button>
          </div>
        </div>

        {!selectedLanguage ? (
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-6 text-sm text-[#6B3B22]">
            Student guide profiles for {destination.name} stay hidden until you choose your preferred language above.
          </div>
        ) : (
          (() => {
            const languageGuides = filterGuidesByLanguage(guides, selectedLanguage);
            if (languageGuides.length === 0) {
              return (
                <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4 text-sm text-[#6B3B22]">
                  <span>
                    No student guides in {destination.name} currently list {selectedLanguage}. Open the full matcher to compare nearby English or multilingual options.
                  </span>
                  <button
                    type="button"
                    onClick={() => onFindGuides(destination.id)}
                    className="px-4 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Compare options →
                  </button>
                </div>
              );
            }
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {languageGuides.map((g) => {
                  const money = formatApproxBundle(g.pricePerDayInr);
                  return (
                    <div key={g.userId} className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-3">
                          <GuideAvatar name={g.fullName} color={g.avatarColor} size="sm" />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#431407] truncate">{g.fullName}</h3>
                            <p className="text-xs text-[#854D32] truncate">{g.collegeName}</p>
                          </div>
                        </div>
                        <div className="mt-2">
                          <VerificationStatusText level={g.verificationLevel} badge={g.verificationBadge} />
                        </div>
                        <p className="mt-2 text-xs text-[#6B3B22]">
                          {g.languages.map((l) => l.languageName).join(' · ')}
                        </p>
                      </div>
                      <div className="mt-3 pt-3 border-t border-[#E9CEBA] flex items-center justify-between">
                        <div className="text-xs font-bold text-[#431407] tabular-nums">
                          {money.inrFormatted} <span className="font-normal text-[#854D32]">({money.usdApprox})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectGuide(g.userId)}
                          className="text-xs font-semibold text-[#9A3412] hover:text-[#EA580C]"
                        >
                          <MapPin className="w-3.5 h-3.5 inline mr-1" />
                          View
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()
        )}
      </section>
    </div>
  );
}
