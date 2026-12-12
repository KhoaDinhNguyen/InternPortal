/** A circle as path data, so every icon is a list of paths */
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** Line icons on a 24×24 grid, drawn with a round 1.8px stroke in the current text colour */
const PATHS = {
  dashboard: ["M4 4h7v7H4z", "M13 4h7v4h-7z", "M13 10h7v10h-7z", "M4 13h7v7H4z"],
  messages: ["M4 5h16v11H10l-5 4v-4H4z", "M8 9.5h8", "M8 12.5h5"],
  hours: [circle(12, 12, 8.5), "M12 7.5V12l3 2"],
  schedule: ["M4 6h16v14H4z", "M4 10h16", "M8 3.5v4", "M16 3.5v4", "M8 14h2", "M14 14h2"],
  team: [circle(9, 8, 3), "M3 19c0-3.3 2.7-5 6-5s6 1.7 6 5", circle(17, 9, 2.5), "M16.5 14c2.7.1 4.5 1.6 4.5 4"],
  history: ["M4.5 12a7.5 7.5 0 1 0 2.2-5.3", "M4 4v4h4", "M12 8v4l2.5 2"],
  tickets: ["M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z", "M14 7v2", "M14 11v2", "M14 15v2"],
  admin: ["M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z", "M9 12l2 2 4-4"],
  priority: ["M6 21V4", "M6 4h11l-2.5 4L17 12H6"],
  orgSetup: ["M9 3h6v5H9z", "M3 16h6v5H3z", "M15 16h6v5h-6z", "M12 8v4", "M6 16v-4h12v4"],
  forms: ["M6 3h9l4 4v14H6z", "M14 3v5h5", "M9 12.5h7", "M9 16.5h5"],
  events: ["M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"],
  send: ["M20.5 3.5L3.5 10l7 3.5 3.5 7z", "M10.5 13.5l10-10"],
  hoursSetup: ["M4 7h9", "M17 7h3", circle(15, 7, 2), "M4 17h3", "M11 17h9", circle(9, 17, 2)],
  search: [circle(11, 11, 6.5), "M20 20l-4.3-4.3"],
  bell: ["M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z", "M10 20.5a2 2 0 0 0 4 0"],
  menu: ["M4 6.5h16", "M4 12h16", "M4 17.5h16"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", circle(12, 12, 3)],
  eyeOff: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", circle(12, 12, 3), "M4 4l16 16"],
  inbox: ["M3 13l3-8h12l3 8v6H3z", "M3 13h5l1.5 2.5h5L16 13h5"],
  person: [circle(12, 8, 4), "M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"],
  doc: ["M6 3h9l4 4v14H6z", "M14 3v5h5"],
  smile: [circle(12, 12, 8.5), "M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2", "M9 9.5h.01", "M15 9.5h.01"],
  compass: [circle(12, 12, 8.5), "M15.5 8.5l-2 5-5 2 2-5z"],
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  /** Width and height in px */
  size?: number;
  className?: string;
}

/** Decorative line icon; give the button or link around it an accessible name */
export default function Icon({ name, size = 18, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}>
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
