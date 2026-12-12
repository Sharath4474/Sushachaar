import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirebaseAdminEmail,
  OperationType,
} from './firebase';
import { resolveStudentMediaAssets } from './guideMedia';
import type {
  Booking,
  BookingStatus,
  ExperiencePack,
  GuideAvailability,
  GuideIntro,
  GuideProfile,
  OrientationProgress,
  Review,
  SafetyReport,
  TravelerProfile,
  TripPlan,
  UserRecord,
  UserRole,
  VerificationRequest,
} from '../types/sushachaar';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function clampStr(val: unknown, max: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, max);
}

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'id';
}

function makeShortId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return safeId(`${prefix}-${rand}`);
}

export async function syncSignedInFirebaseUser(
  fbUser: FirebaseUser,
  preferredRole?: UserRole,
): Promise<{
  user: UserRecord;
  travelerProfile: TravelerProfile;
  isAdmin: boolean;
}> {
  const uid = safeId(fbUser.uid);
  const userRef = doc(db, 'users', uid);
  const privRef = doc(db, 'users', uid, 'private', 'info');
  const adminRef = doc(db, 'admins', uid);

  let isAdmin = isFirebaseAdminEmail(fbUser.email);
  try {
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      isAdmin = true;
    } else if (isAdmin && fbUser.emailVerified && fbUser.email) {
      await setDoc(adminRef, {
        uid,
        email: clampStr(fbUser.email, 160),
        grantedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-admin users cannot list/write /admins; reading own missing doc may fail cleanly if unprovisioned
  }

  let existingUser: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) existingUser = snap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  const displayName = clampStr(
    fbUser.displayName || fbUser.email?.split('@')[0] || 'Sushachaar Member',
    100,
    'Sushachaar Member',
  );
  const photoURL = clampStr(fbUser.photoURL || '', 500);
  const nextRole: 'traveler' | 'guide' =
    preferredRole === 'guide'
      ? 'guide'
      : existingUser?.role === 'guide'
        ? 'guide'
        : 'traveler';

  if (!existingUser) {
    try {
      await setDoc(userRef, {
        uid,
        fullName: displayName,
        role: nextRole,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  } else if (preferredRole && preferredRole !== 'admin' && existingUser.role !== preferredRole) {
    try {
      await updateDoc(userRef, {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }

  let existingPriv: Record<string, unknown> | null = null;
  try {
    const pSnap = await getDoc(privRef);
    if (pSnap.exists()) existingPriv = pSnap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/info`);
  }

  const defaultTravelerProfile: TravelerProfile = {
    userId: uid,
    nationality: clampStr(existingPriv?.nationality, 80),
    uiLanguage:
      existingPriv?.uiLanguage === 'te' || existingPriv?.uiLanguage === 'hi'
        ? existingPriv.uiLanguage
        : 'en',
    preferredGuideLanguage: clampStr(existingPriv?.preferredGuideLanguage, 40, 'English') || 'English',
    travelerType:
      (existingPriv?.travelerType as TravelerProfile['travelerType']) || 'international',
    dietary: (existingPriv?.dietary as TravelerProfile['dietary']) || 'none',
    accessibilityNeeds: clampStr(existingPriv?.accessibilityNeeds, 240),
    groupSize:
      typeof existingPriv?.groupSize === 'number'
        ? Math.min(20, Math.max(1, Math.round(existingPriv.groupSize)))
        : 2,
    travelPurpose: clampStr(existingPriv?.travelPurpose, 200, 'City exploration'),
  };

  if (!existingPriv) {
    try {
      await setDoc(privRef, {
        uid,
        email: clampStr(fbUser.email || '', 160),
        phone: clampStr(fbUser.phoneNumber || '', 30),
        nationality: defaultTravelerProfile.nationality,
        uiLanguage: defaultTravelerProfile.uiLanguage,
        preferredGuideLanguage: defaultTravelerProfile.preferredGuideLanguage,
        travelerType: defaultTravelerProfile.travelerType,
        dietary: defaultTravelerProfile.dietary,
        accessibilityNeeds: defaultTravelerProfile.accessibilityNeeds,
        groupSize: defaultTravelerProfile.groupSize,
        travelPurpose: defaultTravelerProfile.travelPurpose,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}/private/info`);
    }
  }

  const finalRole: UserRole = isAdmin ? 'admin' : nextRole;
  const user: UserRecord = {
    id: uid,
    role: finalRole,
    email: fbUser.email || null,
    phone: fbUser.phoneNumber || null,
    fullName: clampStr(existingUser?.fullName || displayName, 100, displayName),
    emailVerified: fbUser.emailVerified,
    phoneVerified: Boolean(fbUser.phoneNumber),
    createdAt: existingUser?.createdAt ? tsToIso(existingUser.createdAt) : new Date().toISOString(),
  };

  return { user, travelerProfile: defaultTravelerProfile, isAdmin };
}

export async function saveTravelerProfileToFirestore(
  uid: string,
  email: string | null,
  patch: Partial<TravelerProfile>,
): Promise<TravelerProfile> {
  const safeUid = safeId(uid);
  const privRef = doc(db, 'users', safeUid, 'private', 'info');
  let current: Record<string, unknown> = {};
  try {
    const snap = await getDoc(privRef);
    if (snap.exists()) current = snap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${safeUid}/private/info`);
  }

  const merged: TravelerProfile = {
    userId: safeUid,
    nationality: clampStr(patch.nationality ?? current.nationality, 80),
    uiLanguage: patch.uiLanguage ?? ((current.uiLanguage as TravelerProfile['uiLanguage']) || 'en'),
    preferredGuideLanguage:
      clampStr(patch.preferredGuideLanguage ?? current.preferredGuideLanguage, 40, 'English') ||
      'English',
    travelerType:
      patch.travelerType ?? ((current.travelerType as TravelerProfile['travelerType']) || 'international'),
    dietary: patch.dietary ?? ((current.dietary as TravelerProfile['dietary']) || 'none'),
    accessibilityNeeds: clampStr(patch.accessibilityNeeds ?? current.accessibilityNeeds, 240),
    groupSize: Math.min(20, Math.max(1, Math.round(Number(patch.groupSize ?? current.groupSize ?? 2)))),
    travelPurpose: clampStr(patch.travelPurpose ?? current.travelPurpose, 200),
  };

  const payload = {
    uid: safeUid,
    email: clampStr(email ?? current.email ?? '', 160),
    phone: clampStr(current.phone ?? '', 30),
    nationality: merged.nationality,
    uiLanguage: merged.uiLanguage,
    preferredGuideLanguage: merged.preferredGuideLanguage,
    travelerType: merged.travelerType,
    dietary: merged.dietary,
    accessibilityNeeds: merged.accessibilityNeeds,
    groupSize: merged.groupSize,
    travelPurpose: merged.travelPurpose,
    updatedAt: serverTimestamp(),
  };

  try {
    if (Object.keys(current).length > 0) {
      await updateDoc(privRef, payload);
    } else {
      await setDoc(privRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/private/info`);
  }

  return merged;
}

function docToGuideProfile(data: Record<string, unknown>): GuideProfile {
  return {
    userId: String(data.userId || ''),
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    fullName: String(data.fullName || ''),
    destinationId: String(data.destinationId || ''),
    homeCity: String(data.homeCity || ''),
    collegeName: String(data.collegeName || ''),
    collegeEmail: typeof data.collegeEmail === 'string' ? data.collegeEmail : '',
    ageConfirmed18Plus: Boolean(data.ageConfirmed18Plus),
    avatarColor: String(data.avatarColor || '#9A3412'),
    photoUrl: typeof data.photoUrl === 'string' && data.photoUrl ? data.photoUrl : null,
    verificationLevel: (Number(data.verificationLevel || 1) as 1 | 2 | 3) || 1,
    verificationBadge: (data.verificationBadge as GuideProfile['verificationBadge']) || 'basic',
    expertise: Array.isArray(data.expertise) ? (data.expertise as string[]) : ['heritage'],
    pricePerDayInr: Number(data.pricePerDayInr || 1200),
    womenOnlyOption: Boolean(data.womenOnlyOption),
    seniorFriendly: Boolean(data.seniorFriendly),
    wheelchairSupport: Boolean(data.wheelchairSupport),
    vegFoodKnowledge: Boolean(data.vegFoodKnowledge),
    pilgrimageExperience: Boolean(data.pilgrimageExperience),
    codeOfConductAcceptedAt:
      typeof data.codeOfConductAcceptedAt === 'string' ? data.codeOfConductAcceptedAt : null,
    avgRating: Number(data.avgRating || 0),
    completedTripsCount: Number(data.completedTripsCount || 0),
    baseCityDisclosure: String(data.baseCityDisclosure || ''),
    isSample: false,
    languages: Array.isArray(data.languages) ? (data.languages as GuideProfile['languages']) : [],
    intros: Array.isArray(data.intros) ? (data.intros as GuideIntro[]) : [],
    availability: Array.isArray(data.availability)
      ? (data.availability as GuideAvailability[])
      : [],
  };
}

export async function fetchFirestoreGuides(): Promise<GuideProfile[]> {
  try {
    const q = query(
      collection(db, 'guideProfiles'),
      where('isPublic', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => docToGuideProfile(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'guideProfiles');
  }
}

export async function fetchFirestoreGuideById(
  guideId: string,
  requesterUid?: string | null,
): Promise<GuideProfile | null> {
  const safeGid = safeId(guideId);
  try {
    const snap = await getDoc(doc(db, 'guideProfiles', safeGid));
    if (!snap.exists()) return null;
    const guide = docToGuideProfile(snap.data());
    if (requesterUid && (guide.ownerUid === requesterUid || isFirebaseAdminEmail(null))) {
      try {
        const contactSnap = await getDoc(doc(db, 'guideProfiles', safeGid, 'private', 'contact'));
        if (contactSnap.exists()) {
          guide.collegeEmail = String(contactSnap.data().collegeEmail || '');
        }
      } catch {
        // private contact only readable by owner/admin
      }
    }
    return guide;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `guideProfiles/${safeGid}`);
  }
}

export async function findOwnerGuideProfileInFirestore(
  ownerUid: string,
): Promise<GuideProfile | null> {
  const safeUid = safeId(ownerUid);
  try {
    const q = query(
      collection(db, 'guideProfiles'),
      where('ownerUid', '==', safeUid),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const guide = docToGuideProfile(snap.docs[0].data());
    try {
      const contactSnap = await getDoc(
        doc(db, 'guideProfiles', safeId(guide.userId), 'private', 'contact'),
      );
      if (contactSnap.exists()) {
        guide.collegeEmail = String(contactSnap.data().collegeEmail || '');
      }
    } catch {
      // ignore
    }
    return guide;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'guideProfiles');
  }
}

export async function saveGuideOnboardingToFirestore(
  ownerUid: string,
  input: {
    guideId?: string;
    fullName: string;
    phone: string;
    collegeEmail: string;
    collegeName: string;
    destinationId: string;
    destinationSlug?: string;
    homeCity: string;
    pricePerDayInr: number;
    expertise: string[];
    languages: Array<{ languageName: string; proficiency: 'basic' | 'conversational' | 'fluent' }>;
    womenOnlyOption: boolean;
    seniorFriendly: boolean;
    wheelchairSupport: boolean;
    vegFoodKnowledge: boolean;
    pilgrimageExperience: boolean;
    existingGuide?: GuideProfile | null;
  },
): Promise<GuideProfile> {
  const uid = safeId(ownerUid);
  const guideId = safeId(input.guideId || `guide-${uid.slice(0, 12)}`);
  const guideRef = doc(db, 'guideProfiles', guideId);
  const contactRef = doc(db, 'guideProfiles', guideId, 'private', 'contact');

  let existingDoc: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(guideRef);
    if (snap.exists()) existingDoc = snap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `guideProfiles/${guideId}`);
  }

  const disclosure =
    input.destinationSlug === 'araku'
      ? 'Based in Visakhapatnam — operates organized Araku day-trip packs.'
      : input.destinationSlug === 'tirupati'
        ? 'Language & navigation companion only — no temple darshan ticket brokering.'
        : '';

  const mappedLanguages = input.languages.slice(0, 10).map((l, idx) => ({
    id: `gl-${guideId}-${idx}`,
    guideId,
    languageCode: l.languageName.slice(0, 2).toLowerCase(),
    languageName: clampStr(l.languageName, 40, 'English'),
    proficiency: l.proficiency,
  }));

  const defaultMedia = resolveStudentMediaAssets(guideId, input.fullName, input.womenOnlyOption);
  const nowIso = new Date().toISOString();

  if (!existingDoc) {
    const createPayload = {
      userId: guideId,
      ownerUid: uid,
      fullName: clampStr(input.fullName, 100),
      destinationId: safeId(input.destinationId),
      homeCity: clampStr(input.homeCity, 80),
      collegeName: clampStr(input.collegeName, 140),
      ageConfirmed18Plus: true,
      avatarColor: '#9A3412',
      photoUrl: clampStr(input.existingGuide?.photoUrl || defaultMedia.photoUrl, 500),
      verificationLevel: 1,
      verificationBadge: 'basic',
      expertise: (input.expertise.length > 0 ? input.expertise : ['heritage']).slice(0, 10),
      pricePerDayInr: Math.min(10000, Math.max(400, Math.round(input.pricePerDayInr))),
      womenOnlyOption: Boolean(input.womenOnlyOption),
      seniorFriendly: Boolean(input.seniorFriendly),
      wheelchairSupport: Boolean(input.wheelchairSupport),
      vegFoodKnowledge: Boolean(input.vegFoodKnowledge),
      pilgrimageExperience: Boolean(input.pilgrimageExperience),
      codeOfConductAcceptedAt: nowIso.slice(0, 40),
      avgRating: 0,
      completedTripsCount: 0,
      baseCityDisclosure: clampStr(disclosure, 240),
      languages: mappedLanguages,
      intros: [
        {
          id: makeShortId('intro'),
          guideId,
          languageCode: mappedLanguages[0].languageCode,
          languageName: mappedLanguages[0].languageName,
          introText: `Verified ${clampStr(input.homeCity, 40)} student companion speaking ${mappedLanguages.map((l) => l.languageName).join(' & ')}.`,
          videoUrl: defaultMedia.videoUrl,
          origin: 'guide_written',
          sourceLanguage: null,
          createdAt: nowIso,
        },
      ],
      availability: [],
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(guideRef, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `guideProfiles/${guideId}`);
    }
  } else {
    try {
      await updateDoc(guideRef, {
        fullName: clampStr(input.fullName, 100),
        destinationId: safeId(input.destinationId),
        homeCity: clampStr(input.homeCity, 80),
        collegeName: clampStr(input.collegeName, 140),
        expertise: (input.expertise.length > 0 ? input.expertise : ['heritage']).slice(0, 10),
        pricePerDayInr: Math.min(10000, Math.max(400, Math.round(input.pricePerDayInr))),
        womenOnlyOption: Boolean(input.womenOnlyOption),
        seniorFriendly: Boolean(input.seniorFriendly),
        wheelchairSupport: Boolean(input.wheelchairSupport),
        vegFoodKnowledge: Boolean(input.vegFoodKnowledge),
        pilgrimageExperience: Boolean(input.pilgrimageExperience),
        languages: mappedLanguages,
        baseCityDisclosure: clampStr(disclosure, 240),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `guideProfiles/${guideId}`);
    }
  }

  let contactExists = false;
  try {
    const cSnap = await getDoc(contactRef);
    contactExists = cSnap.exists();
  } catch {
    contactExists = false;
  }

  const contactPayload = {
    guideId,
    ownerUid: uid,
    collegeEmail: clampStr(input.collegeEmail.toLowerCase(), 160),
    phone: clampStr(input.phone, 30),
    updatedAt: serverTimestamp(),
  };

  try {
    if (contactExists) {
      await updateDoc(contactRef, {
        collegeEmail: contactPayload.collegeEmail,
        phone: contactPayload.phone,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(contactRef, contactPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `guideProfiles/${guideId}/private/contact`);
  }

  const saved = await fetchFirestoreGuideById(guideId, uid);
  if (!saved) {
    throw new Error('Could not reload saved guide profile from Firestore.');
  }
  return saved;
}

export async function updateGuideProfileFieldsInFirestore(
  guideId: string,
  patch: Partial<Pick<GuideProfile, 'photoUrl' | 'intros' | 'availability'>>,
): Promise<void> {
  const safeGid = safeId(guideId);
  const guideRef = doc(db, 'guideProfiles', safeGid);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.photoUrl !== undefined) {
    payload.photoUrl = clampStr(patch.photoUrl || '', 500);
  }
  if (patch.intros !== undefined) {
    payload.intros = patch.intros.slice(0, 12);
  }
  if (patch.availability !== undefined) {
    payload.availability = patch.availability.slice(0, 35);
  }
  try {
    await updateDoc(guideRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `guideProfiles/${safeGid}`);
  }
}

export async function saveGuideOrientationToFirestore(
  ownerUid: string,
  progress: OrientationProgress,
): Promise<void> {
  const uid = safeId(ownerUid);
  const gid = safeId(progress.guideId);
  const ref = doc(db, 'guideOrientations', gid);
  let existsDoc = false;
  try {
    const snap = await getDoc(ref);
    existsDoc = snap.exists();
  } catch {
    existsDoc = false;
  }

  try {
    if (existsDoc) {
      await updateDoc(ref, {
        modulesCompleted: progress.modulesCompleted.slice(0, 10),
        quizScore: Math.min(100, Math.max(0, Math.round(progress.quizScore))),
        quizPassed: Boolean(progress.quizPassed),
        completedAt: progress.completedAt ? clampStr(progress.completedAt, 40) : null,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        guideId: gid,
        ownerUid: uid,
        modulesCompleted: progress.modulesCompleted.slice(0, 10),
        quizScore: Math.min(100, Math.max(0, Math.round(progress.quizScore))),
        quizPassed: Boolean(progress.quizPassed),
        completedAt: progress.completedAt ? clampStr(progress.completedAt, 40) : null,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `guideOrientations/${gid}`);
  }
}

export async function createVerificationRequestInFirestore(
  ownerUid: string,
  reqItem: VerificationRequest,
): Promise<void> {
  const id = safeId(reqItem.id);
  const uid = safeId(ownerUid);
  try {
    await setDoc(doc(db, 'verificationRequests', id), {
      id,
      guideId: safeId(reqItem.guideId),
      ownerUid: uid,
      guideName: clampStr(reqItem.guideName, 100),
      collegeName: clampStr(reqItem.collegeName, 140),
      studentIdStoragePath: clampStr(reqItem.studentIdStoragePath, 300),
      selfieStoragePath: clampStr(reqItem.selfieStoragePath, 300),
      simulatedMatchScore: Number(reqItem.simulatedMatchScore),
      simulatedMatchLabel: clampStr(reqItem.simulatedMatchLabel, 200),
      status: 'pending',
      adminReviewerUid: null,
      rejectionReason: null,
      submittedAt: serverTimestamp(),
      reviewedAt: null,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `verificationRequests/${id}`);
  }
}

export async function fetchGuideOwnedExtrasFromFirestore(
  ownerUid: string,
  guideId: string,
): Promise<{
  orientation: OrientationProgress | null;
  verificationRequests: VerificationRequest[];
}> {
  const safeGid = safeId(guideId);
  const uid = safeId(ownerUid);
  let orientation: OrientationProgress | null = null;
  try {
    const oSnap = await getDoc(doc(db, 'guideOrientations', safeGid));
    if (oSnap.exists()) {
      const d = oSnap.data();
      orientation = {
        guideId: String(d.guideId),
        modulesCompleted: Array.isArray(d.modulesCompleted) ? (d.modulesCompleted as string[]) : [],
        quizScore: Number(d.quizScore || 0),
        quizPassed: Boolean(d.quizPassed),
        completedAt: typeof d.completedAt === 'string' ? d.completedAt : null,
      };
    }
  } catch {
    // ignore if missing or unauthorized
  }

  let verificationRequests: VerificationRequest[] = [];
  try {
    const vq = query(
      collection(db, 'verificationRequests'),
      where('ownerUid', '==', uid),
      limit(20),
    );
    const vSnap = await getDocs(vq);
    verificationRequests = vSnap.docs.map((docItem) => {
      const d = docItem.data();
      return {
        id: String(d.id),
        guideId: String(d.guideId),
        guideName: String(d.guideName),
        collegeName: String(d.collegeName),
        studentIdStoragePath: String(d.studentIdStoragePath),
        selfieStoragePath: String(d.selfieStoragePath),
        simulatedMatchScore: Number(d.simulatedMatchScore || 0),
        simulatedMatchLabel: String(d.simulatedMatchLabel || ''),
        status: (d.status as VerificationRequest['status']) || 'pending',
        adminReviewerId: typeof d.adminReviewerUid === 'string' ? d.adminReviewerUid : null,
        rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : null,
        submittedAt: tsToIso(d.submittedAt),
        reviewedAt: d.reviewedAt ? tsToIso(d.reviewedAt) : null,
      };
    });
  } catch {
    // ignore
  }

  return { orientation, verificationRequests };
}

export async function fetchTravelerTripsFromFirestore(uid: string): Promise<TripPlan[]> {
  const safeUid = safeId(uid);
  try {
    const q = query(
      collection(db, 'trips'),
      where('travelerUid', '==', safeUid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id),
          travelerId: String(data.travelerUid),
          title: String(data.title),
          destinationIds: Array.isArray(data.destinationIds) ? (data.destinationIds as string[]) : [],
          startDate: String(data.startDate),
          endDate: String(data.endDate),
          budgetAmount: Number(data.budgetAmount || 0),
          budgetCurrency: (data.budgetCurrency as 'INR' | 'USD') || 'INR',
          groupSize: Number(data.groupSize || 1),
          interests: Array.isArray(data.interests) ? (data.interests as string[]) : [],
          dietary: (data.dietary as TripPlan['dietary']) || 'none',
          accessibilityNeeds: String(data.accessibilityNeeds || ''),
          travelerType: (data.travelerType as TripPlan['travelerType']) || 'general',
          outputLanguage: String(data.outputLanguage || 'English'),
          computedTotalInr: Number(data.computedTotalInr || 0),
          overBudget: Boolean(data.overBudget),
          attachedGuideId: typeof data.attachedGuideId === 'string' ? data.attachedGuideId : null,
          attachedPackId: typeof data.attachedPackId === 'string' ? data.attachedPackId : null,
          days: Array.isArray(data.days) ? (data.days as TripPlan['days']) : [],
          createdAt: tsToIso(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'trips');
  }
}

export async function saveTripPlanToFirestore(
  travelerUid: string,
  trip: TripPlan,
): Promise<void> {
  const safeUid = safeId(travelerUid);
  const tripId = safeId(trip.id);
  const ref = doc(db, 'trips', tripId);

  let existsDoc = false;
  try {
    const snap = await getDoc(ref);
    existsDoc = snap.exists();
  } catch {
    existsDoc = false;
  }

  try {
    if (!existsDoc) {
      await setDoc(ref, {
        id: tripId,
        travelerUid: safeUid,
        title: clampStr(trip.title, 160, 'Custom Itinerary'),
        destinationIds: trip.destinationIds.slice(0, 10),
        startDate: clampStr(trip.startDate, 20),
        endDate: clampStr(trip.endDate, 20),
        budgetAmount: Number(trip.budgetAmount),
        budgetCurrency: trip.budgetCurrency,
        groupSize: Math.min(20, Math.max(1, Math.round(trip.groupSize))),
        interests: (trip.interests.length > 0 ? trip.interests : ['heritage']).slice(0, 10),
        dietary: trip.dietary,
        accessibilityNeeds: clampStr(trip.accessibilityNeeds, 240),
        travelerType: trip.travelerType,
        outputLanguage: clampStr(trip.outputLanguage, 40, 'English'),
        computedTotalInr: Number(trip.computedTotalInr),
        overBudget: Boolean(trip.overBudget),
        attachedGuideId: trip.attachedGuideId ? safeId(trip.attachedGuideId) : null,
        attachedPackId: trip.attachedPackId ? safeId(trip.attachedPackId) : null,
        days: trip.days.slice(0, 7),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        budgetAmount: Number(trip.budgetAmount),
        budgetCurrency: trip.budgetCurrency,
        interests: (trip.interests.length > 0 ? trip.interests : ['heritage']).slice(0, 10),
        attachedGuideId: trip.attachedGuideId ? safeId(trip.attachedGuideId) : null,
        attachedPackId: trip.attachedPackId ? safeId(trip.attachedPackId) : null,
        days: trip.days.slice(0, 7),
        computedTotalInr: Number(trip.computedTotalInr),
        overBudget: Boolean(trip.overBudget),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `trips/${tripId}`);
  }
}

function docToBooking(data: Record<string, unknown>): Booking {
  return {
    id: String(data.id),
    travelerId: String(data.travelerUid),
    travelerName: String(data.travelerName),
    guideId: String(data.guideId),
    guideName: String(data.guideName),
    destinationId: String(data.destinationId),
    destinationName: String(data.destinationName),
    experiencePackId: typeof data.experiencePackId === 'string' ? data.experiencePackId : null,
    tripId: typeof data.tripId === 'string' ? data.tripId : null,
    startDate: String(data.startDate),
    endDate: String(data.endDate),
    groupSize: Number(data.groupSize || 1),
    preferredLanguage: String(data.preferredLanguage),
    travelerType: (data.travelerType as Booking['travelerType']) || 'general',
    status: (data.status as BookingStatus) || 'pending',
    meetingPointName: String(data.meetingPointName),
    meetingTime: String(data.meetingTime),
    meetingLat: Number(data.meetingLat || 0),
    meetingLng: Number(data.meetingLng || 0),
    guideFeeInr: Number(data.guideFeeInr || 0),
    platformFeeInr: Number(data.platformFeeInr || 0),
    totalInr: Number(data.totalInr || 0),
    paymentMethod: (data.paymentMethod as Booking['paymentMethod']) || 'demo_upi',
    paymentStatus: (data.paymentStatus as Booking['paymentStatus']) || 'demo_paid',
    trustedShareToken: String(data.trustedShareToken),
    checkinReminderEnabled: Boolean(data.checkinReminderEnabled),
    cancellationPolicyAccepted: Boolean(data.cancellationPolicyAccepted),
    createdAt: tsToIso(data.createdAt),
  };
}

export async function fetchBookingsFromFirestore(
  uid: string,
  role: UserRole,
  isAdminUser: boolean,
): Promise<Booking[]> {
  const safeUid = safeId(uid);
  try {
    const q = isAdminUser
      ? query(collection(db, 'bookings'), limit(100))
      : role === 'guide'
        ? query(collection(db, 'bookings'), where('guideOwnerUid', '==', safeUid), limit(50))
        : query(collection(db, 'bookings'), where('travelerUid', '==', safeUid), limit(50));

    const snap = await getDocs(q);
    return snap.docs
      .map((d) => docToBooking(d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function createBookingInFirestore(
  travelerUid: string,
  booking: Booking,
  guideOwnerUid: string,
): Promise<void> {
  const id = safeId(booking.id);
  const guideFeeInr = Math.max(0, Math.round(booking.guideFeeInr));
  const platformFeeInr = Math.max(0, Math.round(booking.platformFeeInr));
  try {
    await setDoc(doc(db, 'bookings', id), {
      id,
      travelerUid: safeId(travelerUid),
      travelerName: clampStr(booking.travelerName, 100, 'Traveler'),
      guideId: safeId(booking.guideId),
      guideOwnerUid: safeId(guideOwnerUid || 'sample_seed'),
      guideName: clampStr(booking.guideName, 100),
      destinationId: safeId(booking.destinationId),
      destinationName: clampStr(booking.destinationName, 80),
      experiencePackId: booking.experiencePackId ? safeId(booking.experiencePackId) : null,
      tripId: booking.tripId ? safeId(booking.tripId) : null,
      startDate: clampStr(booking.startDate, 20),
      endDate: clampStr(booking.endDate, 20),
      groupSize: Math.min(20, Math.max(1, Math.round(booking.groupSize))),
      preferredLanguage: clampStr(booking.preferredLanguage, 40),
      travelerType: booking.travelerType,
      status: 'pending',
      meetingPointName: clampStr(booking.meetingPointName, 160),
      meetingTime: clampStr(booking.meetingTime, 40),
      meetingLat: Number(booking.meetingLat),
      meetingLng: Number(booking.meetingLng),
      guideFeeInr,
      platformFeeInr,
      totalInr: guideFeeInr + platformFeeInr,
      paymentMethod: booking.paymentMethod,
      paymentStatus: 'demo_paid',
      trustedShareToken: safeId(booking.trustedShareToken),
      checkinReminderEnabled: true,
      cancellationPolicyAccepted: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `bookings/${id}`);
  }
}

export async function updateBookingStatusInFirestore(
  bookingId: string,
  status: 'accepted' | 'declined' | 'cancelled' | 'completed',
): Promise<boolean> {
  const id = safeId(bookingId);
  const ref = doc(db, 'bookings', id);
  let snapExists = false;
  let currentStatus = '';
  let currentPayment = 'demo_paid';
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    snapExists = true;
    currentStatus = String(snap.data().status || '');
    currentPayment = String(snap.data().paymentStatus || 'demo_paid');
  } catch {
    return false;
  }
  if (!snapExists) return false;
  if (['completed', 'cancelled', 'declined'].includes(currentStatus)) return false;

  const nextPaymentStatus =
    status === 'cancelled' || status === 'declined' ? 'refunded' : currentPayment;
  try {
    await updateDoc(ref, {
      status,
      paymentStatus: nextPaymentStatus,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${id}`);
  }
}

export async function fetchPublicReviewsFromFirestore(revieweeId?: string): Promise<Review[]> {
  try {
    const q = revieweeId
      ? query(
          collection(db, 'reviews'),
          where('isPublic', '==', true),
          where('revieweeId', '==', safeId(revieweeId)),
          limit(100),
        )
      : query(collection(db, 'reviews'), where('isPublic', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id),
        bookingId: String(data.bookingId),
        reviewerId: String(data.reviewerUid),
        reviewerName: String(data.reviewerName),
        revieweeId: String(data.revieweeId),
        reviewerRole: (data.reviewerRole as 'traveler' | 'guide') || 'traveler',
        rating: Number(data.rating || 5),
        comment: String(data.comment || ''),
        createdAt: tsToIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function createReviewInFirestore(
  reviewerUid: string,
  review: Review,
): Promise<boolean> {
  const bookingId = safeId(review.bookingId);
  try {
    const bSnap = await getDoc(doc(db, 'bookings', bookingId));
    if (!bSnap.exists()) return false;
  } catch {
    return false;
  }

  const id = safeId(review.id);
  try {
    await setDoc(doc(db, 'reviews', id), {
      id,
      bookingId,
      reviewerUid: safeId(reviewerUid),
      reviewerName: clampStr(review.reviewerName, 100),
      revieweeId: safeId(review.revieweeId),
      reviewerRole: review.reviewerRole,
      rating: Math.min(5, Math.max(1, Math.round(review.rating))),
      comment: clampStr(review.comment, 600),
      isPublic: true,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function createReportInFirestore(
  reporterUid: string,
  report: SafetyReport,
): Promise<void> {
  const id = safeId(report.id);
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      reporterUid: safeId(reporterUid),
      reporterName: clampStr(report.reporterName, 100),
      reportedUserId: safeId(report.reportedUserId),
      reportedUserName: clampStr(report.reportedUserName, 100),
      bookingId: report.bookingId ? safeId(report.bookingId) : null,
      reporterRole: report.reporterRole,
      category: clampStr(report.category, 100),
      description: clampStr(report.description, 800),
      status: 'open',
      adminNotes: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}

export async function fetchPublishedExperiencePacksFromFirestore(): Promise<ExperiencePack[]> {
  try {
    const q = query(
      collection(db, 'experiencePacks'),
      where('isPublished', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id),
        destinationId: String(data.destinationId),
        title: String(data.title),
        description: String(data.description),
        durationHours: Number(data.durationHours || 4),
        basePriceInr: Number(data.basePriceInr || 1000),
        platformFeeInr: Number(data.platformFeeInr || 120),
        meetingPointName: String(data.meetingPointName),
        meetingLat: Number(data.meetingLat || 0),
        meetingLng: Number(data.meetingLng || 0),
        isLayoverFriendly: Boolean(data.isLayoverFriendly),
        isSample: false,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'experiencePacks');
  }
}

export async function fetchAdminCollectionsFromFirestore(): Promise<{
  verificationRequests: VerificationRequest[];
  reports: SafetyReport[];
  bookings: Booking[];
  guides: GuideProfile[];
  experiencePacks: ExperiencePack[];
}> {
  try {
    const [verSnap, repSnap, bkSnap, gSnap, packSnap] = await Promise.all([
      getDocs(query(collection(db, 'verificationRequests'), limit(100))),
      getDocs(query(collection(db, 'reports'), limit(100))),
      getDocs(query(collection(db, 'bookings'), limit(100))),
      getDocs(query(collection(db, 'guideProfiles'), limit(100))),
      getDocs(query(collection(db, 'experiencePacks'), limit(100))),
    ]);

    return {
      verificationRequests: verSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id),
          guideId: String(data.guideId),
          guideName: String(data.guideName),
          collegeName: String(data.collegeName),
          studentIdStoragePath: String(data.studentIdStoragePath),
          selfieStoragePath: String(data.selfieStoragePath),
          simulatedMatchScore: Number(data.simulatedMatchScore || 0),
          simulatedMatchLabel: String(data.simulatedMatchLabel || ''),
          status: (data.status as VerificationRequest['status']) || 'pending',
          adminReviewerId: typeof data.adminReviewerUid === 'string' ? data.adminReviewerUid : null,
          rejectionReason: typeof data.rejectionReason === 'string' ? data.rejectionReason : null,
          submittedAt: tsToIso(data.submittedAt),
          reviewedAt: data.reviewedAt ? tsToIso(data.reviewedAt) : null,
        };
      }),
      reports: repSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id),
          reporterId: String(data.reporterUid),
          reporterName: String(data.reporterName),
          reportedUserId: String(data.reportedUserId),
          reportedUserName: String(data.reportedUserName),
          bookingId: typeof data.bookingId === 'string' ? data.bookingId : null,
          reporterRole: (data.reporterRole as 'traveler' | 'guide') || 'traveler',
          category: String(data.category),
          description: String(data.description),
          status: (data.status as SafetyReport['status']) || 'open',
          adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : null,
          createdAt: tsToIso(data.createdAt),
        };
      }),
      bookings: bkSnap.docs.map((d) => docToBooking(d.data())),
      guides: gSnap.docs.map((d) => docToGuideProfile(d.data())),
      experiencePacks: packSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id),
          destinationId: String(data.destinationId),
          title: String(data.title),
          description: String(data.description),
          durationHours: Number(data.durationHours || 4),
          basePriceInr: Number(data.basePriceInr || 1000),
          platformFeeInr: Number(data.platformFeeInr || 120),
          meetingPointName: String(data.meetingPointName),
          meetingLat: Number(data.meetingLat || 0),
          meetingLng: Number(data.meetingLng || 0),
          isLayoverFriendly: Boolean(data.isLayoverFriendly),
          isSample: false,
        };
      }),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_collections');
  }
}

export async function decideVerificationInFirestore(
  adminUid: string,
  vr: VerificationRequest,
  action: 'approved' | 'rejected' | 'resubmit_requested',
  rejectionReason: string | null,
): Promise<boolean> {
  const vrId = safeId(vr.id);
  const ref = doc(db, 'verificationRequests', vrId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    await updateDoc(ref, {
      status: action,
      adminReviewerUid: safeId(adminUid),
      rejectionReason: action === 'approved' ? null : clampStr(rejectionReason || '', 300),
      reviewedAt: serverTimestamp(),
    });

    if (action === 'approved') {
      const gRef = doc(db, 'guideProfiles', safeId(vr.guideId));
      const gSnap = await getDoc(gRef);
      if (gSnap.exists()) {
        await updateDoc(gRef, {
          verificationLevel: 2,
          verificationBadge: 'verified',
          updatedAt: serverTimestamp(),
        });
      }
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `verificationRequests/${vrId}`);
  }
}

export async function updateReportInFirestore(
  reportId: string,
  status: 'investigating' | 'resolved',
  adminNotes: string,
): Promise<boolean> {
  const id = safeId(reportId);
  const ref = doc(db, 'reports', id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    await updateDoc(ref, {
      status,
      adminNotes: clampStr(adminNotes, 500),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${id}`);
  }
}

export async function createExperiencePackInFirestore(
  adminUid: string,
  pack: ExperiencePack,
): Promise<void> {
  const id = safeId(pack.id);
  try {
    await setDoc(doc(db, 'experiencePacks', id), {
      id,
      destinationId: safeId(pack.destinationId),
      title: clampStr(pack.title, 120),
      description: clampStr(pack.description, 500),
      durationHours: Number(pack.durationHours),
      basePriceInr: Math.max(1, Math.round(pack.basePriceInr)),
      platformFeeInr: Math.max(0, Math.round(pack.platformFeeInr)),
      meetingPointName: clampStr(pack.meetingPointName, 160),
      meetingLat: Number(pack.meetingLat),
      meetingLng: Number(pack.meetingLng),
      isLayoverFriendly: Boolean(pack.isLayoverFriendly),
      isPublished: true,
      createdByUid: safeId(adminUid),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `experiencePacks/${id}`);
  }
}
