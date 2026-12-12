import { Shield, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { VerificationBadge, VerificationLevel } from '../types/sushachaar';

export function GuideAvatar({
  name,
  color,
  photoUrl,
  size = 'md',
}: {
  name: string;
  color: string;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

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

  if (photoUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClass} rounded-xl overflow-hidden shrink-0 border border-white/15 bg-[#14141C]`}
      >
        <img
          src={photoUrl}
          alt={`${cleanName} portrait`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl flex items-center justify-center font-bold text-white shrink-0 select-none border border-white/15`}
      style={{ backgroundColor: color || '#C2410C' }}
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
      ? 'text-emerald-400'
      : level === 2
        ? 'text-[#FB923C]'
        : 'text-[#F97316]';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${toneClass} whitespace-nowrap`}>
      {level >= 2 ? (
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}
