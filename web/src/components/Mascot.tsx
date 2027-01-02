// An axolotl. It regrows what it loses, like Kubernetes replaces a broken Pod.
// Same artwork as public/logo.svg and src/app/icon.svg, which are the small version.
const gills = [
  {
    place: "translate(19 26) rotate(-24)",
    shape: "M-2.5 3C-3.5-3-4.6-8.6-4.6-13.7a4.6 4.6 0 0 1 9.2 0C4.6-8.6 3.5-3 2.5 3z",
    veins: "M0-1v-12.7M0-5.7l-2.4-2.4M0-5.7l2.4-2.4M0-10.5l-2.6-2.6M0-10.5l2.6-2.6",
  },
  {
    place: "translate(12.5 33) rotate(-60)",
    shape: "M-2.5 3C-3.5-3-4.2-7-4.2-11.2a4.2 4.2 0 0 1 8.4 0C4.2-7 3.5-3 2.5 3z",
    veins: "M0-1v-10.2M0-4.7l-2.4-2.4M0-4.7l2.4-2.4M0-8.5l-2.6-2.6M0-8.5l2.6-2.6",
  },
  {
    place: "translate(10.5 42) rotate(-97)",
    shape: "M-2.5 3C-3.5-3-3.7-5.2-3.7-8.3a3.7 3.7 0 0 1 7.4 0C3.7-5.2 3.5-3 2.5 3z",
    veins: "M0-1v-7.3M0-3.5l-2.4-2.4M0-3.5l2.4-2.4M0-6.3l-2.6-2.6M0-6.3l2.6-2.6",
  },
];

function Gills({ small }: { small: boolean }) {
  return (
    <g className="gills">
      {gills.map(({ place, shape, veins }) => (
        <g key={place} transform={place}>
          <path d={shape} fill="var(--mascot-gills)" />
          {!small && <path d={veins} fill="none" stroke="var(--mascot-veins)" strokeWidth={1.3} strokeLinecap="round" />}
        </g>
      ))}
    </g>
  );
}

type Props = {
  /** Below 40 it's drawn with fewer details and bigger eyes. */
  size: number;
  searching?: boolean;
  /** Holds on to the edge below it. */
  hands?: boolean;
};

export function Mascot({ size, searching = false, hands = false }: Props) {
  const small = size < 40;
  const eye = small ? 4.3 : 3.8;
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 64 64" className="shrink-0 overflow-visible">
      <Gills small={small} />
      <g transform="matrix(-1 0 0 1 64 0)">
        <Gills small={small} />
      </g>
      <path d="M32 20C19 20 8 27 8 39c0 4 1.5 7.5 4 10 4 4.5 11 7 20 7s16-2.5 20-7c2.5-2.5 4-6 4-10 0-12-11-19-24-19z" fill="var(--mascot)" />
      {/* The whole face turns, and the eyes a bit further. Eyes that move alone seem to come off. */}
      <g className={searching ? "looking" : undefined}>
        <g className="face">
          {!small && (
            <g fill="var(--mascot-gills)" opacity={0.5}>
              <ellipse cx="17" cy="45.5" rx="3.2" ry="1.9" />
              <ellipse cx="47" cy="45.5" rx="3.2" ry="1.9" />
            </g>
          )}
          <path d="M26 43.5c3.5 3.2 8.5 3.2 12 0" fill="none" stroke="var(--mascot-ink)" strokeWidth={small ? 3 : 2.4} strokeLinecap="round" />
        </g>
        <g className="eyes">
          <g className="lids">
            <circle cx="19" cy="38" r={eye} fill="var(--mascot-ink)" />
            <circle cx="45" cy="38" r={eye} fill="var(--mascot-ink)" />
            <g className="glint" fill="#fff">
              <circle cx="20.4" cy="36.6" r="1.3" />
              <circle cx="46.4" cy="36.6" r="1.3" />
            </g>
          </g>
        </g>
      </g>
      {hands && (
        <g fill="var(--mascot-hands)">
          <path d="M12 58c0-7 10-7 10 0 0 4-1.5 5-2.5 5s-1.3-1-2.5-1-1.5 1-2.5 1-2.5-1-2.5-5z" />
          <path d="M42 58c0-7 10-7 10 0 0 4-1.5 5-2.5 5s-1.3-1-2.5-1-1.5 1-2.5 1-2.5-1-2.5-5z" />
        </g>
      )}
    </svg>
  );
}
