interface BrandMarkProps {
  size?: number;
  variant?: 'header' | 'cinema';
  animated?: boolean;
  className?: string;
}

export function BrandMark({
  size = 32,
  variant = 'header',
  animated = false,
  className = '',
}: BrandMarkProps) {
  const gradTopId = `sushachaar-top-${variant}`;
  const gradMidId = `sushachaar-mid-${variant}`;
  const gradBotId = `sushachaar-bot-${variant}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradTopId} x1="12" y1="8" x2="52" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="55%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
        <linearGradient id={gradMidId} x1="14" y1="22" x2="50" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="50%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#9A3412" />
        </linearGradient>
        <linearGradient id={gradBotId} x1="12" y1="36" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C2410C" />
          <stop offset="60%" stopColor="#9A3412" />
          <stop offset="100%" stopColor="#431407" />
        </linearGradient>
      </defs>

      {/* Architectural obsidian ember crest backdrop */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill={variant === 'cinema' ? '#0C0806' : '#0E0D12'}
        stroke={variant === 'cinema' ? '#EA580C' : '#C2410C'}
        strokeWidth="2"
      />

      {/* Top folded saffron-orange ribbon of S */}
      <path
        d="M46 14H24C18.5 14 15 17.5 15 22.5C15 27.5 18.5 30.2 24.5 31.3L43 34.8L46 25.5H27.5C25.5 25.5 24.3 24.5 24.3 23.2C24.3 21.9 25.5 21 27.5 21H46V14Z"
        fill={`url(#${gradTopId})`}
        className={animated ? 'animate-sushachaar-ribbon-1' : undefined}
      />

      {/* Diagonal cinema ribbon fold connecting upper and lower arcs */}
      <path
        d="M21.5 26.8L44.2 31.2C47.6 31.9 49.5 34.4 49 38.2L40.5 39.2L19.5 34.6C17.2 34 15.8 31.8 16.5 29.2L21.5 26.8Z"
        fill={`url(#${gradMidId})`}
        className={animated ? 'animate-sushachaar-ribbon-2' : undefined}
      />

      {/* Bottom deep burnt-rust ribbon of S */}
      <path
        d="M18 50H40C45.5 50 49 46.5 49 41.5C49 36.5 45.5 33.8 39.5 32.7L21 29.2L18 38.5H36.5C38.5 38.5 39.7 39.5 39.7 40.8C39.7 42.1 38.5 43 36.5 43H18V50Z"
        fill={`url(#${gradBotId})`}
        className={animated ? 'animate-sushachaar-ribbon-3' : undefined}
      />
    </svg>
  );
}
