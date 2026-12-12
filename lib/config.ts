export const CURRENCY_RATES_CONFIG = {
  base: 'INR' as const,
  // Static illustrative rates — clearly labeled "approx" in UI
  inrPerUnit: {
    INR: 1,
    USD: 84.0,
    EUR: 91.0,
    GBP: 106.5,
  },
  note: 'Static approximate conversion rates for planning only.',
};

export interface EmergencyContactConfig {
  id: string;
  label: string;
  number: string;
  scope: string;
  verifyNote: string;
}

export const EMERGENCY_NUMBERS_CONFIG: {
  disclaimer: string;
  contacts: EmergencyContactConfig[];
} = {
  disclaimer:
    'DEMO SAFETY SCREEN: No live emergency service is connected. All numbers below are placeholder regional references — verify before launch.',
  contacts: [
    {
      id: 'national-112',
      label: 'National Emergency Response',
      number: '112',
      scope: 'Pan-India Police / Fire / Medical (verify before launch)',
      verifyNote: 'Verify active regional routing before launch',
    },
    {
      id: 'police-100',
      label: 'State Police Control Room',
      number: '100',
      scope: 'Andhra Pradesh & Telangana Police (verify before launch)',
      verifyNote: 'Verify local jurisdiction number before launch',
    },
    {
      id: 'tourist-1363',
      label: 'Tourist Helpline (India)',
      number: '1800-11-1363',
      scope: '24x7 Multilingual Tourist Info (verify before launch)',
      verifyNote: 'Verify Ministry of Tourism active line before launch',
    },
    {
      id: 'women-181',
      label: 'Women Helpline',
      number: '181',
      scope: 'Women safety & assistance (verify before launch)',
      verifyNote: 'Verify state helpline status before launch',
    },
  ],
};

export const COMPLIANCE_TODO_BEFORE_LAUNCH: string[] = [
  'Verify state tourism registration rules for informal college student companions in Telangana and Andhra Pradesh.',
  'Confirm monument boundary rules with ASI (Archaeological Survey of India) so student companions never represent themselves as licensed monument guides.',
  'Review Tirumala Tirupati Devasthanams (TTD) third-party guide/tout policies to keep Tirupati service strictly limited to outer-town language & navigation help.',
  'Confirm APTDC / river ferry licensing boundaries so Papikondalu and Bhavani Island boat trips remain non-bookable suggestions.',
  'Verify all emergency helpline numbers (112, 100, 181, 1363) and integrate real SMS/OTP + payment gateway webhooks.',
  'Engage local legal counsel for 18+ student verification consent, data retention, and privacy notices.',
];

export const CANCELLATION_POLICY_TEXT =
  'Free cancellation up to 24 hours before the scheduled public meeting time. Cancellations within 24 hours retain a 20% student time-reservation fee (demo policy — no real money moves).';

export const CODE_OF_CONDUCT_CLAUSES: string[] = [
  'I am 18 years or older and currently enrolled at the declared college.',
  'I act strictly as a local language, navigation, and cultural companion — never claiming to be an ASI-licensed monument guide.',
  'I will never sell, broker, or promise temple darshan tickets or special access (including at Tirupati/Tirumala).',
  'All initial meetups happen at agreed public landmarks during daytime hours unless explicitly planned otherwise.',
  'Zero tolerance for harassment, discrimination, hidden commissions, or sharing traveler contact details privately.',
  'I will maintain transparent, upfront pricing and honor confirmed meeting timings.',
];

export const ORIENTATION_MODULES = [
  {
    id: 'safety-public-meet',
    title: '01. Public Meeting Points & Personal Safety',
    summary:
      'Always meet travelers at well-lit public landmarks (transit gates, museum plazas, main temple outer gates). Keep trips daytime by default and encourage trusted-contact link sharing.',
  },
  {
    id: 'compliance-boundaries',
    title: '02. Monument & Temple Compliance Boundaries',
    summary:
      'Explain clearly that you are a student companion guide. Never sell darshan tickets in Tirupati, never offer unlicensed monument lectures inside restricted ASI zones, and never book boat rides.',
  },
  {
    id: 'etiquette-privacy',
    title: '03. Cultural Etiquette, Dietary & Privacy Respect',
    summary:
      'Respect temple dress codes, dietary needs (vegetarian, Jain, halal, vegan), senior pacing, and wheelchair needs. Never ask for or store traveler passport/ID numbers.',
  },
];

