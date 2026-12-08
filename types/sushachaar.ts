import { z } from 'zod';

export type UserRole = 'traveler' | 'guide' | 'admin';
export type UiLanguage = 'en' | 'te' | 'hi';
export type TravelerType =
  | 'international'
  | 'domestic'
  | 'nri'
  | 'pilgrim'
  | 'family'
  | 'solo_woman'
  | 'senior'
  | 'layover';
export type DietaryPreference = 'veg' | 'vegan' | 'jain' | 'halal' | 'none';
export type LanguageProficiency = 'basic' | 'conversational' | 'fluent';
export type VerificationBadge = 'basic' | 'verified' | 'trusted';
export type VerificationLevel = 1 | 2 | 3;
export type BookingStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'completed';
export type PaymentMethod = 'demo_upi' | 'demo_card';
export type CostBasis = 'per_person' | 'per_group';

export interface UserRecord {
  id: string;
  role: UserRole;
  email: string | null;
  phone: string | null;
  fullName: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
}

export interface TravelerProfile {
  userId: string;
  nationality: string;
  uiLanguage: UiLanguage;
  preferredGuideLanguage: string;
  travelerType: TravelerType;
  dietary: DietaryPreference;
  accessibilityNeeds: string;
  groupSize: number;
  travelPurpose: string;
}

export interface UsefulPhrase {
  english: string;
  telugu: string;
  teluguTranslit: string;
  hindi: string;
  hindiTranslit: string;
}

export interface VisitorSupportContent {
  arrivalTips: string;
  localTransport: string;
  templeDressCode: string;
  foodAndSpiceGuide: string;
  waterAndHealth: string;
  commonScams: string;
  etiquetteSummary: string;
  airportLayoverInfo: string | null;
  usefulPhrases: UsefulPhrase[];
}

export interface Destination {
  id: string;
  slug: 'hyderabad' | 'visakhapatnam' | 'vijayawada' | 'tirupati' | 'rajahmundry' | 'araku';
  name: string;
  stateRegion: string;
  intro: string;
  bestTimeToVisit: string;
  etiquetteTips: string[];
  festivalNotes: string;
  visitorSupport: VisitorSupportContent;
  lat: number;
  lng: number;
  heroImageUrl: string;
  isSample: boolean;
}

export interface Place {
  id: string;
  destinationId: string;
  name: string;
  category: 'heritage' | 'temple' | 'nature' | 'food' | 'museum' | 'beach';
  description: string;
  estEntryInr: number;
  estDurationMins: number;
  hoursNote: string;
  isBookable: boolean;
  suggestionOnly: boolean;
  lat: number;
  lng: number;
}

export interface CircuitStop {
  id: string;
  circuitId: string;
  placeId: string;
  stopOrder: number;
  notes: string;
}

export interface Circuit {
  id: string;
  destinationId: string;
  title: string;
  summary: string;
  durationLabel: string;
  theme: string;
  recommendedStartTime: string;
  stops: CircuitStop[];
}

export interface ExperiencePack {
  id: string;
  destinationId: string;
  title: string;
  description: string;
  durationHours: number;
  basePriceInr: number;
  platformFeeInr: number;
  meetingPointName: string;
  meetingLat: number;
  meetingLng: number;
  isLayoverFriendly: boolean;
  isSample: boolean;
}

export interface GuideLanguage {
  id: string;
  guideId: string;
  languageCode: string;
  languageName: string;
  proficiency: LanguageProficiency;
}

export interface GuideIntro {
  id: string;
  guideId: string;
  languageCode: string;
  languageName: string;
  introText: string;
  videoUrl: string | null;
  origin: 'guide_written' | 'ai_translated_unverified';
  sourceLanguage: string | null;
  createdAt: string;
}

export interface GuideAvailability {
  id: string;
  guideId: string;
  availableDate: string;
  isAvailable: boolean;
  note: string;
}

export interface GuideProfile {
  userId: string;
  fullName: string;
  destinationId: string;
  homeCity: string;
  collegeName: string;
  collegeEmail: string;
  ageConfirmed18Plus: boolean;
  avatarColor: string;
  verificationLevel: VerificationLevel;
  verificationBadge: VerificationBadge;
  expertise: string[];
  pricePerDayInr: number;
  womenOnlyOption: boolean;
  seniorFriendly: boolean;
  wheelchairSupport: boolean;
  vegFoodKnowledge: boolean;
  pilgrimageExperience: boolean;
  codeOfConductAcceptedAt: string | null;
  avgRating: number;
  completedTripsCount: number;
  baseCityDisclosure: string;
  isSample: boolean;
  languages: GuideLanguage[];
  intros: GuideIntro[];
  availability: GuideAvailability[];
}

export interface ItineraryStop {
  placeId: string | null;
  title: string;
  timeSlot: string;
  entryInr: number;
  foodInr: number;
  transportInr: number;
  costBasis: CostBasis;
  note: string;
  isSuggestionOnly: boolean;
  lat?: number;
  lng?: number;
}

export interface ItineraryDay {
  id: string;
  tripId: string;
  dayNumber: number;
  destinationId: string;
  theme: string;
  stops: ItineraryStop[];
  dayTotalInr: number;
}

export interface TripPlan {
  id: string;
  travelerId: string;
  title: string;
  destinationIds: string[];
  startDate: string;
  endDate: string;
  budgetAmount: number;
  budgetCurrency: 'INR' | 'USD';
  groupSize: number;
  interests: string[];
  dietary: DietaryPreference;
  accessibilityNeeds: string;
  travelerType: TravelerType;
  outputLanguage: string;
  computedTotalInr: number;
  overBudget: boolean;
  attachedGuideId: string | null;
  attachedPackId: string | null;
  days: ItineraryDay[];
  createdAt: string;
}

