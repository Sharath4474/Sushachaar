const FEMALE_MEDIA_PAIRS = [
  {
    photoUrl: '/src/assets/images/student_female_1_1797035346126.jpg',
    videoUrl: '/src/assets/videos/intro_female_1.mp4',
  },
  {
    photoUrl: '/src/assets/images/student_female_2_1797035347854.jpg',
    videoUrl: '/src/assets/videos/intro_female_2.mp4',
  },
  {
    photoUrl: '/src/assets/images/student_female_3_1797035347389.jpg',
    videoUrl: '/src/assets/videos/intro_female_3.mp4',
  },
] as const;

const MALE_MEDIA_PAIRS = [
  {
    photoUrl: '/src/assets/images/student_male_1_1797035346435.jpg',
    videoUrl: '/src/assets/videos/intro_male_1.mp4',
  },
  {
    photoUrl: '/src/assets/images/student_male_2_1797035346992.jpg',
    videoUrl: '/src/assets/videos/intro_male_2.mp4',
  },
  {
    photoUrl: '/src/assets/images/student_male_3_1797035348670.jpg',
    videoUrl: '/src/assets/videos/intro_male_3.mp4',
  },
] as const;

const FEMALE_FIRST_NAMES = new Set([
  'zoya',
  'nandini',
  'divya',
  'keerthi',
  'keerthana',
  'bhargavi',
  'lakshmi',
  'padma',
  'sravani',
  'anitha',
  'meghana',
  'ananya',
  'kavya',
  'priya',
  'sneha',
  'swathi',
  'sahithi',
  'harini',
  'aishwarya',
  'niharika',
  'pallavi',
  'shruti',
  'deepika',
  'sindhu',
  'madhavi',
  'lavanya',
  'kalyani',
  'yamini',
  'chandana',
  'pooja',
  'sirisha',
  'pavani',
  'gayatri',
  'pratyusha',
  'supriya',
  'sowmya',
  'ramya',
  'manasa',
  'alekhya',
  'lasya',
  'mounika',
  'archana',
  'jyothi',
  'revathi',
  'hema',
  'sunitha',
  'sujatha',
  'chaitra',
  'vennela',
  'shreya',
  'farah',
  'sana',
  'hina',
  'amreen',
  'roshni',
  'meera',
  'tejaswi',
  'vasudha',
  'siri',
  'nisha',
  'navya',
  'samyukta',
  'vyshnavi',
  'vaishnavi',
  'spandana',
  'tanmayi',
  'harshita',
  'bhavana',
  'sushma',
  'jahnavi',
  'aparna',
  'rohini',
  'manisha',
  'bindu',
  'pavithra',
  'sandhya',
  'madhumitha',
  'sahana',
  'ruchitha',
]);

function hashId(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function resolveStudentMediaAssets(
  guideId: string,
  fullName: string,
  womenOnlyOption?: boolean,
): { photoUrl: string; videoUrl: string } {
  const firstName = fullName
    .replace(/\s*\(Sample\)/i, '')
    .trim()
    .split(/\s+/)[0]
    ?.toLowerCase() || '';

  const isFemale = Boolean(womenOnlyOption) || FEMALE_FIRST_NAMES.has(firstName);
  const pool = isFemale ? FEMALE_MEDIA_PAIRS : MALE_MEDIA_PAIRS;
  const pick = pool[hashId(guideId) % pool.length];
  return {
    photoUrl: pick.photoUrl,
    videoUrl: pick.videoUrl,
  };
}
