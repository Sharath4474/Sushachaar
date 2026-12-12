import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEED_BOOKINGS,
  SEED_CIRCUITS,
  SEED_DESTINATIONS,
  SEED_EXPERIENCE_PACKS,
  SEED_GUIDES,
  SEED_PLACES,
  SEED_REVIEWS,
} from './seedData';
import { UNSEEN_AP_ATTRACTIONS } from './unseenApAttractions';

test('catalog includes comprehensive major and minor cities across AP & Telangana', () => {
  const majorCities = SEED_DESTINATIONS.filter((d) => d.cityTier === 'major');
  const minorCities = SEED_DESTINATIONS.filter((d) => d.cityTier === 'minor');

  assert.ok(SEED_DESTINATIONS.length >= 30, `Expected >= 30 total cities, got ${SEED_DESTINATIONS.length}`);
  assert.ok(majorCities.length >= 14, `Expected >= 14 major cities, got ${majorCities.length}`);
  assert.ok(minorCities.length >= 16, `Expected >= 16 minor cities, got ${minorCities.length}`);

  const uniqueIds = new Set(SEED_DESTINATIONS.map((d) => d.id));
  const uniqueSlugs = new Set(SEED_DESTINATIONS.map((d) => d.slug));
  assert.equal(uniqueIds.size, SEED_DESTINATIONS.length, 'Destination IDs must be unique');
  assert.equal(uniqueSlugs.size, SEED_DESTINATIONS.length, 'Destination slugs must be unique');
});

test('every major and minor city has >= 5 places, >= 2 circuits, >= 2 packs, >= 4 phrases, and >= 4 student guides', () => {
  assert.ok(SEED_PLACES.length >= 150, `Expected >= 150 total places, got ${SEED_PLACES.length}`);
  assert.ok(SEED_GUIDES.length >= 120, `Expected >= 120 total guides, got ${SEED_GUIDES.length}`);
  assert.ok(SEED_BOOKINGS.length >= 25, `Expected >= 25 sample bookings, got ${SEED_BOOKINGS.length}`);
  assert.ok(SEED_REVIEWS.length >= 45, `Expected >= 45 sample reviews, got ${SEED_REVIEWS.length}`);

  for (const dest of SEED_DESTINATIONS) {
    assert.ok(dest.lat > 12 && dest.lat < 20, `${dest.name} lat out of AP/TG range`);
    assert.ok(dest.lng > 76 && dest.lng < 86, `${dest.name} lng out of AP/TG range`);
    assert.ok(dest.visitorSupport.usefulPhrases.length >= 4, `${dest.name} should have at least 4 useful phrases`);

    const places = SEED_PLACES.filter((p) => p.destinationId === dest.id);
    const circuits = SEED_CIRCUITS.filter((c) => c.destinationId === dest.id);
    const packs = SEED_EXPERIENCE_PACKS.filter((p) => p.destinationId === dest.id);
    const guides = SEED_GUIDES.filter((g) => g.destinationId === dest.id);

    assert.ok(places.length >= 5, `${dest.name} should have at least 5 places, got ${places.length}`);
    assert.ok(circuits.length >= 2, `${dest.name} should have at least 2 circuits, got ${circuits.length}`);
    assert.ok(packs.length >= 2, `${dest.name} should have at least 2 experience packs, got ${packs.length}`);
    assert.ok(guides.length >= 4, `${dest.name} should have at least 4 verified student guides, got ${guides.length}`);

    for (const g of guides) {
      assert.equal(g.ageConfirmed18Plus, true, `${g.fullName} must confirm 18+`);
      assert.ok(g.languages.some((l) => l.languageName === 'Telugu' || l.languageName === 'English'));
      assert.ok(g.photoUrl && g.photoUrl.startsWith('/src/assets/images/'), `${g.fullName} missing photoUrl`);
      assert.ok(
        g.intros.some((intro) => intro.origin === 'guide_written' && Boolean(intro.videoUrl)),
        `${g.fullName} missing guide_written videoUrl`,
      );
    }
  }
});

test('all unseen AP attractions link to valid hub city slugs', () => {
  const validSlugs = new Set(SEED_DESTINATIONS.map((d) => d.slug));
  for (const spot of UNSEEN_AP_ATTRACTIONS) {
    assert.equal(
      validSlugs.has(spot.hubCitySlug),
      true,
      `Unseen attraction ${spot.name} points to missing hubCitySlug "${spot.hubCitySlug}"`,
    );
  }
});
