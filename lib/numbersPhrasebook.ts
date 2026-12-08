export interface LocalizedNumberPhrase {
  value: number;
  teluguScript: string;
  teluguTranslit: string;
  hindiScript: string;
  hindiTranslit: string;
}

export const QUICK_TRAVEL_NUMBERS: number[] = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

const TELUGU_0_TO_19: Array<[string, string]> = [
  ['సున్నా', 'Sunna'],
  ['ఒకటి', 'Okati'],
  ['రెండు', 'Rendu'],
  ['మూడు', 'Moodu'],
  ['నాలుగు', 'Naalugu'],
  ['ఐదు', 'Aidu'],
  ['ఆరు', 'Aaru'],
  ['ఏడు', 'Edu'],
  ['ఎనిమిది', 'Enimidi'],
  ['తొమ్మిది', 'Tommidi'],
  ['పది', 'Padi'],
  ['పదకొండు', 'Padakondu'],
  ['పన్నెండు', 'Pannendu'],
  ['పదమూడు', 'Padamoodu'],
  ['పద్నాలుగు', 'Padnaalugu'],
  ['పదిహేను', 'Padihenu'],
  ['పదహారు', 'Padahaaru'],
  ['పదిహేడు', 'Padihedu'],
  ['పద్దెనిమిది', 'Paddenimidi'],
  ['పందొమ్మిది', 'Pandommidi'],
];

const TELUGU_TENS: Record<number, [string, string]> = {
  20: ['ఇరవై', 'Iravai'],
  30: ['ముప్పై', 'Muppai'],
  40: ['నలభై', 'Nalabhai'],
  50: ['యాభై', 'Yaabhai'],
  60: ['అరవై', 'Aravai'],
  70: ['డెబ్బై', 'Debbhai'],
  80: ['ఎనభై', 'Enabhai'],
  90: ['తొంభై', 'Tombhai'],
};

const HINDI_0_TO_99: Array<[string, string]> = [
  ['शून्य', 'Shunya'],
  ['एक', 'Ek'],
  ['दो', 'Do'],
  ['तीन', 'Teen'],
  ['चार', 'Chaar'],
  ['पाँच', 'Paanch'],
  ['छह', 'Chhah'],
  ['सात', 'Saat'],
  ['आठ', 'Aath'],
  ['नौ', 'Nau'],
  ['दस', 'Das'],
  ['ग्यारह', 'Gyaarah'],
  ['बारह', 'Baarah'],
  ['तेरह', 'Terah'],
  ['चौदह', 'Chaudah'],
  ['पंद्रह', 'Pandrah'],
  ['सोलह', 'Solah'],
  ['सत्रह', 'Satrah'],
  ['अठारह', 'Athaarah'],
  ['उन्नीस', 'Unnees'],
  ['बीस', 'Bees'],
  ['इक्कीस', 'Ikkees'],
  ['बाईस', 'Baees'],
  ['तेईस', 'Tees'],
  ['चौबीस', 'Chaubees'],
  ['पच्चीस', 'Pachchees'],
  ['छब्बीस', 'Chhabbees'],
  ['सत्ताईस', 'Sattaees'],
  ['अट्ठाईस', 'Atthaees'],
  ['उनतीस', 'Untees'],
  ['तीस', 'Tees'],
  ['इकतीस', 'Ikatees'],
  ['बत्तीस', 'Battees'],
  ['तैंतीस', 'Taintees'],
  ['चौंतीस', 'Chauntees'],
  ['पैंतीस', 'Paintees'],
  ['छत्तीस', 'Chhattees'],
  ['सैंतीस', 'Saintees'],
  ['अड़तीस', 'Adtees'],
  ['उनतालीस', 'Untaalees'],
  ['चालीस', 'Chaalees'],
  ['इकतालीस', 'Iktaalees'],
  ['बयालीस', 'Bayaalees'],
  ['तैंतालीस', 'Taintaalees'],
  ['चवालीस', 'Chavaalees'],
  ['पैंतालीस', 'Paintaalees'],
  ['छियालीस', 'Chhiyaalees'],
  ['सैंतालीस', 'Saintaalees'],
  ['अड़तालीस', 'Adtaalees'],
  ['उनचास', 'Unchaas'],
  ['पचास', 'Pachaas'],
  ['इक्यावन', 'Ikyaavan'],
  ['बावन', 'Baavan'],
  ['तिरेपन', 'Tirepan'],
  ['चौवन', 'Chauvan'],
  ['पचपन', 'Pachpan'],
  ['छप्पन', 'Chhappan'],
  ['सत्तावन', 'Sattaavan'],
  ['अट्ठावन', 'Atthaavan'],
  ['उनसठ', 'Unsath'],
  ['साठ', 'Saath'],
  ['इकसठ', 'Iksath'],
  ['बासठ', 'Baasath'],
  ['तिरसठ', 'Tirsath'],
  ['चौंसठ', 'Chaunsath'],
  ['पैंसठ', 'Painsath'],
  ['छियासठ', 'Chhiyaasath'],
  ['सड़सठ', 'Sadsath'],
  ['अड़सठ', 'Adsath'],
  ['उनहत्तर', 'Unhattar'],
  ['सत्तर', 'Sattar'],
  ['इकहत्तर', 'Ikhattar'],
  ['बहत्तर', 'Bahattar'],
  ['तिहत्तर', 'Tihattar'],
  ['चौहत्तर', 'Chauhattar'],
  ['पचहत्तर', 'Pachahattar'],
  ['छिहत्तर', 'Chhihattar'],
  ['सतहत्तर', 'Satahattar'],
  ['अठहत्तर', 'Athahattar'],
  ['उनासी', 'Unaasee'],
  ['अस्सी', 'Assee'],
  ['इक्यासी', 'Ikyaasee'],
  ['बयासी', 'Bayaasee'],
  ['तिरासी', 'Tiraasee'],
  ['चौरासी', 'Chauraasee'],
  ['पचासी', 'Pachaasee'],
  ['छियासी', 'Chhiyaasee'],
  ['सत्तासी', 'Sattaasee'],
  ['अट्ठासी', 'Atthaasee'],
  ['नवासी', 'Navaasee'],
  ['नब्बे', 'Nabbe'],
  ['इक्यानवे', 'Ikyaanve'],
  ['बानवे', 'Baanve'],
  ['तिरानवे', 'Tiraanve'],
  ['चौरानवे', 'Chauraanve'],
  ['पचानवे', 'Pachaanve'],
  ['छियानवे', 'Chhiyaanve'],
  ['सत्तानवे', 'Sattaanve'],
  ['अट्ठानवे', 'Atthaanve'],
  ['निन्यानवे', 'Ninyaanve'],
];

