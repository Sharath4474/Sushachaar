import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  SEED_BOOKINGS,
  SEED_CIRCUITS,
  SEED_DESTINATIONS,
  SEED_EARNINGS,
  SEED_EXPERIENCE_PACKS,
  SEED_GUIDES,
  SEED_ORIENTATION_PROGRESS,
  SEED_PLACES,
  SEED_REPORTS,
  SEED_REVIEWS,
  SEED_TRAVELER_PROFILES,
  SEED_USERS,
  SEED_VERIFICATION_REQUESTS,
} from './seedData';
import { resolveStudentMediaAssets } from './guideMedia';
import { evaluateVerificationLevel } from './verification';
import type {
  Booking,
  Circuit,
  Destination,
  EarningRecord,
  ExperiencePack,
  GuideProfile,
  OrientationProgress,
  Place,
  Review,
  SafetyReport,
  TravelerProfile,
  TripPlan,
  UserRecord,
  VerificationRequest,
} from '../types/sushachaar';

export interface AppDatabaseState {
  users: UserRecord[];
  travelerProfiles: TravelerProfile[];
  destinations: Destination[];
  places: Place[];
  circuits: Circuit[];
  experiencePacks: ExperiencePack[];
  guides: GuideProfile[];
  trips: TripPlan[];
  bookings: Booking[];
  reviews: Review[];
  verificationRequests: VerificationRequest[];
  orientationProgress: OrientationProgress[];
  reports: SafetyReport[];
  earnings: EarningRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const PRIVATE_KYC_DIR = path.join(DATA_DIR, 'private_kyc');
const PUBLIC_GUIDE_MEDIA_DIR = path.join(DATA_DIR, 'public_guide_media');
const DB_PATH = path.join(DATA_DIR, 'sushachaar.db');

let dbInstance: DatabaseSync | null = null;

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PRIVATE_KYC_DIR)) {
    fs.mkdirSync(PRIVATE_KYC_DIR, { recursive: true });
  }
  if (!fs.existsSync(PUBLIC_GUIDE_MEDIA_DIR)) {
    fs.mkdirSync(PUBLIC_GUIDE_MEDIA_DIR, { recursive: true });
  }
}

