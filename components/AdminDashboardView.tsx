import { Eye, Plus, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatApproxBundle } from '../lib/currency';
import type {
  Booking,
  Destination,
  ExperiencePack,
  GuideProfile,
  Review,
  SafetyReport,
  VerificationRequest,
} from '../types/sushachaar';
import { VerificationStatusText } from './GuideAvatar';

interface ImpactStats {
  studentsEarningCount: number;
  totalStudentEarningsInr: number;
  languagesOfferedCount: number;
  languagesOffered: string[];
  tripsCompleted: number;
  averageRating: number;
  destinationDemand: Array<{
    destinationId: string;
    name: string;
    bookingsCount: number;
    guidesCount: number;
  }>;
}

export function AdminDashboardView() {
  const [tab, setTab] = useState<'impact' | 'verifications' | 'reports' | 'catalog'>('impact');
  const [impact, setImpact] = useState<ImpactStats | null>(null);
  const [guides, setGuides] = useState<GuideProfile[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [verRequests, setVerRequests] = useState<VerificationRequest[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [packs, setPacks] = useState<ExperiencePack[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // Signed media viewer
  const [inspectReq, setInspectReq] = useState<VerificationRequest | null>(null);
  const [signedUrls, setSignedUrls] = useState<{
    studentIdSignedUrl: string;
    selfieSignedUrl: string;
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // New Experience Pack form
  const [packDestId, setPackDestId] = useState('dest-hyd');
  const [packTitle, setPackTitle] = useState('');
  const [packDesc, setPackDesc] = useState('');
  const [packHours, setPackHours] = useState(4);
  const [packPrice, setPackPrice] = useState(1100);
  const [packFee, setPackFee] = useState(140);
  const [packMeet, setPackMeet] = useState('');

  async function loadOverview() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview');
      const d = await res.json();
      setImpact(d.impact);
      setGuides(d.guides || []);
      setBookings(d.bookings || []);
      setReviews(d.reviews || []);
      setReports(d.reports || []);
      setVerRequests(d.verificationRequests || []);
      setDestinations(d.destinations || []);
      setPacks(d.experiencePacks || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function inspectPrivateMedia(vr: VerificationRequest) {
    setInspectReq(vr);
    setSignedUrls(null);
    const res = await fetch(`/api/admin/verifications/${vr.id}/signed-media`, {
      headers: {
        'x-sushachaar-role': 'admin',
        'x-sushachaar-user-id': 'user-admin-demo',
      },
    });
    if (res.ok) {
      const d = await res.json();
      setSignedUrls(d);
    }
  }

  async function handleVerificationDecision(
    id: string,
    action: 'approved' | 'rejected' | 'resubmit_requested',
  ) {
    setNotice(null);
    const res = await fetch(`/api/admin/verifications/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        rejectionReason: action === 'approved' ? null : rejectionReason,
        adminReviewerId: 'user-admin-demo',
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setNotice(`Verification updated to ${action}. Guide verification level recalculated.`);
      setInspectReq(null);
      setSignedUrls(null);
      setRejectionReason('');
      await loadOverview();
    } else {
      setNotice(d.error || 'Action failed.');
    }
  }

  async function handleUpdateReport(id: string, status: 'investigating' | 'resolved') {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, adminNotes: `Reviewed by Admin (${status})` }),
    });
    if (res.ok) {
      setNotice(`Report marked ${status}.`);
      await loadOverview();
    }
  }

  async function handleCreatePack(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/catalog/pack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        destinationId: packDestId,
        title: packTitle,
        description: packDesc,
        durationHours: packHours,
        basePriceInr: packPrice,
        platformFeeInr: packFee,
        meetingPointName: packMeet,
        isLayoverFriendly: false,
      }),
    });
    if (res.ok) {
      setNotice('New Experience Pack published to catalog.');
      setPackTitle('');
      setPackDesc('');
      setPackMeet('');
      await loadOverview();
    }
  }

  if (loading || !impact) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 bg-[#FBECE0] rounded-2xl animate-pulse" />
      </div>
    );
  }

  const earningsMoney = formatApproxBundle(impact.totalStudentEarningsInr);
  const pendingCount = verRequests.filter((v) => v.status === 'pending').length;
  const openReportsCount = reports.filter((r) => r.status !== 'resolved').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#431407]">
            Admin Console & Impact Dashboard
          </h1>
          <p className="text-sm text-[#6B3B22] mt-1">
            Private student KYC review (signed URLs only), safety report triage, catalog management, and social impact metrics.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-[#FBECE0] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('impact')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              tab === 'impact' ? 'bg-white text-[#9A3412]' : 'text-[#6B3B22]'
            }`}
          >
            Impact & Students
          </button>
          <button
            type="button"
            onClick={() => setTab('verifications')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              tab === 'verifications' ? 'bg-white text-[#9A3412]' : 'text-[#6B3B22]'
            }`}
          >
            Verification Queue ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              tab === 'reports' ? 'bg-white text-[#9A3412]' : 'text-[#6B3B22]'
            }`}
          >
            Reports ({openReportsCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              tab === 'catalog' ? 'bg-white text-[#9A3412]' : 'text-[#6B3B22]'
            }`}
          >
            Catalog & Bookings
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#FBECE0] border border-[#E9CEBA] text-sm text-[#431407]">
          {notice}
        </div>
      )}

      {tab === 'impact' && (
        <div className="space-y-8">
          {/* Impact Panel */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Students Earning</div>
              <div className="text-2xl font-bold text-[#431407] mt-1 tabular-nums">
                {impact.studentsEarningCount}
              </div>
              <div className="text-xs text-emerald-800 font-mono mt-1 tabular-nums">
                {earningsMoney.inrFormatted} earned
              </div>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Languages Offered</div>
              <div className="text-2xl font-bold text-[#431407] mt-1 tabular-nums">
                {impact.languagesOfferedCount}
              </div>
              <div className="text-[11px] text-[#854D32] mt-1 truncate">
                {impact.languagesOffered.join(', ')}
              </div>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Trips Completed</div>
              <div className="text-2xl font-bold text-[#431407] mt-1 tabular-nums">
                {impact.tripsCompleted}
              </div>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Average Rating</div>
              <div className="text-2xl font-bold text-[#431407] mt-1 tabular-nums">
                {impact.averageRating} / 5
              </div>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5">
              <div className="text-xs text-[#854D32]">Active Sample Guides</div>
              <div className="text-2xl font-bold text-[#431407] mt-1 tabular-nums">
                {guides.length}
              </div>
            </div>
          </div>

          {/* Destination Demand */}
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#431407]">Destination Demand & Guide Supply</h2>
            <div className="space-y-3">
              {impact.destinationDemand.map((d) => (
                <div key={d.destinationId} className="grid grid-cols-12 items-center gap-4 text-xs">
                  <div className="col-span-3 font-semibold text-[#431407]">{d.name}</div>
                  <div className="col-span-6 h-2.5 bg-[#FBECE0] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#EA580C] to-[#9A3412]"
                      style={{ width: `${Math.min(100, Math.max(12, d.guidesCount * 20))}%` }}
                    />
                  </div>
                  <div className="col-span-3 text-right font-mono text-[#6B3B22] tabular-nums">
                    {d.guidesCount} guides · {d.bookingsCount} trips
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Student List Table */}
          <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E9CEBA]">
              <h2 className="text-lg font-bold text-[#431407]">Registered Student Guides</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FFF7F0] border-b border-[#E9CEBA] text-[#6B3B22]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Student</th>
                    <th className="py-3 px-4 font-semibold">College</th>
                    <th className="py-3 px-4 font-semibold">Home City</th>
                    <th className="py-3 px-4 font-semibold">Verification</th>
                    <th className="py-3 px-4 font-semibold text-right">Trips</th>
                    <th className="py-3 px-4 font-semibold text-right">Rate (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9CEBA]">
                  {guides.map((g) => (
                    <tr key={g.userId} className="hover:bg-[#FFF7F0]">
                      <td className="py-2.5 px-4 font-semibold text-[#431407]">{g.fullName}</td>
                      <td className="py-2.5 px-4 text-[#6B3B22]">{g.collegeName}</td>
                      <td className="py-2.5 px-4 text-[#6B3B22]">{g.homeCity}</td>
                      <td className="py-2.5 px-4">
                        <VerificationStatusText level={g.verificationLevel} badge={g.verificationBadge} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{g.completedTripsCount}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">₹{g.pricePerDayInr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'verifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-3">
            <h2 className="text-lg font-bold text-[#431407]">
              Private Student Verification Queue
            </h2>
            {verRequests.map((vr) => (
              <div
                key={vr.id}
                className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-[#854D32] uppercase font-semibold">{vr.status}</div>
                  <div className="text-sm font-bold text-[#431407]">{vr.guideName}</div>
                  <div className="text-xs text-[#6B3B22]">{vr.collegeName}</div>
                  <div className="text-[11px] text-[#9A3412] mt-1">{vr.simulatedMatchLabel}</div>
                </div>
                <button
                  type="button"
                  onClick={() => inspectPrivateMedia(vr)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Inspect Private Docs</span>
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-6">
            {!inspectReq ? (
              <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-8 text-center text-sm text-[#854D32]">
                Select a verification submission to generate time-limited signed URLs and review private student ID & selfie images.
              </div>
            ) : (
              <div className="bg-[#FFFDFB] border border-[#9A3412] rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#431407]">
                  <ShieldCheck className="w-5 h-5 text-[#EA580C]" aria-hidden="true" />
                  <h3 className="text-lg font-bold">
                    Private Review: {inspectReq.guideName}
                  </h3>
                </div>
                <p className="text-xs text-[#6B3B22]">{inspectReq.simulatedMatchLabel}</p>

                {signedUrls ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="border border-[#E9CEBA] rounded-xl p-2 bg-[#FFF7F0]">
                      <div className="text-[11px] font-semibold text-[#6B3B22] mb-1">
                        Student ID (Signed URL)
                      </div>
                      <img
                        src={signedUrls.studentIdSignedUrl}
                        alt="Student ID private document"
                        className="w-full rounded-lg border border-[#E9CEBA]"
                      />
                    </div>
                    <div className="border border-[#E9CEBA] rounded-xl p-2 bg-[#FFF7F0]">
                      <div className="text-[11px] font-semibold text-[#6B3B22] mb-1">
                        Live Selfie (Signed URL)
                      </div>
                      <img
                        src={signedUrls.selfieSignedUrl}
                        alt="Live selfie private document"
                        className="w-full rounded-lg border border-[#E9CEBA]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="h-32 bg-[#FBECE0] rounded-xl animate-pulse" />
                )}

                <div>
                  <label className="block text-xs font-medium text-[#4A2515] mb-1">
                    Reason (required if rejecting or requesting resubmission)
                  </label>
                  <input
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g., College ID expiry date blurry — please retake"
                    className="w-full h-10 px-3 text-xs bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleVerificationDecision(inspectReq.id, 'approved')}
                    className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    Approve Level 2 Verified
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerificationDecision(inspectReq.id, 'resubmit_requested')}
                    className="px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold"
                  >
                    Request Resubmission
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerificationDecision(inspectReq.id, 'rejected')}
                    className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold"
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-[#431407]">
            Safety Reports & Complaints ({reports.length})
          </h2>
          {reports.map((rep) => (
            <div
              key={rep.id}
              className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="text-xs text-[#854D32] uppercase font-semibold">
                  {rep.status} · {rep.category}
                </div>
                <div className="text-sm font-bold text-[#431407] mt-0.5">
                  {rep.reporterName} reported {rep.reportedUserName}
                </div>
                <p className="text-xs text-[#6B3B22] mt-1">{rep.description}</p>
              </div>
              <div className="flex gap-2">
                {rep.status !== 'investigating' && rep.status !== 'resolved' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateReport(rep.id, 'investigating')}
                    className="px-3 py-1.5 rounded-lg border border-[#E9CEBA] text-xs font-semibold text-[#4A2515]"
                  >
                    Investigate
                  </button>
                )}
                {rep.status !== 'resolved' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateReport(rep.id, 'resolved')}
                    className="px-3 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreatePack}
            className="lg:col-span-5 bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-3"
          >
            <h2 className="text-lg font-bold text-[#431407] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#EA580C]" />
              <span>Add Experience Pack</span>
            </h2>
            <select
              value={packDestId}
              onChange={(e) => setPackDestId(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#E9CEBA] rounded-lg bg-[#FFF7F0]"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Pack title"
              value={packTitle}
              onChange={(e) => setPackTitle(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
            />
            <textarea
              required
              rows={2}
              placeholder="Description"
              value={packDesc}
              onChange={(e) => setPackDesc(e.target.value)}
              className="w-full p-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={packHours}
                onChange={(e) => setPackHours(Number(e.target.value) || 4)}
                placeholder="Hours"
                className="h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums"
              />
              <input
                type="number"
                value={packPrice}
                onChange={(e) => setPackPrice(Number(e.target.value) || 1000)}
                placeholder="Base INR"
                className="h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums"
              />
              <input
                type="number"
                value={packFee}
                onChange={(e) => setPackFee(Number(e.target.value) || 120)}
                placeholder="Fee INR"
                className="h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg tabular-nums"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Public meeting landmark"
              value={packMeet}
              onChange={(e) => setPackMeet(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#FFF7F0] border border-[#E9CEBA] rounded-lg"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold"
            >
              Publish Experience Pack
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-[#431407]">
                Recent Bookings ({bookings.length}) · Reviews ({reviews.length})
              </h2>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {bookings.map((b) => (
                  <div key={b.id} className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA] text-xs flex justify-between">
                    <span>
                      <strong>{b.travelerName}</strong> → {b.guideName} ({b.destinationName})
                    </span>
                    <span className="font-mono font-semibold uppercase text-[#9A3412]">{b.status} · ₹{b.totalInr}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-[#FFFDFB] border border-[#E9CEBA] rounded-2xl p-6 space-y-2">
              <h3 className="text-base font-bold text-[#431407]">Active Experience Packs ({packs.length})</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {packs.map((p) => (
                  <div key={p.id} className="p-3 rounded-lg bg-[#FFF7F0] border border-[#E9CEBA]">
                    <div className="font-semibold text-[#431407]">{p.title}</div>
                    <div className="text-[#854D32] font-mono">₹{p.basePriceInr + p.platformFeeInr}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
