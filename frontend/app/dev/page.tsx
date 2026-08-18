// app/page.tsx
import Link from "next/link";

const screens = [
  { name: "Marketplace", href: "/", description: "Browse featured listings and collections." },
  { name: "Search", href: "/search", description: "Filter products by category, price, and condition." },
  { name: "New listing", href: "/listings/new", description: "Create a product listing for the marketplace." },
  { name: "My listings", href: "/dashboard/my-listings", description: "Manage the items you’ve posted." },
  { name: "Login", href: "/login", description: "Log in to your buyer or seller account." },
  { name: "Register", href: "/register", description: "Create a fresh account and start selling." },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F4F7F5] px-6 py-12 text-slate-900 font-sans">
      <div className="mx-auto max-w-5xl space-y-12">
        
        {/* Header Block matching your clean layout styles */}
        <section className="rounded-[2.5rem] border border-slate-200/40 bg-white p-8 md:p-16 shadow-[0_4px_30px_rgba(0,0,0,0.01)]">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-emerald-800">
            SecondHand <span className="bg-emerald-800 text-white px-1.5 py-0.5 rounded text-[10px]">ET</span>
          </p>
          <h1 className="max-w-2xl text-4xl font-black tracking-tight text-slate-900 md:text-5xl leading-tight">
            Dev Workspace <br />
            <span className="text-slate-400 font-medium text-3xl md:text-4xl">App Screen Matrix</span>
          </h1>
          <p className="mt-4 max-w-xl text-md font-medium text-slate-400 leading-relaxed">
            Use this centralized routing hub to navigate directly between active route layers, test styles, and verify frontend flows side-by-side.
          </p>
        </section>

        {/* Dynamic Matrix Grid */}
        <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {screens.map((screen) => (
            <Link
              key={screen.name}
              href={screen.href}
              className="group rounded-3xl border border-slate-100 bg-white p-6 transition-all duration-300 hover:shadow-[0_8px_30px_rgba(0,0,0,0.03)] hover:border-emerald-800/20 flex flex-col justify-between min-h-[180px]"
            >
              <div>
                <div className="mb-4 inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-800 border border-emerald-800/5">
                  Route Active
                </div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900 group-hover:text-emerald-800 transition-colors">
                  {screen.name}
                </h2>
                <p className="mt-1.5 text-sm font-medium text-slate-400 leading-normal">
                  {screen.description}
                </p>
              </div>
              
              <div className="mt-5 text-xs font-bold text-emerald-800 flex items-center gap-1 group-hover:gap-2 transition-all">
                Open Screen <span>→</span>
              </div>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}