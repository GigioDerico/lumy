import { cn } from "@/lib/utils";

// SVG mark (icon only) — 40×40
export function LumyMark({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      className={cn("size-8 shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill="var(--primary, #6F2D5C)" />
      <circle cx="19" cy="20" r="10" fill="var(--background, #FAF7F5)" />
      <circle cx="23" cy="19" r="8.5" fill="var(--primary, #6F2D5C)" />
      <path
        d="M30.5 10.5 L31.3 12.4 L33.2 13.2 L31.3 14 L30.5 15.9 L29.7 14 L27.8 13.2 L29.7 12.4 Z"
        fill="var(--background, #FAF7F5)"
      />
    </svg>
  );
}

// Full lockup: mark + wordmark
export function LumyLogo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LumyMark />
      <span
        className="text-[1.35rem] leading-none text-foreground"
        style={{ fontFamily: "var(--font-fraunces, Georgia, serif)", fontWeight: 500, letterSpacing: "-0.015em" }}
      >
        lumy
      </span>
    </div>
  );
}