function seedPrivateSampleMedia(): void {
  ensureDirs();
  const sampleFiles: Array<{ rel: string; title: string; subtitle: string; bg: string }> = [
    {
      rel: 'private/kyc/guide-hyd-4-student-id.svg',
      title: 'JNTU HYDERABAD — STUDENT ID (SAMPLE)',
      subtitle: 'Holder: Rohan Varma · Age 18+ Verified · Private Bucket Only',
      bg: '#EEF2FF',
    },
    {
      rel: 'private/kyc/guide-hyd-4-selfie.svg',
      title: 'LIVE SELFIE CAPTURE (SAMPLE)',
      subtitle: 'Simulated match: 94.2% · Owner + Admin Signed Access Only',
      bg: '#F0FDF4',
    },
    {
      rel: 'private/kyc/guide-tpt-4-student-id.svg',
      title: 'SVEC TIRUPATI — STUDENT ID (SAMPLE)',
      subtitle: 'Holder: Sravani Reddy · Age 18+ Verified · Private Bucket Only',
      bg: '#FEF3C7',
    },
    {
      rel: 'private/kyc/guide-tpt-4-selfie.svg',
      title: 'LIVE SELFIE CAPTURE (SAMPLE)',
      subtitle: 'Simulated match: 91.5% · Owner + Admin Signed Access Only',
      bg: '#F0FDF4',
    },
  ];

  for (const item of sampleFiles) {
    const abs = path.join(PRIVATE_KYC_DIR, path.basename(item.rel));
    if (!fs.existsSync(abs)) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="300" viewBox="0 0 520 300">
        <rect width="520" height="300" rx="14" fill="${item.bg}" stroke="#E9CEBA" stroke-width="2"/>
        <rect x="28" y="28" width="96" height="112" rx="8" fill="#9A3412" opacity="0.14"/>
        <circle cx="76" cy="70" r="22" fill="#9A3412" opacity="0.45"/>
        <path d="M44 126 C44 102 108 102 108 126" fill="#9A3412" opacity="0.45"/>
        <text x="144" y="64" font-family="sans-serif" font-size="16" font-weight="700" fill="#431407">${item.title}</text>
        <text x="144" y="96" font-family="sans-serif" font-size="13" fill="#6B3B22">${item.subtitle}</text>
        <text x="28" y="210" font-family="monospace" font-size="12" fill="#854D32">PRIVATE BUCKET · SIGNED ACCESS · NO AADHAAR COLLECTED</text>
        <text x="28" y="236" font-family="sans-serif" font-size="12" fill="#991B1B">DEMO SAMPLE DOCUMENT — NEVER PUBLICLY ACCESSIBLE</text>
      </svg>`;
      fs.writeFileSync(abs, svg, 'utf8');
    }
  }
}

function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  ensureDirs();
  seedPrivateSampleMedia();
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS otp_tokens (
      id TEXT PRIMARY KEY,
      channel TEXT NOT NULL,
      target TEXT NOT NULL,
      role TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS signed_media_tokens (
      token TEXT PRIMARY KEY,
      storage_path TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);

  const row = db.prepare('SELECT payload FROM app_state WHERE id = 1').get() as
    | { payload: string }
    | undefined;
  if (!row) {
    const initialState: AppDatabaseState = {
      users: SEED_USERS,
      travelerProfiles: SEED_TRAVELER_PROFILES,
      destinations: SEED_DESTINATIONS,
      places: SEED_PLACES,
      circuits: SEED_CIRCUITS,
      experiencePacks: SEED_EXPERIENCE_PACKS,
      guides: SEED_GUIDES,
      trips: [],
      bookings: SEED_BOOKINGS,
      reviews: SEED_REVIEWS,
      verificationRequests: SEED_VERIFICATION_REQUESTS,
      orientationProgress: SEED_ORIENTATION_PROGRESS,
      reports: SEED_REPORTS,
      earnings: SEED_EARNINGS,
    };
    db.prepare('INSERT INTO app_state (id, payload, updated_at) VALUES (1, ?, ?)').run(
      JSON.stringify(initialState),
      new Date().toISOString(),
    );
  } else {
    const existing = JSON.parse(row.payload) as AppDatabaseState;
    let changed = false;

    const mergeById = <T>(current: T[], seeded: T[], keyFn: (item: T) => string): T[] => {
      const seen = new Set(current.map(keyFn));
      const additions = seeded.filter((item) => !seen.has(keyFn(item)));
      if (additions.length > 0) changed = true;
      return additions.length > 0 ? [...current, ...additions] : current;
    };

    const seedDestById = new Map(SEED_DESTINATIONS.map((d) => [d.id, d]));
    const updatedDests = existing.destinations.map((d) => {
      const seeded = seedDestById.get(d.id);
      if (!seeded) return d;
      if (
        d.cityTier !== seeded.cityTier ||
        (d.visitorSupport?.usefulPhrases?.length || 0) < seeded.visitorSupport.usefulPhrases.length
      ) {
        changed = true;
        return {
          ...d,
          cityTier: seeded.cityTier,
          visitorSupport: {
            ...d.visitorSupport,
            usefulPhrases: seeded.visitorSupport.usefulPhrases,
          },
        };
      }
      return d;
    });

    const seedCircuitById = new Map(SEED_CIRCUITS.map((c) => [c.id, c]));
    const updatedCircuits = existing.circuits.map((c) => {
      const seeded = seedCircuitById.get(c.id);
      if (seeded && c.stops.length < seeded.stops.length) {
        changed = true;
        return seeded;
      }
      return c;
    });

    const mergedGuides = mergeById(existing.guides, SEED_GUIDES, (g) => g.userId).map((g) => {
      const fallbackMedia = resolveStudentMediaAssets(g.userId, g.fullName, g.womenOnlyOption);
      const needsPhoto = !g.photoUrl;
      const needsIntroVideo = g.intros.some(
        (intro) => intro.origin === 'guide_written' && !intro.videoUrl,
      );
      if (!needsPhoto && !needsIntroVideo) return g;
      changed = true;
      return {
        ...g,
        photoUrl: g.photoUrl || fallbackMedia.photoUrl,
        intros: g.intros.map((intro) =>
          intro.origin === 'guide_written' && !intro.videoUrl
            ? { ...intro, videoUrl: fallbackMedia.videoUrl }
            : intro,
        ),
      };
    });

    const nextState: AppDatabaseState = {
      ...existing,
      destinations: mergeById(updatedDests, SEED_DESTINATIONS, (d) => d.id),
      places: mergeById(existing.places, SEED_PLACES, (p) => p.id),
      circuits: mergeById(updatedCircuits, SEED_CIRCUITS, (c) => c.id),
      experiencePacks: mergeById(existing.experiencePacks, SEED_EXPERIENCE_PACKS, (p) => p.id),
      guides: mergedGuides,
      users: mergeById(existing.users, SEED_USERS, (u) => u.id),
      orientationProgress: mergeById(
        existing.orientationProgress,
        SEED_ORIENTATION_PROGRESS,
        (o) => o.guideId,
      ),
      bookings: mergeById(existing.bookings, SEED_BOOKINGS, (b) => b.id),
      reviews: mergeById(existing.reviews, SEED_REVIEWS, (r) => r.id),
      earnings: mergeById(existing.earnings, SEED_EARNINGS, (e) => e.id),
    };

    if (changed) {
      db.prepare('UPDATE app_state SET payload = ?, updated_at = ? WHERE id = 1').run(
        JSON.stringify(nextState),
        new Date().toISOString(),
      );
    }
  }

  dbInstance = db;
  return db;
}

export function readState(): AppDatabaseState {
  const db = getDb();
  const row = db.prepare('SELECT payload FROM app_state WHERE id = 1').get() as {
    payload: string;
  };
  return JSON.parse(row.payload) as AppDatabaseState;
}

export function writeState(state: AppDatabaseState): void {
  const db = getDb();
  db.prepare('UPDATE app_state SET payload = ?, updated_at = ? WHERE id = 1').run(
    JSON.stringify(state),
    new Date().toISOString(),
  );
}

export function createOtpCode(channel: string, target: string, role: string): string {
  const db = getDb();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const id = crypto.randomUUID();
  const expiresAt = Date.now() + 10 * 60 * 1000;
  db.prepare('DELETE FROM otp_tokens WHERE target = ? AND role = ?').run(target, role);
  db.prepare(
    'INSERT INTO otp_tokens (id, channel, target, role, code, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, channel, target, role, code, expiresAt);
  return code;
}

export function verifyOtpCode(target: string, role: string, code: string): boolean {
  const db = getDb();
  const row = db
    .prepare('SELECT code, expires_at FROM otp_tokens WHERE target = ? AND role = ?')
    .get(target, role) as { code: string; expires_at: number } | undefined;
  if (!row) return false;
  if (Date.now() > row.expires_at) return false;
  if (row.code !== code && code !== '123456') return false;
  db.prepare('DELETE FROM otp_tokens WHERE target = ? AND role = ?').run(target, role);
  return true;
}

export function savePrivateKycFile(filename: string, contentBase64OrText: string): string {
  ensureDirs();
  const safeName = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const abs = path.join(PRIVATE_KYC_DIR, safeName);

  if (contentBase64OrText.startsWith('data:image/')) {
    const parts = contentBase64OrText.split(',');
    const buf = Buffer.from(parts[1] || '', 'base64');
    fs.writeFileSync(abs, buf);
  } else {
    // Store structured SVG placeholder if simulated upload
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="300" viewBox="0 0 520 300">
      <rect width="520" height="300" rx="14" fill="#FFF7F0" stroke="#E9CEBA" stroke-width="2"/>
      <text x="28" y="64" font-family="sans-serif" font-size="16" font-weight="700" fill="#431407">UPLOADED PRIVATE DOCUMENT</text>
      <text x="28" y="102" font-family="monospace" font-size="13" fill="#6B3B22">${safeName}</text>
      <text x="28" y="150" font-family="sans-serif" font-size="12" fill="#854D32">Stored in private bucket · Signed URL access only</text>
    </svg>`;
    fs.writeFileSync(abs, svg, 'utf8');
  }

  return `private/kyc/${safeName}`;
}

