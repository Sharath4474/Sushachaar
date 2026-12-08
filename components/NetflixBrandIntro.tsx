import { useEffect, useState, type CSSProperties } from 'react';
import { BrandMark } from './BrandMark';
import { INTRO_RIBBON_BARS, resolveIntroTiming } from '../lib/intro';

interface NetflixBrandIntroProps {
  tagline: string;
  onComplete: () => void;
}

export function NetflixBrandIntro({ tagline, onComplete }: NetflixBrandIntroProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { totalMs, fadeOutMs } = resolveIntroTiming(prefersReducedMotion);

    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, Math.max(200, totalMs - fadeOutMs));

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, totalMs);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExiting(true);
        window.setTimeout(onComplete, 180);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onComplete]);

  function handleSkip() {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(onComplete, 200);
  }

  return (
    <div
      role="dialog"
      aria-label="Sushachaar brand intro"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#160502] text-[#FFF8F2] transition-[opacity,transform] duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[1.85] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Warm Varanasi ember radial glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(234, 88, 12, 0.42) 0%, rgba(124, 45, 18, 0.26) 36%, rgba(22, 5, 2, 0.97) 75%)',
        }}
      />

      {/* Netflix-inspired vertical Varanasi spectrum light streaks */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden"
      >
        {INTRO_RIBBON_BARS.map((bar) => (
          <span
            key={bar.id}
            style={
              {
                width: `${bar.widthPx}px`,
                backgroundColor: bar.color,
                animationDelay: `${bar.delaySec}s`,
                '--streak-x': `${bar.offsetPercent * 6}px`,
              } as CSSProperties
            }
            className="absolute h-[82vh] rounded-full origin-center animate-sushachaar-streak"
          />
        ))}
      </div>

      {/* Skip button (always reachable and accessible) */}
      <div className="absolute top-5 right-5 z-20">
        <button
          type="button"
          onClick={handleSkip}
          className="px-4 py-2 rounded-lg bg-[#431407]/85 border border-[#C2410C]/60 hover:bg-[#7C2D12] text-[#FFF8F2] text-xs font-semibold transition-colors whitespace-nowrap"
        >
          Skip intro
        </button>
      </div>

      {/* Centerpiece cinematic ribbon emblem + Sushachaar wordmark */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-2xl">
        <div className="relative animate-sushachaar-emblem">
          <BrandMark size={116} variant="cinema" animated />
        </div>

        <div className="mt-6 animate-sushachaar-wordmark">
          <h1
            className="text-4xl sm:text-6xl font-extrabold tracking-tight text-[#FFF8F2]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Sushachaar
          </h1>
        </div>

        <div className="w-40 sm:w-56 h-[2px] mt-4 bg-gradient-to-r from-transparent via-[#FB923C] to-transparent origin-center animate-sushachaar-rule" />

        <p className="mt-4 text-sm sm:text-base font-medium text-[#FDBA74] tracking-wide animate-sushachaar-tagline">
          {tagline}
        </p>

        <p className="mt-2 text-xs text-[#FDE8D7]/85 tracking-wide animate-sushachaar-origin">
          Andhra Pradesh &amp; Hyderabad · Verified Local Student Companions
        </p>
      </div>
    </div>
  );
}
