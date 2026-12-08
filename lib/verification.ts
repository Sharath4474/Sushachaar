import type { VerificationBadge, VerificationLevel } from '../types/sushachaar';

export interface VerificationEvaluationInput {
  mobileVerified: boolean;
  collegeEmailVerified: boolean;
  adminIdApproved: boolean;
  orientationPassed: boolean;
  codeOfConductAccepted: boolean;
  completedTripsCount: number;
  avgRating: number;
}

export interface VerificationEvaluationResult {
  level: VerificationLevel;
  badge: VerificationBadge;
  trustedAutoAwarded: boolean;
  nextMilestone: string;
}

/**
 * Pure verification-level state machine:
 * - Level 1 Basic: mobile + college email OTP verified
 * - Level 2 Verified: Level 1 + student ID/selfie admin approved + orientation passed + Code of Conduct accepted
 * - Level 3 Trusted: Level 2 + auto-awarded at >= 3 completed trips and average rating >= 4.0
 */
export function evaluateVerificationLevel(
  input: VerificationEvaluationInput,
): VerificationEvaluationResult {
  const level1Ready = input.mobileVerified && input.collegeEmailVerified;
  const level2Ready =
    level1Ready &&
    input.adminIdApproved &&
    input.orientationPassed &&
    input.codeOfConductAccepted;

  if (!level2Ready) {
    const missing: string[] = [];
    if (!input.mobileVerified) missing.push('mobile OTP');
    if (!input.collegeEmailVerified) missing.push('college email OTP');
    if (!input.orientationPassed) missing.push('orientation quiz');
    if (!input.codeOfConductAccepted) missing.push('code of conduct');
    if (!input.adminIdApproved) missing.push('admin ID/selfie approval');

    return {
      level: 1,
      badge: 'basic',
      trustedAutoAwarded: false,
      nextMilestone: `Complete ${missing.join(', ')} to unlock Level 2 Verified.`,
    };
  }

  const trustedAutoAwarded =
    input.completedTripsCount >= 3 && input.avgRating >= 4.0;

  if (trustedAutoAwarded) {
    return {
      level: 3,
      badge: 'trusted',
      trustedAutoAwarded: true,
      nextMilestone: 'Trusted guide status active (3+ completed trips & 4.0+ rating).',
    };
  }

  const tripsRemaining = Math.max(0, 3 - input.completedTripsCount);
  return {
    level: 2,
    badge: 'verified',
    trustedAutoAwarded: false,
    nextMilestone:
      tripsRemaining > 0
        ? `Complete ${tripsRemaining} more trip(s) with 4.0+ rating for auto-Trusted.`
        : 'Maintain 4.0+ average rating to unlock Level 3 Trusted.',
  };
}
