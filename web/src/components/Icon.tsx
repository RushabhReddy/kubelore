const paths = {
  send: "M12 19V5M6 11l6-6 6 6",
  stop: "M7 7h10v10H7z",
  plus: "M12 5v14M5 12h14",
  book: "M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14",
  wrench: "M15 6a4 4 0 0 1 5-.9l-3 3 .9 2 2 .9 3-3a4.500 4.500 0 0 1-6 5.500L8.500 21.500a2 2 0 0 1-3-3L14 10a4.500 4.500 0 0 1 1-4z",
  file: "M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6",
  quiz: "M9 9a3 3 0 1 1 4 2.800c-.7.3-1 .8-1 1.700M12 17h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  search: "M20 20l-4-4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
  leave: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  more: "M8 10l4-4 4 4M8 14l4 4 4-4",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  bin: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 20c0-3.500 3-6 7-6s7 2.500 7 6",
  up: "M7 11v9H4v-9zM7 11l4-8a2.5 2.5 0 0 1 2.5 3L13 9h5.500a2 2 0 0 1 2 2.400l-1.4 7a2 2 0 0 1-2 1.600H7",
  down: "M17 13V4h3v9zM17 13l-4 8a2.5 2.5 0 0 1-2.5-3l.5-3H5.500a2 2 0 0 1-2-2.400l1.4-7a2 2 0 0 1 2-1.600H17",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden
      className="shrink-0"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "stop" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
