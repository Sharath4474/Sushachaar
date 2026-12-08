import { GoogleGenAI, Type } from '@google/genai';
import type { Destination, ItineraryDay, ItineraryStop, Place } from '../types/sushachaar';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini request failed.');
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      return `AI Planner temporarily busy (${parsed.error.code || 503}): ${parsed.error.message}`;
    }
  } catch {
    // non-JSON error message
  }
  return raw;
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('ECONNRESET') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxAttempts) {
        throw new Error(formatGeminiErrorMessage(err));
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 800));
    }
  }
  throw new Error(formatGeminiErrorMessage(lastError));
}

export interface GeneratedPlanResponse {
  title: string;
  days: Array<{
    dayNumber: number;
    destinationSlug: string;
    theme: string;
    stops: ItineraryStop[];
  }>;
}

const PLAN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Concise trip title.' },
    days: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dayNumber: { type: Type.INTEGER },
          destinationSlug: { type: Type.STRING },
          theme: { type: Type.STRING },
          stops: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                placeId: { type: Type.STRING },
                title: { type: Type.STRING },
                timeSlot: { type: Type.STRING },
                entryInr: { type: Type.INTEGER },
                foodInr: { type: Type.INTEGER },
                transportInr: { type: Type.INTEGER },
                costBasis: { type: Type.STRING, description: 'per_person or per_group' },
                note: { type: Type.STRING },
                isSuggestionOnly: { type: Type.BOOLEAN },
              },
            },
          },
        },
      },
    },
  },
};

export async function generateItineraryWithGemini(params: {
  destinations: Destination[];
  places: Place[];
  startDate: string;
  endDate: string;
  numDays: number;
  budgetAmount: number;
  budgetCurrency: 'INR' | 'USD';
  groupSize: number;
  interests: string[];
  dietary: string;
  accessibilityNeeds: string;
  travelerType: string;
  outputLanguage: string;
}): Promise<GeneratedPlanResponse> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const placeCatalog = params.places.map((p) => ({
    placeId: p.id,
    destinationId: p.destinationId,
    name: p.name,
    category: p.category,
    estEntryInr: p.estEntryInr,
    suggestionOnly: p.suggestionOnly,
  }));

  const destSummary = params.destinations.map((d) => ({
    id: d.id,
    slug: d.slug,
    name: d.name,
  }));

  const prompt = `Create a realistic ${params.numDays}-day travel itinerary in Andhra Pradesh / Hyderabad.
Destinations: ${JSON.stringify(destSummary)}
Available places catalog (use exact placeId when matching a place, or "" for meals/transit): ${JSON.stringify(placeCatalog)}
Traveler profile:
- Dates: ${params.startDate} to ${params.endDate} (${params.numDays} days)
- Group size: ${params.groupSize}
- Target budget: ${params.budgetAmount} ${params.budgetCurrency}
- Interests: ${params.interests.join(', ')}
- Dietary: ${params.dietary}
- Accessibility: ${params.accessibilityNeeds || 'Standard'}
- Traveler type: ${params.travelerType}
- Output language for titles, themes, and notes: ${params.outputLanguage}

Rules:
- Label all costs as realistic INR estimates; set costBasis strictly to "per_person" or "per_group".
- If Tirupati is included, emphasize companion navigation only and NEVER suggest darshan ticket brokering.
- If Rajahmundry Papikondalu or boat rides appear, set isSuggestionOnly=true and note they are non-bookable suggestions.
- Include 3 to 4 balanced daytime stops per day.`;

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a careful Andhra Pradesh and Hyderabad local travel planner. Return valid JSON strictly matching the schema. Do not invent temple VIP tickets or bookable boat rides.',
        responseMimeType: 'application/json',
        responseSchema: PLAN_RESPONSE_SCHEMA,
      },
    }),
  );

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as GeneratedPlanResponse;

  // Normalize costBasis and fields defensively
  return {
    title: parsed.title || 'Andhra Pradesh & Hyderabad Journey',
    days: (parsed.days || []).map((day, idx) => ({
      dayNumber: day.dayNumber || idx + 1,
      destinationSlug: day.destinationSlug || params.destinations[0]?.slug || 'hyderabad',
      theme: day.theme || `Day ${idx + 1} Exploration`,
      stops: (day.stops || []).map((stop) => ({
        placeId: stop.placeId || null,
        title: stop.title || 'Local Stop',
        timeSlot: stop.timeSlot || '09:00 - 11:00',
        entryInr: Math.max(0, Math.round(Number(stop.entryInr) || 0)),
        foodInr: Math.max(0, Math.round(Number(stop.foodInr) || 0)),
        transportInr: Math.max(0, Math.round(Number(stop.transportInr) || 0)),
        costBasis: stop.costBasis === 'per_group' ? 'per_group' : 'per_person',
        note: stop.note || 'Estimated sample cost',
        isSuggestionOnly: Boolean(stop.isSuggestionOnly),
      })),
    })),
  };
}

