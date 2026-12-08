import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INTRO_RIBBON_BARS,
  INTRO_TOTAL_DURATION_MS,
  resolveIntroTiming,
  shouldSkipIntroOnLoad,
} from './intro';

test('shouldSkipIntroOnLoad honors autostart=1 and prefers-reduced-motion', () => {
  assert.equal(shouldSkipIntroOnLoad('?autostart=1', false), true);
  assert.equal(shouldSkipIntroOnLoad('?foo=bar&autostart=1', false), true);
  assert.equal(shouldSkipIntroOnLoad('', true), true);
  assert.equal(shouldSkipIntroOnLoad('', false), false);
  assert.equal(shouldSkipIntroOnLoad('?dest=hyderabad', false), false);
});

test('resolveIntroTiming shortens duration for reduced motion', () => {
  const normal = resolveIntroTiming(false);
  const reduced = resolveIntroTiming(true);
  assert.equal(normal.totalMs, INTRO_TOTAL_DURATION_MS);
  assert.ok(reduced.totalMs < normal.totalMs);
  assert.ok(reduced.fadeOutMs < normal.fadeOutMs);
});

test('INTRO_RIBBON_BARS stay in Varanasi warm palette with valid staggered delays', () => {
  assert.ok(INTRO_RIBBON_BARS.length >= 8);
  for (const bar of INTRO_RIBBON_BARS) {
    assert.match(bar.color, /^#[0-9A-Fa-f]{6}$/);
    assert.ok(bar.delaySec >= 0 && bar.delaySec < 1);
    assert.ok(bar.widthPx > 0);
  }
});
