export default function HeroVisual() {
  return (
    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border border-neutral-100 bg-primary-50">
      <div className="absolute inset-0 bg-[radial-gradient(#308383_1px,transparent_1px)] [background-size:16px_16px] opacity-20" />

      {/* A small stack of listing cards, evoking browsing the marketplace
          itself rather than an abstract logo-mark — tied to the actual
          subject (secondhand goods, Addis Ababa neighborhoods) instead of
          a generic gem/crystal shape. */}
      <div className="relative h-56 w-56">
        {/* Back card — condition badge only, muted */}
        <div className="absolute left-8 top-6 h-40 w-40 -rotate-6 rounded-2xl border border-neutral-100 bg-surface shadow-[0_16px_40px_rgba(0,0,0,0.06)]">
          <div className="h-24 w-full rounded-t-2xl bg-tertiary-50" />
          <div className="space-y-1.5 p-3">
            <div className="h-2 w-3/4 rounded-full bg-neutral-100" />
            <div className="h-2 w-1/2 rounded-full bg-neutral-100" />
          </div>
        </div>

        {/* Front card — the "active" listing, full detail */}
        <div className="absolute left-2 top-14 h-44 w-44 rotate-3 rounded-2xl border border-neutral-100 bg-surface shadow-[0_20px_50px_rgba(0,0,0,0.1)]">
          <div className="relative h-24 w-full overflow-hidden rounded-t-2xl bg-primary-100">
            <div className="absolute inset-0 bg-gradient-to-br from-primary-200/60 to-transparent" />
            <span className="absolute left-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-[9px] font-bold text-primary">
              Like New
            </span>
          </div>
          <div className="space-y-1.5 p-3">
            <div className="h-2.5 w-4/5 rounded-full bg-neutral-200" />
            <div className="flex items-center justify-between pt-0.5">
              <div className="h-2 w-10 rounded-full bg-neutral-100" />
              <span className="text-[10px] font-black text-primary">2,400 ETB</span>
            </div>
          </div>
        </div>

        {/* Favorited heart, floating — ties to a real interaction in the app */}
        <div className="absolute -right-1 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-surface shadow-[0_8px_20px_rgba(0,0,0,0.1)]">
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-primary">
            <path d="M12 21s-7.5-4.6-10-9.1C.5 8.6 2 5 5.5 5c2 0 3.5 1.2 4.5 2.6C11 6.2 12.5 5 14.5 5 18 5 19.5 8.6 22 11.9 19.5 16.4 12 21 12 21z" />
          </svg>
        </div>
      </div>
    </div>
  );
}