const SINGLE_DAY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    theme: { type: Type.STRING },
    stops: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          placeId: { type: Type.STRING },
          title: { type: Type.STRING },
          timeSlot: { type: Type.STRING },
          entryInr: { type: Type.INTEGER },
          foodInr: { type: Type.INTEGER },
          transportInr: { type: Type.INTEGER },
          costBasis: { type: Type.STRING },
          note: { type: Type.STRING },
          isSuggestionOnly: { type: Type.BOOLEAN },
        },
      },
    },
  },
};

export async function regenerateSingleDayWithGemini(params: {
  destination: Destination;
  places: Place[];
  dayNumber: number;
  existingDay: ItineraryDay;
  groupSize: number;
  dietary: string;
  interests: string[];
  outputLanguage: string;
  feedback?: string;
}): Promise<{ theme: string; stops: ItineraryStop[] }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const prompt = `Regenerate ONLY Day ${params.dayNumber} for ${params.destination.name}.
Available places: ${JSON.stringify(
    params.places.map((p) => ({
      placeId: p.id,
      name: p.name,
      category: p.category,
      estEntryInr: p.estEntryInr,
      suggestionOnly: p.suggestionOnly,
    })),
  )}
Previous theme: ${params.existingDay.theme}
Interests: ${params.interests.join(', ')}
Dietary: ${params.dietary}
Group size: ${params.groupSize}
User change request: ${params.feedback || 'Provide a fresh alternative sequence of daytime stops.'}
Output language: ${params.outputLanguage}`;

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'Regenerate one day of an Andhra Pradesh / Hyderabad itinerary in valid JSON. Set costBasis to per_person or per_group.',
        responseMimeType: 'application/json',
        responseSchema: SINGLE_DAY_SCHEMA,
      },
    }),
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    theme?: string;
    stops?: ItineraryStop[];
  };

  return {
    theme: parsed.theme || `Refreshed Day ${params.dayNumber}`,
    stops: (parsed.stops || []).map((stop) => ({
      placeId: stop.placeId || null,
      title: stop.title || 'Local Stop',
      timeSlot: stop.timeSlot || '10:00 - 12:00',
      entryInr: Math.max(0, Math.round(Number(stop.entryInr) || 0)),
      foodInr: Math.max(0, Math.round(Number(stop.foodInr) || 0)),
      transportInr: Math.max(0, Math.round(Number(stop.transportInr) || 0)),
      costBasis: stop.costBasis === 'per_group' ? 'per_group' : 'per_person',
      note: stop.note || 'Estimated sample cost',
      isSuggestionOnly: Boolean(stop.isSuggestionOnly),
    })),
  };
}

export async function translateGuideIntroWithGemini(params: {
  sourceText: string;
  sourceLanguage: string;
  targetLanguage: string;
}): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Translate this student local guide self-introduction naturally from ${params.sourceLanguage} to ${params.targetLanguage}. Keep the tone warm, honest, and accurate without adding unverified claims:\n\n${params.sourceText}`,
      config: {
        systemInstruction: 'Return only the translated introduction paragraph, nothing else.',
      },
    }),
  );

  return (response.text ?? '').trim();
}
