import type {
  GuideProfile,
  LanguageProficiency,
  MatchRequestInput,
  ScoredGuide,
} from '../types/sushachaar';

const PROFICIENCY_SCORE: Record<LanguageProficiency, number> = {
  fluent: 45,
  conversational: 34,
  basic: 22,
};

/**
 * Pure deterministic matching engine for Sushachaar.
 * Score breakdown (100 points max):
 *  - Language match (highest weight): up to 45 pts
 *  - Verification level: up to 15 pts (Level 3 = 15, Level 2 = 10, Level 1 = 4)
 *  - Rating: up to 12 pts
 *  - Price within budget: up to 10 pts
 *  - Availability: up to 10 pts
 *  - Traveler-type fit: up to 8 pts
 */
export function scoreGuideMatch(
  guide: GuideProfile,
  input: MatchRequestInput,
): ScoredGuide {
  const reasons: string[] = [];
  const mismatchNotes: string[] = [];

  const targetLang = input.languageName.trim().toLowerCase();
  const matchedLang = guide.languages.find(
    (l) => l.languageName.toLowerCase() === targetLang || l.languageCode.toLowerCase() === targetLang,
  );
  const englishLang = guide.languages.find((l) => l.languageName.toLowerCase() === 'english');

  let languageScore = 0;
  if (matchedLang) {
    languageScore = PROFICIENCY_SCORE[matchedLang.proficiency];
    reasons.push(`Speaks ${matchedLang.languageName} (${matchedLang.proficiency})`);
  } else if (englishLang && targetLang !== 'english') {
    languageScore = 10;
    mismatchNotes.push(`Does not speak ${input.languageName}; speaks English (${englishLang.proficiency})`);
  } else {
    mismatchNotes.push(`Does not list ${input.languageName}`);
  }

  let verificationScore = 4;
  if (guide.verificationLevel === 3) {
    verificationScore = 15;
    reasons.push('Level 3 Trusted guide');
  } else if (guide.verificationLevel === 2) {
    verificationScore = 10;
    reasons.push('Level 2 College-Verified');
  } else {
    mismatchNotes.push('Level 1 Basic verification (pending ID review)');
  }

  const ratingScore =
    guide.avgRating > 0 ? Math.round((Math.min(guide.avgRating, 5) / 5) * 12) : 6;
  if (guide.avgRating >= 4.5) {
    reasons.push(`${guide.avgRating.toFixed(1)} rating (${guide.completedTripsCount} trips)`);
  }

  let budgetScore = 8;
  if (typeof input.budgetPerDayInr === 'number' && input.budgetPerDayInr > 0) {
    if (guide.pricePerDayInr <= input.budgetPerDayInr) {
      budgetScore = 10;
      reasons.push(`Within ₹${input.budgetPerDayInr.toLocaleString('en-IN')}/day budget`);
    } else if (guide.pricePerDayInr <= input.budgetPerDayInr * 1.2) {
      budgetScore = 5;
      mismatchNotes.push('Slightly above target daily budget');
    } else {
      budgetScore = 0;
      mismatchNotes.push('Above target daily budget');
    }
  }

  let availabilityScore = 7;
  if (input.date) {
    const slot = guide.availability.find((a) => a.availableDate === input.date);
    if (slot) {
      if (slot.isAvailable) {
        availabilityScore = 10;
        reasons.push(`Available on ${input.date}`);
      } else {
        availabilityScore = 0;
        mismatchNotes.push(`Marked unavailable on ${input.date}`);
      }
    } else {
      availabilityScore = 8;
    }
  } else if (guide.availability.some((a) => a.isAvailable)) {
    availabilityScore = 10;
  }

  let travelerFitScore = 0;
  if (input.womenOnly || input.travelerType === 'solo_woman') {
    if (guide.womenOnlyOption) {
      travelerFitScore += 4;
      reasons.push('Women-only friendly option');
    } else {
      mismatchNotes.push('Not marked as women-only guide');
    }
  } else {
    travelerFitScore += 2;
  }

  if (input.travelerType === 'pilgrim') {
    if (guide.pilgrimageExperience) {
      travelerFitScore += 2;
      reasons.push('Pilgrimage navigation experience');
    } else {
      mismatchNotes.push('Limited pilgrimage experience');
    }
  } else if (input.travelerType === 'senior' || input.accessibilityNeeded) {
    if (guide.seniorFriendly || guide.wheelchairSupport) {
      travelerFitScore += 2;
      reasons.push(
        guide.wheelchairSupport ? 'Wheelchair-aware route support' : 'Senior-paced routes',
      );
    } else {
      mismatchNotes.push('No explicit accessibility badge');
    }
  } else if (input.travelerType === 'layover') {
    if (guide.expertise.includes('heritage') || guide.expertise.includes('food')) {
      travelerFitScore += 2;
      reasons.push('Ready for express city trails');
    }
  } else {
    travelerFitScore += 2;
  }

  if (input.dietary === 'veg' || input.dietary === 'vegan' || input.dietary === 'jain') {
    if (guide.vegFoodKnowledge) {
      travelerFitScore += 2;
      reasons.push('Vegetarian / Jain food knowledge');
    }
  } else {
    travelerFitScore += 2;
  }

  travelerFitScore = Math.min(8, travelerFitScore);

  const totalScore =
    languageScore +
    verificationScore +
    ratingScore +
    budgetScore +
    availabilityScore +
    travelerFitScore;

  const destinationMatch = guide.destinationId === input.destinationId;
  const womenOnlySatisfied = !input.womenOnly || guide.womenOnlyOption;
  const dateSatisfied =
    !input.date ||
    !guide.availability.some((a) => a.availableDate === input.date && !a.isAvailable);

  // Best matches require destination match, requested language match, women-only filter if strict, and date availability.
  const isBestMatch =
    destinationMatch && Boolean(matchedLang) && womenOnlySatisfied && dateSatisfied && totalScore >= 60;

  if (!destinationMatch) {
    mismatchNotes.push('Based in another destination');
  }

  return {
    guide,
    totalScore,
    isBestMatch,
    breakdown: {
      languageScore,
      verificationScore,
      ratingScore,
      budgetScore,
      availabilityScore,
      travelerFitScore,
    },
    matchReasons: reasons,
    mismatchNotes,
  };
}

export function hasPlaceAndLanguageSelected(
  destinationId?: string | null,
  languageName?: string | null,
): boolean {
  return Boolean(destinationId && destinationId.trim() && languageName && languageName.trim());
}

export function filterGuidesByLanguage(
  guides: GuideProfile[],
  languageName: string,
): GuideProfile[] {
  const target = languageName.trim().toLowerCase();
  if (!target) return [];
  return guides.filter((g) =>
    g.languages.some(
      (l) => l.languageName.toLowerCase() === target || l.languageCode.toLowerCase() === target,
    ),
  );
}

export function rankGuidesForTraveler(
  guides: GuideProfile[],
  input: MatchRequestInput,
): { bestMatches: ScoredGuide[]; otherGuides: ScoredGuide[] } {
  if (!hasPlaceAndLanguageSelected(input.destinationId, input.languageName)) {
    return { bestMatches: [], otherGuides: [] };
  }
  const destinationGuides = guides.filter((g) => g.destinationId === input.destinationId);
  const scored = destinationGuides
    .map((g) => scoreGuideMatch(g, input))
    .sort((a, b) => b.totalScore - a.totalScore || b.guide.avgRating - a.guide.avgRating);

  return {
    bestMatches: scored.filter((s) => s.isBestMatch),
    otherGuides: scored.filter((s) => !s.isBestMatch),
  };
}
