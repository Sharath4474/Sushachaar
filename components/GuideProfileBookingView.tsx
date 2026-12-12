import type { User as FirebaseUser } from 'firebase/auth';
import { ArrowLeft, Calendar, CheckCircle2, CreditCard, ShieldAlert, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CANCELLATION_POLICY_TEXT } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import {
  createBookingInFirestore,
  fetchFirestoreGuideById,
  fetchPublicReviewsFromFirestore,
  fetchPublishedExperiencePacksFromFirestore,
} from '../lib/firestoreData';
import type {
  Booking,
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
  defaultTravelerType = 'general',
  currentUser,
  firebaseUser,
  onBack,
  onRequireAuth,
  onBookingCreated,
}: {
  guideId: string;
  initialPackId?: string | null;
  defaultTravelerType?: TravelerType;
  currentUser: UserRecord | null;
  firebaseUser?: FirebaseUser | null;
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
    setError(null);
    (async () => {
      try {
        const [fsGuide, fsReviews, fsPacks] = await Promise.all([
          fetchFirestoreGuideById(guideId, firebaseUser?.uid).catch(() => null),
          fetchPublicReviewsFromFirestore(guideId).catch(() => [] as Review[]),
          fetchPublishedExperiencePacksFromFirestore().catch(() => [] as ExperiencePack[]),
        ]);

        const apiRes = await fetch(`/api/guides/${encodeURIComponent(guideId)}`);
        if (apiRes.ok) {
          const d = await apiRes.json();
          if (!active) return;
          const resolvedGuide: GuideProfile = fsGuide || d.guide;
          const resolvedDest: Destination = d.destination;
          const revMap = new Map<string, Review>();
          for (const r of (d.reviews || []) as Review[]) revMap.set(r.id, r);
          for (const r of fsReviews) revMap.set(r.id, r);

          const packMap = new Map<string, ExperiencePack>();
          for (const p of (d.packs || []) as ExperiencePack[]) packMap.set(p.id, p);
          for (const p of fsPacks.filter((p) => p.destinationId === resolvedDest?.id)) {
            packMap.set(p.id, p);
          }

          setGuide(resolvedGuide);
          setDestination(resolvedDest);
          setReviews(Array.from(revMap.values()));
          const mergedPacks = Array.from(packMap.values());
          setPacks(mergedPacks);
          setCancellationPolicy(d.cancellationPolicy || CANCELLATION_POLICY_TEXT);

          const chosenPack = mergedPacks.find((p) => p.id === initialPackId);
          setMeetingPointName(
            chosenPack?.meetingPointName ||
              mergedPacks[0]?.meetingPointName ||
              `${resolvedDest?.name || 'City'} Main Public Transit Gate`,
          );
          if (resolvedGuide?.languages?.[0]) {
            setPreferredLanguage(resolvedGuide.languages[0].languageName);
          }
          return;
        }

        if (fsGuide) {
          const destRes = await fetch(`/api/destinations/${encodeURIComponent(fsGuide.destinationId)}`);
          const destData = destRes.ok ? await destRes.json() : null;
          if (!active) return;
          const resolvedDest: Destination | null = destData?.destination || null;
          const packMap = new Map<string, ExperiencePack>();
          for (const p of (destData?.experiencePacks || []) as ExperiencePack[]) packMap.set(p.id, p);
          for (const p of fsPacks.filter((p) => p.destinationId === fsGuide.destinationId)) {
            packMap.set(p.id, p);
          }
          const mergedPacks = Array.from(packMap.values());
          setGuide(fsGuide);
          setDestination(resolvedDest);
          setReviews(fsReviews);
          setPacks(mergedPacks);
          setCancellationPolicy(CANCELLATION_POLICY_TEXT);
          const chosenPack = mergedPacks.find((p) => p.id === initialPackId);
          setMeetingPointName(
            chosenPack?.meetingPointName ||
              mergedPacks[0]?.meetingPointName ||
              `${resolvedDest?.name || fsGuide.homeCity} Main Public Transit Gate`,
          );
          if (fsGuide.languages?.[0]) {
            setPreferredLanguage(fsGuide.languages[0].languageName);
          }
          return;
        }

        const errData = await apiRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to load guide');
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load guide');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [guideId, initialPackId, firebaseUser?.uid]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-4">
        <div className="h-44 bg-[#14141C] rounded-2xl animate-pulse" />
        <div className="h-72 bg-[#14141C] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !guide || !destination) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-red-400">{error || 'Guide not found'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-sm font-bold"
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
      const resolvedEndDate = endDate < startDate ? startDate : endDate;
      if (firebaseUser) {
        const bookingId = `bk-${crypto.randomUUID().slice(0, 8)}`;
        const shareToken = `share-${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
        const newBooking: Booking = {
          id: bookingId,
          travelerId: firebaseUser.uid,
          travelerName: currentUser.fullName || firebaseUser.displayName || 'Traveler',
          guideId: guide!.userId,
          guideName: guide!.fullName,
          destinationId: destination!.id,
          destinationName: destination!.name,
          experiencePackId: activePack?.id ?? null,
          tripId: null,
          startDate,
          endDate: resolvedEndDate,
          groupSize,
          preferredLanguage,
          travelerType: defaultTravelerType,
          status: 'pending',
          meetingPointName,
          meetingTime,
          meetingLat: activePack?.meetingLat ?? destination!.lat,
          meetingLng: activePack?.meetingLng ?? destination!.lng,
          guideFeeInr: baseFeeInr,
          platformFeeInr: platformFeeInr,
          totalInr: baseFeeInr + platformFeeInr,
          paymentMethod,
          paymentStatus: 'demo_paid',
          trustedShareToken: shareToken,
          checkinReminderEnabled: true,
          cancellationPolicyAccepted: true,
          createdAt: new Date().toISOString(),
        };
        await createBookingInFirestore(
          firebaseUser.uid,
          newBooking,
          guide!.ownerUid || 'sample_seed',
        );
        onBookingCreated();
      } else {
        const res = await fetch('/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            travelerId: currentUser.id,
            guideId: guide!.userId,
            destinationId: destination!.id,
            experiencePackId: activePack?.id ?? null,
            startDate,
            endDate: resolvedEndDate,
            groupSize,
            preferredLanguage,
            travelerType: defaultTravelerType,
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
      }
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to complete booking');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8 sushachaar-reveal">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FB923C] hover:text-[#FDBA74] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Matches</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Guide Profile & Intros */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6">
            <div className="flex flex-wrap items-start gap-4">
              <GuideAvatar name={guide.fullName} color={guide.avatarColor} photoUrl={guide.photoUrl} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="text-xs text-[#FB923C] font-semibold">
                  <span>{destination.name}</span>
                  <span aria-hidden="true"> · </span>
                  <span>18+ Verified Student Companion (Sample Profile)</span>
                </div>
                <h1 className="text-2xl font-extrabold text-[#FAFAFA] mt-0.5">{guide.fullName}</h1>
                <p className="text-sm text-[#A1A1B0]">
                  {guide.collegeName} · Home city: {guide.homeCity}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <VerificationStatusText
                    level={guide.verificationLevel}
                    badge={guide.verificationBadge}
                  />
                  <span aria-hidden="true" className="text-[#4B4B5C]">·</span>
                  <span className="text-xs font-mono text-[#D4D4DC] tabular-nums">
                    {guide.avgRating.toFixed(1)}★ ({guide.completedTripsCount} completed trips)
                  </span>
                </div>
              </div>
            </div>

            {guide.baseCityDisclosure && (
              <div className="mt-4 p-3 rounded-lg bg-[#1C1410] border border-[#3F2A1D] text-xs text-[#FDBA74]">
                {guide.baseCityDisclosure}
              </div>
            )}

            <div className="mt-4 p-3.5 rounded-lg bg-[#121218] border border-[#24242F] text-xs text-[#D4D4DC]">
              <strong className="text-[#FAFAFA]">Compliance Note:</strong> Local companion guide only — not an officially licensed monument guide. Private student ID &amp; selfie documents are stored securely and never shown publicly.
            </div>

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#121218] border border-[#24242F]">
                <div className="text-[#A1A1B0]">Expertise</div>
                <div className="font-bold text-[#FAFAFA] capitalize mt-0.5">
                  {guide.expertise.join(', ')}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#121218] border border-[#24242F]">
                <div className="text-[#A1A1B0]">Women-Only</div>
                <div className="font-bold text-[#FAFAFA] mt-0.5">
                  {guide.womenOnlyOption ? 'Yes' : 'Standard'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#121218] border border-[#24242F]">
                <div className="text-[#A1A1B0]">Accessibility</div>
                <div className="font-bold text-[#FAFAFA] mt-0.5">
                  {guide.wheelchairSupport
                    ? 'Wheelchair aware'
                    : guide.seniorFriendly
                      ? 'Senior friendly'
                      : 'Standard pace'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#121218] border border-[#24242F]">
                <div className="text-[#A1A1B0]">Veg / Jain Food</div>
                <div className="font-bold text-[#FAFAFA] mt-0.5">
                  {guide.vegFoodKnowledge ? 'Knowledgeable' : 'General'}
                </div>
              </div>
            </div>
          </div>

          {/* Per-Language Introductions (Strictly Separated) */}
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-[#FAFAFA]">
                Guide-Written Introductions (Verified by Student)
              </h2>
              <div className="mt-3 space-y-3">
                {guideWrittenIntros.map((intro) => {
                  const isDirectVideo =
                    Boolean(intro.videoUrl) &&
                    (intro.videoUrl!.startsWith('/src/') ||
                      intro.videoUrl!.startsWith('/api/') ||
                      /\.(mp4|webm|ogg)(\?.*)?$/i.test(intro.videoUrl!));
                  return (
                    <div key={intro.id} className="p-4 rounded-xl bg-[#121218] border border-[#24242F] space-y-3">
                      <div className="text-xs font-bold text-[#FB923C] flex items-center justify-between gap-2">
                        <span>{intro.languageName} · Written directly by {guide.fullName.split(' ')[0]}</span>
                        {intro.videoUrl && !isDirectVideo && (
                          <a
                            href={intro.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#FDBA74] underline"
                          >
                            Watch intro video
                          </a>
                        )}
                      </div>
                      <p className="text-sm text-[#D4D4DC] leading-relaxed">{intro.introText}</p>
                      {intro.videoUrl && isDirectVideo && (
                        <div className="rounded-xl overflow-hidden border border-[#2C2C38] bg-[#050507]">
                          <video
                            key={intro.videoUrl}
                            src={intro.videoUrl}
                            poster={guide.photoUrl || undefined}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full max-h-64 object-cover"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {aiTranslatedIntros.length > 0 && (
              <div className="pt-4 border-t border-[#24242F]">
                <h3 className="text-sm font-bold text-[#FB923C]">
                  AI-Translated (Unverified) Introductions
                </h3>
                <p className="text-xs text-[#A1A1B0] mt-0.5">
                  Automatically translated via Gemini and kept separate from student-authored bios.
                </p>
                <div className="mt-2 space-y-2">
                  {aiTranslatedIntros.map((intro) => (
                    <div
                      key={intro.id}
                      className="p-4 rounded-xl bg-[#1C1410] border border-[#3F2A1D]"
                    >
                      <div className="text-xs font-bold text-[#FB923C]">
                        {intro.languageName} · AI-translated (unverified) from {intro.sourceLanguage || 'English'}
                      </div>
                      <p className="text-sm text-[#D4D4DC] mt-1.5 leading-relaxed">
                        {intro.introText}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Availability & Meeting Point Map */}
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-[#FAFAFA] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
              <span>Upcoming Availability &amp; Public Meeting Landmark</span>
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
                      ? 'bg-[#EA580C] text-white border-[#EA580C]'
                      : slot.isAvailable
                        ? 'bg-[#14141C] border-[#2C2C38] text-[#FAFAFA] hover:border-[#FB923C]'
                        : 'bg-[#09090D] border-[#1F1F28] text-[#555566] line-through cursor-not-allowed'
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
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-[#FAFAFA]">
              Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#A1A1B0]">No reviews recorded yet for this sample profile.</p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
                  <div className="flex items-center justify-between text-xs text-[#A1A1B0]">
                    <span>{r.reviewerName}</span>
                    <span className="font-mono font-bold text-[#FB923C]">{r.rating}.0 / 5</span>
                  </div>
                  <p className="text-sm text-[#D4D4DC] mt-1.5">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Booking & Demo Payment */}
        <div className="lg:col-span-5 bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-5 sticky top-6">
          <div className="pb-4 border-b border-[#24242F]">
            <div className="text-xs text-[#A1A1B0]">Estimated Total (Demo Checkout)</div>
            <div className="text-2xl font-extrabold text-[#FAFAFA] tabular-nums mt-0.5">
              {money.inrFormatted}
            </div>
            <div className="text-xs text-[#A1A1B0] tabular-nums mt-0.5">
              {money.combinedApproxLine}
            </div>
            <div className="text-[11px] text-[#A1A1B0] mt-1 tabular-nums">
              Guide fee ₹{baseFeeInr} + Platform fee ₹{platformFeeInr}
            </div>
          </div>

          <form onSubmit={handleConfirmBooking} className="space-y-4">
            <div>
              <label htmlFor="book-pack" className="block text-xs font-bold text-[#D4D4DC] mb-1">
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
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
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
                <label htmlFor="book-start" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                  Start Date
                </label>
                <input
                  id="book-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
                />
              </div>
              <div>
                <label htmlFor="book-end" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                  End Date
                </label>
                <input
                  id="book-end"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="book-group" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                  Group Size
                </label>
                <input
                  id="book-group"
                  type="number"
                  min={1}
                  max={20}
                  value={groupSize}
                  onChange={(e) => setGroupSize(Number(e.target.value) || 1)}
                  className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg tabular-nums text-[#FAFAFA]"
                />
              </div>
              <div>
                <label htmlFor="book-lang" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                  Preferred Language
                </label>
                <select
                  id="book-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
                >
                  {guide.languages.map((l) => (
                    <option key={l.id} value={l.languageName}>
                      {l.languageName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="book-meet" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                  Public Meeting Point
                </label>
                <input
                  id="book-meet"
                  type="text"
                  required
                  value={meetingPointName}
                  onChange={(e) => setMeetingPointName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
                />
              </div>
              <div>
                <label htmlFor="book-time" className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                  Meeting Time (Daytime)
                </label>
                <input
                  id="book-time"
                  type="text"
                  required
                  value={meetingTime}
                  onChange={(e) => setMeetingTime(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
                />
              </div>
            </div>

            {/* Simulated Payment Screen */}
            <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FAFAFA]">
                  Simulated Payment (Demo — No Real Money Moves)
                </span>
                <span className="text-[11px] font-mono text-[#FB923C] font-bold">DEMO</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('demo_upi')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-bold transition-colors ${
                    paymentMethod === 'demo_upi'
                      ? 'bg-[#EA580C] text-white border-[#EA580C]'
                      : 'bg-[#181822] text-[#D4D4DC] border-[#2C2C38]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Demo UPI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('demo_card')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-bold transition-colors ${
                    paymentMethod === 'demo_card'
                      ? 'bg-[#EA580C] text-white border-[#EA580C]'
                      : 'bg-[#181822] text-[#D4D4DC] border-[#2C2C38]'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Demo Int&apos;l Card</span>
                </button>
              </div>

              {paymentMethod === 'demo_upi' ? (
                <div>
                  <label className="block text-[11px] text-[#A1A1B0] mb-1">
                    Simulated UPI ID (Demo)
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono bg-[#181822] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] text-[#A1A1B0] mb-1">
                    Simulated Card Ending (Demo — Visa/Mastercard)
                  </label>
                  <input
                    type="text"
                    value={`•••• •••• •••• ${cardLast4}`}
                    onChange={(e) => setCardLast4(e.target.value.slice(-4))}
                    className="w-full h-9 px-3 text-xs font-mono bg-[#181822] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
                  />
                </div>
              )}
            </div>

            {/* Cancellation Policy */}
            <div className="p-3.5 rounded-xl bg-[#1C1410] border border-[#3F2A1D] text-xs text-[#FDBA74] space-y-2">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#FB923C]" aria-hidden="true" />
                <span>Cancellation Policy</span>
              </div>
              <p className="leading-relaxed text-[#D4D4DC]">{cancellationPolicy}</p>
              <label className="flex items-start gap-2 cursor-pointer pt-1 font-medium text-[#FAFAFA]">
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
              <div className="p-3 rounded-lg bg-[#160A0B] border border-red-900/70 text-xs text-red-300">
                {bookingError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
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
