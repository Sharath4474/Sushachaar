import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { computeTripBudget } from './lib/budget';
import { CANCELLATION_POLICY_TEXT, ORIENTATION_QUIZ_QUESTIONS } from './lib/config';
import {
  generateItineraryWithGemini,
  regenerateSingleDayWithGemini,
  translateGuideIntroWithGemini,
} from './lib/gemini';
import { rankGuidesForTraveler } from './lib/matching';
import {
  createOtpCode,
  mintSignedMediaToken,
  readState,
  recomputeGuideStatsAndVerification,
  resolvePublicGuideMediaFile,
  resolveSignedMediaFile,
  savePrivateKycFile,
  savePublicGuideMediaFile,
  verifyOtpCode,
  writeState,
} from './lib/store';
import { resolveStudentMediaAssets } from './lib/guideMedia';
import {
  AiPlanInputSchema,
  CreateBookingSchema,
  MatchQuerySchema,
  RequestOtpSchema,
  VerifyOtpSchema,
  type BookingStatus,
  type ItineraryDay,
  type ItineraryStop,
  type TripPlan,
} from './types/sushachaar';

dotenv.config();

async function bootstrapServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'sushachaar-api' });
  });

  // --- AUTH & OTP ---
  app.post('/api/auth/request-otp', (req, res) => {
    const parsed = RequestOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    }
    const { channel, target, role } = parsed.data;
    const code = createOtpCode(channel, target.toLowerCase(), role);
    return res.json({
      ok: true,
      message: `OTP generated for ${target}. In demo mode, enter ${code} (or 123456).`,
      demoOtpCode: code,
    });
  });

  app.post('/api/auth/verify-otp', (req, res) => {
    const parsed = VerifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid OTP payload' });
    }
    const { channel, target, code, role, fullName } = parsed.data;
    const normalized = target.toLowerCase();
    const valid = verifyOtpCode(normalized, role, code);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid or expired OTP code. Use the demo code or 123456.' });
    }

    const state = readState();
    let user = state.users.find(
      (u) =>
        u.role === role &&
        ((channel === 'email' && u.email?.toLowerCase() === normalized) ||
          (channel === 'phone' && u.phone?.toLowerCase() === normalized)),
    );

    if (!user) {
      user = {
        id: `user-${role}-${crypto.randomUUID().slice(0, 8)}`,
        role,
        email: channel === 'email' ? normalized : null,
        phone: channel === 'phone' ? normalized : null,
        fullName: fullName || (role === 'admin' ? 'Platform Admin' : 'New Sushachaar User'),
        emailVerified: channel === 'email',
        phoneVerified: channel === 'phone',
        createdAt: new Date().toISOString(),
      };
      state.users.push(user);

      if (role === 'traveler') {
        state.travelerProfiles.push({
          userId: user.id,
          nationality: '',
          uiLanguage: 'en',
          preferredGuideLanguage: 'English',
          travelerType: 'domestic',
          dietary: 'none',
          accessibilityNeeds: '',
          groupSize: 2,
          travelPurpose: 'City exploration',
        });
      }
      writeState(state);
    }

    const travelerProfile = state.travelerProfiles.find((p) => p.userId === user.id) ?? null;
    return res.json({ user, travelerProfile });
  });

  app.get('/api/users/demo-accounts', (_req, res) => {
    const state = readState();
    const traveler = state.users.find((u) => u.id === 'user-traveler-demo');
    const guide = state.users.find((u) => u.id === 'guide-hyd-1');
    const admin = state.users.find((u) => u.id === 'user-admin-demo');
    const travelerProfile = state.travelerProfiles.find((p) => p.userId === 'user-traveler-demo');
    res.json({ traveler, guide, admin, travelerProfile });
  });

  app.patch('/api/profile/traveler', (req, res) => {
    const schema = z.object({
      userId: z.string().min(1),
      nationality: z.string().optional(),
      uiLanguage: z.enum(['en', 'te', 'hi']).optional(),
      preferredGuideLanguage: z.string().optional(),
      travelerType: z
        .enum(['general', 'international', 'domestic', 'nri', 'pilgrim', 'family', 'solo_woman', 'senior', 'layover'])
        .optional(),
      dietary: z.enum(['veg', 'vegan', 'jain', 'halal', 'none']).optional(),
      accessibilityNeeds: z.string().optional(),
      groupSize: z.number().int().min(1).max(20).optional(),
      travelPurpose: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update' });
    }
    const state = readState();
    let profile = state.travelerProfiles.find((p) => p.userId === parsed.data.userId);
    if (!profile) {
      profile = {
        userId: parsed.data.userId,
        nationality: '',
        uiLanguage: 'en',
        preferredGuideLanguage: 'English',
        travelerType: 'domestic',
        dietary: 'none',
        accessibilityNeeds: '',
        groupSize: 2,
        travelPurpose: '',
      };
      state.travelerProfiles.push(profile);
    }
    Object.assign(profile, parsed.data);
    writeState(state);
    return res.json({ profile });
  });

  // --- DESTINATIONS & CATALOG ---
  app.get('/api/destinations', (_req, res) => {
    const state = readState();
    const enriched = state.destinations.map((d) => ({
      ...d,
      placesCount: state.places.filter((p) => p.destinationId === d.id).length,
      guidesCount: state.guides.filter((g) => g.destinationId === d.id).length,
      packsCount: state.experiencePacks.filter((p) => p.destinationId === d.id).length,
      circuitsCount: state.circuits.filter((c) => c.destinationId === d.id).length,
    }));
    res.json({ destinations: enriched });
  });

  app.get('/api/destinations/:slug', (req, res) => {
    const state = readState();
    const destination = state.destinations.find(
      (d) => d.slug === req.params.slug || d.id === req.params.slug,
    );
    if (!destination) {
      return res.status(404).json({ error: 'Destination not found' });
    }
    const places = state.places.filter((p) => p.destinationId === destination.id);
    const circuits = state.circuits.filter((c) => c.destinationId === destination.id);
    const experiencePacks = state.experiencePacks.filter((p) => p.destinationId === destination.id);
    const guides = state.guides.filter((g) => g.destinationId === destination.id);
    res.json({ destination, places, circuits, experiencePacks, guides });
  });

  // --- MATCHING & GUIDES ---
  app.get('/api/guides', (req, res) => {
    const state = readState();
    const destinationId = typeof req.query.destinationId === 'string' ? req.query.destinationId : null;
    const guides = destinationId
      ? state.guides.filter((g) => g.destinationId === destinationId)
      : state.guides;
    res.json({ guides });
  });

  app.post('/api/guides/match', (req, res) => {
    const parsed = MatchQuerySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid match parameters' });
    }
    const state = readState();
    const result = rankGuidesForTraveler(state.guides, parsed.data);
    res.json(result);
  });

  app.get('/api/guides/:id', (req, res) => {
    const state = readState();
    const guide = state.guides.find((g) => g.userId === req.params.id);
    if (!guide) {
      return res.status(404).json({ error: 'Guide not found' });
    }
    const destination = state.destinations.find((d) => d.id === guide.destinationId) ?? null;
    const reviews = state.reviews.filter((r) => r.revieweeId === guide.userId);
    const packs = state.experiencePacks.filter((p) => p.destinationId === guide.destinationId);
    res.json({
      guide,
      destination,
      reviews,
      packs,
      cancellationPolicy: CANCELLATION_POLICY_TEXT,
    });
  });

  // --- BOOKINGS, DEMO PAYMENTS & REVIEWS ---
  app.get('/api/bookings', (req, res) => {
    const state = readState();
    const userId = typeof req.query.userId === 'string' ? req.query.userId : null;
    const role = typeof req.query.role === 'string' ? req.query.role : null;

    let bookings = state.bookings;
    if (userId && role === 'traveler') {
      bookings = bookings.filter((b) => b.travelerId === userId);
    } else if (userId && role === 'guide') {
      bookings = bookings.filter((b) => b.guideId === userId);
    }
    const reviews = state.reviews;
    res.json({ bookings, reviews });
  });

  app.post('/api/bookings', (req, res) => {
    const parsed = CreateBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid booking data' });
    }
    const data = parsed.data;
    const state = readState();
    const guide = state.guides.find((g) => g.userId === data.guideId);
    const traveler = state.users.find((u) => u.id === data.travelerId);
    const destination = state.destinations.find((d) => d.id === data.destinationId);
    if (!guide || !destination) {
      return res.status(404).json({ error: 'Guide or destination not found' });
    }

    const pack = data.experiencePackId
      ? state.experiencePacks.find((p) => p.id === data.experiencePackId)
      : null;

    const guideFeeInr = pack ? pack.basePriceInr : guide.pricePerDayInr;
    const platformFeeInr = pack ? pack.platformFeeInr : Math.round(guideFeeInr * 0.12);
    const totalInr = guideFeeInr + platformFeeInr;

    const booking = {
      id: `bk-${crypto.randomUUID().slice(0, 8)}`,
      travelerId: data.travelerId,
      travelerName: traveler?.fullName || 'Sample Traveler',
      guideId: guide.userId,
      guideName: guide.fullName,
      destinationId: destination.id,
      destinationName: destination.name,
      experiencePackId: pack?.id ?? null,
      tripId: data.tripId ?? null,
      startDate: data.startDate,
      endDate: data.endDate,
      groupSize: data.groupSize,
      preferredLanguage: data.preferredLanguage,
      travelerType: data.travelerType,
      status: 'pending' as BookingStatus,
      meetingPointName: data.meetingPointName,
      meetingTime: data.meetingTime,
      meetingLat: data.meetingLat,
      meetingLng: data.meetingLng,
      guideFeeInr,
      platformFeeInr,
      totalInr,
      paymentMethod: data.paymentMethod,
      paymentStatus: 'demo_paid' as const,
      trustedShareToken: `share-${crypto.randomBytes(4).toString('hex')}`,
      checkinReminderEnabled: true,
      cancellationPolicyAccepted: true,
      createdAt: new Date().toISOString(),
    };

    state.bookings.unshift(booking);
    writeState(state);
    return res.status(201).json({ booking });
  });

  app.patch('/api/bookings/:id/status', (req, res) => {
    const schema = z.object({
      status: z.enum(['accepted', 'declined', 'cancelled', 'completed']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid status update' });
    }

    const state = readState();
    const booking = state.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    booking.status = parsed.data.status;
    if (booking.status === 'cancelled' || booking.status === 'declined') {
      booking.paymentStatus = 'refunded';
    }

    // Earnings computed ONLY from COMPLETED bookings
    if (booking.status === 'completed') {
      const existingEarning = state.earnings.find((e) => e.bookingId === booking.id);
      if (!existingEarning) {
        state.earnings.push({
          id: `earn-${crypto.randomUUID().slice(0, 8)}`,
          bookingId: booking.id,
          guideId: booking.guideId,
          grossInr: booking.totalInr,
          platformFeeInr: booking.platformFeeInr,
          netGuideInr: booking.guideFeeInr,
          computedAt: new Date().toISOString(),
        });
      }
      recomputeGuideStatsAndVerification(state, booking.guideId);
    }

    writeState(state);
    return res.json({ booking });
  });

  app.post('/api/reviews', (req, res) => {
    const schema = z.object({
      bookingId: z.string().min(1),
      reviewerId: z.string().min(1),
      reviewerRole: z.enum(['traveler', 'guide']),
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(3).max(600),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review' });
    }

    const state = readState();
    const booking = state.bookings.find((b) => b.id === parsed.data.bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    if (booking.status !== 'completed') {
      return res.status(400).json({ error: 'Reviews can only be submitted after trip completion.' });
    }

    const existing = state.reviews.find(
      (r) => r.bookingId === booking.id && r.reviewerId === parsed.data.reviewerId,
    );
    if (existing) {
      return res.status(400).json({ error: 'You have already submitted a review for this booking.' });
    }

    const reviewer = state.users.find((u) => u.id === parsed.data.reviewerId);
    const revieweeId =
      parsed.data.reviewerRole === 'traveler' ? booking.guideId : booking.travelerId;

    const review = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      bookingId: booking.id,
      reviewerId: parsed.data.reviewerId,
      reviewerName:
        reviewer?.fullName ||
        (parsed.data.reviewerRole === 'traveler' ? booking.travelerName : booking.guideName),
      revieweeId,
      reviewerRole: parsed.data.reviewerRole,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      createdAt: new Date().toISOString(),
    };

    state.reviews.unshift(review);
    recomputeGuideStatsAndVerification(state, booking.guideId);
    writeState(state);

    return res.status(201).json({ review });
  });

  // --- SAFETY, REPORTS & TRUSTED SHARE ---
  app.post('/api/reports', (req, res) => {
    const schema = z.object({
      reporterId: z.string().min(1),
      reportedUserId: z.string().min(1),
      bookingId: z.string().nullable().optional(),
      reporterRole: z.enum(['traveler', 'guide']),
      category: z.string().min(2),
      description: z.string().trim().min(5).max(800),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid report' });
    }

    const state = readState();
    const reporter = state.users.find((u) => u.id === parsed.data.reporterId);
    const reported = state.users.find((u) => u.id === parsed.data.reportedUserId);

    const report = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      reporterId: parsed.data.reporterId,
      reporterName: reporter?.fullName || 'Platform User',
      reportedUserId: parsed.data.reportedUserId,
      reportedUserName: reported?.fullName || 'Platform Member',
      bookingId: parsed.data.bookingId ?? null,
      reporterRole: parsed.data.reporterRole,
      category: parsed.data.category,
      description: parsed.data.description,
      status: 'open' as const,
      adminNotes: null,
      createdAt: new Date().toISOString(),
    };
    state.reports.unshift(report);
    writeState(state);
    return res.status(201).json({ report });
  });

  app.get('/api/safety/share/:token', (req, res) => {
    const state = readState();
    const booking = state.bookings.find((b) => b.trustedShareToken === req.params.token);
    if (!booking) {
      return res.status(404).json({ error: 'Trusted share link not found' });
    }
    const guide = state.guides.find((g) => g.userId === booking.guideId);
    return res.json({
      demoLabel: 'Trusted Contact Trip Share (Demo Page)',
      travelerName: booking.travelerName,
      guideName: booking.guideName,
      guideCollege: guide?.collegeName || 'Verified College',
      guideBadge: guide?.verificationBadge || 'verified',
      destinationName: booking.destinationName,
      meetingPointName: booking.meetingPointName,
      meetingTime: booking.meetingTime,
      startDate: booking.startDate,
      status: booking.status,
      checkinReminderEnabled: booking.checkinReminderEnabled,
    });
  });

  // --- GUIDE DASHBOARD & ONBOARDING ---
  app.get('/api/guide/me', (req, res) => {
    const guideId = typeof req.query.guideId === 'string' ? req.query.guideId : 'guide-hyd-1';
    const state = readState();
    const guide = state.guides.find((g) => g.userId === guideId);
    if (!guide) {
      return res.status(404).json({ error: 'Guide profile not found' });
    }
    const bookings = state.bookings.filter((b) => b.guideId === guideId);
    const earnings = state.earnings.filter((e) => e.guideId === guideId);
    const reviews = state.reviews.filter((r) => r.revieweeId === guideId);
    const orientation =
      state.orientationProgress.find((o) => o.guideId === guideId) ?? {
        guideId,
        modulesCompleted: [],
        quizScore: 0,
        quizPassed: false,
        completedAt: null,
      };
    const verificationRequests = state.verificationRequests.filter((v) => v.guideId === guideId);
    res.json({ guide, bookings, earnings, reviews, orientation, verificationRequests });
  });

  app.post('/api/guide/onboarding', (req, res) => {
    const schema = z.object({
      userId: z.string().optional(),
      fullName: z.string().trim().min(2),
      phone: z.string().trim().min(8),
      collegeEmail: z.string().email(),
      collegeName: z.string().trim().min(3),
      destinationId: z.string().min(1),
      homeCity: z.string().trim().min(2),
      ageConfirmed18Plus: z.literal(true),
      pricePerDayInr: z.number().int().min(400).max(10000),
      expertise: z.array(z.string()).min(1),
      languages: z
        .array(
          z.object({
            languageName: z.string().min(2),
            proficiency: z.enum(['basic', 'conversational', 'fluent']),
          }),
        )
        .min(1),
      womenOnlyOption: z.boolean(),
      seniorFriendly: z.boolean(),
      wheelchairSupport: z.boolean(),
      vegFoodKnowledge: z.boolean(),
      pilgrimageExperience: z.boolean(),
      codeOfConductAccepted: z.literal(true),
      mobileOtpVerified: z.boolean().default(true),
      collegeEmailOtpVerified: z.boolean().default(true),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid guide details' });
    }
    const d = parsed.data;
    const state = readState();
    const guideId = d.userId || `guide-new-${crypto.randomUUID().slice(0, 8)}`;

    let user = state.users.find((u) => u.id === guideId);
    if (!user) {
      user = {
        id: guideId,
        role: 'guide',
        email: d.collegeEmail.toLowerCase(),
        phone: d.phone,
        fullName: d.fullName,
        emailVerified: d.collegeEmailOtpVerified,
        phoneVerified: d.mobileOtpVerified,
        createdAt: new Date().toISOString(),
      };
      state.users.push(user);
    } else {
      user.fullName = d.fullName;
      user.email = d.collegeEmail.toLowerCase();
      user.phone = d.phone;
      user.emailVerified = d.collegeEmailOtpVerified;
      user.phoneVerified = d.mobileOtpVerified;
    }

    const dest = state.destinations.find((destItem) => destItem.id === d.destinationId);
    const disclosure =
      dest?.slug === 'araku'
        ? 'Based in Visakhapatnam — operates organized Araku day-trip packs.'
        : dest?.slug === 'tirupati'
          ? 'Language & navigation companion only — no temple darshan ticket brokering.'
          : '';

    let guide = state.guides.find((g) => g.userId === guideId);
    const mappedLanguages = d.languages.map((l, idx) => ({
      id: `gl-${guideId}-${idx}`,
      guideId,
      languageCode: l.languageName.slice(0, 2).toLowerCase(),
      languageName: l.languageName,
      proficiency: l.proficiency,
    }));

    if (!guide) {
      const defaultMedia = resolveStudentMediaAssets(guideId, d.fullName, d.womenOnlyOption);
      guide = {
        userId: guideId,
        fullName: d.fullName,
        destinationId: d.destinationId,
        homeCity: d.homeCity,
        collegeName: d.collegeName,
        collegeEmail: d.collegeEmail.toLowerCase(),
        ageConfirmed18Plus: true,
        avatarColor: '#9A3412',
        photoUrl: defaultMedia.photoUrl,
        verificationLevel: 1,
        verificationBadge: 'basic',
        expertise: d.expertise,
        pricePerDayInr: d.pricePerDayInr,
        womenOnlyOption: d.womenOnlyOption,
        seniorFriendly: d.seniorFriendly,
        wheelchairSupport: d.wheelchairSupport,
        vegFoodKnowledge: d.vegFoodKnowledge,
        pilgrimageExperience: d.pilgrimageExperience,
        codeOfConductAcceptedAt: new Date().toISOString(),
        avgRating: 0,
        completedTripsCount: 0,
        baseCityDisclosure: disclosure,
        isSample: false,
        languages: mappedLanguages,
        intros: [],
        availability: [],
      };
      state.guides.unshift(guide);
    } else {
      guide.fullName = d.fullName;
      guide.destinationId = d.destinationId;
      guide.homeCity = d.homeCity;
      guide.collegeName = d.collegeName;
      guide.collegeEmail = d.collegeEmail.toLowerCase();
      guide.expertise = d.expertise;
      guide.pricePerDayInr = d.pricePerDayInr;
      guide.womenOnlyOption = d.womenOnlyOption;
      guide.seniorFriendly = d.seniorFriendly;
      guide.wheelchairSupport = d.wheelchairSupport;
      guide.vegFoodKnowledge = d.vegFoodKnowledge;
      guide.pilgrimageExperience = d.pilgrimageExperience;
      guide.codeOfConductAcceptedAt = guide.codeOfConductAcceptedAt || new Date().toISOString();
      guide.languages = mappedLanguages;
      guide.baseCityDisclosure = disclosure;
    }

    recomputeGuideStatsAndVerification(state, guideId);
    writeState(state);
    return res.json({ guide, user });
  });

  app.post('/api/guide/orientation', (req, res) => {
    const schema = z.object({
      guideId: z.string().min(1),
      modulesCompleted: z.array(z.string()),
      answers: z.record(z.string(), z.number().int()),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid orientation payload' });
    }

    let correct = 0;
    for (const q of ORIENTATION_QUIZ_QUESTIONS) {
      if (parsed.data.answers[q.id] === q.correctIndex) {
        correct++;
      }
    }
    const quizScore = Math.round((correct / ORIENTATION_QUIZ_QUESTIONS.length) * 100);
    const quizPassed = quizScore >= 75 && parsed.data.modulesCompleted.length >= 3;

    const state = readState();
    let progress = state.orientationProgress.find((o) => o.guideId === parsed.data.guideId);
    if (!progress) {
      progress = {
        guideId: parsed.data.guideId,
        modulesCompleted: parsed.data.modulesCompleted,
        quizScore,
        quizPassed,
        completedAt: quizPassed ? new Date().toISOString() : null,
      };
      state.orientationProgress.push(progress);
    } else {
      progress.modulesCompleted = parsed.data.modulesCompleted;
      progress.quizScore = quizScore;
      progress.quizPassed = quizPassed;
      progress.completedAt = quizPassed ? new Date().toISOString() : null;
    }

    recomputeGuideStatsAndVerification(state, parsed.data.guideId);
    writeState(state);
    return res.json({ progress });
  });

  app.post('/api/guide/verification', (req, res) => {
    const schema = z.object({
      guideId: z.string().min(1),
      guideName: z.string().optional(),
      collegeName: z.string().optional(),
      studentIdImage: z.string().min(5),
      selfieImage: z.string().min(5),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Both student ID photo and live selfie are required.' });
    }

    const state = readState();
    const guide = state.guides.find((g) => g.userId === parsed.data.guideId);

    const studentIdPath = savePrivateKycFile(
      `${parsed.data.guideId}-student-id.png`,
      parsed.data.studentIdImage,
    );
    const selfiePath = savePrivateKycFile(
      `${parsed.data.guideId}-selfie.png`,
      parsed.data.selfieImage,
    );

    const simulatedMatchScore = Number((89 + Math.random() * 9).toFixed(1));
    const request = {
      id: `ver-${crypto.randomUUID().slice(0, 8)}`,
      guideId: guide?.userId || parsed.data.guideId,
      guideName: guide?.fullName || parsed.data.guideName || 'Student Guide',
      collegeName: guide?.collegeName || parsed.data.collegeName || 'Verified College',
      studentIdStoragePath: studentIdPath,
      selfieStoragePath: selfiePath,
      simulatedMatchScore,
      simulatedMatchLabel: `Simulated face/name check (${simulatedMatchScore}% match) — requires human Admin approval`,
      status: 'pending' as const,
      adminReviewerId: null,
      rejectionReason: null,
      submittedAt: new Date().toISOString(),
      reviewedAt: null,
    };

    if (guide) {
      state.verificationRequests.unshift(request);
      writeState(state);
    }
    return res.status(201).json({ request });
  });

  app.post('/api/guide/intros', (req, res) => {
    const schema = z.object({
      guideId: z.string().min(1),
      languageName: z.string().min(2),
      introText: z.string().trim().min(10).max(1200),
      videoUrl: z.string().nullable().optional(),
      origin: z.enum(['guide_written', 'ai_translated_unverified']).default('guide_written'),
      sourceLanguage: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid intro payload' });
    }

    const state = readState();
    const guide = state.guides.find((g) => g.userId === parsed.data.guideId);
    if (!guide) {
      return res.status(404).json({ error: 'Guide not found' });
    }

    const code = parsed.data.languageName.slice(0, 2).toLowerCase();
    const intro = {
      id: `intro-${crypto.randomUUID().slice(0, 8)}`,
      guideId: guide.userId,
      languageCode: code,
      languageName: parsed.data.languageName,
      introText: parsed.data.introText,
      videoUrl: parsed.data.videoUrl ?? null,
      origin: parsed.data.origin,
      sourceLanguage: parsed.data.sourceLanguage ?? null,
      createdAt: new Date().toISOString(),
    };

    guide.intros = guide.intros.filter(
      (i) => !(i.languageName === intro.languageName && i.origin === intro.origin),
    );
    guide.intros.push(intro);
    writeState(state);
    return res.json({ intro, intros: guide.intros });
  });

  app.post('/api/guide/media', (req, res) => {
    const schema = z.object({
      guideId: z.string().min(1),
      languageName: z.string().min(2).optional(),
      photoDataUrl: z.string().optional(),
      videoDataUrl: z.string().optional(),
      videoUrl: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid media payload' });
    }
    const state = readState();
    const guide = state.guides.find((g) => g.userId === parsed.data.guideId);

    let savedPhotoUrl: string | undefined;
    if (parsed.data.photoDataUrl) {
      const savedPhoto = savePublicGuideMediaFile(parsed.data.guideId, 'photo', parsed.data.photoDataUrl);
      if (!savedPhoto) {
        return res.status(400).json({ error: 'Invalid photo format. Upload PNG, JPG, or WEBP.' });
      }
      savedPhotoUrl = savedPhoto;
      if (guide) guide.photoUrl = savedPhoto;
    }

    let nextVideoUrl = parsed.data.videoUrl ?? undefined;
    if (parsed.data.videoDataUrl) {
      const savedVideo = savePublicGuideMediaFile(parsed.data.guideId, 'video', parsed.data.videoDataUrl);
      if (!savedVideo) {
        return res.status(400).json({ error: 'Invalid video format. Upload MP4 or WEBM.' });
      }
      nextVideoUrl = savedVideo;
    }

    if (guide && nextVideoUrl !== undefined) {
      const targetLang = parsed.data.languageName || guide.languages[0]?.languageName || 'English';
      const existingIntro =
        guide.intros.find((i) => i.languageName === targetLang && i.origin === 'guide_written') ||
        guide.intros.find((i) => i.origin === 'guide_written');
      if (existingIntro) {
        existingIntro.videoUrl = nextVideoUrl;
      } else {
        guide.intros.push({
          id: `intro-${crypto.randomUUID().slice(0, 8)}`,
          guideId: guide.userId,
          languageCode: targetLang.slice(0, 2).toLowerCase(),
          languageName: targetLang,
          introText: `Verified ${guide.homeCity} student companion fluent in ${targetLang}.`,
          videoUrl: nextVideoUrl,
          origin: 'guide_written',
          sourceLanguage: null,
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (guide) {
      writeState(state);
    }
    return res.json({
      guide: guide ?? null,
      photoUrl: savedPhotoUrl ?? null,
      videoUrl: nextVideoUrl ?? null,
      languageName: parsed.data.languageName ?? 'English',
    });
  });

  app.get('/api/public-media/:filename', (req, res) => {
    const resolved = resolvePublicGuideMediaFile(req.params.filename);
    if (!resolved) {
      return res.status(404).json({ error: 'Media file not found' });
    }
    res.setHeader('Content-Type', resolved.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(resolved.absPath);
  });

  app.patch('/api/guide/availability', (req, res) => {
    const schema = z.object({
      guideId: z.string().min(1),
      availableDate: z.string().min(8),
      isAvailable: z.boolean(),
      note: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid availability payload' });
    }

    const state = readState();
    const guide = state.guides.find((g) => g.userId === parsed.data.guideId);
    if (!guide) {
      return res.status(404).json({ error: 'Guide not found' });
    }
    const existing = guide.availability.find((a) => a.availableDate === parsed.data.availableDate);
    if (existing) {
      existing.isAvailable = parsed.data.isAvailable;
      existing.note = parsed.data.note ?? '';
    } else {
      guide.availability.push({
        id: `ga-${crypto.randomUUID().slice(0, 8)}`,
        guideId: guide.userId,
        availableDate: parsed.data.availableDate,
        isAvailable: parsed.data.isAvailable,
        note: parsed.data.note ?? '',
      });
    }
    writeState(state);
    return res.json({ availability: guide.availability });
  });

  // --- GEMINI AI TRIP PLANNER & TRANSLATION ---
  app.get('/api/trips', (req, res) => {
    const travelerId = typeof req.query.travelerId === 'string' ? req.query.travelerId : null;
    const state = readState();
    const trips = travelerId
      ? state.trips.filter((t) => t.travelerId === travelerId)
      : state.trips;
    res.json({ trips });
  });

  app.post('/api/ai/plan', async (req, res) => {
    const parsed = AiPlanInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid planner parameters' });
    }
    const input = parsed.data;
    const state = readState();
    const selectedDests = state.destinations.filter((d) => input.destinationIds.includes(d.id));
    if (selectedDests.length === 0) {
      return res.status(400).json({ error: 'Select at least one valid destination.' });
    }
    const relevantPlaces = state.places.filter((p) => input.destinationIds.includes(p.destinationId));

    const startMs = Date.parse(input.startDate);
    const endMs = Date.parse(input.endDate);
    const rawDays = Number.isFinite(startMs) && Number.isFinite(endMs)
      ? Math.max(1, Math.min(7, Math.round((endMs - startMs) / 86400000) + 1))
      : 2;

    try {
      const generated = await generateItineraryWithGemini({
        destinations: selectedDests,
        places: relevantPlaces,
        startDate: input.startDate,
        endDate: input.endDate,
        numDays: rawDays,
        budgetAmount: input.budgetAmount,
        budgetCurrency: input.budgetCurrency,
        groupSize: input.groupSize,
        interests: input.interests,
        dietary: input.dietary,
        accessibilityNeeds: input.accessibilityNeeds,
        travelerType: input.travelerType,
        outputLanguage: input.outputLanguage,
      });

      const tripId = `trip-${crypto.randomUUID().slice(0, 8)}`;
      const days: ItineraryDay[] = generated.days.map((d, index) => {
        const dest =
          selectedDests.find((sd) => sd.slug === d.destinationSlug) ??
          selectedDests[index % selectedDests.length];
        const enrichedStops: ItineraryStop[] = d.stops.map((s) => {
          const matchedPlace = s.placeId
            ? relevantPlaces.find((p) => p.id === s.placeId)
            : relevantPlaces.find((p) => p.name.toLowerCase() === s.title.toLowerCase());
          return {
            ...s,
            placeId: matchedPlace?.id ?? s.placeId ?? null,
            lat: matchedPlace?.lat ?? dest.lat,
            lng: matchedPlace?.lng ?? dest.lng,
            isSuggestionOnly: matchedPlace?.suggestionOnly ?? s.isSuggestionOnly,
          };
        });
        return {
          id: `day-${tripId}-${d.dayNumber}`,
          tripId,
          dayNumber: d.dayNumber,
          destinationId: dest.id,
          theme: d.theme,
          stops: enrichedStops,
          dayTotalInr: 0,
        };
      });

      const budgetResult = computeTripBudget({
        days,
        groupSize: input.groupSize,
        budgetAmount: input.budgetAmount,
        budgetCurrency: input.budgetCurrency,
      });

      for (const d of days) {
        d.dayTotalInr =
          budgetResult.dayTotalsInr.find((dt) => dt.dayNumber === d.dayNumber)?.totalInr ?? 0;
      }

      const trip: TripPlan = {
        id: tripId,
        travelerId: input.travelerId,
        title: generated.title,
        destinationIds: input.destinationIds,
        startDate: input.startDate,
        endDate: input.endDate,
        budgetAmount: input.budgetAmount,
        budgetCurrency: input.budgetCurrency,
        groupSize: input.groupSize,
        interests: input.interests,
        dietary: input.dietary,
        accessibilityNeeds: input.accessibilityNeeds,
        travelerType: input.travelerType,
        outputLanguage: input.outputLanguage,
        computedTotalInr: budgetResult.computedTotalInr,
        overBudget: budgetResult.overBudget,
        attachedGuideId: null,
        attachedPackId: null,
        days,
        createdAt: new Date().toISOString(),
      };

      state.trips.unshift(trip);
      writeState(state);
      return res.status(201).json({ trip, budget: budgetResult });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate trip plan with Gemini.';
      return res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai/plan/regenerate-day', async (req, res) => {
    const schema = z.object({
      tripId: z.string().min(1),
      dayNumber: z.number().int().min(1),
      feedback: z.string().optional(),
      tripSnapshot: z.any().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid regenerate request' });
    }
    const state = readState();
    const stateTrip = state.trips.find((t) => t.id === parsed.data.tripId);
    const snapshot =
      parsed.data.tripSnapshot &&
      typeof parsed.data.tripSnapshot === 'object' &&
      Array.isArray(parsed.data.tripSnapshot.days)
        ? (parsed.data.tripSnapshot as TripPlan)
        : undefined;
    const trip = stateTrip || snapshot;
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }
    const day = trip.days.find((d) => d.dayNumber === parsed.data.dayNumber);
    if (!day) {
      return res.status(404).json({ error: 'Itinerary day not found' });
    }
    const dest = state.destinations.find((d) => d.id === day.destinationId);
    if (!dest) {
      return res.status(404).json({ error: 'Destination not found' });
    }
    const places = state.places.filter((p) => p.destinationId === dest.id);

    try {
      const updated = await regenerateSingleDayWithGemini({
        destination: dest,
        places,
        dayNumber: day.dayNumber,
        existingDay: day,
        groupSize: trip.groupSize,
        dietary: trip.dietary,
        interests: trip.interests,
        outputLanguage: trip.outputLanguage,
        feedback: parsed.data.feedback,
      });

      day.theme = updated.theme;
      day.stops = updated.stops.map((s) => {
        const matchedPlace = s.placeId
          ? places.find((p) => p.id === s.placeId)
          : places.find((p) => p.name.toLowerCase() === s.title.toLowerCase());
        return {
          ...s,
          placeId: matchedPlace?.id ?? s.placeId ?? null,
          lat: matchedPlace?.lat ?? dest.lat,
          lng: matchedPlace?.lng ?? dest.lng,
          isSuggestionOnly: matchedPlace?.suggestionOnly ?? s.isSuggestionOnly,
        };
      });

      const budgetResult = computeTripBudget({
        days: trip.days,
        groupSize: trip.groupSize,
        budgetAmount: trip.budgetAmount,
        budgetCurrency: trip.budgetCurrency,
      });
      for (const d of trip.days) {
        d.dayTotalInr =
          budgetResult.dayTotalsInr.find((dt) => dt.dayNumber === d.dayNumber)?.totalInr ?? 0;
      }
      trip.computedTotalInr = budgetResult.computedTotalInr;
      trip.overBudget = budgetResult.overBudget;

      if (stateTrip) {
        writeState(state);
      }
      return res.json({ trip, budget: budgetResult });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to regenerate day with Gemini.';
      return res.status(502).json({ error: msg });
    }
  });

  app.patch('/api/trips/:id', (req, res) => {
    const schema = z.object({
      budgetAmount: z.number().positive().optional(),
      budgetCurrency: z.enum(['INR', 'USD']).optional(),
      interests: z.array(z.string()).optional(),
      attachedGuideId: z.string().nullable().optional(),
      attachedPackId: z.string().nullable().optional(),
      days: z
        .array(
          z.object({
            id: z.string(),
            dayNumber: z.number().int(),
            destinationId: z.string(),
            theme: z.string(),
            stops: z.array(
              z.object({
                placeId: z.string().nullable(),
                title: z.string().min(1),
                timeSlot: z.string(),
                entryInr: z.number().min(0),
                foodInr: z.number().min(0),
                transportInr: z.number().min(0),
                costBasis: z.enum(['per_person', 'per_group']),
                note: z.string(),
                isSuggestionOnly: z.boolean(),
                lat: z.number().optional(),
                lng: z.number().optional(),
              }),
            ),
          }),
        )
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid trip edit' });
    }

    const state = readState();
    const trip = state.trips.find((t) => t.id === req.params.id);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    if (typeof parsed.data.budgetAmount === 'number') trip.budgetAmount = parsed.data.budgetAmount;
    if (parsed.data.budgetCurrency) trip.budgetCurrency = parsed.data.budgetCurrency;
    if (parsed.data.interests) trip.interests = parsed.data.interests;
    if (parsed.data.attachedGuideId !== undefined) trip.attachedGuideId = parsed.data.attachedGuideId;
    if (parsed.data.attachedPackId !== undefined) trip.attachedPackId = parsed.data.attachedPackId;
    if (parsed.data.days) {
      trip.days = parsed.data.days.map((d) => ({ ...d, tripId: trip.id, dayTotalInr: 0 }));
    }

    const budgetResult = computeTripBudget({
      days: trip.days,
      groupSize: trip.groupSize,
      budgetAmount: trip.budgetAmount,
      budgetCurrency: trip.budgetCurrency,
    });
    for (const d of trip.days) {
      d.dayTotalInr =
        budgetResult.dayTotalsInr.find((dt) => dt.dayNumber === d.dayNumber)?.totalInr ?? 0;
    }
    trip.computedTotalInr = budgetResult.computedTotalInr;
    trip.overBudget = budgetResult.overBudget;

    writeState(state);
    return res.json({ trip, budget: budgetResult });
  });

  app.post('/api/ai/translate-intro', async (req, res) => {
    const schema = z.object({
      guideId: z.string().min(1),
      sourceText: z.string().min(10),
      sourceLanguage: z.string().min(2),
      targetLanguage: z.string().min(2),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid translation request' });
    }

    const state = readState();
    const guide = state.guides.find((g) => g.userId === parsed.data.guideId);

    try {
      const translated = await translateGuideIntroWithGemini({
        sourceText: parsed.data.sourceText,
        sourceLanguage: parsed.data.sourceLanguage,
        targetLanguage: parsed.data.targetLanguage,
      });

      const intro = {
        id: `intro-ai-${crypto.randomUUID().slice(0, 8)}`,
        guideId: guide?.userId || parsed.data.guideId,
        languageCode: parsed.data.targetLanguage.slice(0, 2).toLowerCase(),
        languageName: parsed.data.targetLanguage,
        introText: translated,
        videoUrl: null,
        origin: 'ai_translated_unverified' as const,
        sourceLanguage: parsed.data.sourceLanguage,
        createdAt: new Date().toISOString(),
      };

      if (guide) {
        guide.intros = guide.intros.filter(
          (i) => !(i.languageName === intro.languageName && i.origin === 'ai_translated_unverified'),
        );
        guide.intros.push(intro);
        writeState(state);
      }
      return res.json({ intro, intros: guide ? guide.intros : [intro] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Translation failed.';
      return res.status(502).json({ error: msg });
    }
  });

  // --- ADMIN ROUTES & PRIVATE SIGNED MEDIA ---
  app.get('/api/admin/overview', (_req, res) => {
    const state = readState();
    const uniqueLanguages = new Set<string>();
    state.guides.forEach((g) => g.languages.forEach((l) => uniqueLanguages.add(l.languageName)));

    const totalTripsCompleted = state.guides.reduce((sum, g) => sum + g.completedTripsCount, 0);
    const ratedGuides = state.guides.filter((g) => g.avgRating > 0);
    const averageRating =
      ratedGuides.length > 0
        ? Number((ratedGuides.reduce((s, g) => s + g.avgRating, 0) / ratedGuides.length).toFixed(2))
        : 0;
    const totalStudentEarningsInr = state.earnings.reduce((s, e) => s + e.netGuideInr, 0);
    const studentsEarningCount = new Set(state.earnings.map((e) => e.guideId)).size;

    const destinationDemand = state.destinations.map((d) => ({
      destinationId: d.id,
      name: d.name,
      bookingsCount: state.bookings.filter((b) => b.destinationId === d.id).length,
      guidesCount: state.guides.filter((g) => g.destinationId === d.id).length,
    }));

    res.json({
      impact: {
        studentsEarningCount,
        totalStudentEarningsInr,
        languagesOfferedCount: uniqueLanguages.size,
        languagesOffered: Array.from(uniqueLanguages),
        tripsCompleted: totalTripsCompleted,
        averageRating,
        destinationDemand,
      },
      guides: state.guides,
      bookings: state.bookings,
      reviews: state.reviews,
      reports: state.reports,
      verificationRequests: state.verificationRequests,
      destinations: state.destinations,
      places: state.places,
      experiencePacks: state.experiencePacks,
    });
  });

  app.get('/api/admin/verifications/:id/signed-media', (req, res) => {
    const role = req.header('x-sushachaar-role');
    const requesterId = req.header('x-sushachaar-user-id');
    const state = readState();
    const reqItem = state.verificationRequests.find((v) => v.id === req.params.id);
    const fallbackIdPath = typeof req.query.studentIdStoragePath === 'string' ? req.query.studentIdStoragePath : '';
    const fallbackSelfiePath = typeof req.query.selfieStoragePath === 'string' ? req.query.selfieStoragePath : '';
    if (!reqItem && !(fallbackIdPath && fallbackSelfiePath)) {
      return res.status(404).json({ error: 'Verification request not found' });
    }
    if (role !== 'admin' && reqItem && requesterId !== reqItem.guideId) {
      return res.status(403).json({ error: 'Forbidden: private verification media is restricted to owner and admin.' });
    }
    const studentIdToken = mintSignedMediaToken(reqItem?.studentIdStoragePath || fallbackIdPath);
    const selfieToken = mintSignedMediaToken(reqItem?.selfieStoragePath || fallbackSelfiePath);
    return res.json({
      studentIdSignedUrl: `/api/private-media/${studentIdToken}`,
      selfieSignedUrl: `/api/private-media/${selfieToken}`,
      expiresInSeconds: 300,
    });
  });

  app.get('/api/private-media/:token', (req, res) => {
    const resolved = resolveSignedMediaFile(req.params.token);
    if (!resolved) {
      return res.status(403).json({ error: 'Signed media token invalid or expired' });
    }
    res.setHeader('Content-Type', resolved.contentType);
    res.setHeader('Cache-Control', 'private, no-store');
    fs.createReadStream(resolved.absPath).pipe(res);
  });

  app.patch('/api/admin/verifications/:id', (req, res) => {
    const schema = z.object({
      action: z.enum(['approved', 'rejected', 'resubmit_requested']),
      rejectionReason: z.string().nullable().optional(),
      adminReviewerId: z.string().default('user-admin-demo'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid verification decision' });
    }

    const state = readState();
    const reqItem = state.verificationRequests.find((v) => v.id === req.params.id);
    if (!reqItem) {
      return res.status(404).json({ error: 'Verification request not found' });
    }

    if (
      (parsed.data.action === 'rejected' || parsed.data.action === 'resubmit_requested') &&
      !parsed.data.rejectionReason?.trim()
    ) {
      return res.status(400).json({ error: 'Please include a clear reason for rejection or resubmission.' });
    }

    reqItem.status = parsed.data.action;
    reqItem.rejectionReason = parsed.data.rejectionReason?.trim() || null;
    reqItem.adminReviewerId = parsed.data.adminReviewerId;
    reqItem.reviewedAt = new Date().toISOString();

    recomputeGuideStatsAndVerification(state, reqItem.guideId);
    writeState(state);
    const updatedGuide = state.guides.find((g) => g.userId === reqItem.guideId);
    return res.json({ verificationRequest: reqItem, guide: updatedGuide });
  });

  app.patch('/api/admin/reports/:id', (req, res) => {
    const schema = z.object({
      status: z.enum(['open', 'investigating', 'resolved']),
      adminNotes: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid report update' });
    }

    const state = readState();
    const report = state.reports.find((r) => r.id === req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }
    report.status = parsed.data.status;
    if (parsed.data.adminNotes !== undefined) report.adminNotes = parsed.data.adminNotes;
    writeState(state);
    return res.json({ report });
  });

  app.post('/api/admin/catalog/pack', (req, res) => {
    const schema = z.object({
      destinationId: z.string().min(1),
      title: z.string().trim().min(3),
      description: z.string().trim().min(10),
      durationHours: z.number().positive(),
      basePriceInr: z.number().int().positive(),
      platformFeeInr: z.number().int().min(0),
      meetingPointName: z.string().trim().min(3),
      isLayoverFriendly: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid pack details' });
    }
    const state = readState();
    const dest = state.destinations.find((d) => d.id === parsed.data.destinationId);
    if (!dest) {
      return res.status(404).json({ error: 'Destination not found' });
    }
    const pack = {
      id: `pack-${crypto.randomUUID().slice(0, 8)}`,
      destinationId: dest.id,
      title: parsed.data.title,
      description: parsed.data.description,
      durationHours: parsed.data.durationHours,
      basePriceInr: parsed.data.basePriceInr,
      platformFeeInr: parsed.data.platformFeeInr,
      meetingPointName: parsed.data.meetingPointName,
      meetingLat: dest.lat,
      meetingLng: dest.lng,
      isLayoverFriendly: parsed.data.isLayoverFriendly,
      isSample: false,
    };
    state.experiencePacks.unshift(pack);
    writeState(state);
    return res.status(201).json({ pack });
  });

  // --- VITE / STATIC SERVING ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('Sushachaar server listening on http://0.0.0.0:3000');
  });
}

bootstrapServer();
