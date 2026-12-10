import Link from "next/link"
import {
  ArrowRight,
  CalendarCheck,
  CreditCard,
  MapPin,
  Search,
  Ticket,
  TrainFront,
} from "lucide-react"

import { Hero } from "@/components/site/hero"
import { Navbar } from "@/components/site/navbar"
import { formatFare } from "@/lib/trains"

const popularRoutes = [
  { origin: "Dhaka", destination: "Chattogram", from: 75000, duration: "~6 hours" },
  { origin: "Dhaka", destination: "Sylhet", from: 62000, duration: "~7 hours" },
  { origin: "Dhaka", destination: "Khulna", from: 70000, duration: "~6h 20m" },
  { origin: "Dhaka", destination: "Rajshahi", from: 76000, duration: "~6h 30m" },
  { origin: "Dhaka", destination: "Cox's Bazar", from: 95000, duration: "~8 hours" },
]

const steps = [
  {
    icon: Search,
    title: "Search your route",
    body: "Pick an origin, destination, and passenger count. We match the station names against the live train catalog.",
  },
  {
    icon: CalendarCheck,
    title: "Choose a train",
    body: "Compare departure and arrival times, fares in BDT, and seats remaining before you commit.",
  },
  {
    icon: CreditCard,
    title: "Pay and get your reference",
    body: "A booking becomes Confirmed only when payment succeeds. Your booking reference appears in My bookings.",
  },
]

export default function Page() {
  return (
    <>
      <a
        href="#search"
        className="sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-blue focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:not-sr-only"
      >
        Skip to train search
      </a>
      <Navbar />
      <main id="main-content">
        <Hero />

        <section
          aria-labelledby="popular-routes-heading"
          className="border-b border-navy/10 bg-cream py-16 md:py-20"
        >
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="text-xs font-semibold tracking-[0.18em] text-blue uppercase">
                  Popular routes
                </p>
                <h2
                  id="popular-routes-heading"
                  className="mt-2 font-heading text-3xl font-semibold tracking-[-0.035em] text-navy md:text-4xl"
                >
                  Where Bangladesh is going
                </h2>
                <p className="mt-3 text-sm leading-6 text-navy/65">
                  Fares shown are the lowest seeded fare on each route. Search
                  to see every departure and live seat availability.
                </p>
              </div>
              <Link
                href="/search?origin=&destination=&passengers=1"
                className="inline-flex items-center gap-2 text-sm font-semibold text-blue transition-colors hover:text-navy"
              >
                Browse all trains
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {popularRoutes.map((route) => (
                <li key={`${route.origin}-${route.destination}`}>
                  <Link
                    href={`/search?origin=${encodeURIComponent(route.origin)}&destination=${encodeURIComponent(route.destination)}&passengers=1`}
                    className="group flex h-full flex-col justify-between border border-navy/10 bg-white p-5 transition-colors hover:border-blue/40 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
                  >
                    <div>
                      <span className="grid size-9 place-items-center rounded-xl bg-navy text-white">
                        <TrainFront className="size-4" aria-hidden="true" />
                      </span>
                      <p className="mt-4 flex items-center gap-1.5 font-heading text-base font-semibold text-navy">
                        <MapPin className="size-3.5 text-blue" aria-hidden="true" />
                        {route.origin}
                      </p>
                      <p className="mt-1 font-heading text-base font-semibold text-navy/65">
                        to {route.destination}
                      </p>
                    </div>
                    <div className="mt-5">
                      <p className="text-xs text-navy/60">{route.duration}</p>
                      <p className="mt-0.5 font-medium text-navy">
                        from {formatFare(route.from)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          aria-labelledby="how-it-works-heading"
          className="border-b border-navy/10 bg-white py-16 md:py-20"
        >
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold tracking-[0.18em] text-blue uppercase">
                How it works
              </p>
              <h2
                id="how-it-works-heading"
                className="mt-2 font-heading text-3xl font-semibold tracking-[-0.035em] text-navy md:text-4xl"
              >
                Three steps from search to seat
              </h2>
            </div>

            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {steps.map((step, index) => {
                const Icon = step.icon
                return (
                  <li
                    key={step.title}
                    className="border border-navy/10 bg-cloud/50 p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="grid size-10 place-items-center bg-navy text-white">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs text-navy/50">
                        0{index + 1}
                      </span>
                    </div>
                    <h3 className="mt-5 font-heading text-lg font-semibold text-navy">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-navy/65">
                      {step.body}
                    </p>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>
      </main>

      <footer className="bg-navy text-white">
        <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
          <div className="grid gap-8 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,0.6fr))]">
            <div>
              <p className="flex items-center gap-2 font-heading text-lg font-bold">
                <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-blue to-[#1F9D63]">
                  <TrainFront className="size-4" aria-hidden="true" />
                </span>
                Railway Express
              </p>
              <p className="mt-3 max-w-sm text-sm leading-6 text-white/65">
                Train tickets across Bangladesh with live seat counts, BDT
                fares, and booking history in one account.
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-white/50 uppercase">
                Book
              </p>
              <ul className="mt-3 space-y-2 text-sm text-white/75">
                <li>
                  <Link href="/#search" className="hover:text-lime">
                    Find trains
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard" className="hover:text-lime">
                    Dashboard
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-white/50 uppercase">
                Account
              </p>
              <ul className="mt-3 space-y-2 text-sm text-white/75">
                <li>
                  <Link href="/sign-in" className="hover:text-lime">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/sign-up" className="hover:text-lime">
                    Create account
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-white/50 uppercase">
                Travel
              </p>
              <ul className="mt-3 space-y-2 text-sm text-white/75">
                <li>
                  <Link href="/dashboard/my-bookings" className="hover:text-lime">
                    My bookings
                  </Link>
                </li>
                <li className="flex items-center gap-1.5">
                  <Ticket className="size-3.5 text-white/50" aria-hidden="true" />
                  BDT fares
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-white/10 pt-5 text-xs text-white/50">
            Railway Express · Times shown in Bangladesh time (Asia/Dhaka) ·
            Availability is advisory until payment succeeds.
          </div>
        </div>
      </footer>
    </>
  )
}
