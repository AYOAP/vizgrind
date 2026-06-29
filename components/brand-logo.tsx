import { cn } from "@/lib/utils";

type VizGrindMarkProps = {
  className?: string;
  title?: string;
};

export function VizGrindMark({ className, title }: VizGrindMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("shrink-0 text-primary", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <rect x="3" y="3" width="58" height="58" rx="14" fill="#080a0e" />
      <rect x="3" y="3" width="58" height="58" rx="14" fill="#ff5a1f" fillOpacity="0.1" />
      <rect x="3" y="3" width="58" height="58" rx="14" stroke="currentColor" strokeOpacity="0.46" strokeWidth="2" />
      <path
        d="M14.5 18.5L28.4 47L49.5 14.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="7.2"
      />
      <path
        d="M23.2 18.5L31.2 35.3"
        fill="none"
        stroke="#fff3e7"
        strokeLinecap="round"
        strokeWidth="5.8"
      />
      <path d="M43.2 14.5H49.5V21.1" fill="none" stroke="#ffb13d" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.8" />
      <path d="M16 50.5H47.5" fill="none" stroke="#ffb13d" strokeLinecap="round" strokeWidth="4.6" />
      <path d="M36.8 31.2H47.2" fill="none" stroke="#fff3e7" strokeLinecap="round" strokeOpacity="0.9" strokeWidth="3.8" />
    </svg>
  );
}
