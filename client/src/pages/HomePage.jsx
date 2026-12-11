import { ArrowRight, CalendarDays, Sparkles } from "lucide-react";

export default function HomePage() {
  return (
    <>
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-2 lg:px-10 lg:py-24">
        <div>
          <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-800">
            <Sparkles aria-hidden="true" size={16} />
            A fresh way to find your next favorite experience
          </p>
          <h1 className="max-w-2xl text-5xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-6xl">
            Make room for
            <span className="mt-2 block text-brand-700">moments that matter.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Great memories start with getting out there. EventBook is taking shape
            to make discovering experiences feel effortless.
          </p>
          <a
            className="mt-9 inline-flex items-center gap-2 rounded-full bg-brand-700 px-6 py-3.5 font-semibold text-white transition hover:bg-brand-800"
            href="#about"
          >
            Get to know us
            <ArrowRight aria-hidden="true" size={18} />
          </a>
        </div>

        <div
          aria-hidden="true"
          className="relative mx-auto flex aspect-[1.08] w-full max-w-lg items-center justify-center overflow-hidden rounded-[2rem] bg-brand-700 p-8 sm:p-12"
        >
          <div className="absolute -right-20 -top-20 size-64 rounded-full border border-white/15" />
          <div className="absolute -bottom-28 -left-16 size-80 rounded-full border border-white/15" />
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl shadow-blue-950/20 sm:p-9">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <CalendarDays size={23} />
            </span>
            <p className="mt-8 text-sm font-semibold uppercase tracking-[0.16em] text-brand-700">
              Something good is coming
            </p>
            <p className="mt-3 text-2xl font-bold leading-snug text-slate-950">
              Your next great story starts here.
            </p>
            <div className="mt-8 h-1.5 w-20 rounded-full bg-brand-100">
              <div className="h-full w-2/3 rounded-full bg-brand-600" />
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
            About EventBook
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            Built around the moments you look forward to.
          </h2>
          <p className="mt-4 max-w-2xl leading-7 text-slate-600">
            We are laying the groundwork for a simpler way to find and enjoy live
            experiences. There is more to come.
          </p>
        </div>
      </section>
    </>
  );
}
