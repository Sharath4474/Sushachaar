import type { User as FirebaseUser } from 'firebase/auth';
import { AlertTriangle, Bell, ExternalLink, Flag, PhoneCall, Share2, Star, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EMERGENCY_NUMBERS_CONFIG } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import {
  createReportInFirestore,
  createReviewInFirestore,
  fetchBookingsFromFirestore,
  fetchFirestoreGuideById,
  fetchPublicReviewsFromFirestore,
  updateBookingStatusInFirestore,
} from '../lib/firestoreData';
import { useI18n } from '../lib/i18n';
import type { Booking, Review, UserRecord } from '../types/sushachaar';
import { LeafletMap } from './LeafletMap';
import { LocalNumbersVoiceCard, speakLocalizedText } from './LocalNumbersVoiceCard';

interface TrustedSharePreview {
  demoLabel: string;
  travelerName: string;
  guideName: string;
  guideCollege: string;
  guideBadge: string;
  destinationName: string;
  meetingPointName: string;
  meetingTime: string;
  startDate: string;
  status: string;
  checkinReminderEnabled: boolean;
}

function mergeByKey<T>(primary: T[], secondary: T[], getKey: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) map.set(getKey(item), item);
  for (const item of primary) map.set(getKey(item), item);
  return Array.from(map.values());
}

