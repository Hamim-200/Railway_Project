import Image from "next/image"

import { TrainSearchForm } from "./train-search-form"

export function Hero() {
  return (
    <section
      className="relative overflow-hidden bg-navy text-white"
      aria-labelledby="hero-heading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 size-96 rounded-full bg-blue/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-24 -right-24 size-[28rem] rounded-full bg-lime/15 blur-3xl"
      />
      <div className="relative mx-auto max-w-6xl px-5 pt-14 md:px-8 md:pt-20">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:items-stretch lg:gap-14">
          <div className="flex flex-col justify-between gap-10 lg:py-8">
            <div>
              <p className="hero-rise mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-[0.16em] text-lime uppercase">
                <span className="size-1.5 rounded-full bg-lime" />
                Bangladesh Railway
              </p>
              <h1
                id="hero-heading"
                className="hero-rise font-heading text-[clamp(2.75rem,6vw,4.75rem)] leading-[0.95] font-bold tracking-[-0.05em]"
              >
                Your Journey,
                <br />
                <span className="bg-gradient-to-r from-lime via-[#FFE9A8] to-[#7EE0A6] bg-clip-text text-transparent">
                  Simplified.
                </span>
              </h1>
              <p
                className="hero-rise mt-6 max-w-lg text-lg leading-8 text-white/65 md:text-xl"
                style={{ animationDelay: "120ms" }}
              >
                Find trains, explore routes, and book your next journey with ease.
              </p>
            </div>

            <div
              className="hero-rise flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4"
              style={{ animationDelay: "220ms" }}
            >
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime/15"
              >
                <span className="size-2.5 rounded-full bg-lime" />
              </span>
              <p className="max-w-xs text-sm leading-6 text-white/65">
                Departure times in Bangladesh time. Fares in BDT.
              </p>
            </div>
          </div>

          <div
            className="hero-image relative min-h-[300px] overflow-hidden rounded-3xl border border-white/15 shadow-2xl shadow-black/40 md:min-h-[420px] lg:min-h-[520px]"
            style={{ animationDelay: "160ms" }}
          >
            {/* Photo: Pexels 38247835 - Bangladesh Railway train at a station. */}
            <Image
              src="/hero-train.jpg"
              alt="A Bangladesh Railway train waiting at a station platform"
              fill
              sizes="(max-width: 1024px) 100vw, 48vw"
              className="object-cover object-center"
              fetchPriority="high"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-transparent to-transparent" />
            <div className="absolute inset-x-3 bottom-3 rounded-2xl border border-white/15 bg-navy/80 px-5 py-4 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <div className="flex items-center gap-3">
                  <span className="font-heading text-sm font-semibold tracking-[0.12em]">
                    DAC
                  </span>
                  <span aria-hidden="true" className="flex items-center gap-2">
                    <span className="size-2 rounded-full border border-lime" />
                    <span className="h-px w-10 bg-gradient-to-r from-lime/40 to-lime" />
                    <span className="size-2 rounded-full bg-lime" />
                  </span>
                  <span className="font-heading text-sm font-semibold tracking-[0.12em]">
                    CTG
                  </span>
                </div>
                <p className="text-xs text-white/65">Dhaka to Chattogram</p>
              </div>
            </div>
          </div>
        </div>

        <TrainSearchForm className="hero-form mt-10 md:mt-14" />
      </div>
    </section>
  )
}
