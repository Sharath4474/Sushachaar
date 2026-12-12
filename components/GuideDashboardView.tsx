import type { User as FirebaseUser } from 'firebase/auth';
import { Camera, CheckCircle2, Cloud, FileCheck2, Film, Sparkles, Upload, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CODE_OF_CONDUCT_CLAUSES,
  ORIENTATION_MODULES,
  ORIENTATION_QUIZ_QUESTIONS,
  SUPPORTED_LANGUAGES,
} from '../lib/config';
import { formatApproxBundle } from '../lib/currency';
import {
  createReviewInFirestore,
  createVerificationRequestInFirestore,
  fetchBookingsFromFirestore,
  fetchFirestoreGuideById,
  fetchGuideOwnedExtrasFromFirestore,
  fetchPublicReviewsFromFirestore,
  findOwnerGuideProfileInFirestore,
  saveGuideOnboardingToFirestore,
  saveGuideOrientationToFirestore,
  updateBookingStatusInFirestore,
  updateGuideProfileFieldsInFirestore,
} from '../lib/firestoreData';
import type {
  Booking,
  Destination,
  EarningRecord,
  GuideAvailability,
  GuideIntro,
  GuideProfile,
  LanguageProficiency,
  OrientationProgress,
  Review,
  UserRecord,
  VerificationRequest,
} from '../types/sushachaar';
import { GuideAvatar, VerificationStatusText } from './GuideAvatar';

function ensureAvailabilityWindow(
  guideId: string,
  existing: GuideAvailability[],
): GuideAvailability[] {
  if (existing && existing.length >= 7) return existing;
  const slots: GuideAvailability[] = [];
  const base = new Date();
  for (let i = 0; i < 14; i++) {
    const dt = new Date(base.getTime() + i * 86400000);
    const dateStr = dt.toISOString().slice(0, 10);
    const prev = existing?.find((s) => s.availableDate === dateStr);
    slots.push(
      prev || {
        id: `avail-${guideId}-${dateStr}`,
        guideId,
        availableDate: dateStr,
        isAvailable: true,
        note: '',
      },
    );
  }
  return slots;
}