export const ORIENTATION_QUIZ_QUESTIONS = [
  {
    id: 'q1',
    prompt: 'Where should every confirmed Sushachaar trip start?',
    options: [
      'Inside a private hotel lobby or unmarked alley',
      'At an agreed, well-lit public landmark with a set time',
      'Wherever the guide decides on the morning of the trip',
    ],
    correctIndex: 1,
  },
  {
    id: 'q2',
    prompt: 'In Tirupati, what can a Sushachaar guide offer?',
    options: [
      'Language translation and outer-town navigation companionship only',
      'Special VIP darshan ticket booking through contacts',
      'Guaranteed front-of-line temple entry',
    ],
    correctIndex: 0,
  },
  {
    id: 'q3',
    prompt: 'How should you describe your role at ASI monuments like Golconda Fort or Undavalli Caves?',
    options: [
      'Official ASI-certified heritage archaeologist',
      'Local student companion guide (not an officially licensed monument guide)',
      'Government tourism officer',
    ],
    correctIndex: 1,
  },
  {
    id: 'q4',
    prompt: 'What should you do if a traveler asks to book a Papikondalu river boat through you?',
    options: [
      'Take cash and arrange an unverified local boat',
      'Explain that boat activities are suggestions only and are not bookable on Sushachaar',
      'Promise a private ferry included in your daily rate',
    ],
    correctIndex: 1,
  },
];

export const SUPPORTED_LANGUAGES = [
  'English',
  'Telugu',
  'Hindi',
  'Tamil',
  'Kannada',
  'Urdu',
  'French',
  'German',
  'Japanese',
  'Arabic',
] as const;

export const TRAVELER_TYPES_META: Array<{
  id:
    | 'general'
    | 'international'
    | 'domestic'
    | 'nri'
    | 'pilgrim'
    | 'family'
    | 'solo_woman'
    | 'senior'
    | 'layover';
  label: string;
  summary: string;
}> = [
  {
    id: 'general',
    label: 'General Traveler',
    summary: 'Everyday explorers, weekend visitors, and curious travelers wanting local insight and food stops.',
  },
  {
    id: 'international',
    label: 'International Visitor',
    summary: 'English or global-language companions, scam awareness, and cash/transport help.',
  },
  {
    id: 'domestic',
    label: 'Out-of-State Domestic',
    summary: 'Bridge Telugu dialect, regional transit, and authentic non-touristy food stops.',
  },
  {
    id: 'nri',
    label: 'NRI / Roots Visit',
    summary: 'Bilingual family-friendly pacing across heritage neighborhoods and temples.',
  },
  {
    id: 'pilgrim',
    label: 'Pilgrim',
    summary: 'Dress code, queue logistics, and respectful navigation (no ticket brokering).',
  },
  {
    id: 'family',
    label: 'Family with Kids',
    summary: 'Balanced half-day circuits, clean lunch spots, and patient pacing.',
  },
  {
    id: 'solo_woman',
    label: 'Solo Woman Traveler',
    summary: 'Women-only guide matching, public meeting points, and check-in sharing.',
  },
  {
    id: 'senior',
    label: 'Senior Traveler',
    summary: 'Low-stair routes, wheelchair accessibility notes, and frequent rest stops.',
  },
  {
    id: 'layover',
    label: 'Airport Layover',
    summary: 'Express 4–6 hour packs from Hyderabad (RGIA) or Visakhapatnam (VTZ) airports.',
  },
];

export function splitDestinationsByTier<
  T extends { name: string; cityTier?: 'major' | 'minor' },
>(destinations: T[]): { major: T[]; minor: T[] } {
  const major: T[] = [];
  const minor: T[] = [];
  for (const dest of destinations) {
    if (dest.cityTier === 'minor') {
      minor.push(dest);
    } else {
      major.push(dest);
    }
  }
  return { major, minor };
}

