import type { SVGProps } from "react";

export type IconName =
  | "home"
  | "dashboard"
  | "leads"
  | "inbox"
  | "meeting"
  | "activity"
  | "sparkles"
  | "plus"
  | "download"
  | "sheet"
  | "arrow-right"
  | "check"
  | "refresh"
  | "search"
  | "external"
  | "send"
  | "clock"
  | "alert"
  | "copy"
  | "close"
  | "mail"
  | "zap"
  | "database"
  | "upload"
  | "chevron-down"
  | "trend"
  | "user"
  | "shield"
  | "robot"
  | "sun"
  | "moon";

const PATHS: Record<IconName, React.ReactNode> = {
  home: (
    <>
      <path d="M4 10.5L12 4l8 6.5" />
      <path d="M6 9.5V20h12V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  dashboard: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </>
  ),
  leads: (
    <>
      <path d="M4 6.5h16" />
      <path d="M4 12h16" />
      <path d="M4 17.5h10" />
      <circle cx="19" cy="17.5" r="2.2" />
    </>
  ),
  inbox: (
    <>
      <path d="M4 13.5V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6.5" />
      <path d="M4 13.5h4l1.4 2.2h5.2L16 13.5h4v3.6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" />
    </>
  ),
  meeting: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="3" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
      <path d="M8 14h4" />
    </>
  ),
  activity: (
    <>
      <path d="M3 12h3.5l2.2-6 3.6 12 2.4-6H21" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z" />
      <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  download: (
    <>
      <path d="M12 4v11" />
      <path d="M7.5 10.5L12 15l4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  sheet: (
    <>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="M4 9h16M4 14.5h16M10 9v11.5M15 9v11.5" />
    </>
  ),
  "arrow-right": (
    <>
      <path d="M4.5 12h14" />
      <path d="M13.5 7l5 5-5 5" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  refresh: (
    <>
      <path d="M20 11.5a8 8 0 1 0-2.4 6" />
      <path d="M20 5v6.5h-6" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L20 20" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6" />
      <path d="M20 4l-8.5 8.5" />
      <path d="M19 14.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3.5" />
    </>
  ),
  send: (
    <>
      <path d="M20.5 3.5L10 14" />
      <path d="M20.5 3.5l-6.8 17-3.7-6.5-6.5-3.7z" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3.5 2" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4l8.5 15H3.5z" />
      <path d="M12 10v4M12 17v.01" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M15 6.5A2.5 2.5 0 0 0 12.5 4H6.5A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M4 7.5l8 5.5 8-5.5" />
    </>
  ),
  zap: <path d="M13 3L5 13.5h5.5L11 21l8-10.5h-5.5z" />,
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7.5" ry="3" />
      <path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6" />
      <path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V5" />
      <path d="M7.5 9.5L12 5l4.5 4.5" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  "chevron-down": <path d="M6 9.5l6 6 6-6" />,
  trend: (
    <>
      <path d="M3.5 17l5.5-5.5 3.5 3.5L20 7" />
      <path d="M15 7h5v5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.4-7.5 9.5-4.3-1.1-7.5-5-7.5-9.5V6z" />
      <path d="M9 12l2.2 2.2L15.5 10" />
    </>
  ),
  robot: (
    <>
      <rect x="4.5" y="8" width="15" height="11" rx="3" />
      <path d="M12 4.5V8M8.5 12.5v2M15.5 12.5v2" />
      <path d="M2.5 12.5v3M21.5 12.5v3" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6" />
    </>
  ),
  moon: <path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.5 8.5 0 1 0 10.2 10.2z" />,
};

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName;
  size?: number;
};

export function Icon({ name, size = 16, strokeWidth = 1.7, ...rest }: IconProps) {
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
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
