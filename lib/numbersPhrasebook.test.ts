import test from 'node:test';
import assert from 'node:assert/strict';
import { formatNumberInTeluguAndHindi, parseSpokenNumber } from './numbersPhrasebook';

test('formatNumberInTeluguAndHindi converts common tourist numbers accurately', () => {
  const zero = formatNumberInTeluguAndHindi(0);
  assert.equal(zero.teluguTranslit, 'Sunna');
  assert.equal(zero.hindiTranslit, 'Shunya');

  const fifty = formatNumberInTeluguAndHindi(50);
  assert.equal(fifty.teluguTranslit, 'Yaabhai');
  assert.equal(fifty.hindiTranslit, 'Pachaas');

  const oneFifty = formatNumberInTeluguAndHindi(150);
  assert.equal(oneFifty.teluguTranslit, 'Vanda Yaabhai');
  assert.equal(oneFifty.hindiTranslit, 'Ek Sau Pachaas');

  const fiveHundred = formatNumberInTeluguAndHindi(500);
  assert.equal(fiveHundred.teluguTranslit, 'Aidu Vandalu');
  assert.equal(fiveHundred.hindiTranslit, 'Paanch Sau');
});

test('parseSpokenNumber parses numeric digits and spoken English number words', () => {
  assert.equal(parseSpokenNumber('₹ 250 rupees'), 250);
  assert.equal(parseSpokenNumber('one hundred fifty'), 150);
  assert.equal(parseSpokenNumber('five hundred'), 500);
  assert.equal(parseSpokenNumber('two thousand'), 2000);
  assert.equal(parseSpokenNumber('hello world'), null);
});
