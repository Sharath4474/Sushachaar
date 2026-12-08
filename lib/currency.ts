import { CURRENCY_RATES_CONFIG } from './config';

export type SupportedCurrency = 'INR' | 'USD' | 'EUR' | 'GBP';

export function convertInrTo(amountInr: number, currency: SupportedCurrency): number {
  const rate = CURRENCY_RATES_CONFIG.inrPerUnit[currency];
  if (!rate || rate <= 0) return amountInr;
  return Number((amountInr / rate).toFixed(currency === 'INR' ? 0 : 2));
}

export function convertToInr(amount: number, currency: SupportedCurrency): number {
  const rate = CURRENCY_RATES_CONFIG.inrPerUnit[currency];
  return Math.round(amount * rate);
}

export function formatApproxBundle(amountInr: number): {
  inrFormatted: string;
  usdApprox: string;
  eurApprox: string;
  gbpApprox: string;
  combinedApproxLine: string;
} {
  const inrFormatted = `₹${Math.round(amountInr).toLocaleString('en-IN')}`;
  const usd = Math.round(convertInrTo(amountInr, 'USD'));
  const eur = Math.round(convertInrTo(amountInr, 'EUR'));
  const gbp = Math.round(convertInrTo(amountInr, 'GBP'));

  return {
    inrFormatted,
    usdApprox: `~$${usd}`,
    eurApprox: `~€${eur}`,
    gbpApprox: `~£${gbp}`,
    combinedApproxLine: `approx. $${usd} USD · €${eur} EUR · £${gbp} GBP`,
  };
}
