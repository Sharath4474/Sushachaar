import { Mic, MicOff, Volume2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  QUICK_TRAVEL_NUMBERS,
  formatNumberInTeluguAndHindi,
  parseSpokenNumber,
} from '../lib/numbersPhrasebook';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionAlternativeLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function speakLocalizedText(text: string, langCode: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    utterance.rate = 0.88;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful no-op when audio output is restricted
  }
}

export function LocalNumbersVoiceCard() {
  const [numberInput, setNumberInput] = useState<string>('100');
  const [listening, setListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);

  const numericValue = useMemo(() => {
    const parsed = Number(numberInput);
    if (!Number.isFinite(parsed) || numberInput.trim() === '') return 0;
    return Math.max(0, Math.min(9999, Math.round(parsed)));
  }, [numberInput]);

  const localized = useMemo(() => formatNumberInTeluguAndHindi(numericValue), [numericValue]);

  function handleVoiceListen() {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Recognition) {
      setVoiceFeedback(
        'Microphone speech recognition is not supported in this browser — type or tap any number below to hear Telugu & Hindi pronunciation.',
      );
      return;
    }

    try {
      const recognition = new Recognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setListening(true);
      setVoiceFeedback('Listening... say any number like "50", "150", or "five hundred".');

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        const parsed = parseSpokenNumber(transcript);
        if (parsed !== null) {
          setNumberInput(String(parsed));
          const converted = formatNumberInTeluguAndHindi(parsed);
          setVoiceFeedback(
            `Heard "${transcript}" → ${converted.value}: Telugu "${converted.teluguTranslit}" / Hindi "${converted.hindiTranslit}"`,
          );
          speakLocalizedText(converted.teluguScript, 'te-IN');
        } else {
          setVoiceFeedback(`Heard "${transcript}", but could not detect a number (0–9999).`);
        }
      };

      recognition.onerror = () => {
        setVoiceFeedback('Could not capture voice input — check mic permission or tap a number below.');
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognition.start();
    } catch {
      setListening(false);
      setVoiceFeedback('Unable to start microphone input in this environment.');
    }
  }

  return (
    <div className="p-5 rounded-xl bg-[#FFF7F0] border border-[#E9CEBA] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-[#361005]">
            Speak &amp; Hear Local Numbers (Telugu &amp; Hindi)
          </h3>
          <p className="text-xs font-semibold text-[#4A2515] mt-0.5">
            Type, tap, or speak any number (0–9999) for markets, auto-rickshaws, and rupee prices.
          </p>
        </div>

        <button
          type="button"
          onClick={handleVoiceListen}
          disabled={listening}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          <span>{listening ? 'Listening...' : 'Speak a Number (Mic)'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-4 space-y-2">
          <label htmlFor="local-number-input" className="block text-xs font-bold text-[#361005]">
            Number / Rupees (0–9999)
          </label>
          <input
            id="local-number-input"
            type="number"
            min={0}
            max={9999}
            value={numberInput}
            onChange={(e) => setNumberInput(e.target.value)}
            className="w-full h-11 px-3 text-lg font-mono font-bold bg-[#FFFDFB] border border-[#E9CEBA] rounded-lg text-[#361005] tabular-nums"
          />
        </div>

        <div className="md:col-span-4 p-3.5 rounded-xl bg-[#FFFDFB] border border-[#E9CEBA] flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#9A3412]">Telugu · {localized.teluguTranslit}</div>
            <div className="text-lg font-bold text-[#361005] mt-0.5">{localized.teluguScript}</div>
          </div>
          <button
            type="button"
            onClick={() => speakLocalizedText(localized.teluguScript, 'te-IN')}
            aria-label={`Speak ${localized.value} in Telugu`}
            className="p-2 rounded-lg border border-[#E9CEBA] bg-[#FFF7F0] hover:border-[#9A3412] text-[#9A3412]"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>

        <div className="md:col-span-4 p-3.5 rounded-xl bg-[#FFFDFB] border border-[#E9CEBA] flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#9A3412]">Hindi · {localized.hindiTranslit}</div>
            <div className="text-lg font-bold text-[#361005] mt-0.5">{localized.hindiScript}</div>
          </div>
          <button
            type="button"
            onClick={() => speakLocalizedText(localized.hindiScript, 'hi-IN')}
            aria-label={`Speak ${localized.value} in Hindi`}
            className="p-2 rounded-lg border border-[#E9CEBA] bg-[#FFF7F0] hover:border-[#9A3412] text-[#9A3412]"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {voiceFeedback && (
        <p className="text-xs text-[#7C2D12] bg-[#FBECE0] border border-[#E9CEBA] rounded-lg px-3 py-2">
          {voiceFeedback}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-xs font-medium text-[#6B3B22]">Quick numbers:</span>
        {QUICK_TRAVEL_NUMBERS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setNumberInput(String(n));
              const conv = formatNumberInTeluguAndHindi(n);
              speakLocalizedText(conv.teluguScript, 'te-IN');
            }}
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border transition-colors tabular-nums ${
              numericValue === n
                ? 'bg-[#9A3412] text-white border-[#9A3412]'
                : 'bg-[#FFFDFB] text-[#4A2515] border-[#E9CEBA] hover:border-[#C2410C]'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
