import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDayTotalInr, computeStopCostInr, computeTripBudget } from './budget';
import type { ItineraryStop } from '../types/sushachaar';

test('computeStopCostInr handles per_person and per_group cost basis accurately', () => {
  const perPersonStop: ItineraryStop = {
    placeId: 'p1',
    title: 'Golconda Fort',
    timeSlot: '09:00 - 11:30',
    entryInr: 50,
    foodInr: 200,
    transportInr: 100,
    costBasis: 'per_person',
    note: 'Sample entry',
    isSuggestionOnly: false,
  };

  const perGroupStop: ItineraryStop = {
    placeId: 'p2',
    title: 'Auto/Cab Transfer',
    timeSlot: '11:30 - 12:00',
    entryInr: 0,
    foodInr: 0,
    transportInr: 600,
    costBasis: 'per_group',
    note: 'Shared cab',
    isSuggestionOnly: false,
  };

  assert.equal(computeStopCostInr(perPersonStop, 4), 1400);
  assert.equal(computeStopCostInr(perGroupStop, 4), 600);
  assert.equal(computeDayTotalInr([perPersonStop, perGroupStop], 4), 2000);
});

test('computeTripBudget detects over-budget plans in INR and USD', () => {
  const stop: ItineraryStop = {
    placeId: 'p1',
    title: 'Ramoji Film City',
    timeSlot: '09:00 - 17:00',
    entryInr: 1500,
    foodInr: 500,
    transportInr: 400,
    costBasis: 'per_person',
    note: 'Sample estimate',
    isSuggestionOnly: false,
  };

  const overResult = computeTripBudget({
    days: [{ dayNumber: 1, stops: [stop] }],
    groupSize: 3,
    budgetAmount: 5000,
    budgetCurrency: 'INR',
  });

  assert.equal(overResult.computedTotalInr, 7200);
  assert.equal(overResult.overBudget, true);
  assert.equal(overResult.deltaInr, 2200);

  const usdUnderResult = computeTripBudget({
    days: [{ dayNumber: 1, stops: [stop] }],
    groupSize: 3,
    budgetAmount: 100, // 100 * 84 = 8400 INR
    budgetCurrency: 'USD',
  });

  assert.equal(usdUnderResult.budgetLimitInr, 8400);
  assert.equal(usdUnderResult.overBudget, false);
});