function formatTeluguUnder100(n: number): [string, string] {
  if (n < 20) return TELUGU_0_TO_19[n];
  const ten = Math.floor(n / 10) * 10;
  const unit = n % 10;
  const [tenScript, tenTrans] = TELUGU_TENS[ten];
  if (unit === 0) return [tenScript, tenTrans];
  const [unitScript, unitTrans] = TELUGU_0_TO_19[unit];
  return [`${tenScript} ${unitScript}`, `${tenTrans} ${unitTrans}`];
}

function formatTelugu(n: number): [string, string] {
  if (n === 0) return TELUGU_0_TO_19[0];
  const partsScript: string[] = [];
  const partsTrans: string[] = [];

  const thousands = Math.floor(n / 1000);
  let rem = n % 1000;
  if (thousands === 1) {
    partsScript.push(rem === 0 ? 'వెయ్యి' : 'వెయ్యి');
    partsTrans.push('Veyyi');
  } else if (thousands > 1) {
    const [kS, kT] = formatTeluguUnder100(thousands);
    partsScript.push(`${kS} వేలు`);
    partsTrans.push(`${kT} Velu`);
  }

  const hundreds = Math.floor(rem / 100);
  rem = rem % 100;
  if (hundreds === 1) {
    partsScript.push('వంద');
    partsTrans.push('Vanda');
  } else if (hundreds > 1) {
    const [hS, hT] = TELUGU_0_TO_19[hundreds];
    partsScript.push(rem === 0 ? `${hS} వందలు` : `${hS} వందల`);
    partsTrans.push(rem === 0 ? `${hT} Vandalu` : `${hT} Vandala`);
  }

  if (rem > 0) {
    const [rS, rT] = formatTeluguUnder100(rem);
    partsScript.push(rS);
    partsTrans.push(rT);
  }

  return [partsScript.join(' '), partsTrans.join(' ')];
}

function formatHindi(n: number): [string, string] {
  if (n === 0) return HINDI_0_TO_99[0];
  const partsScript: string[] = [];
  const partsTrans: string[] = [];

  const thousands = Math.floor(n / 1000);
  let rem = n % 1000;
  if (thousands > 0) {
    const [kS, kT] = HINDI_0_TO_99[thousands];
    partsScript.push(`${kS} हज़ार`);
    partsTrans.push(`${kT} Hazaar`);
  }

  const hundreds = Math.floor(rem / 100);
  rem = rem % 100;
  if (hundreds > 0) {
    if (hundreds === 1 && thousands === 0 && rem === 0) {
      partsScript.push('सौ');
      partsTrans.push('Sau');
    } else {
      const [hS, hT] = HINDI_0_TO_99[hundreds];
      partsScript.push(`${hS} सौ`);
      partsTrans.push(`${hT} Sau`);
    }
  }

  if (rem > 0) {
    const [rS, rT] = HINDI_0_TO_99[rem];
    partsScript.push(rS);
    partsTrans.push(rT);
  }

  return [partsScript.join(' '), partsTrans.join(' ')];
}

export function formatNumberInTeluguAndHindi(rawValue: number): LocalizedNumberPhrase {
  const safe = Number.isFinite(rawValue)
    ? Math.max(0, Math.min(9999, Math.round(rawValue)))
    : 0;
  const [teluguScript, teluguTranslit] = formatTelugu(safe);
  const [hindiScript, hindiTranslit] = formatHindi(safe);
  return {
    value: safe,
    teluguScript,
    teluguTranslit,
    hindiScript,
    hindiTranslit,
  };
}

const ENGLISH_NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

export function parseSpokenNumber(transcript: string): number | null {
  const digitMatch = transcript.replace(/,/g, '').match(/\d+/);
  if (digitMatch) {
    const parsed = Number(digitMatch[0]);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 9999) {
      return parsed;
    }
  }

  const tokens = transcript
    .toLowerCase()
    .replace(/[^a-z\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);

  let total = 0;
  let current = 0;
  let foundAny = false;

  for (const tok of tokens) {
    if (tok in ENGLISH_NUMBER_WORDS) {
      current += ENGLISH_NUMBER_WORDS[tok];
      foundAny = true;
    } else if (tok === 'hundred') {
      current = (current === 0 ? 1 : current) * 100;
      foundAny = true;
    } else if (tok === 'thousand') {
      total += (current === 0 ? 1 : current) * 1000;
      current = 0;
      foundAny = true;
    }
  }

  if (!foundAny) return null;
  const finalValue = total + current;
  return finalValue >= 0 && finalValue <= 9999 ? finalValue : null;
}
