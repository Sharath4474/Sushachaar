import { AlertTriangle, Bell, ExternalLink, Flag, PhoneCall, Share2, Star, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EMERGENCY_NUMBERS_CONFIG } from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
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

export function MyTripsAndSafetyView({
  currentUser,
  onRequireAuth,
  showSosInitially = false,
}: {
  currentUser: UserRecord | null;
  onRequireAuth: () => void;
  showSosInitially?: boolean;
}) {
  const { t } = useI18n();
  const [bookings, setBookings] = useState<Booking[]>([]);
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
    setLoading(true);
    try {
      const qs = currentUser
        ? `?userId=${encodeURIComponent(currentUser.id)}&role=${currentUser.role}`
        : '';
      const res = await fetch(`/api/bookings${qs}`);
      const d = await res.json();
      setBookings(d.bookings || []);
      setReviews(d.reviews || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setActiveSos(showSosInitially);
  }, [showSosInitially]);

  useEffect(() => {
    loadBookings();
  }, [currentUser?.id]);

  async function updateBookingStatus(id: string, status: 'cancelled' | 'completed') {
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

  async function openTrustedShare(token: string) {
    const res = await fetch(`/api/safety/share/${encodeURIComponent(token)}`);
    if (res.ok) {
      const d = await res.json();
      setSharePreview(d);
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser || !reviewTargetBooking) return;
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
    } else {
      setNotice(d.error || 'Unable to submit review.');
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser || !reportTargetBooking) return;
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#361005]">
            My Trips &amp; Safety Tools
          </h1>
          <p className="text-sm font-medium text-[#4A2515] mt-1">
            Confirmed public meeting points, check-in reminders, trusted-contact share cards, and SOS reference.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSos((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs sm:text-sm font-bold transition-colors"
        >
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          <span>{activeSos ? 'Hide SOS Screen' : 'Open SOS Screen'}</span>
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#FBECE0] border border-[#E9CEBA] text-sm font-semibold text-[#361005]">
          {notice}
        </div>
      )}

      {/* SOS SCREEN */}
      {activeSos && (
        <section className="bg-red-50 border border-red-300 rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-red-900">{t.safety.sosTitle}</h2>
              <p className="text-xs font-bold text-red-800 mt-1">
                {t.safety.notConnected}
              </p>
              <p className="text-xs font-medium text-red-800 mt-0.5">
                {EMERGENCY_NUMBERS_CONFIG.disclaimer}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {EMERGENCY_NUMBERS_CONFIG.contacts.map((c) => (
              <div key={c.id} className="bg-white border border-red-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#361005]">{c.label}</div>
                  <div className="text-2xl font-mono font-extrabold text-red-800 mt-1 tabular-nums flex items-center gap-2">
                    <PhoneCall className="w-4 h-4" aria-hidden="true" />
                    <span>{c.number}</span>
                  </div>
                  <p className="text-xs font-medium text-[#4A2515] mt-1.5">{c.scope}</p>
                  <p className="text-[11px] text-[#9A3412] font-bold mt-1">{c.verifyNote}</p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-red-100">
                  <a
                    href={`tel:${c.number.replace(/[^0-9+]/g, '')}`}
                    className="flex-1 text-center px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition-colors whitespace-nowrap"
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
                    className="p-1.5 rounded-lg border border-red-200 hover:border-red-400 text-red-800 bg-red-50"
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
        <div className="bg-[#FFFDFB] border border-[#9A3412] rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#C2410C]">{sharePreview.demoLabel}</span>
            <button
              type="button"
              onClick={() => setSharePreview(null)}
              className="text-xs font-semibold text-[#6B3B22] hover:text-[#431407]"
            >
              Close Preview
            </button>
          </div>
          <h3 className="text-lg font-bold text-[#431407]">
            Live Trip Card: {sharePreview.travelerName} in {sharePreview.destinationName}
          </h3>
          <p className="text-sm text-[#4A2515]">
            Companion: <strong>{sharePreview.guideName}</strong> ({sharePreview.guideCollege} · {sharePreview.guideBadge})
          </p>
          <p className="text-sm text-[#4A2515]">
            Public Meeting Point: <strong>{sharePreview.meetingPointName}</strong> at{' '}
            <strong>{sharePreview.meetingTime}</strong> on {sharePreview.startDate}
          </p>
          <p className="text-xs text-[#854D32]">
            Status: {sharePreview.status} · Check-in reminder:{' '}
            {sharePreview.checkinReminderEnabled ? 'Enabled (30 min post-meetup ping)' : 'Off'}
          </p>
        </div>
      )}

      {!currentUser && (
        <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-[#4A2515]">
            Sign in (or switch to Demo Traveler) to manage bookings, leave two-way reviews, or submit safety reports.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold transition-colors"
          >
            Sign In / Demo Role
          </button>
        </div>
      )}

      {/* Bookings List */}
      {loading ? (
        <div className="h-48 bg-[#FBECE0] rounded-2xl animate-pulse" />
      ) : bookings.length === 0 ? (
        <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-8 text-center text-sm text-[#6B3B22]">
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
              <div key={b.id} className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#854D32]">
                      <span>{b.destinationName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{b.startDate}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{b.preferredLanguage}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="uppercase font-semibold text-[#9A3412]">{b.status}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#431407] mt-1">
                      Companion: {b.guideName}
                    </h3>
                    <p className="text-xs text-[#6B3B22] mt-1">
                      Public Meeting Point: <strong>{b.meetingPointName}</strong> at{' '}
                      <strong>{b.meetingTime}</strong> · Group of {b.groupSize}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-bold text-[#431407] tabular-nums">
                      {money.inrFormatted}{' '}
                      <span className="text-xs font-normal text-[#854D32]">
                        ({b.paymentMethod === 'demo_upi' ? 'Demo UPI' : 'Demo Card'})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#854D32] tabular-nums">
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
                    <div className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA] flex items-center gap-2 text-[#4A2515]">
                      <Bell className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                      <span>
                        Check-in reminder active: app prompts safety confirmation 30 mins after {b.meetingTime}.
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openTrustedShare(b.trustedShareToken)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E9CEBA] hover:border-[#9A3412] text-[#431407] font-semibold"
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
                            className="px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
                          >
                            Mark Trip Completed
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(b.id, 'cancelled')}
                            className="px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {b.status === 'completed' && !alreadyReviewed && currentUser && (
                        <button
                          type="button"
                          onClick={() => setReviewTargetBooking(b)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white font-semibold"
                        >
                          <Star className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Leave Review</span>
                        </button>
                      )}

                      {currentUser && (
                        <button
                          type="button"
                          onClick={() => setReportTargetBooking(b)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E9CEBA] text-[#6B3B22] hover:text-red-700 font-semibold"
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
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={submitReview}
            className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-[#431407]">
              Review {reviewTargetBooking.guideName}
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Rating (1–5)</label>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">
                Your honest feedback
              </label>
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share how clear the language support and meeting point were..."
                className="w-full p-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTargetBooking(null)}
                className="px-4 py-2 rounded-lg border border-[#E9CEBA] text-xs font-semibold text-[#4A2515]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Modal */}
      {reportTargetBooking && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={submitReport}
            className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-red-800">
              Report Safety or Policy Concern
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Category</label>
              <select
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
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
              <label className="block text-xs font-medium text-[#4A2515] mb-1">Details</label>
              <textarea
                required
                rows={3}
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                placeholder="Describe what happened so Admin can review..."
                className="w-full p-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTargetBooking(null)}
                className="px-4 py-2 rounded-lg border border-[#E9CEBA] text-xs font-semibold text-[#4A2515]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold"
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
