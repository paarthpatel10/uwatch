/** A "U" built from episode cells, the last one still to watch. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g fill="#8b7cf6">
        <rect x="3" y="2" width="6" height="5.5" rx="1.2" />
        <rect x="3" y="9" width="6" height="5.5" rx="1.2" />
        <path d="M3 17.2C3 16.5 3.5 16 4.2 16h3.6c.7 0 1.2.5 1.2 1.2V22H8c-2.8 0-5-2-5-4.8Z" />
        <path d="M10.5 16h3v6h-3z" />
        <path d="M15 22v-4.8c0-.7.5-1.2 1.2-1.2h3.6c.7 0 1.2.5 1.2 1.2 0 2.800-2.200 4.800-5 4.800Z" />
        <rect x="15" y="9" width="6" height="5.5" rx="1.2" />
      </g>
      <rect x="15.600" y="2.600" width="4.800" height="4.300" rx="0.800" fill="none" stroke="#8b7cf6" strokeWidth="1.200" />
    </svg>
  );
}
