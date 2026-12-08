import { ShieldCheck, Shield } from 'lucide-react';
import type { VerificationBadge, VerificationLevel } from '../types/sushachaar';

export function GuideAvatar({
  name,
  color,
  size = 'md',
}: {
  name: string;
  color: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const cleanName = name.replace(/\s*\(Sample\)/i, '').trim();
  const initials = cleanName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const sizeClass =
    size === 'lg'
      ? 'w-20 h-20 text-2xl'
      : size === 'sm'
        ? 'w-10 h-10 text-sm'
        : 'w-14 h-14 text-lg';

  return (
    <div
      className={`${sizeClass} rounded-xl flex items-center justify-center font-semibold text-white shrink-0 select-none border border-[#431407]/15`}
      style={{ backgroundColor: color || '#9A3412' }}
      aria-hidden="true"
    >
      {initials || 'SG'}
    </div>
  );
}

export function VerificationStatusText({
  level,
  badge,
}: {
  level: VerificationLevel;
  badge: VerificationBadge;
}) {
  const label =
    level === 3 || badge === 'trusted'
      ? 'Level 3 Trusted'
      : level === 2 || badge === 'verified'
        ? 'Level 2 Verified'
        : 'Level 1 Basic';

  const toneClass =
    level === 3
      ? 'text-emerald-800'
      : level === 2
        ? 'text-[#9A3412]'
        : 'text-[#C2410C]';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${toneClass} whitespace-nowrap`}>
      {level >= 2 ? (
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}
