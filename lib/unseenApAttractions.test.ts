import test from 'node:test';
import assert from 'node:assert/strict';
import { UNSEEN_AP_ATTRACTIONS } from './unseenApAttractions';

test('UNSEEN_AP_ATTRACTIONS showcases Andhra Pradesh gems without Charminar', () => {
  assert.ok(UNSEEN_AP_ATTRACTIONS.length >= 8);
  for (const item of UNSEEN_AP_ATTRACTIONS) {
    assert.ok(!item.name.toLowerCase().includes('charminar'));
    assert.ok(!item.imageUrl.toLowerCase().includes('charminar'));
    assert.ok(item.district.includes('Andhra Pradesh') || item.district.includes('AP'));
    assert.ok(item.imageUrl.startsWith('/src/assets/images/'));
  }
});
