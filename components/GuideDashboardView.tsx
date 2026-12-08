import { CheckCircle2, FileCheck2, Sparkles, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CODE_OF_CONDUCT_CLAUSES,
  ORIENTATION_MODULES,
  ORIENTATION_QUIZ_QUESTIONS,
  SUPPORTED_LANGUAGES,
} from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import type {
  Booking,
  Destination,
  EarningRecord,
  GuideProfile,
  LanguageProficiency,
  OrientationProgress,
  Review,
  UserRecord,
  VerificationRequest,
} from '../types/sushachaar';
import { GuideAvatar, VerificationStatusText } from './GuideAvatar';

export function GuideDashboardView({
  destinations,
  currentUser,
}: {
  destinations: Destination[];
  currentUser: UserRecord | null;
}) {
  const activeGuideId =
    currentUser?.role === 'guide' ? currentUser.id : 'guide-hyd-1';

  const [tab, setTab] = useState<'overview' | 'onboarding' | 'verification' | 'intros'>('overview');
  const [guide, setGuide] = useState<GuideProfile | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [earnings, setEarnings] = useState<EarningRecord[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [orientation, setOrientation] = useState<OrientationProgress | null>(null);
  const [verRequests, setVerRequests] = useState<VerificationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // Onboarding form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+919876500112');
  const [collegeEmail, setCollegeEmail] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [destId, setDestId] = useState('dest-hyd');
  const [homeCity, setHomeCity] = useState('Hyderabad');
  const [pricePerDay, setPricePerDay] = useState(1200);
  const [age18Plus, setAge18Plus] = useState(true);
  const [conductAccepted, setConductAccepted] = useState(true);
  const [primaryLang, setPrimaryLang] = useState('English');
  const [primaryProf, setPrimaryProf] = useState<LanguageProficiency>('fluent');
  const [secondaryLang, setSecondaryLang] = useState('Telugu');
  const [secondaryProf, setSecondaryProf] = useState<LanguageProficiency>('fluent');
  const [womenOnly, setWomenOnly] = useState(false);
  const [seniorFriendly, setSeniorFriendly] = useState(true);
  const [wheelchairSupport, setWheelchairSupport] = useState(false);
  const [vegFoodKnowledge, setVegFoodKnowledge] = useState(true);
  const [pilgrimageExp, setPilgrimageExp] = useState(false);

  // Orientation quiz
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({
    q1: 1,
    q2: 0,
    q3: 1,
    q4: 1,
  });

  // Private KYC upload
  const [idFileData, setIdFileData] = useState('sample-college-id-card-data');
  const [selfieFileData, setSelfieFileData] = useState('sample-live-selfie-data');

  // Intros & AI translation
  const [introLang, setIntroLang] = useState('English');
  const [introText, setIntroText] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [translateTarget, setTranslateTarget] = useState('French');
  const [translating, setTranslating] = useState(false);

  // Two-way traveler review
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [travelerRating, setTravelerRating] = useState(5);
  const [travelerComment, setTravelerComment] = useState('');

  async function loadGuideData(idToLoad: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/guide/me?guideId=${encodeURIComponent(idToLoad)}`);
      if (!res.ok) return;
      const d = await res.json();
      setGuide(d.guide);
      setBookings(d.bookings || []);
      setEarnings(d.earnings || []);
      setReviews(d.reviews || []);
      setOrientation(d.orientation || null);
      setVerRequests(d.verificationRequests || []);

      if (d.guide) {
        setFullName(d.guide.fullName);
        setCollegeEmail(d.guide.collegeEmail);
        setCollegeName(d.guide.collegeName);
        setDestId(d.guide.destinationId);
        setHomeCity(d.guide.homeCity);
        setPricePerDay(d.guide.pricePerDayInr);
        setWomenOnly(d.guide.womenOnlyOption);
        setSeniorFriendly(d.guide.seniorFriendly);
        setWheelchairSupport(d.guide.wheelchairSupport);
        setVegFoodKnowledge(d.guide.vegFoodKnowledge);
        setPilgrimageExp(d.guide.pilgrimageExperience);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGuideData(activeGuideId);
  }, [activeGuideId]);

  function handleFileRead(file: File | undefined, setter: (v: string) => void) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const res = await fetch('/api/guide/onboarding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: guide?.userId,
        fullName,
        phone,
        collegeEmail,
        collegeName,
        destinationId: destId,
        homeCity,
        ageConfirmed18Plus: age18Plus,
        pricePerDayInr: pricePerDay,
        expertise: ['heritage', 'culture', 'food'],
        languages: [
          { languageName: primaryLang, proficiency: primaryProf },
          { languageName: secondaryLang, proficiency: secondaryProf },
        ],
        womenOnlyOption: womenOnly,
        seniorFriendly,
        wheelchairSupport,
        vegFoodKnowledge,
        pilgrimageExperience: pilgrimageExp,
        codeOfConductAccepted: conductAccepted,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setNotice('Student profile, languages, and Code of Conduct saved.');
      await loadGuideData(d.guide.userId);
    } else {
      setNotice(d.error || 'Could not save guide profile.');
    }
  }

  async function handleSubmitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!guide) return;
    const res = await fetch('/api/guide/orientation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guideId: guide.userId,
        modulesCompleted: ORIENTATION_MODULES.map((m) => m.id),
        answers: quizAnswers,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setOrientation(d.progress);
      setNotice(
        d.progress.quizPassed
          ? `Orientation passed (${d.progress.quizScore}%)!`
          : `Scored ${d.progress.quizScore}%. Score 75%+ to pass.`,
      );
    }
  }

  async function handleSubmitVerification(e: React.FormEvent) {
    e.preventDefault();
    if (!guide) return;
    const res = await fetch('/api/guide/verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guideId: guide.userId,
        studentIdImage: idFileData,
        selfieImage: selfieFileData,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setNotice('Private ID + live selfie uploaded to private bucket and queued for Admin review.');
      await loadGuideData(guide.userId);
    } else {
      setNotice(d.error || 'Upload failed.');
    }
  }

  async function handleSaveWrittenIntro(e: React.FormEvent) {
    e.preventDefault();
    if (!guide) return;
    const res = await fetch('/api/guide/intros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guideId: guide.userId,
        languageName: introLang,
        introText,
        videoUrl: videoUrl.trim() || null,
        origin: 'guide_written',
      }),
    });
    if (res.ok) {
      setNotice(`Saved guide-written intro for ${introLang}.`);
      setIntroText('');
      await loadGuideData(guide.userId);
    }
  }

  async function handleAiTranslateIntro() {
    if (!guide) return;
    const englishIntro =
      guide.intros.find((i) => i.origin === 'guide_written')?.introText || introText;
    if (!englishIntro) {
      setNotice('Write an English introduction first before translating.');
      return;
    }
    setTranslating(true);
    try {
      const res = await fetch('/api/ai/translate-intro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guideId: guide.userId,
          sourceText: englishIntro,
          sourceLanguage: 'English',
          targetLanguage: translateTarget,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        setNotice(`Generated AI-translated (unverified) intro for ${translateTarget}.`);
        await loadGuideData(guide.userId);
      } else {
        setNotice(d.error || 'Translation failed.');
      }
    } finally {
      setTranslating(false);
    }
  }

  async function handleBookingAction(id: string, status: 'accepted' | 'declined' | 'completed') {
    const res = await fetch(`/api/bookings/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok && guide) {
      setNotice(`Booking ${status}.`);
      await loadGuideData(guide.userId);
    }
  }

  async function toggleAvailability(dateStr: string, currentVal: boolean) {
    if (!guide) return;
    await fetch('/api/guide/availability', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guideId: guide.userId,
        availableDate: dateStr,
        isAvailable: !currentVal,
      }),
    });
    await loadGuideData(guide.userId);
  }

  async function submitTravelerReview(e: React.FormEvent) {
    e.preventDefault();
    if (!guide || !reviewBookingId) return;
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingId: reviewBookingId,
        reviewerId: guide.userId,
        reviewerRole: 'guide',
        rating: travelerRating,
        comment: travelerComment,
      }),
    });
    if (res.ok) {
      setNotice('Traveler review posted.');
      setReviewBookingId(null);
      setTravelerComment('');
      await loadGuideData(guide.userId);
    }
  }

  if (loading || !guide) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 bg-[#FBECE0] rounded-2xl animate-pulse" />
      </div>
    );
  }

  const totalNetEarnings = earnings.reduce((acc, e) => acc + e.netGuideInr, 0);
  const earningsMoney = formatApproxBundle(totalNetEarnings);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <GuideAvatar name={guide.fullName} color={guide.avatarColor} />
          <div>
            <h1 className="text-2xl font-bold text-[#431407]">
              Student Guide Hub · {guide.fullName}
            </h1>
            <div className="text-xs text-[#6B3B22] flex flex-wrap items-center gap-2">
              <span>{guide.collegeName}</span>
              <span aria-hidden="true">·</span>
              <VerificationStatusText level={guide.verificationLevel} badge={guide.verificationBadge} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-[#FBECE0] rounded-lg">
          {(
            [
              ['overview', 'Requests & Earnings'],
              ['onboarding', 'Profile & Conduct'],
              ['verification', 'ID Selfie & Quiz'],
              ['intros', 'Language Intros'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                tab === id ? 'bg-white text-[#9A3412]' : 'text-[#6B3B22]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#FBECE0] border border-[#E9CEBA] text-sm text-[#431407]">
          {notice}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Verification Progress</div>
              <div className="text-lg font-bold text-[#431407] mt-1">
                Level {guide.verificationLevel} ({guide.verificationBadge})
              </div>
              <div className="text-[11px] text-[#854D32] mt-1">
                Auto-Trusted at 3+ completed trips & 4.0+ rating
              </div>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Completed Trips</div>
              <div className="text-2xl font-bold text-[#431407] mt-1 tabular-nums">
                {guide.completedTripsCount}
              </div>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Average Rating</div>
              <div className="text-2xl font-bold text-[#431407] mt-1 tabular-nums">
                {guide.avgRating.toFixed(1)}★
              </div>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Completed-Trip Earnings</div>
              <div className="text-2xl font-bold text-emerald-800 mt-1 tabular-nums">
                {earningsMoney.inrFormatted}
              </div>
              <div className="text-[11px] text-[#854D32]">Computed only from completed bookings</div>
            </div>
          </div>

          {/* Availability */}
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#431407]">Toggle Daily Availability</h2>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {guide.availability.slice(0, 14).map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => toggleAvailability(slot.availableDate, slot.isAvailable)}
                  className={`p-2 rounded-lg border text-center text-xs ${
                    slot.isAvailable
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-[#F5E6DA] border-[#E9CEBA] text-[#854D32]'
                  }`}
                >
                  <div className="font-mono">{slot.availableDate.slice(5)}</div>
                  <div className="text-[10px] font-semibold">
                    {slot.isAvailable ? 'Open' : 'Off'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Booking Requests */}
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#431407]">
              Incoming Requests & Trips ({bookings.length})
            </h2>
            {bookings.length === 0 ? (
              <p className="text-sm text-[#854D32]">No booking requests yet.</p>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA] flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs text-[#854D32]">
                        {b.startDate} · {b.preferredLanguage} · {b.status.toUpperCase()}
                      </div>
                      <div className="text-sm font-bold text-[#431407]">
                        {b.travelerName} (Group of {b.groupSize})
                      </div>
                      <div className="text-xs text-[#6B3B22]">
                        Meet at {b.meetingPointName} ({b.meetingTime}) · Net guide fee ₹{b.guideFeeInr}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {b.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleBookingAction(b.id, 'accepted')}
                            className="px-3 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBookingAction(b.id, 'declined')}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {b.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => handleBookingAction(b.id, 'completed')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Mark Completed
                        </button>
                      )}
                      {b.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => setReviewBookingId(b.id)}
                          className="px-3 py-1.5 rounded-lg border border-[#E9CEBA] bg-white text-xs font-semibold text-[#431407]"
                        >
                          Review Traveler
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {reviewBookingId && (
            <form
              onSubmit={submitTravelerReview}
              className="bg-[#FFFDFB] border border-[#9A3412] rounded-2xl p-6 space-y-3"
            >
              <h3 className="text-base font-bold text-[#431407]">Two-Way Review of Traveler</h3>
              <div className="flex gap-3 items-center">
                <label className="text-xs font-medium text-[#4A2515]">Rating:</label>
                <select
                  value={travelerRating}
                  onChange={(e) => setTravelerRating(Number(e.target.value))}
                  className="h-9 px-3 text-xs bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Stars
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={2}
                value={travelerComment}
                onChange={(e) => setTravelerComment(e.target.value)}
                placeholder="How was the guest experience?"
                className="w-full p-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold"
                >
                  Submit Review
                </button>
                <button
                  type="button"
                  onClick={() => setReviewBookingId(null)}
                  className="px-4 py-2 rounded-lg border border-[#E9CEBA] text-xs font-semibold text-[#4A2515]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'onboarding' && (
        <form
          onSubmit={handleSaveOnboarding}
          className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-[#431407]">
              Student Guide Profile & Code of Conduct (18+ Only)
            </h2>
            <p className="text-xs text-[#6B3B22] mt-0.5">
              We verify mobile + college email for Level 1. Do NOT submit Aadhaar or government ID numbers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Mobile Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">College Email</label>
              <input
                type="email"
                required
                value={collegeEmail}
                onChange={(e) => setCollegeEmail(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">College Name</label>
              <input
                type="text"
                required
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Destination Served</label>
              <select
                value={destId}
                onChange={(e) => setDestId(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
              >
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Home / Campus City</label>
              <input
                type="text"
                required
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Daily Rate (INR)</label>
              <input
                type="number"
                min={400}
                max={10000}
                value={pricePerDay}
                onChange={(e) => setPricePerDay(Number(e.target.value) || 1000)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Language 1</label>
              <select
                value={primaryLang}
                onChange={(e) => setPrimaryLang(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Proficiency 1</label>
              <select
                value={primaryProf}
                onChange={(e) => setPrimaryProf(e.target.value as LanguageProficiency)}
                className="w-full h-10 px-3 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
              >
                <option value="fluent">Fluent</option>
                <option value="conversational">Conversational</option>
                <option value="basic">Basic</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Language 2</label>
              <select
                value={secondaryLang}
                onChange={(e) => setSecondaryLang(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Proficiency 2</label>
              <select
                value={secondaryProf}
                onChange={(e) => setSecondaryProf(e.target.value as LanguageProficiency)}
                className="w-full h-10 px-3 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
              >
                <option value="fluent">Fluent</option>
                <option value="conversational">Conversational</option>
                <option value="basic">Basic</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-medium text-[#431407]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={womenOnly} onChange={(e) => setWomenOnly(e.target.checked)} className="w-4 h-4 accent-[#EA580C]" />
              <span>Women-only option</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={seniorFriendly} onChange={(e) => setSeniorFriendly(e.target.checked)} className="w-4 h-4 accent-[#EA580C]" />
              <span>Senior-friendly</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={wheelchairSupport} onChange={(e) => setWheelchairSupport(e.target.checked)} className="w-4 h-4 accent-[#EA580C]" />
              <span>Wheelchair support</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={vegFoodKnowledge} onChange={(e) => setVegFoodKnowledge(e.target.checked)} className="w-4 h-4 accent-[#EA580C]" />
              <span>Vegetarian food knowledge</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={pilgrimageExp} onChange={(e) => setPilgrimageExp(e.target.checked)} className="w-4 h-4 accent-[#EA580C]" />
              <span>Pilgrimage experience</span>
            </label>
          </div>

          <div className="p-4 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA] space-y-2 text-xs text-[#4A2515]">
            <div className="font-bold text-[#431407]">Code of Conduct</div>
            {CODE_OF_CONDUCT_CLAUSES.map((c, idx) => (
              <div key={idx}>• {c}</div>
            ))}
            <div className="pt-2 flex flex-wrap gap-4 font-semibold text-[#431407]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" required checked={age18Plus} onChange={(e) => setAge18Plus(e.target.checked)} className="w-4 h-4 accent-[#EA580C]" />
                <span>I confirm I am 18+ years old</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" required checked={conductAccepted} onChange={(e) => setConductAccepted(e.target.checked)} className="w-4 h-4 accent-[#EA580C]" />
                <span>I accept the Sushachaar Code of Conduct</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-semibold"
          >
            Save Guide Profile (Level 1 Active)
          </button>
        </form>
      )}

      {tab === 'verification' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Orientation Module & Quiz */}
          <form
            onSubmit={handleSubmitQuiz}
            className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#431407]">
                Guide Orientation & Quiz (Required for Level 2)
              </h2>
              {orientation?.quizPassed && (
                <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Passed ({orientation.quizScore}%)
                </span>
              )}
            </div>

            <div className="space-y-2">
              {ORIENTATION_MODULES.map((m) => (
                <div key={m.id} className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA] text-xs">
                  <div className="font-bold text-[#431407]">{m.title}</div>
                  <p className="text-[#6B3B22] mt-1">{m.summary}</p>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-2 border-t border-[#E9CEBA]">
              {ORIENTATION_QUIZ_QUESTIONS.map((q) => (
                <div key={q.id} className="space-y-1.5 text-xs">
                  <div className="font-semibold text-[#431407]">{q.prompt}</div>
                  {q.options.map((opt, idx) => (
                    <label key={idx} className="flex items-center gap-2 cursor-pointer text-[#4A2515]">
                      <input
                        type="radio"
                        name={q.id}
                        checked={quizAnswers[q.id] === idx}
                        onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                        className="accent-[#EA580C]"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
            >
              Submit Orientation Quiz
            </button>
          </form>

          {/* Private ID + Selfie Upload */}
          <form
            onSubmit={handleSubmitVerification}
            className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-[#EA580C]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#431407]">
                Level 2 Private ID & Live Selfie Upload
              </h2>
            </div>
            <p className="text-xs text-[#6B3B22]">
              Files are saved to a private server bucket accessible only to you and platform Admins via time-limited signed URLs. Never upload Aadhaar or government ID numbers.
            </p>

            <div>
              <label className="block text-xs font-semibold text-[#431407] mb-1">
                Student College ID Photo
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileRead(e.target.files?.[0], setIdFileData)}
                className="text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#431407] mb-1">
                Live Selfie Photo
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileRead(e.target.files?.[0], setSelfieFileData)}
                className="text-xs"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Upload to Private Bucket & Submit for Admin Review</span>
            </button>

            <div className="pt-3 border-t border-[#E9CEBA] space-y-2">
              <div className="text-xs font-bold text-[#431407]">Your Verification History</div>
              {verRequests.length === 0 ? (
                <p className="text-xs text-[#854D32]">No private verification submissions yet.</p>
              ) : (
                verRequests.map((vr) => (
                  <div key={vr.id} className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA] text-xs">
                    <div className="font-semibold text-[#431407] uppercase">{vr.status}</div>
                    <div className="text-[#6B3B22]">{vr.simulatedMatchLabel}</div>
                    {vr.rejectionReason && (
                      <div className="text-red-700 mt-1">Admin note: {vr.rejectionReason}</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </form>
        </div>
      )}

      {tab === 'intros' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveWrittenIntro}
            className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-[#431407]">
              Write Per-Language Introduction
            </h2>
            <p className="text-xs text-[#6B3B22]">
              Introductions you write yourself appear in the verified Guide-Written section on your public profile.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Language</label>
              <select
                value={introLang}
                onChange={(e) => setIntroLang(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">
                Introduction Text
              </label>
              <textarea
                required
                rows={4}
                value={introText}
                onChange={(e) => setIntroText(e.target.value)}
                placeholder="Introduce your college background, neighborhood knowledge, and spoken comfort..."
                className="w-full p-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">
                Optional Short Intro Video URL
              </label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://example.com/my-intro.mp4"
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
            >
              Save Guide-Written Intro
            </button>
          </form>

          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#431407]">
              Generate AI-Translated (Unverified) Bio
            </h2>
            <p className="text-xs text-[#6B3B22]">
              Gemini translates your English bio into another language and always displays it in a separate &quot;AI-translated (unverified)&quot; section.
            </p>
            <div className="flex gap-2">
              <select
                value={translateTarget}
                onChange={(e) => setTranslateTarget(e.target.value)}
                className="flex-1 h-10 px-3 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
              >
                {SUPPORTED_LANGUAGES.filter((l) => l !== 'English').map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={translating}
                onClick={handleAiTranslateIntro}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{translating ? 'Translating...' : 'Translate with Gemini'}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-[#E9CEBA] space-y-2">
              <div className="text-xs font-bold text-[#431407]">
                Published Introductions ({guide.intros.length})
              </div>
              {guide.intros.map((intro) => (
                <div key={intro.id} className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA] text-xs">
                  <div className="font-semibold text-[#431407]">
                    {intro.languageName} ·{' '}
                    {intro.origin === 'guide_written'
                      ? 'Guide-written'
                      : 'AI-translated (unverified)'}
                  </div>
                  <p className="text-[#6B3B22] mt-1">{intro.introText}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