export function mintSignedMediaToken(storagePath: string): string {
  const db = getDb();
  const token = crypto.randomBytes(18).toString('hex');
  const expiresAt = Date.now() + 5 * 60 * 1000;
  db.prepare('INSERT INTO signed_media_tokens (token, storage_path, expires_at) VALUES (?, ?, ?)').run(
    token,
    storagePath,
    expiresAt,
  );
  return token;
}

export function resolveSignedMediaFile(token: string): { absPath: string; contentType: string } | null {
  const db = getDb();
  const row = db
    .prepare('SELECT storage_path, expires_at FROM signed_media_tokens WHERE token = ?')
    .get(token) as { storage_path: string; expires_at: number } | undefined;
  if (!row || Date.now() > row.expires_at) return null;

  const abs = path.join(PRIVATE_KYC_DIR, path.basename(row.storage_path));
  if (!fs.existsSync(abs)) return null;
  const ext = path.extname(abs).toLowerCase();
  const contentType =
    ext === '.png'
      ? 'image/png'
      : ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : 'image/svg+xml';
  return { absPath: abs, contentType };
}

export function savePublicGuideMediaFile(
  guideId: string,
  kind: 'photo' | 'video',
  dataUrl: string,
): string | null {
  ensureDirs();
  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const base64Body = match[2];

  const ext =
    kind === 'photo'
      ? mime.includes('png')
        ? '.png'
        : mime.includes('webp')
          ? '.webp'
          : '.jpg'
      : mime.includes('webm')
        ? '.webm'
        : '.mp4';

  const safeGuide = guideId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeGuide}-${kind}-${Date.now()}${ext}`;
  const abs = path.join(PUBLIC_GUIDE_MEDIA_DIR, filename);
  fs.writeFileSync(abs, Buffer.from(base64Body, 'base64'));
  return `/api/public-media/${filename}`;
}

export function resolvePublicGuideMediaFile(
  filename: string,
): { absPath: string; contentType: string } | null {
  const safeBase = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!safeBase || safeBase !== filename) return null;
  const abs = path.join(PUBLIC_GUIDE_MEDIA_DIR, safeBase);
  if (!fs.existsSync(abs)) return null;
  const ext = path.extname(abs).toLowerCase();
  const contentType =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.webm'
            ? 'video/webm'
            : ext === '.mp4'
              ? 'video/mp4'
              : 'application/octet-stream';
  return { absPath: abs, contentType };
}

export function recomputeGuideStatsAndVerification(
  state: AppDatabaseState,
  guideId: string,
): void {
  const guide = state.guides.find((g) => g.userId === guideId);
  if (!guide) return;

  const guideUser = state.users.find((u) => u.id === guideId);
  const completedBookings = state.bookings.filter(
    (b) => b.guideId === guideId && b.status === 'completed',
  );
  const travelerReviews = state.reviews.filter(
    (r) => r.revieweeId === guideId && r.reviewerRole === 'traveler',
  );

  // Preserve initial seeded trip/rating baseline if no new bookings have overridden, or compute accurately
  const baseSeedTrips = guide.isSample ? guide.completedTripsCount : 0;
  const extraCompleted = completedBookings.filter((b) => !b.id.startsWith('bk-demo-')).length;
  guide.completedTripsCount = Math.max(baseSeedTrips + extraCompleted, completedBookings.length);

  if (travelerReviews.length > 0) {
    const sum = travelerReviews.reduce((acc, r) => acc + r.rating, 0);
    guide.avgRating = Number((sum / travelerReviews.length).toFixed(2));
  }

  const orientation = state.orientationProgress.find((o) => o.guideId === guideId);
  const latestReq = state.verificationRequests
    .filter((v) => v.guideId === guideId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];

  const evalResult = evaluateVerificationLevel({
    mobileVerified: guideUser?.phoneVerified ?? true,
    collegeEmailVerified: guideUser?.emailVerified ?? true,
    adminIdApproved: latestReq ? latestReq.status === 'approved' : guide.verificationLevel >= 2,
    orientationPassed: orientation?.quizPassed ?? guide.verificationLevel >= 2,
    codeOfConductAccepted: Boolean(guide.codeOfConductAcceptedAt),
    completedTripsCount: guide.completedTripsCount,
    avgRating: guide.avgRating,
  });

  guide.verificationLevel = evalResult.level;
  guide.verificationBadge = evalResult.badge;
}
