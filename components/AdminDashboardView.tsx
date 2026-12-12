import type { User as FirebaseUser } from 'firebase/auth';
import { Eye, Plus, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatApproxBundle } from '../lib/currency';
import {
  createExperiencePackInFirestore,
  decideVerificationInFirestore,
  fetchAdminCollectionsFromFirestore,
  fetchPublicReviewsFromFirestore,
  updateReportInFirestore,
} from '../lib/firestoreData';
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

function mergeByKey<T>(primary: T[], secondary: T[], getKey: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) map.set(getKey(item), item);
  for (const item of primary) map.set(getKey(item), item);
  return Array.from(map.values());
}

export function AdminDashboardView({
  firebaseUser,
  isFirebaseAdmin = false,
  authReady = true,
  onCatalogOrVerificationChanged,
}: {
  firebaseUser?: FirebaseUser | null;
  isFirebaseAdmin?: boolean;
  authReady?: boolean;
  onCatalogOrVerificationChanged?: () => void;
}) {
  const [tab, setTab] = useState<'impact' | 'verifications' | 'reports' | 'catalog'>('impact');
  const [impact, setImpact] = useState<ImpactStats | null>(null);
  const [guides, setGuides] = useState<GuideProfile[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [verRequests, setVerRequests] = useState<VerificationRequest[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [packs, setPacks] = useState<ExperiencePack[]>([]);
  const [fsVerificationIds, setFsVerificationIds] = useState<Set<string>>(new Set());
  const [fsReportIds, setFsReportIds] = useState<Set<string>>(new Set());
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
    if (!authReady) return;
    setLoading(true);
    try {
      const [d, fsData, fsReviews] = await Promise.all([
        fetch('/api/admin/overview').then((r) => r.json()),
        firebaseUser && isFirebaseAdmin
          ? fetchAdminCollectionsFromFirestore().catch(() => null)
          : Promise.resolve(null),
        firebaseUser && isFirebaseAdmin
          ? fetchPublicReviewsFromFirestore().catch(() => [] as Review[])
          : Promise.resolve([] as Review[]),
      ]);

      const destList: Destination[] = d.destinations || [];
      const mergedGuides: GuideProfile[] = fsData
        ? mergeByKey(fsData.guides, (d.guides || []) as GuideProfile[], (g) => g.userId)
        : ((d.guides || []) as GuideProfile[]);
      const mergedBookings: Booking[] = fsData
        ? mergeByKey(fsData.bookings, (d.bookings || []) as Booking[], (b) => b.id)
        : ((d.bookings || []) as Booking[]);
      const mergedReviews: Review[] = fsData
        ? mergeByKey(fsReviews, (d.reviews || []) as Review[], (r) => r.id)
        : ((d.reviews || []) as Review[]);
      const mergedReports: SafetyReport[] = fsData
        ? mergeByKey(fsData.reports, (d.reports || []) as SafetyReport[], (r) => r.id)
        : ((d.reports || []) as SafetyReport[]);
      const mergedVerifications: VerificationRequest[] = fsData
        ? mergeByKey(
            fsData.verificationRequests,
            (d.verificationRequests || []) as VerificationRequest[],
            (v) => v.id,
          )
        : ((d.verificationRequests || []) as VerificationRequest[]);
      const mergedPacks: ExperiencePack[] = fsData
        ? mergeByKey(
            fsData.experiencePacks,
            (d.experiencePacks || []) as ExperiencePack[],
            (p) => p.id,
          )
        : ((d.experiencePacks || []) as ExperiencePack[]);

      setFsVerificationIds(new Set(fsData?.verificationRequests.map((v) => v.id) || []));
      setFsReportIds(new Set(fsData?.reports.map((r) => r.id) || []));

      if (fsData) {
        const uniqueLangs = new Set<string>();
        mergedGuides.forEach((g) => g.languages.forEach((l) => uniqueLangs.add(l.languageName)));
        const fsCompletedEarnings = fsData.bookings
          .filter((b) => b.status === 'completed')
          .reduce((s, b) => s + b.guideFeeInr, 0);
        const fsCompletedCount = fsData.bookings.filter((b) => b.status === 'completed').length;
        const rated = mergedGuides.filter((g) => g.avgRating > 0);
        const avgRating =
          rated.length > 0
            ? Number((rated.reduce((s, g) => s + g.avgRating, 0) / rated.length).toFixed(2))
            : d.impact.averageRating;
        setImpact({
          studentsEarningCount:
            (d.impact?.studentsEarningCount || 0) +
            new Set(fsData.bookings.filter((b) => b.status === 'completed').map((b) => b.guideId)).size,
          totalStudentEarningsInr: (d.impact?.totalStudentEarningsInr || 0) + fsCompletedEarnings,
          languagesOfferedCount: uniqueLangs.size,
          languagesOffered: Array.from(uniqueLangs),
          tripsCompleted: (d.impact?.tripsCompleted || 0) + fsCompletedCount,
          averageRating: avgRating,
          destinationDemand: destList.map((dest) => ({
            destinationId: dest.id,
            name: dest.name,
            bookingsCount: mergedBookings.filter((b) => b.destinationId === dest.id).length,
            guidesCount: mergedGuides.filter((g) => g.destinationId === dest.id).length,
          })),
        });
      } else {
        setImpact(d.impact);
      }

      setGuides(mergedGuides);
      setBookings(mergedBookings);
      setReviews(mergedReviews);
      setReports(mergedReports);
      setVerRequests(mergedVerifications);
      setDestinations(destList);
      setPacks(mergedPacks);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, [authReady, firebaseUser?.uid, isFirebaseAdmin]);

  async function inspectPrivateMedia(vr: VerificationRequest) {
    setInspectReq(vr);
    setSignedUrls(null);
    const qs = `?studentIdStoragePath=${encodeURIComponent(vr.studentIdStoragePath)}&selfieStoragePath=${encodeURIComponent(vr.selfieStoragePath)}`;
    const res = await fetch(`/api/admin/verifications/${encodeURIComponent(vr.id)}/signed-media${qs}`, {
      headers: {
        'x-sushachaar-role': 'admin',
        'x-sushachaar-user-id': firebaseUser?.uid || 'user-admin-demo',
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
    if ((action === 'rejected' || action === 'resubmit_requested') && !rejectionReason.trim()) {
      setNotice('Please include a clear reason for rejection or resubmission.');
      return;
    }

    if (firebaseUser && isFirebaseAdmin && fsVerificationIds.has(id)) {
      const vr = verRequests.find((v) => v.id === id);
      if (vr) {
        const ok = await decideVerificationInFirestore(
          firebaseUser.uid,
          vr,
          action,
          action === 'approved' ? null : rejectionReason.trim(),
        );
        if (ok) {
          setNotice(`Verification updated to ${action} in Cloud Database.`);
          setInspectReq(null);
          setSignedUrls(null);
          setRejectionReason('');
          await loadOverview();
          onCatalogOrVerificationChanged?.();
          return;
        }
      }
    }

    const res = await fetch(`/api/admin/verifications/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        rejectionReason: action === 'approved' ? null : rejectionReason,
        adminReviewerId: firebaseUser?.uid || 'user-admin-demo',
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setNotice(`Verification updated to ${action}. Guide verification level recalculated.`);
      setInspectReq(null);
      setSignedUrls(null);
      setRejectionReason('');
      await loadOverview();
      onCatalogOrVerificationChanged?.();
    } else {
      setNotice(d.error || 'Action failed.');
    }
  }

  async function handleUpdateReport(id: string, status: 'investigating' | 'resolved') {
    if (firebaseUser && isFirebaseAdmin && fsReportIds.has(id)) {
      const ok = await updateReportInFirestore(id, status, `Reviewed by Admin (${status})`);
      if (ok) {
        setNotice(`Report marked ${status} in Cloud Database.`);
        await loadOverview();
        return;
      }
    }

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

    if (firebaseUser && isFirebaseAdmin) {
      const dest = destinations.find((d) => d.id === packDestId);
      const newPack: ExperiencePack = {
        id: `pack-${crypto.randomUUID().slice(0, 8)}`,
        destinationId: packDestId,
        title: packTitle.trim(),
        description: packDesc.trim(),
        durationHours: packHours,
        basePriceInr: packPrice,
        platformFeeInr: packFee,
        meetingPointName: packMeet.trim(),
        meetingLat: dest?.lat ?? 17.3616,
        meetingLng: dest?.lng ?? 78.4747,
        isLayoverFriendly: false,
        isSample: false,
      };
      await createExperiencePackInFirestore(firebaseUser.uid, newPack);
      setNotice('New Experience Pack published to Cloud Catalog.');
      setPackTitle('');
      setPackDesc('');
      setPackMeet('');
      await loadOverview();
      onCatalogOrVerificationChanged?.();
      return;
    }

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
      onCatalogOrVerificationChanged?.();
    }
  }

  if (loading || !impact) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 bg-[#0C0C11] border border-[#24242F] rounded-2xl animate-pulse" />
      </div>
    );
  }

  const earningsMoney = formatApproxBundle(impact.totalStudentEarningsInr);
  const pendingCount = verRequests.filter((v) => v.status === 'pending').length;
  const openReportsCount = reports.filter((r) => r.status !== 'resolved').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 sushachaar-reveal">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#FAFAFA]">
            Admin Console & Impact Dashboard
          </h1>
          <p className="text-sm text-[#A1A1B0] mt-1">
            Private student KYC review (signed URLs only), safety report triage, catalog management, and social impact metrics.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-[#14141C] border border-[#24242F] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('impact')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              tab === 'impact' ? 'bg-[#1F1F2A] text-[#FB923C]' : 'text-[#A1A1B0] hover:text-[#FAFAFA]'
            }`}
          >
            Impact & Students
          </button>
          <button
            type="button"
            onClick={() => setTab('verifications')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              tab === 'verifications' ? 'bg-[#1F1F2A] text-[#FB923C]' : 'text-[#A1A1B0] hover:text-[#FAFAFA]'
            }`}
          >
            Verification Queue ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              tab === 'reports' ? 'bg-[#1F1F2A] text-[#FB923C]' : 'text-[#A1A1B0] hover:text-[#FAFAFA]'
            }`}
          >
            Reports ({openReportsCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              tab === 'catalog' ? 'bg-[#1F1F2A] text-[#FB923C]' : 'text-[#A1A1B0] hover:text-[#FAFAFA]'
            }`}
          >
            Catalog & Bookings
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#14141C] border border-[#2C2C38] text-sm text-[#FAFAFA]">
          {notice}
        </div>
      )}

      {tab === 'impact' && (
        <div className="space-y-8">
          {/* Impact Panel */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Students Earning</div>
              <div className="text-2xl font-bold text-[#FAFAFA] mt-1 tabular-nums">
                {impact.studentsEarningCount}
              </div>
              <div className="text-xs text-emerald-400 font-mono mt-1 tabular-nums">
                {earningsMoney.inrFormatted} earned
              </div>
            </div>
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Languages Offered</div>
              <div className="text-2xl font-bold text-[#FAFAFA] mt-1 tabular-nums">
                {impact.languagesOfferedCount}
              </div>
              <div className="text-[11px] text-[#A1A1B0] mt-1 truncate">
                {impact.languagesOffered.join(', ')}
              </div>
            </div>
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Trips Completed</div>
              <div className="text-2xl font-bold text-[#FAFAFA] mt-1 tabular-nums">
                {impact.tripsCompleted}
              </div>
            </div>
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Average Rating</div>
              <div className="text-2xl font-bold text-[#FAFAFA] mt-1 tabular-nums">
                {impact.averageRating} / 5
              </div>
            </div>
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Active Sample Guides</div>
              <div className="text-2xl font-bold text-[#FAFAFA] mt-1 tabular-nums">
                {guides.length}
              </div>
            </div>
          </div>

          {/* Destination Demand */}
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#FAFAFA]">Destination Demand & Guide Supply</h2>
            <div className="space-y-3">
              {impact.destinationDemand.map((d) => (
                <div key={d.destinationId} className="grid grid-cols-12 items-center gap-4 text-xs">
                  <div className="col-span-3 font-semibold text-[#FAFAFA]">{d.name}</div>
                  <div className="col-span-6 h-2.5 bg-[#161620] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#EA580C] to-[#FB923C]"
                      style={{ width: `${Math.min(100, Math.max(12, d.guidesCount * 20))}%` }}
                    />
                  </div>
                  <div className="col-span-3 text-right font-mono text-[#A1A1B0] tabular-nums">
                    {d.guidesCount} guides · {d.bookingsCount} trips
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Student List Table */}
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#24242F]">
              <h2 className="text-lg font-bold text-[#FAFAFA]">Registered Student Guides</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#121218] border-b border-[#24242F] text-[#A1A1B0]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Student</th>
                    <th className="py-3 px-4 font-semibold">College</th>
                    <th className="py-3 px-4 font-semibold">Home City</th>
                    <th className="py-3 px-4 font-semibold">Verification</th>
                    <th className="py-3 px-4 font-semibold text-right">Trips</th>
                    <th className="py-3 px-4 font-semibold text-right">Rate (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#24242F]">
                  {guides.map((g) => (
                    <tr key={g.userId} className="hover:bg-[#14141C] transition-colors">
                      <td className="py-2.5 px-4 font-semibold text-[#FAFAFA]">{g.fullName}</td>
                      <td className="py-2.5 px-4 text-[#D4D4DC]">{g.collegeName}</td>
                      <td className="py-2.5 px-4 text-[#D4D4DC]">{g.homeCity}</td>
                      <td className="py-2.5 px-4">
                        <VerificationStatusText level={g.verificationLevel} badge={g.verificationBadge} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#D4D4DC] tabular-nums">{g.completedTripsCount}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#FB923C] tabular-nums">₹{g.pricePerDayInr}</td>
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
            <h2 className="text-lg font-bold text-[#FAFAFA]">
              Private Student Verification Queue
            </h2>
            {verRequests.map((vr) => (
              <div
                key={vr.id}
                className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-[#A1A1B0] uppercase font-semibold">{vr.status}</div>
                  <div className="text-sm font-bold text-[#FAFAFA]">{vr.guideName}</div>
                  <div className="text-xs text-[#D4D4DC]">{vr.collegeName}</div>
                  <div className="text-[11px] text-[#FB923C] mt-1">{vr.simulatedMatchLabel}</div>
                </div>
                <button
                  type="button"
                  onClick={() => inspectPrivateMedia(vr)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold shrink-0 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Inspect Private Docs</span>
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-6">
            {!inspectReq ? (
              <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-8 text-center text-sm text-[#A1A1B0]">
                Select a verification submission to generate time-limited signed URLs and review private student ID & selfie images.
              </div>
            ) : (
              <div className="bg-[#0C0C11] border border-[#EA580C] rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#FAFAFA]">
                  <ShieldCheck className="w-5 h-5 text-[#FB923C]" aria-hidden="true" />
                  <h3 className="text-lg font-bold">
                    Private Review: {inspectReq.guideName}
                  </h3>
                </div>
                <p className="text-xs text-[#D4D4DC]">{inspectReq.simulatedMatchLabel}</p>

                {signedUrls ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="border border-[#24242F] rounded-xl p-2 bg-[#14141C]">
                      <div className="text-[11px] font-semibold text-[#D4D4DC] mb-1">
                        Student ID (Signed URL)
                      </div>
                      <img
                        src={signedUrls.studentIdSignedUrl}
                        alt="Student ID private document"
                        className="w-full rounded-lg border border-[#2C2C38]"
                      />
                    </div>
                    <div className="border border-[#24242F] rounded-xl p-2 bg-[#14141C]">
                      <div className="text-[11px] font-semibold text-[#D4D4DC] mb-1">
                        Live Selfie (Signed URL)
                      </div>
                      <img
                        src={signedUrls.selfieSignedUrl}
                        alt="Live selfie private document"
                        className="w-full rounded-lg border border-[#2C2C38]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="h-32 bg-[#14141C] border border-[#24242F] rounded-xl animate-pulse" />
                )}

                <div>
                  <label className="block text-xs font-medium text-[#D4D4DC] mb-1">
                    Reason (required if rejecting or requesting resubmission)
                  </label>
                  <input
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g., College ID expiry date blurry — please retake"
                    className="w-full h-10 px-3 text-xs bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleVerificationDecision(inspectReq.id, 'approved')}
                    className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold transition-colors"
                  >
                    Approve Level 2 Verified
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerificationDecision(inspectReq.id, 'resubmit_requested')}
                    className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors"
                  >
                    Request Resubmission
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerificationDecision(inspectReq.id, 'rejected')}
                    className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-semibold transition-colors"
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
          <h2 className="text-lg font-bold text-[#FAFAFA]">
            Safety Reports & Complaints ({reports.length})
          </h2>
          {reports.map((rep) => (
            <div
              key={rep.id}
              className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="text-xs text-[#A1A1B0] uppercase font-semibold">
                  {rep.status} · {rep.category}
                </div>
                <div className="text-sm font-bold text-[#FAFAFA] mt-0.5">
                  {rep.reporterName} reported {rep.reportedUserName}
                </div>
                <p className="text-xs text-[#D4D4DC] mt-1">{rep.description}</p>
              </div>
              <div className="flex gap-2">
                {rep.status !== 'investigating' && rep.status !== 'resolved' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateReport(rep.id, 'investigating')}
                    className="px-3 py-1.5 rounded-lg bg-[#181822] border border-[#2C2C38] hover:border-[#FB923C] text-xs font-semibold text-[#FAFAFA] transition-colors"
                  >
                    Investigate
                  </button>
                )}
                {rep.status !== 'resolved' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateReport(rep.id, 'resolved')}
                    className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors"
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
            className="lg:col-span-5 bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-3"
          >
            <h2 className="text-lg font-bold text-[#FAFAFA] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#FB923C]" />
              <span>Add Experience Pack</span>
            </h2>
            <select
              value={packDestId}
              onChange={(e) => setPackDestId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg focus:outline-none focus:border-[#EA580C]"
            >
              {destinations.some((d) => d.cityTier === 'minor') ? (
                <>
                  <optgroup label="Major Cities">
                    {destinations
                      .filter((d) => d.cityTier !== 'minor')
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Minor Cities &amp; Towns">
                    {destinations
                      .filter((d) => d.cityTier === 'minor')
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </optgroup>
                </>
              ) : (
                destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))
              )}
            </select>
            <input
              type="text"
              required
              placeholder="Pack title"
              value={packTitle}
              onChange={(e) => setPackTitle(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg focus:outline-none focus:border-[#EA580C]"
            />
            <textarea
              required
              rows={2}
              placeholder="Description"
              value={packDesc}
              onChange={(e) => setPackDesc(e.target.value)}
              className="w-full p-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg focus:outline-none focus:border-[#EA580C]"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={packHours}
                onChange={(e) => setPackHours(Number(e.target.value) || 4)}
                placeholder="Hours"
                className="h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg tabular-nums focus:outline-none focus:border-[#EA580C]"
              />
              <input
                type="number"
                value={packPrice}
                onChange={(e) => setPackPrice(Number(e.target.value) || 1000)}
                placeholder="Base INR"
                className="h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg tabular-nums focus:outline-none focus:border-[#EA580C]"
              />
              <input
                type="number"
                value={packFee}
                onChange={(e) => setPackFee(Number(e.target.value) || 120)}
                placeholder="Fee INR"
                className="h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg tabular-nums focus:outline-none focus:border-[#EA580C]"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Public meeting landmark"
              value={packMeet}
              onChange={(e) => setPackMeet(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg focus:outline-none focus:border-[#EA580C]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors"
            >
              Publish Experience Pack
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-[#FAFAFA]">
                Recent Bookings ({bookings.length}) · Reviews ({reviews.length})
              </h2>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {bookings.map((b) => (
                  <div key={b.id} className="p-3 rounded-lg bg-[#14141C] border border-[#24242F] text-xs flex justify-between gap-3">
                    <span className="text-[#D4D4DC]">
                      <strong className="text-[#FAFAFA]">{b.travelerName}</strong> → {b.guideName} ({b.destinationName})
                    </span>
                    <span className="font-mono font-semibold uppercase text-[#FB923C] shrink-0">{b.status} · ₹{b.totalInr}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-2">
              <h3 className="text-base font-bold text-[#FAFAFA]">Active Experience Packs ({packs.length})</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {packs.map((p) => (
                  <div key={p.id} className="p-3 rounded-lg bg-[#14141C] border border-[#24242F]">
                    <div className="font-semibold text-[#FAFAFA]">{p.title}</div>
                    <div className="text-[#A1A1B0] font-mono">₹{p.basePriceInr + p.platformFeeInr}</div>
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