export interface Booking {
  id: string;
  travelerId: string;
  travelerName: string;
  guideId: string;
  guideName: string;
  destinationId: string;
  destinationName: string;
  experiencePackId: string | null;
  tripId: string | null;
  startDate: string;
  endDate: string;
  groupSize: number;
  preferredLanguage: string;
  travelerType: TravelerType;
  status: BookingStatus;
  meetingPointName: string;
  meetingTime: string;
  meetingLat: number;
  meetingLng: number;
  guideFeeInr: number;
  platformFeeInr: number;
  totalInr: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'demo_paid' | 'refunded';
  trustedShareToken: string;
  checkinReminderEnabled: boolean;
  cancellationPolicyAccepted: boolean;
  createdAt: string;
}

export interface Review {
  id: string;
  bookingId: string;
  reviewerId: string;
  reviewerName: string;
  revieweeId: string;
  reviewerRole: 'traveler' | 'guide';
  rating: number;
  comment: string;
  createdAt: string;
}

export interface VerificationRequest {
  id: string;
  guideId: string;
  guideName: string;
  collegeName: string;
  studentIdStoragePath: string;
  selfieStoragePath: string;
  simulatedMatchScore: number;
  simulatedMatchLabel: string;
  status: 'pending' | 'approved' | 'rejected' | 'resubmit_requested';
  adminReviewerId: string | null;
  rejectionReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface OrientationProgress {
  guideId: string;
  modulesCompleted: string[];
  quizScore: number;
  quizPassed: boolean;
  completedAt: string | null;
}

export interface SafetyReport {
  id: string;
  reporterId: string;
  reporterName: string;
  reportedUserId: string;
  reportedUserName: string;
  bookingId: string | null;
  reporterRole: 'traveler' | 'guide';
  category: string;
  description: string;
  status: 'open' | 'investigating' | 'resolved';
  adminNotes: string | null;
  createdAt: string;
}

export interface EarningRecord {
  id: string;
  bookingId: string;
  guideId: string;
  grossInr: number;
  platformFeeInr: number;
  netGuideInr: number;
  computedAt: string;
}

export interface MatchRequestInput {
  destinationId: string;
  languageName: string;
  travelerType: TravelerType;
  budgetPerDayInr?: number;
  date?: string;
  womenOnly?: boolean;
  dietary?: DietaryPreference;
  accessibilityNeeded?: boolean;
}

export interface ScoredGuide {
  guide: GuideProfile;
  totalScore: number;
  isBestMatch: boolean;
  breakdown: {
    languageScore: number;
    verificationScore: number;
    ratingScore: number;
    budgetScore: number;
    availabilityScore: number;
    travelerFitScore: number;
  };
  matchReasons: string[];
  mismatchNotes: string[];
}

// Zod schemas for API validation
export const RequestOtpSchema = z.object({
  channel: z.enum(['phone', 'email']),
  target: z.string().trim().min(4),
  role: z.enum(['traveler', 'guide', 'admin']),
});

export const VerifyOtpSchema = z.object({
  channel: z.enum(['phone', 'email']),
  target: z.string().trim().min(4),
  code: z.string().trim().min(4).max(8),
  role: z.enum(['traveler', 'guide', 'admin']),
  fullName: z.string().trim().min(2).max(80).optional(),
});

export const MatchQuerySchema = z.object({
  destinationId: z.string().min(1),
  languageName: z.string().min(1),
  travelerType: z.enum([
    'international',
    'domestic',
    'nri',
    'pilgrim',
    'family',
    'solo_woman',
    'senior',
    'layover',
  ]),
  budgetPerDayInr: z.number().positive().optional(),
  date: z.string().optional(),
  womenOnly: z.boolean().optional(),
  dietary: z.enum(['veg', 'vegan', 'jain', 'halal', 'none']).optional(),
  accessibilityNeeded: z.boolean().optional(),
});

export const CreateBookingSchema = z.object({
  travelerId: z.string().min(1),
  guideId: z.string().min(1),
  destinationId: z.string().min(1),
  experiencePackId: z.string().nullable().optional(),
  tripId: z.string().nullable().optional(),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  groupSize: z.number().int().min(1).max(20),
  preferredLanguage: z.string().min(1),
  travelerType: z.enum([
    'international',
    'domestic',
    'nri',
    'pilgrim',
    'family',
    'solo_woman',
    'senior',
    'layover',
  ]),
  meetingPointName: z.string().min(3),
  meetingTime: z.string().min(3),
  meetingLat: z.number(),
  meetingLng: z.number(),
  paymentMethod: z.enum(['demo_upi', 'demo_card']),
  cancellationPolicyAccepted: z.literal(true),
});

export const AiPlanInputSchema = z.object({
  travelerId: z.string().min(1),
  destinationIds: z.array(z.string().min(1)).min(1),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  budgetAmount: z.number().positive(),
  budgetCurrency: z.enum(['INR', 'USD']),
  groupSize: z.number().int().min(1).max(20),
  interests: z.array(z.string()).min(1),
  dietary: z.enum(['veg', 'vegan', 'jain', 'halal', 'none']),
  accessibilityNeeds: z.string().max(240),
  travelerType: z.enum([
    'international',
    'domestic',
    'nri',
    'pilgrim',
    'family',
    'solo_woman',
    'senior',
    'layover',
  ]),
  outputLanguage: z.string().min(2),
});
