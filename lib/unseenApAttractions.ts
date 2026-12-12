export interface UnseenApAttraction {
  id: string;
  name: string;
  district: string;
  regionLabel: string;
  hubCitySlug: string;
  hubCityName: string;
  bestSeason: string;
  summary: string;
  imageUrl: string;
}

export const UNSEEN_AP_ATTRACTIONS: UnseenApAttraction[] = [
  {
    id: 'ap-gandikota',
    name: 'Gandikota Canyon & Fort',
    district: 'Kadapa District, Andhra Pradesh',
    regionLabel: 'Rayalaseema Gorge',
    hubCitySlug: 'kadapa',
    hubCityName: 'Kadapa',
    bestSeason: 'Oct – Feb (Dawn & Dusk)',
    summary:
      'Red sandstone fortress ramparts perched high above the winding Pennar River gorge — Andhra Pradesh’s dramatic hidden canyon.',
    imageUrl: '/src/assets/images/ap_gandikota_canyon_1796724718367.jpg',
  },
  {
    id: 'ap-belum',
    name: 'Belum Subterranean Caves',
    district: 'Nandyal District, Andhra Pradesh',
    regionLabel: 'Limestone Caverns',
    hubCitySlug: 'nandyal',
    hubCityName: 'Nandyal',
    bestSeason: 'Year-round underground',
    summary:
      'Deep natural limestone passages, quartz chambers, and meditative underground halls stretching over 3 km beneath Rayalaseema.',
    imageUrl: '/src/assets/images/ap_belum_caves_1796724719305.jpg',
  },
  {
    id: 'ap-bavikonda',
    name: 'Bavikonda Buddhist Stupas',
    district: 'Visakhapatnam Coast, Andhra Pradesh',
    regionLabel: 'Coastal Heritage Hill',
    hubCitySlug: 'visakhapatnam',
    hubCityName: 'Visakhapatnam',
    bestSeason: 'Oct – Mar (Sunset)',
    summary:
      'Quiet 3rd-century BCE monastic brick stupas perched on a windswept headland overlooking the Bay of Bengal.',
    imageUrl: '/src/assets/images/ap_bavikonda_stupa_1796724720588.jpg',
  },
  {
    id: 'ap-lepakshi',
    name: 'Lepakshi Veerabhadra & Nandi',
    district: 'Sri Sathya Sai District, Andhra Pradesh',
    regionLabel: 'Vijayanagara Stone Art',
    hubCitySlug: 'anantapur',
    hubCityName: 'Anantapur',
    bestSeason: 'Oct – Mar',
    summary:
      'Famed for its gravity-defying hanging granite pillar, luminous ceiling frescoes, and colossal monolithic bull.',
    imageUrl: '/src/assets/images/ap_lepakshi_temple_1796724719714.jpg',
  },
  {
    id: 'ap-undavalli',
    name: 'Undavalli 4th-Century Rock Caves',
    district: 'Guntur / Vijayawada, Andhra Pradesh',
    regionLabel: 'Rock-Cut Architecture',
    hubCitySlug: 'vijayawada',
    hubCityName: 'Vijayawada',
    bestSeason: 'Oct – Feb (Morning)',
    summary:
      'Four-story monolithic sandstone shrine carved straight into green riverside hills overlooking the Krishna basin.',
    imageUrl: '/src/assets/images/dest_vijayawada_caves_1796655741717.jpg',
  },
  {
    id: 'ap-katiki',
    name: 'Katiki Falls & Eastern Ghats Coffee',
    district: 'Alluri Sitharama Raju District, AP',
    regionLabel: 'Misty Forest Trails',
    hubCitySlug: 'araku',
    hubCityName: 'Araku Valley',
    bestSeason: 'Oct – Mar',
    summary:
      'Shade-grown tribal coffee ridges, limestone caverns, and bamboo-canopy waterfalls high in the Eastern Ghats.',
    imageUrl: '/src/assets/images/dest_araku_valley_1796655741852.jpg',
  },
  {
    id: 'ap-yarada',
    name: 'Yarada Secluded Crescent Bay',
    district: 'Visakhapatnam Coast, Andhra Pradesh',
    regionLabel: 'Hidden Coastal Cove',
    hubCitySlug: 'visakhapatnam',
    hubCityName: 'Visakhapatnam',
    bestSeason: 'Oct – Mar (Dawn)',
    summary:
      'Golden crescent sandbar framed by steep green headlands away from the crowded city promenade.',
    imageUrl: '/src/assets/images/dest_visakhapatnam_coast_1796655741281.jpg',
  },
  {
    id: 'ap-godavari',
    name: 'Godavari Dawn Ghats & Maredumilli',
    district: 'East Godavari, Andhra Pradesh',
    regionLabel: 'River & Rainforest',
    hubCitySlug: 'rajahmundry',
    hubCityName: 'Rajahmundry',
    bestSeason: 'Nov – Feb',
    summary:
      'Mist-covered dawn river steps at Rajahmundry paired with bamboo-forest streams along the Eastern Ghats border.',
    imageUrl: '/src/assets/images/dest_rajahmundry_godavari_1796655741158.jpg',
  },
  {
    id: 'ap-chandragiri',
    name: 'Chandragiri & Kapila Falls',
    district: 'Tirupati Foothills, Andhra Pradesh',
    regionLabel: 'Hill Fortress & Gorge',
    hubCitySlug: 'tirupati',
    hubCityName: 'Tirupati',
    bestSeason: 'Sep – Feb',
    summary:
      'Eleventh-century Vijayanagara stone citadel surrounded by forested Seshachalam boulders and canyon cascades.',
    imageUrl: '/src/assets/images/dest_tirupati_hills_1796655741715.jpg',
  },
];
