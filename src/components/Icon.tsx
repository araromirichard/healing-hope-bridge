const PATHS: Record<string, React.ReactNode> = {
  drop: <path d="M24 5S10 24 10 32a14 14 0 0 0 28 0C38 24 24 5 24 5Z" fill="currentColor" />,
  // Stethoscope: health checks.
  health: (
    <>
      <path d="M13 6v11a9 9 0 0 0 18 0V6" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 26v5a8 8 0 0 0 16 0v-3" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="38" cy="23" r="4.5" fill="none" stroke="currentColor" strokeWidth="3.5" />
      <circle cx="13" cy="6" r="2.2" fill="currentColor" />
      <circle cx="31" cy="6" r="2.2" fill="currentColor" />
    </>
  ),
  eye: (
    <>
      <path d="M3 24s8-13 21-13 21 13 21 13-8 13-21 13S3 24 3 24Z" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="24" cy="24" r="6.5" fill="currentColor" />
    </>
  ),
  chat: (
    <>
      <path d="M7 9h34v24H22l-10 8v-8H7Z" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M16 18h16M16 25h10" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  bag: <path d="M8 18h32l-3 22H11L8 18Zm8 0a8 8 0 0 1 16 0" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />,
  plus: <path d="M24 9v30M9 24h30" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />,
};

export const ICON_NAMES = Object.keys(PATHS);

export function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      {PATHS[name] ?? PATHS.plus}
    </svg>
  );
}
