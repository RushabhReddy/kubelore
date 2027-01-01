// A wise owl that reads the docs for you. Same artwork as public/logo.svg and src/app/icon.svg.
const wing = "M10 28C5 35 4 46 12 54c5-4 7-12 5-20-1-4-4-6-7-6z";

export function Mascot({ size, searching = false }: { size: number; searching?: boolean }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 64 64" className="shrink-0 overflow-visible">
      <path d="M13 8c5 1 9 3 11 6h16c2-3 6-5 11-6-1 5-1 8 1 12 3 6 4 12 4 18 0 12-10 21-24 21S8 50 8 38c0-6 1-12 4-18 2-4 2-7 1-12z" fill="var(--mascot)" />
      <g fill="var(--mascot-deep)">
        <path d={wing} className="wing" />
        <g transform="matrix(-1 0 0 1 64 0)">
          <path d={wing} className="wing" />
        </g>
      </g>
      <g className="mascot-eyes">
        <circle cx="22.5" cy="26" r="10" fill="#fff" />
        <circle cx="41.5" cy="26" r="10" fill="#fff" />
        <g className={searching ? "looking" : undefined}>
          <circle cx="23.5" cy="26" r="5" fill="var(--mascot-ink)" />
          <circle cx="40.5" cy="26" r="5" fill="var(--mascot-ink)" />
          {size >= 40 && (
            <g fill="#fff">
              <circle cx="25.2" cy="24.2" r="1.6" />
              <circle cx="42.2" cy="24.2" r="1.6" />
            </g>
          )}
        </g>
      </g>
      <path d="M28.5 33h7L32 39z" fill="#f5a524" />
    </svg>
  );
}
