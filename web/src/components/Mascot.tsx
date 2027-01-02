// An axolotl. It regrows what it loses, like Kubernetes replaces a broken Pod.
// Same artwork as public/logo.svg and src/app/icon.svg.
const gills = [
  { place: "translate(16 25) rotate(-28)", leaf: "M0 4C-4 0-4.5-14 0-19 4.5-14 4 0 0 4z", tips: "M-5-6.5 0-2l5-4.5M-4.5-13 0-8l4.5-5" },
  { place: "translate(11 32) rotate(-62)", leaf: "M0 4C-4 0-4.5-9 0-14 4.5-9 4 0 0 4z", tips: "M-5-5 0-1.5 5-5M-4.5-9.5 0-6l4.5-3.5" },
  { place: "translate(12 40) rotate(-98)", leaf: "M0 4C-4 0-4.5-7 0-12 4.5-7 4 0 0 4z", tips: "M-5-4 0-1l5-3M-4.5-8 0-5l4.5-3" },
];

function Gills() {
  return (
    <g className="gills">
      {gills.map(({ place, leaf, tips }) => (
        <g key={place} transform={place}>
          <path d={leaf} fill="var(--mascot-gills)" />
          <path d={tips} fill="none" stroke="var(--mascot-gills)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ))}
    </g>
  );
}

export function Mascot({ size, searching = false }: { size: number; searching?: boolean }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 64 64" className="shrink-0 overflow-visible">
      <Gills />
      <g transform="matrix(-1 0 0 1 64 0)">
        <Gills />
      </g>
      <path d="M32 20C18 20 7 27 7 38.5S18 56 32 56s25-6 25-17.5S46 20 32 20z" fill="var(--mascot)" />
      {size >= 40 && (
        <g fill="var(--mascot-gills)" opacity={0.55}>
          <ellipse cx="14.5" cy="44" rx="3" ry="1.8" />
          <ellipse cx="49.5" cy="44" rx="3" ry="1.8" />
        </g>
      )}
      <g className="mascot-eyes">
        <g className={searching ? "looking" : "pupils"}>
          <circle cx="17.5" cy="37" r="3.6" fill="var(--mascot-ink)" />
          <circle cx="46.5" cy="37" r="3.6" fill="var(--mascot-ink)" />
          <circle cx="18.8" cy="35.7" r="1.1" fill="#fff" />
          <circle cx="47.8" cy="35.7" r="1.1" fill="#fff" />
        </g>
      </g>
      <path d="M22 42.5c5.5 5 14.5 5 20 0" fill="none" stroke="var(--mascot-ink)" strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  );
}
