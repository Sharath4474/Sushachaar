import { ArrowLeft, Calendar, Info, MapPin, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import { filterGuidesByLanguage } from '../lib/matching';
import { fetchPublishedExperiencePacksFromFirestore } from '../lib/firestoreData';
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
  allGuides = [],
  onBack,
  onFindGuides,
  onSelectGuide,
}: {
  slug: string;
  allGuides?: GuideProfile[];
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
    Promise.all([
      fetch(`/api/destinations/${encodeURIComponent(slug)}`).then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Failed to load destination');
        return d;
      }),
      fetchPublishedExperiencePacksFromFirestore().catch(() => [] as ExperiencePack[]),
    ])
      .then(([d, fsPacks]) => {
        if (!active) return;
        const dest: Destination = d.destination;
        setDestination(dest);
        setPlaces(d.places || []);
        setCircuits(d.circuits || []);
        const destFsPacks = fsPacks.filter((p) => p.destinationId === dest.id);
        const seedPacks: ExperiencePack[] = d.experiencePacks || [];
        const packMap = new Map<string, ExperiencePack>();
        for (const p of seedPacks) packMap.set(p.id, p);
        for (const p of destFsPacks) packMap.set(p.id, p);
        setPacks(Array.from(packMap.values()));

        const destGuidesFromAll = allGuides.filter((g) => g.destinationId === dest.id);
        const guideMap = new Map<string, GuideProfile>();
        for (const g of (d.guides || []) as GuideProfile[]) guideMap.set(g.userId, g);
        for (const g of destGuidesFromAll) guideMap.set(g.userId, g);
        setGuides(Array.from(guideMap.values()));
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
  }, [slug, allGuides]);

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
        <div className="h-8 w-48 bg-[#14141C] rounded-lg animate-pulse" />
        <div className="h-64 bg-[#14141C] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !destination) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-red-400 font-semibold">{error || 'Destination not found'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-sm font-bold"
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10 sushachaar-reveal">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FB923C] hover:text-[#FDBA74] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>All Destinations</span>
      </button>

      {/* City Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-[#FB923C]">
              <span>{destination.stateRegion}</span>
              <span aria-hidden="true"> · </span>
              <span>Sample Data (verify hours &amp; fees)</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-[#FAFAFA] mt-1">
              {destination.name}
            </h1>
            <p className="mt-3 text-base font-medium text-[#D4D4DC] leading-relaxed">{destination.intro}</p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#121218] border border-[#24242F]">
                <div className="font-extrabold text-[#FAFAFA] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#FB923C]" aria-hidden="true" />
                  <span>Best Time to Visit</span>
                </div>
                <p className="mt-1 font-medium text-[#D4D4DC]">{destination.bestTimeToVisit}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#1C1410] border border-[#3F2A1D]">
                <div className="font-extrabold text-[#FB923C] flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Festival &amp; Event Notes (Verify Dates)</span>
                </div>
                <p className="mt-1 font-medium text-[#FDBA74]">{destination.festivalNotes}</p>
              </div>
            </div>

            {destination.slug === 'tirupati' && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#14141C] border border-[#2E2E3A] text-xs font-medium text-[#D4D4DC]">
                <strong className="text-[#FAFAFA]">Tirupati Companion Policy:</strong> Student guides here provide language and navigation assistance only. They never sell, arrange, or expedite temple darshan tickets.
              </div>
            )}
            {destination.slug === 'araku' && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#14141C] border border-[#2E2E3A] text-xs font-medium text-[#D4D4DC]">
                <strong className="text-[#FAFAFA]">Day-Trip Origin Note:</strong> Araku guides are based in Visakhapatnam (~115 km away) and operate organized Araku Valley day-trip packs.
              </div>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-[#24242F] flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onFindGuides(destination.id)}
              className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-bold transition-all shadow-sm"
            >
              Select Language &amp; Match Guides
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#24242F] min-h-[260px] bg-[#0C0C11]">
          <img
            src={destination.heroImageUrl}
            alt={destination.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-700 hover:scale-[1.03]"
          />
        </div>
      </div>

      {/* Places + Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-2xl font-extrabold text-[#FAFAFA]">
            Notable Attractions ({places.length} Sample Stops)
          </h2>
          <div className="space-y-3">
            {places.map((p, idx) => (
              <div key={p.id} className="bg-[#0C0C11] border border-[#24242F] hover:border-[#3A3A48] rounded-xl p-4 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#FB923C]">
                      <span>Stop {idx + 1}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{p.category}</span>
                      {p.suggestionOnly && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#FDBA74] font-extrabold">
                            Suggestion only (not bookable)
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-[#FAFAFA] mt-0.5">{p.name}</h3>
                    <p className="text-sm font-medium text-[#D4D4DC] mt-1">{p.description}</p>
                    <p className="text-xs font-semibold text-[#A1A1B0] mt-1.5">{p.hoursNote}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-[#FB923C] tabular-nums">
                      {p.estEntryInr > 0 ? `~₹${p.estEntryInr}` : 'Free entry'}
                    </div>
                    <div className="text-[11px] text-[#A1A1B0] tabular-nums">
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
            <h2 className="text-xl font-extrabold text-[#FAFAFA] mb-3">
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
            <h2 className="text-xl font-extrabold text-[#FAFAFA]">Curated Circuits</h2>
            {circuits.map((c) => (
              <div key={c.id} className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-4">
                <div className="text-xs text-[#FB923C] font-semibold">
                  <span>{c.theme}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{c.durationLabel}</span>
                  <span aria-hidden="true"> · </span>
                  <span>Recommended start {c.recommendedStartTime}</span>
                </div>
                <h3 className="text-base font-extrabold text-[#FAFAFA] mt-1">{c.title}</h3>
                <p className="text-sm text-[#D4D4DC] mt-1">{c.summary}</p>
                <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-[#A1A1B0]">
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
        <h2 className="text-xl font-extrabold text-[#FAFAFA]">Fixed-Price Experience Packs</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {packs.map((pack) => {
            const totalInr = pack.basePriceInr + pack.platformFeeInr;
            const money = formatApproxBundle(totalInr);
            return (
              <div
                key={pack.id}
                className="bg-[#0C0C11] border border-[#24242F] hover:border-[#3A3A48] rounded-xl p-5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5"
              >
                <div>
                  <div className="text-xs text-[#A1A1B0]">
                    <span>{pack.durationHours} hrs</span>
                    <span aria-hidden="true"> · </span>
                    <span>Meet at {pack.meetingPointName}</span>
                    {pack.isLayoverFriendly && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="font-bold text-[#FB923C]">Airport Layover Pack</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-lg font-extrabold text-[#FAFAFA] mt-1">{pack.title}</h3>
                  <p className="text-sm text-[#D4D4DC] mt-1.5">{pack.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#24242F] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-extrabold text-[#FAFAFA] tabular-nums">
                      {money.inrFormatted}{' '}
                      <span className="text-xs font-normal text-[#A1A1B0]">
                        (includes ₹{pack.platformFeeInr} platform fee)
                      </span>
                    </div>
                    <div className="text-[11px] text-[#A1A1B0] tabular-nums">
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
                    className="px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#EA580C] text-white text-xs font-bold transition-colors whitespace-nowrap"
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
      <section className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-[#FAFAFA]">
              First-Time Visitor Support &amp; Etiquette ({destination.name})
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#A1A1B0] mt-0.5">
              Practical arrival, dress code, food, health, and phrase basics.
            </p>
          </div>
          <div className="flex gap-1 p-1 bg-[#14141C] border border-[#24242F] rounded-lg">
            <button
              type="button"
              onClick={() => setSupportTab('essentials')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${
                supportTab === 'essentials' ? 'bg-[#1F1F2A] text-[#FB923C]' : 'text-[#A1A1B0]'
              }`}
            >
              Travel Essentials
            </button>
            <button
              type="button"
              onClick={() => setSupportTab('phrases')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${
                supportTab === 'phrases' ? 'bg-[#1F1F2A] text-[#FB923C]' : 'text-[#A1A1B0]'
              }`}
            >
              Phrases &amp; Numbers (Audio)
            </button>
            <button
              type="button"
              onClick={() => setSupportTab('layover')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${
                supportTab === 'layover' ? 'bg-[#1F1F2A] text-[#FB923C]' : 'text-[#A1A1B0]'
              }`}
            >
              Etiquette &amp; Layover
            </button>
          </div>
        </div>

        {supportTab === 'essentials' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
              <h3 className="font-extrabold text-[#FAFAFA]">Arrival &amp; Airport/Rail</h3>
              <p className="text-[#D4D4DC] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.arrivalTips}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
              <h3 className="font-extrabold text-[#FAFAFA]">Local Transport</h3>
              <p className="text-[#D4D4DC] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.localTransport}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
              <h3 className="font-extrabold text-[#FAFAFA]">Temple Dress Code</h3>
              <p className="text-[#D4D4DC] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.templeDressCode}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
              <h3 className="font-extrabold text-[#FAFAFA]">Food &amp; Spice Guide</h3>
              <p className="text-[#D4D4DC] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.foodAndSpiceGuide}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
              <h3 className="font-extrabold text-[#FAFAFA]">Water &amp; Health Basics</h3>
              <p className="text-[#D4D4DC] font-medium mt-1 text-xs leading-relaxed">
                {destination.visitorSupport.waterAndHealth}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
              <h3 className="font-extrabold text-[#FAFAFA]">Common Scams to Avoid</h3>
              <p className="text-[#D4D4DC] font-medium mt-1 text-xs leading-relaxed">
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
                className="p-4 rounded-xl bg-[#121218] border border-[#24242F] grid grid-cols-1 md:grid-cols-3 gap-4 items-center"
              >
                <div>
                  <div className="text-xs font-bold text-[#FB923C]">English</div>
                  <div className="text-sm font-extrabold text-[#FAFAFA]">{phrase.english}</div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#FB923C]">Telugu · {phrase.teluguTranslit}</div>
                    <div className="text-base font-bold text-[#FAFAFA]">{phrase.telugu}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakPhrase(phrase.telugu, 'te-IN')}
                    aria-label={`Play Telugu pronunciation for ${phrase.english}`}
                    className="p-2 rounded-lg border border-[#2E2E3B] bg-[#181822] hover:border-[#FB923C] text-[#FB923C] transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#FB923C]">Hindi · {phrase.hindiTranslit}</div>
                    <div className="text-base font-bold text-[#FAFAFA]">{phrase.hindi}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakPhrase(phrase.hindi, 'hi-IN')}
                    aria-label={`Play Hindi pronunciation for ${phrase.english}`}
                    className="p-2 rounded-lg border border-[#2E2E3B] bg-[#181822] hover:border-[#FB923C] text-[#FB923C] transition-colors"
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
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
              <h3 className="font-bold text-[#FAFAFA]">Local Etiquette Tips</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-[#D4D4DC]">
                {destination.etiquetteTips.map((tip, i) => (
                  <li key={i}>• {tip}</li>
                ))}
              </ul>
              <p className="text-xs text-[#A1A1B0] mt-3">
                {destination.visitorSupport.etiquetteSummary}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
              <h3 className="font-bold text-[#FAFAFA]">Airport Arrival &amp; Layover Support</h3>
              <p className="text-xs text-[#D4D4DC] mt-2 leading-relaxed">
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
            <h2 className="text-xl font-extrabold text-[#FAFAFA]">
              Student Companions in {destination.name}
            </h2>
            <p className="text-xs text-[#A1A1B0] mt-0.5">
              Select your preferred language below to reveal matching verified student guides in {destination.name}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label={`Select preferred guide language for ${destination.name}`}
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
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
              className="text-sm font-bold text-[#FB923C] hover:text-[#FDBA74] whitespace-nowrap"
            >
              Full language matcher →
            </button>
          </div>
        </div>

        {!selectedLanguage ? (
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-6 text-sm text-[#A1A1B0]">
            Student guide profiles for {destination.name} stay hidden until you choose your preferred language above.
          </div>
        ) : (
          (() => {
            const languageGuides = filterGuidesByLanguage(guides, selectedLanguage);
            if (languageGuides.length === 0) {
              return (
                <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4 text-sm text-[#D4D4DC]">
                  <span>
                    No student guides in {destination.name} currently list {selectedLanguage}. Open the full matcher to compare nearby English or multilingual options.
                  </span>
                  <button
                    type="button"
                    onClick={() => onFindGuides(destination.id)}
                    className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold whitespace-nowrap"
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
                    <div key={g.userId} className="bg-[#0C0C11] border border-[#24242F] hover:border-[#3A3A48] rounded-xl p-4 flex flex-col justify-between transition-all duration-300">
                      <div>
                        <div className="flex items-center gap-3">
                          <GuideAvatar name={g.fullName} color={g.avatarColor} size="sm" />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#FAFAFA] truncate">{g.fullName}</h3>
                            <p className="text-xs text-[#A1A1B0] truncate">{g.collegeName}</p>
                          </div>
                        </div>
                        <div className="mt-2">
                          <VerificationStatusText level={g.verificationLevel} badge={g.verificationBadge} />
                        </div>
                        <p className="mt-2 text-xs text-[#D4D4DC]">
                          {g.languages.map((l) => l.languageName).join(' · ')}
                        </p>
                      </div>
                      <div className="mt-3 pt-3 border-t border-[#24242F] flex items-center justify-between">
                        <div className="text-xs font-bold text-[#FAFAFA] tabular-nums">
                          {money.inrFormatted} <span className="font-normal text-[#A1A1B0]">({money.usdApprox})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectGuide(g.userId)}
                          className="text-xs font-bold text-[#FB923C] hover:text-[#FDBA74]"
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
