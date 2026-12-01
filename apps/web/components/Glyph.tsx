/** Small engraved line icons. Decorative; callers provide text labels. */
export type GlyphName = "book" | "sword" | "key" | "ring" | "spiral" | "share" | "expand" | "shrink" | "seal" | "back" | "rotate" | "check" | "close" | "copy";

const PATHS: Record<GlyphName, React.ReactNode> = {
  book: (
    <>
      <path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5v13c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z" />
      <path d="M12 6v13.5" />
    </>
  ),
  sword: (
    <>
      <path d="M14.5 4H20v5.5L10 19.5 4.5 14z" />
      <path d="M7 12l5 5M3.5 20.5l3-3M5 15.5l3.5 3.5" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="8" r="4" />
      <path d="M11 11l9 9M16 16l2-2M18.5 18.5l2-2" />
    </>
  ),
  ring: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  spiral: <path d="M12 12c0-1 1-1.6 1.8-1 1.4.9.8 3-.8 3.4-2.3.6-4-1.7-3.3-3.8 1-2.9 4.8-3.6 6.9-1.6 2.6 2.4 1.7 6.8-1.5 8.1-3.8 1.6-8.2-.8-8.9-4.8C5.3 7.8 9 4 13.4 4.3c3.6.2 6.5 3 6.6 6.6" />,
  share: (
    <>
      <path d="M12 3v12M7.5 7.5L12 3l4.5 4.5" />
      <path d="M5 12v7.5h14V12" />
    </>
  ),
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  shrink: <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />,
  seal: (
    <>
      <path d="M12 3l2.1 1.6 2.6-.3 1 2.4 2.4 1-.3 2.6L21 12l-1.6 2.1.3 2.6-2.4 1-1 2.4-2.6-.3L12 21l-2.1-1.6-2.6.3-1-2.4-2.4-1 .3-2.6L3 12l1.6-2.1-.3-2.6 2.4-1 1-2.4 2.6.3z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  rotate: (
    <>
      <rect x="3" y="8" width="18" height="10" rx="2" />
      <path d="M8 4.5A8 8 0 0 1 18 6M18 6l-.5-3M18 6l-3 .4" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
    </>
  ),
};

export function Glyph({ name, size = 20, className, strokeWidth = 1.6 }: { name: GlyphName; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