export function GuideDashboardView({
  destinations,
  allGuides = [],
  currentUser,
  firebaseUser,
  authReady = true,
  onGuideUpdated,
}: {
  destinations: Destination[];
  allGuides?: GuideProfile[];
  currentUser: UserRecord | null;
  firebaseUser?: FirebaseUser | null;
  authReady?: boolean;
  onGuideUpdated?: () => void;
}) {
  const defaultGuideId =
    currentUser?.role === 'guide' ? currentUser.id : 'guide-hyd-1';

  const [guideDirectory, setGuideDirectory] = useState<GuideProfile[]>(allGuides);
  const [myCloudGuide, setMyCloudGuide] = useState<GuideProfile | null>(null);
  const [selectedGuideId, setSelectedGuideId] = useState<string>(defaultGuideId);
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [activeIntroLang, setActiveIntroLang] = useState<string>('English');
  const [uploadingMedia, setUploadingMedia] = useState(false);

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

  const isCloudOwnedGuide = Boolean(
    firebaseUser && guide && guide.ownerUid === firebaseUser.uid,
  );

  function syncGuideFormFields(loadedGuide: GuideProfile) {
    setFullName(loadedGuide.fullName);
    if (loadedGuide.collegeEmail) setCollegeEmail(loadedGuide.collegeEmail);
    setCollegeName(loadedGuide.collegeName);
    setDestId(loadedGuide.destinationId);
    setHomeCity(loadedGuide.homeCity);
    setPricePerDay(loadedGuide.pricePerDayInr);
    setWomenOnly(loadedGuide.womenOnlyOption);
    setSeniorFriendly(loadedGuide.seniorFriendly);
    setWheelchairSupport(loadedGuide.wheelchairSupport);
    setVegFoodKnowledge(loadedGuide.vegFoodKnowledge);
    setPilgrimageExp(loadedGuide.pilgrimageExperience);
    if (loadedGuide.languages[0]) {
      setPrimaryLang(loadedGuide.languages[0].languageName);
      setPrimaryProf(loadedGuide.languages[0].proficiency);
    }
    if (loadedGuide.languages[1]) {
      setSecondaryLang(loadedGuide.languages[1].languageName);
      setSecondaryProf(loadedGuide.languages[1].proficiency);
    }
    const firstWritten = loadedGuide.intros?.find(
      (i: GuideIntro) => i.origin === 'guide_written',
    );
    setActiveIntroLang(
      firstWritten?.languageName || loadedGuide.languages?.[0]?.languageName || 'English',
    );
  }

  async function loadGuideData(idToLoad: string) {
    setLoading(true);
    try {
      const fsGuide = await fetchFirestoreGuideById(idToLoad, firebaseUser?.uid).catch(
        () => null,
      );
      if (fsGuide) {
        const normalizedGuide: GuideProfile = {
          ...fsGuide,
          availability: ensureAvailabilityWindow(fsGuide.userId, fsGuide.availability),
        };
        setGuide(normalizedGuide);
        syncGuideFormFields(normalizedGuide);

        const isOwner = Boolean(firebaseUser && fsGuide.ownerUid === firebaseUser.uid);
        const [ownedExtras, fsBookings, fsReviews] = await Promise.all([
          isOwner && firebaseUser
            ? fetchGuideOwnedExtrasFromFirestore(firebaseUser.uid, fsGuide.userId).catch(() => ({
                orientation: null,
                verificationRequests: [],
              }))
            : Promise.resolve({ orientation: null, verificationRequests: [] }),
          isOwner && firebaseUser
            ? fetchBookingsFromFirestore(firebaseUser.uid, 'guide', false).catch(
                () => [] as Booking[],
              )
            : Promise.resolve([] as Booking[]),
          fetchPublicReviewsFromFirestore(fsGuide.userId).catch(() => [] as Review[]),
        ]);

        const computedEarnings: EarningRecord[] = fsBookings
          .filter((b) => b.status === 'completed')
          .map((b) => ({
            id: `earn-${b.id}`,
            bookingId: b.id,
            guideId: b.guideId,
            grossInr: b.totalInr,
            platformFeeInr: b.platformFeeInr,
            netGuideInr: b.guideFeeInr,
            computedAt: b.createdAt,
          }));

        setBookings(fsBookings);
        setEarnings(computedEarnings);
        setReviews(fsReviews);
        setOrientation(ownedExtras.orientation);
        setVerRequests(ownedExtras.verificationRequests);
        return;
      }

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
        syncGuideFormFields(d.guide);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      setMyCloudGuide(null);
      return;
    }
    let active = true;
    findOwnerGuideProfileInFirestore(firebaseUser.uid)
      .then((cloudProfile) => {
        if (!active || !cloudProfile) return;
        setMyCloudGuide(cloudProfile);
        setGuideDirectory((prev) => [
          cloudProfile,
          ...prev.filter((g) => g.userId !== cloudProfile.userId),
        ]);
        setSelectedGuideId((prevId) =>
          prevId === 'guide-hyd-1' || prevId === firebaseUser.uid ? cloudProfile.userId : prevId,
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser?.uid]);

  useEffect(() => {
    const mergeWithCloud = (list: GuideProfile[]) =>
      myCloudGuide
        ? [myCloudGuide, ...list.filter((g) => g.userId !== myCloudGuide.userId)]
        : list;

    if (allGuides.length > 0) {
      setGuideDirectory(mergeWithCloud(allGuides));
    } else {
      fetch('/api/guides')
        .then((r) => r.json())
        .then((d) => setGuideDirectory(mergeWithCloud(d.guides || [])))
        .catch(() => {});
    }
  }, [allGuides, myCloudGuide]);

  useEffect(() => {
    if (currentUser?.role === 'guide' && currentUser.id) {
      setSelectedGuideId(myCloudGuide?.userId || currentUser.id);
    }
  }, [currentUser?.id, currentUser?.role, myCloudGuide?.userId]);

  useEffect(() => {
    if (!authReady) return;
    loadGuideData(selectedGuideId);
  }, [selectedGuideId, authReady, firebaseUser?.uid]);

  function handleFileRead(file: File | undefined, setter: (v: string) => void) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function handleUploadStudentMedia(file: File | undefined, kind: 'photo' | 'video') {
    if (!file || !guide) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setUploadingMedia(true);
      setNotice(null);
      try {
        const res = await fetch('/api/guide/media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            kind === 'photo'
              ? { guideId: guide.userId, photoDataUrl: reader.result }
              : { guideId: guide.userId, languageName: activeIntroLang, videoDataUrl: reader.result },
          ),
        });
        const d = await res.json();
        if (res.ok) {
          if (isCloudOwnedGuide) {
            if (kind === 'photo' && d.photoUrl) {
              await updateGuideProfileFieldsInFirestore(guide.userId, { photoUrl: d.photoUrl });
            } else if (kind === 'video' && d.videoUrl) {
              const targetLang = activeIntroLang || guide.languages[0]?.languageName || 'English';
              const existingIntros = [...guide.intros];
              const matchIdx = existingIntros.findIndex(
                (i) => i.languageName === targetLang && i.origin === 'guide_written',
              );
              const fallbackIdx =
                matchIdx >= 0
                  ? matchIdx
                  : existingIntros.findIndex((i) => i.origin === 'guide_written');
              if (fallbackIdx >= 0) {
                existingIntros[fallbackIdx] = {
                  ...existingIntros[fallbackIdx],
                  videoUrl: d.videoUrl,
                };
              } else {
                existingIntros.push({
                  id: `intro-${crypto.randomUUID().slice(0, 8)}`,
                  guideId: guide.userId,
                  languageCode: targetLang.slice(0, 2).toLowerCase(),
                  languageName: targetLang,
                  introText: `Verified ${guide.homeCity} student companion fluent in ${targetLang}.`,
                  videoUrl: d.videoUrl,
                  origin: 'guide_written',
                  sourceLanguage: null,
                  createdAt: new Date().toISOString(),
                });
              }
              await updateGuideProfileFieldsInFirestore(guide.userId, { intros: existingIntros });
            }
          }

          setNotice(
            kind === 'photo'
              ? 'Student profile photo updated.'
              : `Video introduction updated for ${activeIntroLang}.`,
          );
          await loadGuideData(guide.userId);
          onGuideUpdated?.();
        } else {
          setNotice(d.error || 'Could not upload media.');
        }
      } finally {
        setUploadingMedia(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);

    if (firebaseUser) {
      try {
        const destSlug = destinations.find((d) => d.id === destId)?.slug;
        const saved = await saveGuideOnboardingToFirestore(firebaseUser.uid, {
          guideId: isCloudOwnedGuide ? guide?.userId : myCloudGuide?.userId,
          fullName,
          phone,
          collegeEmail: collegeEmail || firebaseUser.email || 'student@campus.edu.in',
          collegeName,
          destinationId: destId,
          destinationSlug: destSlug,
          homeCity,
          pricePerDayInr: pricePerDay,
          expertise: guide?.expertise?.length ? guide.expertise : ['heritage', 'culture', 'food'],
          languages: [
            { languageName: primaryLang, proficiency: primaryProf },
            { languageName: secondaryLang, proficiency: secondaryProf },
          ],
          womenOnlyOption: womenOnly,
          seniorFriendly,
          wheelchairSupport,
          vegFoodKnowledge,
          pilgrimageExperience: pilgrimageExp,
          existingGuide: myCloudGuide,
        });
        setMyCloudGuide(saved);
        setGuideDirectory((prev) => [
          saved,
          ...prev.filter((g) => g.userId !== saved.userId),
        ]);
        setSelectedGuideId(saved.userId);
        setNotice('Student profile saved to Cloud Database (Level 1 Active).');
        await loadGuideData(saved.userId);
        onGuideUpdated?.();
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Could not save guide profile.');
      }
      return;
    }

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
      onGuideUpdated?.();
    } else {
      setNotice(d.error || 'Could not save guide profile.');
    }
  }

  async function handleSubmitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!guide) return;

    if (isCloudOwnedGuide && firebaseUser) {
      let correct = 0;
      for (const q of ORIENTATION_QUIZ_QUESTIONS) {
        if (quizAnswers[q.id] === q.correctIndex) correct++;
      }
      const quizScore = Math.round((correct / ORIENTATION_QUIZ_QUESTIONS.length) * 100);
      const quizPassed = quizScore >= 75;
      const progress: OrientationProgress = {
        guideId: guide.userId,
        modulesCompleted: ORIENTATION_MODULES.map((m) => m.id),
        quizScore,
        quizPassed,
        completedAt: quizPassed ? new Date().toISOString() : null,
      };
      await saveGuideOrientationToFirestore(firebaseUser.uid, progress);
      setOrientation(progress);
      setNotice(
        progress.quizPassed
          ? `Orientation passed (${progress.quizScore}%) and saved to Cloud Database!`
          : `Scored ${progress.quizScore}%. Score 75%+ to pass.`,
      );
      return;
    }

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

    if (firebaseUser && !isCloudOwnedGuide) {
      setNotice('Please save your own Student Guide Profile under "Profile & Conduct" first before submitting ID verification.');
      return;
    }

    const res = await fetch('/api/guide/verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guideId: guide.userId,
        guideName: guide.fullName,
        collegeName: guide.collegeName,
        studentIdImage: idFileData,
        selfieImage: selfieFileData,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      if (isCloudOwnedGuide && firebaseUser && d.request) {
        await createVerificationRequestInFirestore(firebaseUser.uid, d.request);
      }
      setNotice('Private ID + live selfie uploaded and queued for Admin review.');
      await loadGuideData(guide.userId);
    } else {
      setNotice(d.error || 'Upload failed.');
    }
  }

  async function handleSaveWrittenIntro(e: React.FormEvent) {
    e.preventDefault();
    if (!guide) return;

    if (isCloudOwnedGuide) {
      const code = introLang.slice(0, 2).toLowerCase();
      const newIntro: GuideIntro = {
        id: `intro-${crypto.randomUUID().slice(0, 8)}`,
        guideId: guide.userId,
        languageCode: code,
        languageName: introLang,
        introText,
        videoUrl: videoUrl.trim() || null,
        origin: 'guide_written',
        sourceLanguage: null,
        createdAt: new Date().toISOString(),
      };
      const nextIntros = [
        ...guide.intros.filter(
          (i) => !(i.languageName === introLang && i.origin === 'guide_written'),
        ),
        newIntro,
      ];
      await updateGuideProfileFieldsInFirestore(guide.userId, { intros: nextIntros });
      setNotice(`Saved guide-written intro for ${introLang} to Cloud Database.`);
      setIntroText('');
      await loadGuideData(guide.userId);
      onGuideUpdated?.();
      return;
    }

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
        if (isCloudOwnedGuide && d.intro) {
          const newIntro = d.intro as GuideIntro;
          const nextIntros = [
            ...guide.intros.filter(
              (i) =>
                !(
                  i.languageName === newIntro.languageName &&
                  i.origin === 'ai_translated_unverified'
                ),
            ),
            newIntro,
          ];
          await updateGuideProfileFieldsInFirestore(guide.userId, { intros: nextIntros });
          onGuideUpdated?.();
        }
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
    if (isCloudOwnedGuide && firebaseUser) {
      const ok = await updateBookingStatusInFirestore(id, status);
      if (ok && guide) {
        setNotice(`Booking ${status}.`);
        await loadGuideData(guide.userId);
      }
      return;
    }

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

    if (isCloudOwnedGuide) {
      const nextSlots = ensureAvailabilityWindow(guide.userId, guide.availability).map((slot) =>
        slot.availableDate === dateStr ? { ...slot, isAvailable: !currentVal } : slot,
      );
      await updateGuideProfileFieldsInFirestore(guide.userId, { availability: nextSlots });
      setNotice(`Availability updated for ${dateStr}.`);
      await loadGuideData(guide.userId);
      onGuideUpdated?.();
      return;
    }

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

    if (isCloudOwnedGuide && firebaseUser) {
      const targetBooking = bookings.find((b) => b.id === reviewBookingId);
      if (!targetBooking) return;
      const ok = await createReviewInFirestore(firebaseUser.uid, {
        id: `rev-${crypto.randomUUID().slice(0, 8)}`,
        bookingId: targetBooking.id,
        reviewerId: firebaseUser.uid,
        reviewerName: guide.fullName,
        revieweeId: targetBooking.travelerId,
        reviewerRole: 'guide',
        rating: travelerRating,
        comment: travelerComment.trim(),
        createdAt: new Date().toISOString(),
      });
      if (ok) {
        setNotice('Traveler review posted to Cloud Database.');
        setReviewBookingId(null);
        setTravelerComment('');
        await loadGuideData(guide.userId);
      } else {
        setNotice('Booking must be marked completed before submitting a review.');
      }
      return;
    }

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
        <div className="h-64 bg-[#14141C] rounded-2xl animate-pulse" />
      </div>
    );
  }

  const totalNetEarnings = earnings.reduce((acc, e) => acc + e.netGuideInr, 0);
  const earningsMoney = formatApproxBundle(totalNetEarnings);

  const filteredDirectory =
    cityFilter === 'all'
      ? guideDirectory
      : guideDirectory.filter((g) => g.destinationId === cityFilter);

  const writtenIntros = guide.intros.filter((i) => i.origin === 'guide_written');
  const activeIntro =
    writtenIntros.find((i) => i.languageName === activeIntroLang) ||
    writtenIntros[0] ||
    guide.intros[0] ||
    null;

  const isDirectVideoUrl =
    Boolean(activeIntro?.videoUrl) &&
    (activeIntro!.videoUrl!.startsWith('/src/') ||
      activeIntro!.videoUrl!.startsWith('/api/') ||
      /\.(mp4|webm|ogg)(\?.*)?$/i.test(activeIntro!.videoUrl!));

  const destNameMap = new Map(destinations.map((d) => [d.id, d.name]));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 sushachaar-reveal">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <GuideAvatar name={guide.fullName} color={guide.avatarColor} photoUrl={guide.photoUrl} size="lg" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#FAFAFA]">
              Student Guide Hub · {guide.fullName}
            </h1>
            <div className="text-xs text-[#A1A1B0] flex flex-wrap items-center gap-2 mt-0.5">
              <span>{guide.collegeName}</span>
              <span aria-hidden="true">·</span>
              <span>{destNameMap.get(guide.destinationId) || guide.homeCity}</span>
              <span aria-hidden="true">·</span>
              <VerificationStatusText level={guide.verificationLevel} badge={guide.verificationBadge} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-[#14141C] border border-[#24242F] rounded-lg">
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
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${
                tab === id ? 'bg-[#1F1F2A] text-[#FB923C]' : 'text-[#A1A1B0]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Student Profile Selector Bar */}
      <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="hub-city-filter" className="block text-xs font-bold text-[#D4D4DC] mb-1">
              Filter Students by City
            </label>
            <select
              id="hub-city-filter"
              value={cityFilter}
              onChange={(e) => {
                const nextCity = e.target.value;
                setCityFilter(nextCity);
                const candidates =
                  nextCity === 'all'
                    ? guideDirectory
                    : guideDirectory.filter((g) => g.destinationId === nextCity);
                if (candidates.length > 0 && !candidates.some((g) => g.userId === selectedGuideId)) {
                  setSelectedGuideId(candidates[0].userId);
                }
              }}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] rounded-lg text-[#FAFAFA]"
            >
              <option value="all">All Cities ({guideDirectory.length} Students)</option>
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.cityTier === 'minor' ? 'Minor' : 'Major'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hub-student-select" className="block text-xs font-bold text-[#FB923C] mb-1">
              Select Student Profile
            </label>
            <select
              id="hub-student-select"
              value={selectedGuideId}
              onChange={(e) => setSelectedGuideId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#EA580C]/60 rounded-lg font-semibold text-[#FAFAFA]"
            >
              {filteredDirectory.map((g) => (
                <option key={g.userId} value={g.userId}>
                  {g.fullName} — {destNameMap.get(g.destinationId) || g.homeCity} ({g.collegeName})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {firebaseUser && (
            <button
              type="button"
              onClick={() => {
                if (myCloudGuide) {
                  setSelectedGuideId(myCloudGuide.userId);
                  setTab('overview');
                } else {
                  setTab('onboarding');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold transition-colors"
            >
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{myCloudGuide ? 'My Cloud Guide Profile' : 'Create Cloud Guide Profile'}</span>
            </button>
          )}
          <div className="flex items-center gap-2 text-xs text-[#A1A1B0]">
            <UserCheck className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
            <span>Select any student to inspect photo, video introduction &amp; trips.</span>
          </div>
        </div>
      </div>

      {/* Selected Student Photo & Video Introduction Spotlight */}
      <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Student Profile Photo Column */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#FB923C] flex items-center gap-1.5">
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Student Profile Photo</span>
              </h2>
              <label className="cursor-pointer text-xs font-bold text-[#FAFAFA] hover:text-[#FB923C] px-2.5 py-1 rounded-md bg-[#14141C] border border-[#2C2C38] transition-colors">
                <span>{uploadingMedia ? 'Saving...' : 'Change Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingMedia}
                  onChange={(e) => handleUploadStudentMedia(e.target.files?.[0], 'photo')}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="aspect-square rounded-2xl overflow-hidden bg-[#14141C] border border-[#2C2C38] relative">
              {guide.photoUrl ? (
                <img
                  src={guide.photoUrl}
                  alt={`${guide.fullName} student guide portrait`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <GuideAvatar name={guide.fullName} color={guide.avatarColor} size="lg" />
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#050507]/95 via-[#050507]/70 to-transparent">
                <div className="text-sm font-extrabold text-[#FAFAFA]">{guide.fullName}</div>
                <div className="text-xs text-[#D4D4DC]">
                  {guide.collegeName} · ₹{guide.pricePerDayInr}/day
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {guide.languages.map((lang) => (
                <span
                  key={lang.id}
                  className="px-2.5 py-1 rounded-md bg-[#14141C] border border-[#24242F] text-[11px] font-semibold text-[#D4D4DC]"
                >
                  {lang.languageName} ({lang.proficiency})
                </span>
              ))}
            </div>
          </div>

          {/* Student Video Introduction Column */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#FB923C] flex items-center gap-1.5">
                <Film className="w-4 h-4" aria-hidden="true" />
                <span>Video Introduction ({activeIntro?.languageName || 'English'})</span>
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                {writtenIntros.map((intro) => (
                  <button
                    key={intro.id}
                    type="button"
                    onClick={() => setActiveIntroLang(intro.languageName)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold border transition-colors ${
                      activeIntro?.id === intro.id
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-[#14141C] text-[#D4D4DC] border-[#2C2C38] hover:border-[#FB923C]'
                    }`}
                  >
                    {intro.languageName}
                  </button>
                ))}
                <label className="cursor-pointer text-xs font-bold text-[#FAFAFA] hover:text-[#FB923C] px-2.5 py-1 rounded-md bg-[#14141C] border border-[#2C2C38] transition-colors">
                  <span>{uploadingMedia ? 'Uploading...' : 'Upload Video'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    disabled={uploadingMedia}
                    onChange={(e) => handleUploadStudentMedia(e.target.files?.[0], 'video')}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {activeIntro?.videoUrl ? (
              isDirectVideoUrl ? (
                <div className="rounded-2xl overflow-hidden border border-[#2C2C38] bg-[#050507]">
                  <video
                    key={`${guide.userId}-${activeIntro.videoUrl}`}
                    src={activeIntro.videoUrl}
                    poster={guide.photoUrl || undefined}
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={`${guide.fullName} video introduction`}
                    className="w-full aspect-video max-h-[340px] object-cover"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-[#2C2C38] bg-[#14141C] p-6 flex items-center justify-between gap-4">
                  <div className="text-sm text-[#D4D4DC]">
                    External introduction video linked for {guide.fullName}.
                  </div>
                  <a
                    href={activeIntro.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-bold shrink-0"
                  >
                    Open Video
                  </a>
                </div>
              )
            ) : (
              <div className="rounded-2xl border border-dashed border-[#2C2C38] bg-[#14141C] p-8 text-center text-sm text-[#A1A1B0]">
                No video introduction uploaded yet for this language. Use &quot;Upload Video&quot; above or add one under Language Intros.
              </div>
            )}

            {activeIntro && (
              <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F]">
                <div className="text-xs font-bold text-[#FB923C] mb-1">
                  Spoken Script / Guide-Written Bio ({activeIntro.languageName})
                </div>
                <p className="text-sm text-[#E4E4EB] leading-relaxed">{activeIntro.introText}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#14141C] border border-[#2C2C38] text-sm font-semibold text-[#FAFAFA]">
          {notice}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Verification Progress</div>
              <div className="text-lg font-extrabold text-[#FAFAFA] mt-1">
                Level {guide.verificationLevel} ({guide.verificationBadge})
              </div>
              <div className="text-[11px] text-[#A1A1B0] mt-1">
                Auto-Trusted at 3+ completed trips &amp; 4.0+ rating
              </div>
            </div>
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Completed Trips</div>
              <div className="text-2xl font-extrabold text-[#FAFAFA] mt-1 tabular-nums">
                {guide.completedTripsCount}
              </div>
            </div>
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Average Rating</div>
              <div className="text-2xl font-extrabold text-[#FAFAFA] mt-1 tabular-nums">
                {guide.avgRating.toFixed(1)}★
              </div>
            </div>
            <div className="bg-[#0C0C11] border border-[#24242F] rounded-xl p-5">
              <div className="text-xs text-[#A1A1B0]">Completed-Trip Earnings</div>
              <div className="text-2xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                {earningsMoney.inrFormatted}
              </div>
              <div className="text-[11px] text-[#A1A1B0]">Computed only from completed bookings</div>
            </div>
          </div>

          {/* Availability */}
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-[#FAFAFA]">Toggle Daily Availability</h2>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {guide.availability.slice(0, 14).map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => toggleAvailability(slot.availableDate, slot.isAvailable)}
                  className={`p-2 rounded-lg border text-center text-xs transition-colors ${
                    slot.isAvailable
                      ? 'bg-[#0B1712] border-emerald-800/70 text-emerald-300'
                      : 'bg-[#121218] border-[#24242F] text-[#78788C]'
                  }`}
                >
                  <div className="font-mono">{slot.availableDate.slice(5)}</div>
                  <div className="text-[10px] font-bold">
                    {slot.isAvailable ? 'Open' : 'Off'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Booking Requests */}
          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-[#FAFAFA]">
              Incoming Requests &amp; Trips ({bookings.length})
            </h2>
            {bookings.length === 0 ? (
              <p className="text-sm text-[#A1A1B0]">No booking requests yet.</p>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl bg-[#121218] border border-[#24242F] flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs text-[#FB923C] font-semibold">
                        {b.startDate} · {b.preferredLanguage} · {b.status.toUpperCase()}
                      </div>
                      <div className="text-sm font-extrabold text-[#FAFAFA]">
                        {b.travelerName} (Group of {b.groupSize})
                      </div>
                      <div className="text-xs text-[#A1A1B0]">
                        Meet at {b.meetingPointName} ({b.meetingTime}) · Net guide fee ₹{b.guideFeeInr}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {b.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleBookingAction(b.id, 'accepted')}
                            className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBookingAction(b.id, 'declined')}
                            className="px-3 py-1.5 rounded-lg border border-red-900/70 text-red-400 hover:bg-[#160A0B] text-xs font-bold"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {b.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => handleBookingAction(b.id, 'completed')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold"
                        >
                          Mark Completed
                        </button>
                      )}
                      {b.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => setReviewBookingId(b.id)}
                          className="px-3 py-1.5 rounded-lg border border-[#2C2C38] bg-[#181822] text-xs font-bold text-[#FAFAFA] hover:border-[#FB923C]"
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
              className="bg-[#0C0C11] border border-[#EA580C] rounded-2xl p-6 space-y-3"
            >
              <h3 className="text-base font-extrabold text-[#FAFAFA]">Two-Way Review of Traveler</h3>
              <div className="flex gap-3 items-center">
                <label className="text-xs font-semibold text-[#D4D4DC]">Rating:</label>
                <select
                  value={travelerRating}
                  onChange={(e) => setTravelerRating(Number(e.target.value))}
                  className="h-9 px-3 text-xs bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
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
                className="w-full p-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold"
                >
                  Submit Review
                </button>
                <button
                  type="button"
                  onClick={() => setReviewBookingId(null)}
                  className="px-4 py-2 rounded-lg border border-[#2C2C38] text-xs font-bold text-[#D4D4DC]"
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
          className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-5"
        >
          <div>
            <h2 className="text-lg font-extrabold text-[#FAFAFA]">
              Student Guide Profile &amp; Code of Conduct (18+ Only)
            </h2>
            <p className="text-xs text-[#A1A1B0] mt-0.5">
              We verify mobile + college email for Level 1. Do NOT submit Aadhaar or government ID numbers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Mobile Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">College Email</label>
              <input
                type="email"
                required
                value={collegeEmail}
                onChange={(e) => setCollegeEmail(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">College Name</label>
              <input
                type="text"
                required
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Destination Served</label>
              <select
                value={destId}
                onChange={(e) => setDestId(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#2C2C38] rounded-lg bg-[#14141C] text-[#FAFAFA]"
              >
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
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Home / Campus City</label>
              <input
                type="text"
                required
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Daily Rate (INR)</label>
              <input
                type="number"
                min={400}
                max={10000}
                value={pricePerDay}
                onChange={(e) => setPricePerDay(Number(e.target.value) || 1000)}
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Language 1</label>
              <select
                value={primaryLang}
                onChange={(e) => setPrimaryLang(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#2C2C38] rounded-lg bg-[#14141C] text-[#FAFAFA]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Proficiency 1</label>
              <select
                value={primaryProf}
                onChange={(e) => setPrimaryProf(e.target.value as LanguageProficiency)}
                className="w-full h-10 px-3 text-sm border border-[#2C2C38] rounded-lg bg-[#14141C] text-[#FAFAFA]"
              >
                <option value="fluent">Fluent</option>
                <option value="conversational">Conversational</option>
                <option value="basic">Basic</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Language 2</label>
              <select
                value={secondaryLang}
                onChange={(e) => setSecondaryLang(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#2C2C38] rounded-lg bg-[#14141C] text-[#FAFAFA]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Proficiency 2</label>
              <select
                value={secondaryProf}
                onChange={(e) => setSecondaryProf(e.target.value as LanguageProficiency)}
                className="w-full h-10 px-3 text-sm border border-[#2C2C38] rounded-lg bg-[#14141C] text-[#FAFAFA]"
              >
                <option value="fluent">Fluent</option>
                <option value="conversational">Conversational</option>
                <option value="basic">Basic</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-semibold text-[#D4D4DC]">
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

          <div className="p-4 rounded-xl bg-[#121218] border border-[#24242F] space-y-2 text-xs text-[#D4D4DC]">
            <div className="font-bold text-[#FAFAFA]">Code of Conduct</div>
            {CODE_OF_CONDUCT_CLAUSES.map((c, idx) => (
              <div key={idx}>• {c}</div>
            ))}
            <div className="pt-2 flex flex-wrap gap-4 font-bold text-[#FAFAFA]">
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
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-sm font-bold"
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
            className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#FAFAFA]">
                Guide Orientation &amp; Quiz (Required for Level 2)
              </h2>
              {orientation?.quizPassed && (
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Passed ({orientation.quizScore}%)
                </span>
              )}
            </div>

            <div className="space-y-2">
              {ORIENTATION_MODULES.map((m) => (
                <div key={m.id} className="p-3 rounded-lg bg-[#121218] border border-[#24242F] text-xs">
                  <div className="font-bold text-[#FAFAFA]">{m.title}</div>
                  <p className="text-[#A1A1B0] mt-1">{m.summary}</p>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-2 border-t border-[#24242F]">
              {ORIENTATION_QUIZ_QUESTIONS.map((q) => (
                <div key={q.id} className="space-y-1.5 text-xs">
                  <div className="font-bold text-[#FAFAFA]">{q.prompt}</div>
                  {q.options.map((opt, idx) => (
                    <label key={idx} className="flex items-center gap-2 cursor-pointer text-[#D4D4DC]">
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
              className="px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold"
            >
              Submit Orientation Quiz
            </button>
          </form>

          {/* Private ID + Selfie Upload */}
          <form
            onSubmit={handleSubmitVerification}
            className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-[#FB923C]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-[#FAFAFA]">
                Level 2 Private ID &amp; Live Selfie Upload
              </h2>
            </div>
            <p className="text-xs text-[#A1A1B0]">
              Files are saved to a private server bucket accessible only to you and platform Admins via time-limited signed URLs. Never upload Aadhaar or government ID numbers.
            </p>

            <div>
              <label className="block text-xs font-bold text-[#FAFAFA] mb-1">
                Student College ID Photo
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileRead(e.target.files?.[0], setIdFileData)}
                className="text-xs text-[#D4D4DC]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#FAFAFA] mb-1">
                Live Selfie Photo
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileRead(e.target.files?.[0], setSelfieFileData)}
                className="text-xs text-[#D4D4DC]"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Upload to Private Bucket &amp; Submit for Admin Review</span>
            </button>

            <div className="pt-3 border-t border-[#24242F] space-y-2">
              <div className="text-xs font-bold text-[#FAFAFA]">Your Verification History</div>
              {verRequests.length === 0 ? (
                <p className="text-xs text-[#A1A1B0]">No private verification submissions yet.</p>
              ) : (
                verRequests.map((vr) => (
                  <div key={vr.id} className="p-3 rounded-lg bg-[#121218] border border-[#24242F] text-xs">
                    <div className="font-bold text-[#FB923C] uppercase">{vr.status}</div>
                    <div className="text-[#D4D4DC]">{vr.simulatedMatchLabel}</div>
                    {vr.rejectionReason && (
                      <div className="text-red-400 mt-1">Admin note: {vr.rejectionReason}</div>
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
            className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-lg font-extrabold text-[#FAFAFA]">
              Write Per-Language Introduction
            </h2>
            <p className="text-xs text-[#A1A1B0]">
              Introductions you write yourself appear in the verified Guide-Written section on your public profile.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">Language</label>
              <select
                value={introLang}
                onChange={(e) => setIntroLang(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#2C2C38] rounded-lg bg-[#14141C] text-[#FAFAFA]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                Introduction Text
              </label>
              <textarea
                required
                rows={4}
                value={introText}
                onChange={(e) => setIntroText(e.target.value)}
                placeholder="Introduce your college background, neighborhood knowledge, and spoken comfort..."
                className="w-full p-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4D4DC] mb-1">
                Optional Short Intro Video URL
              </label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://example.com/my-intro.mp4"
                className="w-full h-10 px-3 text-sm bg-[#14141C] border border-[#2C2C38] text-[#FAFAFA] placeholder:text-[#6E6E80] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold"
            >
              Save Guide-Written Intro
            </button>
          </form>

          <div className="bg-[#0C0C11] border border-[#24242F] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-[#FAFAFA]">
              Generate AI-Translated (Unverified) Bio
            </h2>
            <p className="text-xs text-[#A1A1B0]">
              Gemini translates your English bio into another language and always displays it in a separate &quot;AI-translated (unverified)&quot; section.
            </p>
            <div className="flex gap-2">
              <select
                value={translateTarget}
                onChange={(e) => setTranslateTarget(e.target.value)}
                className="flex-1 h-10 px-3 text-sm border border-[#2C2C38] rounded-lg bg-[#14141C] text-[#FAFAFA]"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{translating ? 'Translating...' : 'Translate with Gemini'}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-[#24242F] space-y-2">
              <div className="text-xs font-bold text-[#FAFAFA]">
                Published Introductions ({guide.intros.length})
              </div>
              {guide.intros.map((intro) => (
                <div key={intro.id} className="p-3 rounded-lg bg-[#121218] border border-[#24242F] text-xs">
                  <div className="font-bold text-[#FB923C]">
                    {intro.languageName} ·{' '}
                    {intro.origin === 'guide_written'
                      ? 'Guide-written'
                      : 'AI-translated (unverified)'}
                  </div>
                  <p className="text-[#D4D4DC] mt-1">{intro.introText}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