export function MyTripsAndSafetyView({
  currentUser,
  firebaseUser,
  authReady = true,
  onRequireAuth,
  showSosInitially = false,
  onReviewPosted,
}: {
  currentUser: UserRecord | null;
  firebaseUser?: FirebaseUser | null;
  authReady?: boolean;
  onRequireAuth: () => void;
  showSosInitially?: boolean;
  onReviewPosted?: () => void;
}) {
  const { t } = useI18n();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [firestoreBookingIds, setFirestoreBookingIds] = useState<Set<string>>(new Set());
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSos, setActiveSos] = useState(showSosInitially);
  const [sharePreview, setSharePreview] = useState<TrustedSharePreview | null>(null);
  const [reviewTargetBooking, setReviewTargetBooking] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reportTargetBooking, setReportTargetBooking] = useState<Booking | null>(null);
  const [reportCategory, setReportCategory] = useState('Safety / Conduct Concern');
  const [reportDesc, setReportDesc] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  async function loadBookings() {
    if (!authReady) return;
    setLoading(true);
    try {
      const qs = currentUser
        ? `?userId=${encodeURIComponent(currentUser.id)}&role=${currentUser.role}`
        : '';
      const [apiData, fsBookings, fsReviews] = await Promise.all([
        fetch(`/api/bookings${qs}`).then((r) => r.json()).catch(() => ({ bookings: [], reviews: [] })),
        firebaseUser
          ? fetchBookingsFromFirestore(
              firebaseUser.uid,
              currentUser?.role || 'traveler',
              currentUser?.role === 'admin',
            ).catch(() => [] as Booking[])
          : Promise.resolve([] as Booking[]),
        fetchPublicReviewsFromFirestore().catch(() => [] as Review[]),
      ]);

      setFirestoreBookingIds(new Set(fsBookings.map((b) => b.id)));
      const demoBookings: Booking[] = firebaseUser ? [] : apiData.bookings || [];
      setBookings(mergeByKey(fsBookings, demoBookings, (b) => b.id));
      setReviews(mergeByKey(fsReviews, (apiData.reviews || []) as Review[], (r) => r.id));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setActiveSos(showSosInitially);
  }, [showSosInitially]);

  useEffect(() => {
    loadBookings();
  }, [authReady, firebaseUser?.uid, currentUser?.id, currentUser?.role]);

  async function updateBookingStatus(id: string, status: 'cancelled' | 'completed') {
    if (firebaseUser && firestoreBookingIds.has(id)) {
      const ok = await updateBookingStatusInFirestore(id, status);
      if (ok) {
        setNotice(`Booking updated to ${status}.`);
        await loadBookings();
      } else {
        setNotice('Could not update booking status.');
      }
      return;
    }

    const res = await fetch(`/api/bookings/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setNotice(`Booking updated to ${status}.`);
      await loadBookings();
    }
  }

  async function openTrustedShare(booking: Booking) {
    const res = await fetch(`/api/safety/share/${encodeURIComponent(booking.trustedShareToken)}`);
    if (res.ok) {
      const d = await res.json();
      setSharePreview(d);
      return;
    }

    let college = 'Verified College Campus';
    let badge = 'verified';
    try {
      const fsGuide = await fetchFirestoreGuideById(booking.guideId);
      if (fsGuide) {
        college = fsGuide.collegeName;
        badge = fsGuide.verificationBadge;
      } else {
        const gRes = await fetch(`/api/guides/${encodeURIComponent(booking.guideId)}`);
        if (gRes.ok) {
          const gd = await gRes.json();
          if (gd.guide) {
            college = gd.guide.collegeName;
            badge = gd.guide.verificationBadge;
          }
        }
      }
    } catch {
      // ignore lookup fallback error
    }

    setSharePreview({
      demoLabel: 'Trusted Contact Trip Share Card',
      travelerName: booking.travelerName,
      guideName: booking.guideName,
      guideCollege: college,
      guideBadge: badge,
      destinationName: booking.destinationName,
      meetingPointName: booking.meetingPointName,
      meetingTime: booking.meetingTime,
      startDate: booking.startDate,
      status: booking.status,
      checkinReminderEnabled: booking.checkinReminderEnabled,
    });
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser || !reviewTargetBooking) return;

    if (firebaseUser && firestoreBookingIds.has(reviewTargetBooking.id)) {
      const ok = await createReviewInFirestore(firebaseUser.uid, {
        id: `rev-${crypto.randomUUID().slice(0, 8)}`,
        bookingId: reviewTargetBooking.id,
        reviewerId: firebaseUser.uid,
        reviewerName: currentUser.fullName || firebaseUser.displayName || 'Traveler',
        revieweeId: reviewTargetBooking.guideId,
        reviewerRole: 'traveler',
        rating: reviewRating,
        comment: reviewComment.trim(),
        createdAt: new Date().toISOString(),
      });
      if (ok) {
        setNotice('Review saved! Your feedback is now public.');
        setReviewTargetBooking(null);
        setReviewComment('');
        await loadBookings();
        onReviewPosted?.();
      } else {
        setNotice('Booking must be marked completed before submitting a review.');
      }
      return;
    }

    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingId: reviewTargetBooking.id,
        reviewerId: currentUser.id,
        reviewerRole: 'traveler',
        rating: reviewRating,
        comment: reviewComment,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setNotice('Review submitted! Guide rating and Trusted status updated.');
      setReviewTargetBooking(null);
      setReviewComment('');
      await loadBookings();
      onReviewPosted?.();
    } else {
      setNotice(d.error || 'Unable to submit review.');
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser || !reportTargetBooking) return;

    if (firebaseUser && firestoreBookingIds.has(reportTargetBooking.id)) {
      await createReportInFirestore(firebaseUser.uid, {
        id: `rep-${crypto.randomUUID().slice(0, 8)}`,
        reporterId: firebaseUser.uid,
        reporterName: currentUser.fullName || firebaseUser.displayName || 'Traveler',
        reportedUserId: reportTargetBooking.guideId,
        reportedUserName: reportTargetBooking.guideName,
        bookingId: reportTargetBooking.id,
        reporterRole: 'traveler',
        category: reportCategory,
        description: reportDesc.trim(),
        status: 'open',
        adminNotes: null,
        createdAt: new Date().toISOString(),
      });
      setNotice('Safety report submitted to the Admin queue.');
      setReportTargetBooking(null);
      setReportDesc('');
      return;
    }

    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reporterId: currentUser.id,
        reportedUserId: reportTargetBooking.guideId,
        bookingId: reportTargetBooking.id,
        reporterRole: 'traveler',
        category: reportCategory,
        description: reportDesc,
      }),
    });
    if (res.ok) {
      setNotice('Safety report submitted to the Admin queue.');
      setReportTargetBooking(null);
      setReportDesc('');
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 sushachaar-reveal">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#FAFAFA]">
            My Trips &amp; Safety Tools
          </h1>
          <p className="text-sm font-medium text-[#A1A1B0] mt-1">
            Confirmed public meeting points, check-in reminders, trusted-contact share cards, and SOS reference.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSos((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs sm:text-sm font-bold transition-colors"
        >
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          <span>{activeSos ? 'Hide SOS Screen' : 'Open SOS Screen'}</span>
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#14141C] border border-[#2C2C38] text-sm font-semibold text-[#FAFAFA]">
          {notice}
        </div>
      )}

      {/* SOS SCREEN */}
      {activeSos && (
        <section className="bg-[#160A0B] border border-red-900/70 rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-red-300">{t.safety.sosTitle}</h2>
              <p className="text-xs font-bold text-red-400 mt-1">
                {t.safety.notConnected}
              </p>
              <p className="text-xs font-medium text-red-200/80 mt-0.5">
                {EMERGENCY_NUMBERS_CONFIG.disclaimer}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {EMERGENCY_NUMBERS_CONFIG.contacts.map((c) => (
              <div key={c.id} className="bg-[#0F0809] border border-red-900/60 rounded-xl p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#FAFAFA]">{c.label}</div>
                  <div className="text-2xl font-mono font-extrabold text-red-400 mt-1 tabular-nums flex items-center gap-2">
                    <PhoneCall className="w-4 h-4" aria-hidden="true" />
                    <span>{c.number}</span>
                  </div>
                  <p className="text-xs font-medium text-[#D4D4DC] mt-1.5">{c.scope}</p>
                  <p className="text-[11px] text-[#FB923C] font-bold mt-1">{c.verifyNote}</p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-red-950">
                  <a
                    href={`tel:${c.number.replace(/[^0-9+]/g, '')}`}
                    className="flex-1 text-center px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    Call {c.number}
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      speakLocalizedText(
                        `${c.label}. Number ${c.number.split('').join(' ')}.`,
                        'en-IN',
                      )
                    }
                    aria-label={`Speak ${c.label} number ${c.number}`}
                    className="p-1.5 rounded-lg border border-red-900/70 hover:border-red-500 text-red-300 bg-[#1B0D0F] transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <LocalNumbersVoiceCard />
        </section>
      )}

      {/* Trusted Contact Share Demo Page Modal */}
      {sharePreview && (
        <div className="bg-[#0C0C11] border border-[#EA580C] rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#FB923C]">{sharePreview.demoLabel}</span>
            <button
              type="button"
              onClick={() => setSharePreview(null)}
              className="text-xs font-bold text-[#A1A1B0] hover:text-[#FAFAFA]"
            >
              Close Preview
            </button>
          </div>
          <h3 className="text-lg font-extrabold text-[#FAFAFA]">
            Live Trip Card: {sharePreview.travelerName} in {sharePreview.destinationName}
          </h3>
          <p className="text-sm text-[#D4D4DC]">
            Companion: <strong className="text-[#FAFAFA]">{sharePreview.guideName}</strong> ({sharePreview.guideCollege} · {sharePreview.guideBadge})
          </p>
          <p className="text-sm text-[#D4D4DC]">
            Public Meeting Point: <strong className="text-[#FAFAFA]">{sharePreview.meetingPointName}</strong> at{' '}
            <strong className="text-[#FAFAFA]">{sharePreview.meetingTime}</strong> on {sharePreview.startDate}
          </p>
          <p className="text-xs text-[#A1A1B0]">
            Status: {sharePreview.status} · Check-in reminder:{' '}
            {sharePreview.checkinReminderEnabled ? 'Enabled (30 min post-meetup ping)' : 'Off'}
          </p>
        </div>
      )}

      {!currentUser && (
        <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-[#D4D4DC]">
            Sign in (or switch to Demo Traveler) to manage bookings, leave two-way reviews, or submit safety reports.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold transition-colors"
          >
            Sign In / Demo Role
          </button>
        </div>
      )}

      {/* Bookings List */}
      {loading ? (
        <div className="h-48 bg-[#14141C] rounded-2xl animate-pulse" />
      ) : bookings.length === 0 ? (
        <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-8 text-center text-sm text-[#A1A1B0]">
          No bookings found yet. Find a language-matched student guide to create your first trip.
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((b) => {
            const money = formatApproxBundle(b.totalInr);
            const alreadyReviewed = reviews.some(
              (r) => r.bookingId === b.id && r.reviewerId === currentUser?.id,
            );

            return (
              <div key={b.id} className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#A1A1B0]">
                      <span>{b.destinationName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{b.startDate}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{b.preferredLanguage}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="uppercase font-bold text-[#FB923C]">{b.status}</span>
                    </div>
                    <h3 className="text-lg font-extrabold text-[#FAFAFA] mt-1">
                      Companion: {b.guideName}
                    </h3>
                    <p className="text-xs text-[#D4D4DC] mt-1">
                      Public Meeting Point: <strong className="text-[#FAFAFA]">{b.meetingPointName}</strong> at{' '}
                      <strong className="text-[#FAFAFA]">{b.meetingTime}</strong> · Group of {b.groupSize}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-extrabold text-[#FAFAFA] tabular-nums">
                      {money.inrFormatted}{' '}
                      <span className="text-xs font-normal text-[#A1A1B0]">
                        ({b.paymentMethod === 'demo_upi' ? 'Demo UPI' : 'Demo Card'})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#A1A1B0] tabular-nums">
                      approx. {money.usdApprox} · {b.paymentStatus}
                    </div>
                  </div>
                </div>

                {/* Meeting Point Map + Safety Controls */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-7">
                    <LeafletMap
                      center={{ lat: b.meetingLat, lng: b.meetingLng }}
                      zoom={14}
                      markers={[
                        {
                          id: b.id,
                          title: b.meetingPointName,
                          subtitle: `Meet ${b.guideName} at ${b.meetingTime}`,
                          lat: b.meetingLat,
                          lng: b.meetingLng,
                          tone: 'accent',
                        },
                      ]}
                      heightClass="h-44"
                    />
                  </div>

                  <div className="lg:col-span-5 space-y-2.5 text-xs">
                    <div className="p-3 rounded-lg bg-[#121218] border border-[#24242F] flex items-center gap-2 text-[#D4D4DC]">
                      <Bell className="w-4 h-4 text-[#FB923C] shrink-0" aria-hidden="true" />
                      <span>
                        Check-in reminder active: app prompts safety confirmation 30 mins after {b.meetingTime}.
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openTrustedShare(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C2C38] bg-[#14141C] hover:border-[#FB923C] text-[#FAFAFA] font-bold transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Trusted Contact Link</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </button>

                      {(b.status === 'pending' || b.status === 'accepted') && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(b.id, 'completed')}
                            className="px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold"
                          >
                            Mark Trip Completed
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(b.id, 'cancelled')}
                            className="px-3 py-2 rounded-lg border border-red-900/70 text-red-400 hover:bg-[#160A0B] font-bold"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {b.status === 'completed' && !alreadyReviewed && currentUser && (
                        <button
                          type="button"
                          onClick={() => setReviewTargetBooking(b)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold"
                        >
                          <Star className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Leave Review</span>
                        </button>
                      )}

                      {currentUser && (
                        <button
                          type="button"
                          onClick={() => setReportTargetBooking(b)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C2C38] text-[#A1A1B0] hover:text-red-400 font-bold"
                        >
                          <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Report Issue</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Review Modal */}
      {reviewTargetBooking && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={submitReview}
            className="bg-[#0C0C11] border border-[#2A2A36] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-extrabold text-[#FAFAFA]">
              Review {reviewTargetBooking.guideName}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Rating (1–5)</label>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                Your honest feedback
              </label>
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share how clear the language support and meeting point were..."
                className="w-full p-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTargetBooking(null)}
                className="px-4 py-2 rounded-lg border border-[#2C2C38] text-xs font-bold text-[#D4D4DC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Modal */}
      {reportTargetBooking && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={submitReport}
            className="bg-[#0C0C11] border border-[#2A2A36] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-extrabold text-red-400">
              Report Safety or Policy Concern
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Category</label>
              <select
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
              >
                <option value="Safety / Conduct Concern">Safety / Conduct Concern</option>
                <option value="No-Show or Late Arrival">No-Show or Late Arrival</option>
                <option value="Darshan Ticket / Illegal Solicitation">
                  Darshan Ticket / Unlicensed Solicitation
                </option>
                <option value="Overcharging / Commission Push">Overcharging / Commission Push</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Details</label>
              <textarea
                required
                rows={3}
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                placeholder="Describe what happened so Admin can review..."
                className="w-full p-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTargetBooking(null)}
                className="px-4 py-2 rounded-lg border border-[#2C2C38] text-xs font-bold text-[#D4D4DC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-bold"
              >
                Send to Admin
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
