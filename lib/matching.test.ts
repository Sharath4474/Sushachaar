import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterGuidesByLanguage,
  hasPlaceAndLanguageSelected,
  rankGuidesForTraveler,
  scoreGuideMatch,
} from './matching';
import type { GuideProfile } from '../types/sushachaar';

const makeGuide = (overrides: Partial<GuideProfile>): GuideProfile => ({
  userId: 'guide-1',
  fullName: 'Sample Guide',
  destinationId: 'dest-hyd',
  homeCity: 'Hyderabad',
  collegeName: 'Osmania University',
  collegeEmail: 'guide@osmania.ac.in',
  ageConfirmed18Plus: true,
  avatarColor: '#9A3412',
  verificationLevel: 2,
  verificationBadge: 'verified',
  expertise: ['heritage', 'food'],
  pricePerDayInr: 1200,
  womenOnlyOption: false,
  seniorFriendly: false,
  wheelchairSupport: false,
  vegFoodKnowledge: true,
  pilgrimageExperience: false,
  codeOfConductAcceptedAt: '2026-01-01T00:00:00Z',
  avgRating: 4.5,
  completedTripsCount: 2,
  baseCityDisclosure: '',
  isSample: true,
  languages: [
    {
      id: 'gl-1',
      guideId: 'guide-1',
      languageCode: 'en',
      languageName: 'English',
      proficiency: 'fluent',
    },
  ],
  intros: [],
  availability: [
    {
      id: 'ga-1',
      guideId: 'guide-1',
      availableDate: '2026-12-15',
      isAvailable: true,
      note: '',
    },
  ],
  ...overrides,
});

test('language match carries highest weight and separates Best Matches from Other Guides', () => {
  const fluentJapanese = makeGuide({
    userId: 'g-jp',
    fullName: 'Ananya (Sample)',
    verificationLevel: 3,
    verificationBadge: 'trusted',
    avgRating: 4.9,
    completedTripsCount: 6,
    languages: [
      { id: 'l1', guideId: 'g-jp', languageCode: 'ja', languageName: 'Japanese', proficiency: 'fluent' },
      { id: 'l2', guideId: 'g-jp', languageCode: 'en', languageName: 'English', proficiency: 'fluent' },
    ],
  });

  const englishOnly = makeGuide({
    userId: 'g-en',
    fullName: 'Karthik (Sample)',
    verificationLevel: 3,
    verificationBadge: 'trusted',
    avgRating: 4.9,
    completedTripsCount: 7,
    languages: [
      { id: 'l3', guideId: 'g-en', languageCode: 'en', languageName: 'English', proficiency: 'fluent' },
    ],
  });

  const result = rankGuidesForTraveler([englishOnly, fluentJapanese], {
    destinationId: 'dest-hyd',
    languageName: 'Japanese',
    travelerType: 'international',
    budgetPerDayInr: 1500,
    date: '2026-12-15',
  });

  assert.equal(result.bestMatches.length, 1);
  assert.equal(result.bestMatches[0].guide.userId, 'g-jp');
  assert.equal(result.otherGuides.length, 1);
  assert.equal(result.otherGuides[0].guide.userId, 'g-en');
  assert.ok(result.bestMatches[0].totalScore > result.otherGuides[0].totalScore);
});

test('women-only filter puts non-women-only guides into Other Available Guides without hiding them', () => {
  const womanGuide = makeGuide({
    userId: 'g-w',
    womenOnlyOption: true,
  });
  const maleGuide = makeGuide({
    userId: 'g-m',
    womenOnlyOption: false,
  });

  const result = rankGuidesForTraveler([maleGuide, womanGuide], {
    destinationId: 'dest-hyd',
    languageName: 'English',
    travelerType: 'solo_woman',
    womenOnly: true,
    budgetPerDayInr: 1500,
  });

  assert.equal(result.bestMatches.map((m) => m.guide.userId).includes('g-w'), true);
  assert.equal(result.otherGuides.map((m) => m.guide.userId).includes('g-m'), true);
});

test('budget and proficiency influence score deterministically', () => {
  const affordableFluent = makeGuide({ userId: 'g1', pricePerDayInr: 1000 });
  const expensiveBasic = makeGuide({
    userId: 'g2',
    pricePerDayInr: 3500,
    languages: [
      { id: 'l-b', guideId: 'g2', languageCode: 'en', languageName: 'English', proficiency: 'basic' },
    ],
  });

  const s1 = scoreGuideMatch(affordableFluent, {
    destinationId: 'dest-hyd',
    languageName: 'English',
    travelerType: 'domestic',
    budgetPerDayInr: 1200,
  });
  const s2 = scoreGuideMatch(expensiveBasic, {
    destinationId: 'dest-hyd',
    languageName: 'English',
    travelerType: 'domestic',
    budgetPerDayInr: 1200,
  });

  assert.ok(s1.totalScore > s2.totalScore);
  assert.equal(s1.breakdown.budgetScore, 10);
  assert.equal(s2.breakdown.budgetScore, 0);
});

test('no student guides are returned until both place and language are selected', () => {
  const guides = [makeGuide({ userId: 'g1' })];

  assert.equal(hasPlaceAndLanguageSelected('', 'English'), false);
  assert.equal(hasPlaceAndLanguageSelected('dest-hyd', ''), false);
  assert.equal(hasPlaceAndLanguageSelected('dest-hyd', 'English'), true);

  const missingPlace = rankGuidesForTraveler(guides, {
    destinationId: '',
    languageName: 'English',
    travelerType: 'international',
  });
  assert.equal(missingPlace.bestMatches.length, 0);
  assert.equal(missingPlace.otherGuides.length, 0);

  const missingLang = rankGuidesForTraveler(guides, {
    destinationId: 'dest-hyd',
    languageName: '',
    travelerType: 'international',
  });
  assert.equal(missingLang.bestMatches.length, 0);
  assert.equal(missingLang.otherGuides.length, 0);

  assert.equal(filterGuidesByLanguage(guides, '').length, 0);
  assert.equal(filterGuidesByLanguage(guides, 'English').length, 1);
});

test('general traveler type validates and matches local student guides cleanly', async () => {
  const { MatchQuerySchema } = await import('../types/sushachaar');
  const parsed = MatchQuerySchema.safeParse({
    destinationId: 'dest-hyd',
    languageName: 'English',
    travelerType: 'general',
  });
  assert.equal(parsed.success, true);

  const guide = makeGuide({ userId: 'g-gen' });
  const result = rankGuidesForTraveler([guide], {
    destinationId: 'dest-hyd',
    languageName: 'English',
    travelerType: 'general',
  });
  assert.equal(result.bestMatches.length, 1);
  assert.equal(result.bestMatches[0].guide.userId, 'g-gen');
});

