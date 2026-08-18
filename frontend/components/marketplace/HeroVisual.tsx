export default function HeroVisual() {
  return (
    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border border-neutral-100 bg-primary-50">
      <div className="absolute inset-0 bg-[radial-gradient(#308383_1px,transparent_1px)] [background-size:16px_16px] opacity-20" />
      <div className="relative flex h-44 w-44 items-center justify-center rounded-2xl border border-neutral-100 bg-surface shadow-[0_20px_50px_rgba(0,0,0,0.08)]">
        <svg viewBox="0 0 100 100" className="h-24 w-24">
          <defs>
            <linearGradient id="facet1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#308383" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#1f5555" stopOpacity="0.7" />
            </linearGradient>
            <linearGradient id="facet2" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CDB462" />
              <stop offset="100%" stopColor="#308383" stopOpacity="0.5" />
            </linearGradient>
          </defs>
          <polygon points="50,5 90,30 90,70 50,95 10,70 10,30" fill="url(#facet1)" opacity="0.9" />
          <polygon points="50,5 90,30 50,50" fill="url(#facet2)" />
          <polygon points="10,30 50,50 50,5" fill="#CDB462" opacity="0.5" />
          <polygon points="50,50 90,70 50,95" fill="#1f5555" opacity="0.5" />
          <circle cx="50" cy="50" r="6" fill="#ffffff" opacity="0.9" />
        </svg>
      </div>
    </div>
  );
}
