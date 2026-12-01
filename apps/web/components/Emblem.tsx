/** The workshop mark: a north star inside a brass ring with eight ticks. */
export function Emblem({ size = 34, className }: { size?: number; className?: string }) {
  const ticks = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="emblem-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e2b0" />
          <stop offset="0.5" stopColor="#d8b169" />
          <stop offset="1" stopColor="#977139" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="17.5" fill="none" stroke="url(#emblem-brass)" strokeWidth="1.6" />
      <circle cx="20" cy="20" r="14" fill="none" stroke="url(#emblem-brass)" strokeWidth="0.6" opacity="0.7" />
      {ticks.map((a) => (
        <line key={a} x1="20" y1="2.5" x2="20" y2={a % 90 === 0 ? 6.5 : 5} stroke="url(#emblem-brass)" strokeWidth="1.2" transform={`rotate(${a} 20 20)`} />
      ))}
      <path d="M20 8 L22.6 17.4 L32 20 L22.6 22.6 L20 32 L17.4 22.6 L8 20 L17.4 17.4 Z" fill="url(#emblem-brass)" />
      <circle cx="20" cy="20" r="1.8" fill="#0d1526" />
    </svg>
  );
}
