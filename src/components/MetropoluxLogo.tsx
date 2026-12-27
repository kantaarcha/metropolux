export function MetropoluxLogo({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      aria-label="Metropolux"
      role="img"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Outer M transit rails — adapts to theme accent color */}
      <path
        d="M16 102V34C16 26.27 25.18 22.24 30.92 27.44L64 57.5L97.08 27.44C102.82 22.24 112 26.27 112 34V102"
        stroke="var(--accent, #2563eb)"
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Inner luminous arch — adapts cleanly to current theme text color */}
      <path
        d="M42 102L64 76L86 102"
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.88"
      />
      {/* Station beacon diamond */}
      <path d="M64 10L74 20L64 30L54 20Z" fill="var(--accent, #2563eb)" />
      <circle cx="16" cy="102" r="5" fill="var(--accent, #2563eb)" />
      <circle cx="112" cy="102" r="5" fill="currentColor" opacity="0.85" />
    </svg>
  );
}
