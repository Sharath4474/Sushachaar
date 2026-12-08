import type { ItineraryDay, ItineraryStop } from '../types/sushachaar';
import { convertToInr } from './currency';

export function computeStopCostInr(stop: ItineraryStop, groupSize: number): number {
  const safeGroup = Math.max(1, Math.floor(groupSize));
  const rawSum =
    Math.max(0, stop.entryInr) +
    Math.max(0, stop.foodInr) +
    Math.max(0, stop.transportInr);
  return stop.costBasis === 'per_person' ? rawSum * safeGroup : rawSum;
}

export function computeDayTotalInr(stops: ItineraryStop[], groupSize: number): number {
  return stops.reduce((sum, stop) => sum + computeStopCostInr(stop, groupSize), 0);
}

export function computeTripBudget(params: {
  days: Array<Pick<ItineraryDay, 'dayNumber' | 'stops'>>;
  groupSize: number;
  budgetAmount: number;
  budgetCurrency: 'INR' | 'USD';
}): {
  dayTotalsInr: Array<{ dayNumber: number; totalInr: number }>;
  computedTotalInr: number;
  budgetLimitInr: number;
  overBudget: boolean;
  deltaInr: number;
} {
  const dayTotalsInr = params.days.map((day) => ({
    dayNumber: day.dayNumber,
    totalInr: computeDayTotalInr(day.stops, params.groupSize),
  }));

  const computedTotalInr = dayTotalsInr.reduce((acc, d) => acc + d.totalInr, 0);
  const budgetLimitInr =
    params.budgetCurrency === 'INR'
      ? Math.round(params.budgetAmount)
      : convertToInr(params.budgetAmount, 'USD');

  const overBudget = computedTotalInr > budgetLimitInr;
  const deltaInr = computedTotalInr - budgetLimitInr;

  return {
    dayTotalsInr,
    computedTotalInr,
    budgetLimitInr,
    overBudget,
    deltaInr,
  };
}
