import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateVerificationLevel } from './verification';

test('Level 1 Basic applies until all Level 2 prerequisites including admin approval are satisfied', () => {
  const pendingAdmin = evaluateVerificationLevel({
    mobileVerified: true,
    collegeEmailVerified: true,
    adminIdApproved: false,
    orientationPassed: true,
    codeOfConductAccepted: true,
    completedTripsCount: 4,
    avgRating: 4.8,
  });

  assert.equal(pendingAdmin.level, 1);
  assert.equal(pendingAdmin.badge, 'basic');
  assert.equal(pendingAdmin.trustedAutoAwarded, false);
});

test('Level 2 Verified holds until 3+ completed trips AND >= 4.0 rating', () => {
  const twoTrips = evaluateVerificationLevel({
    mobileVerified: true,
    collegeEmailVerified: true,
    adminIdApproved: true,
    orientationPassed: true,
    codeOfConductAccepted: true,
    completedTripsCount: 2,
    avgRating: 4.9,
  });

  assert.equal(twoTrips.level, 2);
  assert.equal(twoTrips.badge, 'verified');
  assert.equal(twoTrips.trustedAutoAwarded, false);

  const lowRating = evaluateVerificationLevel({
    mobileVerified: true,
    collegeEmailVerified: true,
    adminIdApproved: true,
    orientationPassed: true,
    codeOfConductAccepted: true,
    completedTripsCount: 5,
    avgRating: 3.9,
  });

  assert.equal(lowRating.level, 2);
  assert.equal(lowRating.badge, 'verified');
});

test('Level 3 Trusted auto-awards at >= 3 completed trips and >= 4.0 average rating', () => {
  const trusted = evaluateVerificationLevel({
    mobileVerified: true,
    collegeEmailVerified: true,
    adminIdApproved: true,
    orientationPassed: true,
    codeOfConductAccepted: true,
    completedTripsCount: 3,
    avgRating: 4.0,
  });

  assert.equal(trusted.level, 3);
  assert.equal(trusted.badge, 'trusted');
  assert.equal(trusted.trustedAutoAwarded, true);
});
