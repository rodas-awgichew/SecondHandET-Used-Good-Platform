import Link from "next/link";
import { ArrowLeft, Camera, Tag, MapPin, MessageCircle, ShieldCheck, Flag, Handshake } from "lucide-react";

export default function GuidelinesPage() {
  return (
    <div className="py-10 max-w-3xl mx-auto space-y-12">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary mb-6"
        >
          <ArrowLeft size={14} /> Back to Explore
        </Link>
        <h1 className="text-3xl font-black tracking-tight text-neutral-900 md:text-4xl">How It Works</h1>
        <p className="mt-2 text-sm font-medium text-neutral-600 max-w-lg">
          A short guide for buying and selling safely on SecondHand ET.
        </p>
      </div>

      {/* Selling */}
      <section className="space-y-5">
        <h2 className="text-xl font-bold text-neutral-900">Selling an item</h2>
        <div className="space-y-4">
          {[
            { icon: Camera, title: "Add clear photos", body: "Up to 5 photos, taken in good light, from multiple angles. Listings with real photos get far more buyer interest." },
            { icon: Tag, title: "Describe it honestly", body: "State the condition (Brand New, Like New, or Fair), any flaws, and a fair price. Accurate listings sell faster and get fewer disputes." },
            { icon: MapPin, title: "Set your neighborhood", body: "Buyers filter by hub — Bole, Kazanchis, Piazza, and more — so tag the area where you'll actually meet." },
          ].map((step) => (
            <div key={step.title} className="flex gap-4 rounded-2xl border border-neutral-100 bg-surface p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary">
                <step.icon size={18} />
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-900">{step.title}</p>
                <p className="text-xs font-medium text-neutral-600 mt-0.5">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Buying */}
      <section className="space-y-5">
        <h2 className="text-xl font-bold text-neutral-900">Buying an item</h2>
        <div className="space-y-4">
          {[
            { icon: MessageCircle, title: "Reach out to the seller", body: "Call or message the seller directly through the listing to ask questions or arrange a meetup." },
            { icon: Handshake, title: "Meet in a safe, public place", body: "Inspect the item in person before paying. Busy public spots near the listed neighborhood are safest for both sides." },
            { icon: ShieldCheck, title: "Look for verification", body: "Verified sellers and visible ratings are a good signal of trustworthiness — check them before you commit." },
          ].map((step) => (
            <div key={step.title} className="flex gap-4 rounded-2xl border border-neutral-100 bg-surface p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary">
                <step.icon size={18} />
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-900">{step.title}</p>
                <p className="text-xs font-medium text-neutral-600 mt-0.5">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trust & Safety */}
      <section id="safety" className="rounded-[2rem] border border-neutral-100 bg-neutral-50 p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-neutral-900">
          <Flag size={16} className="text-primary" /> Trust &amp; Safety
        </div>
        <ul className="space-y-2 text-xs font-medium text-neutral-600 list-disc list-inside">
          <li>Never send payment before seeing the item in person.</li>
          <li>Meet in well-lit, public places — avoid isolated locations.</li>
          <li>Use the Report button on any listing that looks suspicious or fraudulent.</li>
          <li>Trust your instincts — if something feels off, walk away.</li>
        </ul>
      </section>

      <section id="community" className="rounded-[2rem] border border-neutral-100 bg-surface p-6 space-y-3">
        <h2 className="text-lg font-bold text-neutral-900">Community standards</h2>
        <p className="text-xs font-medium leading-relaxed text-neutral-600">Post genuine items, use your own photos, describe condition accurately, and communicate respectfully. Spam, counterfeit items, harassment, and misleading listings may be removed.</p>
      </section>
      <section id="privacy" className="rounded-[2rem] border border-neutral-100 bg-surface p-6 space-y-3">
        <h2 className="text-lg font-bold text-neutral-900">Privacy</h2>
        <p className="text-xs font-medium leading-relaxed text-neutral-600">Profile and listing details are used to run the marketplace. National ID documents are reviewed by authorized administrators and are never displayed publicly.</p>
      </section>
      <section id="terms" className="rounded-[2rem] border border-neutral-100 bg-surface p-6 space-y-3">
        <h2 className="text-lg font-bold text-neutral-900">Terms of use</h2>
        <p className="text-xs font-medium leading-relaxed text-neutral-600">SecondHand ET connects buyers and sellers. Users are responsible for inspection, payment, and following applicable local laws. Report suspicious activity through the listing report option.</p>
      </section>
    </div>
  );
}
