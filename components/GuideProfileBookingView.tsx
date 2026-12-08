import { ArrowLeft, Calendar, CheckCircle2, CreditCard, ShieldAlert, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TRAVELER_TYPES_META } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import type {
  Destination,
  ExperiencePack,
  GuideProfile,
  PaymentMethod,
  Review,
  TravelerType,
  UserRecord,
} from '../types/sushachaar';
import { GuideAvatar, VerificationStatusText } from './GuideAvatar';
import { LeafletMap } from './LeafletMap';

export function GuideProfileBookingView({
  guideId,
  initialPackId,
  currentUser,
  onBack,
  onRequireAuth,
  onBookingCreated,
}: {
  guideId: string;
  initialPackId?: string | null;
  currentUser: UserRecord | null;
  onBack: () => void;
  onRequireAuth: () => void;
  onBookingCreated: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guide, setGuide] = useState<GuideProfile | null>(null);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [packs, setPacks] = useState<ExperiencePack[]>([]);
  const [cancellationPolicy, setCancellationPolicy] = useState('');

  // Booking form state
  const [selectedPackId, setSelectedPackId] = useState<string>(initialPackId || '');
  const [startDate, setStartDate] = useState('2026-12-15');
  const [endDate, setEndDate] = useState('2026-12-15');
  const [groupSize, setGroupSize] = useState(2);
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [travelerType, setTravelerType] = useState<TravelerType>('international');
  const [meetingPointName, setMeetingPointName] = useState('');
  const [meetingTime, setMeetingTime] = useState('08:30 AM');
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('demo_upi');
  const [upiId, setUpiId] = useState('traveler@okdemo');
  const [cardLast4, setCardLast4] = useState('4242');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/guides/${encodeURIComponent(guideId)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Failed to load guide');
        return d;
      })
      .then((d) => {
        if (!active) return;
        setGuide(d.guide);
        setDestination(d.destination);
        setReviews(d.reviews || []);
        setPacks(d.packs || []);
        setCancellationPolicy(d.cancellationPolicy || '');
        const chosenPack = (d.packs || []).find((p: ExperiencePack) => p.id === initialPackId);
        setMeetingPointName(
          chosenPack?.meetingPointName ||
            d.packs?.[0]?.meetingPointName ||
            `${d.destination?.name || 'City'} Main Public Transit Gate`,
        );
        if (d.guide?.languages?.[0]) {
          setPreferredLanguage(d.guide.languages[0].languageName);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load guide');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [guideId, initialPackId]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-4">
        <div className="h-44 bg-[#FBECE0] rounded-2xl animate-pulse" />
        <div className="h-72 bg-[#FBECE0] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !guide || !destination) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-red-700">{error || 'Guide not found'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-[#9A3412] text-white text-sm font-semibold"
        >
          Go Back
        </button>
      </div>
    );
  }

  const activePack = packs.find((p) => p.id === selectedPackId) || null;
  const baseFeeInr = activePack ? activePack.basePriceInr : guide.pricePerDayInr;
  const platformFeeInr = activePack ? activePack.platformFeeInr : Math.round(baseFeeInr * 0.12);
  const totalInr = baseFeeInr + platformFeeInr;
  const money = formatApproxBundle(totalInr);

  const guideWrittenIntros = guide.intros.filter((i) => i.origin === 'guide_written');
  const aiTranslatedIntros = guide.intros.filter((i) => i.origin === 'ai_translated_unverified');

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!policyAccepted) {
      setBookingError('Please review and accept the cancellation policy before booking.');
      return;
    }

    setBookingError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          travelerId: currentUser.id,
          guideId: guide!.userId,
          destinationId: destination!.id,
          experiencePackId: activePack?.id ?? null,
          startDate,
          endDate: endDate < startDate ? startDate : endDate,
          groupSize,
          preferredLanguage,
          travelerType,
          meetingPointName,
          meetingTime,
          meetingLat: activePack?.meetingLat ?? destination!.lat,
          meetingLng: activePack?.meetingLng ?? destination!.lng,
          paymentMethod,
          cancellationPolicyAccepted: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking failed');
      onBookingCreated();
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to complete booking');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9A3412] hover:text-[#EA580C]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Matches</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Guide Profile & Intros */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6">
            <div className="flex flex-wrap items-start gap-4">
              <GuideAvatar name={guide.fullName} color={guide.avatarColor} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="text-xs text-[#854D32]">
                  <span>{destination.name}</span>
                  <span aria-hidden="true"> · </span>
                  <span>18+ Verified Student Companion (Sample Profile)</span>
                </div>
                <h1 className="text-2xl font-bold text-[#431407] mt-0.5">{guide.fullName}</h1>
                <p className="text-sm text-[#6B3B22]">
                  {guide.collegeName} · Home city: {guide.homeCity}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <VerificationStatusText
                    level={guide.verificationLevel}
                    badge={guide.verificationBadge}
                  />
                  <span aria-hidden="true" className="text-[#D8B49B]">·</span>
                  <span className="text-xs font-mono text-[#4A2515] tabular-nums">
                    {guide.avgRating.toFixed(1)}★ ({guide.completedTripsCount} completed trips)
                  </span>
                </div>
              </div>
            </div>

            {guide.baseCityDisclosure && (
              <div className="mt-4 p-3 rounded-lg bg-[#FFF3E6] border border-[#F0B482] text-xs text-[#7C2D12]">
                {guide.baseCityDisclosure}
              </div>
            )}

            <div className="mt-4 p-3.5 rounded-lg bg-[#FBECE0] border border-[#E9CEBA] text-xs text-[#4A2515]">
              <strong className="text-[#431407]">Compliance Note:</strong> Local companion guide only — not an officially licensed monument guide. Private student ID & selfie documents are stored securely and never shown publicly.
            </div>

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA]">
                <div className="text-[#854D32]">Expertise</div>
                <div className="font-semibold text-[#431407] capitalize mt-0.5">
                  {guide.expertise.join(', ')}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA]">
                <div className="text-[#854D32]">Women-Only</div>
                <div className="font-semibold text-[#431407] mt-0.5">
                  {guide.womenOnlyOption ? 'Yes' : 'Standard'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA]">
                <div className="text-[#854D32]">Accessibility</div>
                <div className="font-semibold text-[#431407] mt-0.5">
                  {guide.wheelchairSupport
                    ? 'Wheelchair aware'
                    : guide.seniorFriendly
                      ? 'Senior friendly'
                      : 'Standard pace'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA]">
                <div className="text-[#854D32]">Veg / Jain Food</div>
                <div className="font-semibold text-[#431407] mt-0.5">
                  {guide.vegFoodKnowledge ? 'Knowledgeable' : 'General'}
                </div>
              </div>
            </div>
          </div>

          {/* Per-Language Introductions (Strictly Separated) */}
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#431407]">
                Guide-Written Introductions (Verified by Student)
              </h2>
              <div className="mt-3 space-y-3">
                {guideWrittenIntros.map((intro) => (
                  <div key={intro.id} className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
                    <div className="text-xs font-semibold text-[#431407] flex items-center justify-between">
                      <span>{intro.languageName} · Written directly by {guide.fullName.split(' ')[0]}</span>
                      {intro.videoUrl && (
                        <a
                          href={intro.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#C2410C] underline"
                        >
                          Watch intro video
                        </a>
                      )}
                    </div>
                    <p className="text-sm text-[#4A2515] mt-2 leading-relaxed">{intro.introText}</p>
                  </div>
                ))}
              </div>
            </div>

            {aiTranslatedIntros.length > 0 && (
              <div className="pt-4 border-t border-[#E9CEBA]">
                <h3 className="text-sm font-bold text-[#9A3412]">
                  AI-Translated (Unverified) Introductions
                </h3>
                <p className="text-xs text-[#854D32] mt-0.5">
                  Automatically translated via Gemini and kept separate from student-authored bios.
                </p>
                <div className="mt-2 space-y-2">
                  {aiTranslatedIntros.map((intro) => (
                    <div
                      key={intro.id}
                      className="p-4 rounded-xl bg-[#FFF3E6] border border-[#F0B482]"
                    >
                      <div className="text-xs font-semibold text-[#9A3412]">
                        {intro.languageName} · AI-translated (unverified) from {intro.sourceLanguage || 'English'}
                      </div>
                      <p className="text-sm text-[#4A2515] mt-1.5 leading-relaxed">
                        {intro.introText}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Availability & Meeting Point Map */}
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#431407] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <span>Upcoming Availability & Public Meeting Landmark</span>
            </h2>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {guide.availability.slice(0, 7).map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  disabled={!slot.isAvailable}
                  onClick={() => {
                    setStartDate(slot.availableDate);
                    setEndDate(slot.availableDate);
                  }}
                  className={`p-2 rounded-lg border text-center text-xs transition-colors ${
                    startDate === slot.availableDate
                      ? 'bg-[#C2410C] text-white border-[#C2410C]'
                      : slot.isAvailable
                        ? 'bg-[#FFF7F0] border-[#E9CEBA] text-[#431407] hover:border-[#EA580C]'
                        : 'bg-[#F5E6DA] border-[#E9CEBA] text-[#A16849] line-through cursor-not-allowed'
                  }`}
                >
                  <div className="font-mono">{slot.availableDate.slice(5)}</div>
                  <div className="text-[10px]">{slot.isAvailable ? 'Open' : 'Busy'}</div>
                </button>
              ))}
            </div>

            <LeafletMap
              center={{
                lat: activePack?.meetingLat ?? destination.lat,
                lng: activePack?.meetingLng ?? destination.lng,
              }}
              zoom={13}
              markers={[
                {
                  id: 'meeting-pin',
                  title: meetingPointName || 'Public Meeting Landmark',
                  subtitle: `Scheduled meetup at ${meetingTime}`,
                  lat: activePack?.meetingLat ?? destination.lat,
                  lng: activePack?.meetingLng ?? destination.lng,
                  tone: 'accent',
                },
              ]}
              heightClass="h-56"
              ariaLabel="Public meeting point map"
            />
          </div>

          {/* Reviews */}
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#431407]">
              Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#854D32]">No reviews recorded yet for this sample profile.</p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA]">
                  <div className="flex items-center justify-between text-xs text-[#854D32]">
                    <span>{r.reviewerName}</span>
                    <span className="font-mono font-semibold text-[#9A3412]">{r.rating}.0 / 5</span>
                  </div>
                  <p className="text-sm text-[#4A2515] mt-1.5">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Booking & Demo Payment */}
        <div className="lg:col-span-5 bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-5 sticky top-6">
          <div className="pb-4 border-b border-[#E9CEBA]">
            <div className="text-xs text-[#854D32]">Estimated Total (Demo Checkout)</div>
            <div className="text-2xl font-bold text-[#431407] tabular-nums mt-0.5">
              {money.inrFormatted}
            </div>
            <div className="text-xs text-[#854D32] tabular-nums mt-0.5">
              {money.combinedApproxLine}
            </div>
            <div className="text-[11px] text-[#854D32] mt-1 tabular-nums">
              Guide fee ₹{baseFeeInr} + Platform fee ₹{platformFeeInr}
            </div>
          </div>

          <form onSubmit={handleConfirmBooking} className="space-y-4">
            <div>
              <label htmlFor="book-pack" className="block text-xs font-semibold text-[#431407] mb-1">
                Booking Mode / Experience Pack
              </label>
              <select
                id="book-pack"
                value={selectedPackId}
                onChange={(e) => {
                  setSelectedPackId(e.target.value);
                  const pk = packs.find((p) => p.id === e.target.value);
                  if (pk) setMeetingPointName(pk.meetingPointName);
                }}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
              >
                <option value="">Custom Daily Companion Rate (₹{guide.pricePerDayInr}/day)</option>
                {packs.map((p) => (
                  <option key={p.id} value={p.id}>
                    Pack: {p.title} (₹{p.basePriceInr + p.platformFeeInr})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="book-start" className="block text-xs font-medium text-[#4A2515] mb-1">
                  Start Date
                </label>
                <input
                  id="book-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
                />
              </div>
              <div>
                <label htmlFor="book-end" className="block text-xs font-medium text-[#4A2515] mb-1">
                  End Date
                </label>
                <input
                  id="book-end"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="book-group" className="block text-xs font-medium text-[#4A2515] mb-1">
                  Group Size
                </label>
                <input
                  id="book-group"
                  type="number"
                  min={1}
                  max={20}
                  value={groupSize}
                  onChange={(e) => setGroupSize(Number(e.target.value) || 1)}
                  className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums text-[#2D1206]"
                />
              </div>
              <div>
                <label htmlFor="book-lang" className="block text-xs font-medium text-[#4A2515] mb-1">
                  Preferred Language
                </label>
                <select
                  id="book-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
                >
                  {guide.languages.map((l) => (
                    <option key={l.id} value={l.languageName}>
                      {l.languageName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="book-type" className="block text-xs font-medium text-[#4A2515] mb-1">
                Traveler Type
              </label>
              <select
                id="book-type"
                value={travelerType}
                onChange={(e) => setTravelerType(e.target.value as TravelerType)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
              >
                {TRAVELER_TYPES_META.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="book-meet" className="block text-xs font-medium text-[#4A2515] mb-1">
                  Public Meeting Point
                </label>
                <input
                  id="book-meet"
                  type="text"
                  required
                  value={meetingPointName}
                  onChange={(e) => setMeetingPointName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
                />
              </div>
              <div>
                <label htmlFor="book-time" className="block text-xs font-medium text-[#4A2515] mb-1">
                  Meeting Time (Daytime)
                </label>
                <input
                  id="book-time"
                  type="text"
                  required
                  value={meetingTime}
                  onChange={(e) => setMeetingTime(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg text-[#2D1206]"
                />
              </div>
            </div>

            {/* Simulated Payment Screen */}
            <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#431407]">
                  Simulated Payment (Demo — No Real Money Moves)
                </span>
                <span className="text-[11px] font-mono text-[#C2410C] font-semibold">DEMO</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('demo_upi')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    paymentMethod === 'demo_upi'
                      ? 'bg-[#9A3412] text-white border-[#9A3412]'
                      : 'bg-white text-[#4A2515] border-[#E9CEBA]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Demo UPI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('demo_card')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    paymentMethod === 'demo_card'
                      ? 'bg-[#9A3412] text-white border-[#9A3412]'
                      : 'bg-white text-[#4A2515] border-[#E9CEBA]'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Demo Int&apos;l Card</span>
                </button>
              </div>

              {paymentMethod === 'demo_upi' ? (
                <div>
                  <label className="block text-[11px] text-[#6B3B22] mb-1">
                    Simulated UPI ID (Demo)
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E9CEBA] rounded-lg"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] text-[#6B3B22] mb-1">
                    Simulated Card Ending (Demo — Visa/Mastercard)
                  </label>
                  <input
                    type="text"
                    value={`•••• •••• •••• ${cardLast4}`}
                    onChange={(e) => setCardLast4(e.target.value.slice(-4))}
                    className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E9CEBA] rounded-lg"
                  />
                </div>
              )}
            </div>

            {/* Cancellation Policy */}
            <div className="p-3.5 rounded-xl bg-[#FFF3E6] border border-[#F0B482] text-xs text-[#7C2D12] space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#C2410C]" aria-hidden="true" />
                <span>Cancellation Policy</span>
              </div>
              <p className="leading-relaxed">{cancellationPolicy}</p>
              <label className="flex items-start gap-2 cursor-pointer pt-1 font-medium">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#EA580C]"
                />
                <span>I accept the cancellation policy and companion-guide terms.</span>
              </label>
            </div>

            {bookingError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {bookingError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>
                {submitting
                  ? 'Submitting Demo Booking...'
                  : currentUser
                    ? `Send Booking Request (${money.inrFormatted} Demo)`
                    : 'Sign In to Send Booking Request'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
