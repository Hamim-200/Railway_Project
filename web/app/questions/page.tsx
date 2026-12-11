import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, MessageCircleQuestionMark } from "lucide-react"

import { Navbar } from "@/components/site/navbar"
import { QuestionsChat } from "@/components/site/questions-chat"

export const metadata: Metadata = {
  title: "Your questions",
  description:
    "Ask Rail Buddy about routes, fares, bookings, and payments on Railway Express.",
}

export default function QuestionsPage() {
  return (
    <>
      <Navbar />
      <main
        id="main-content"
        className="relative min-h-[calc(100vh-5rem)] overflow-hidden bg-cream"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-secondary/70 via-cream to-cream"
        />
        <div className="relative mx-auto max-w-3xl px-5 py-10 md:px-8 md:py-14">
          <div className="flex items-start gap-4">
            <span className="hidden size-12 shrink-0 place-items-center rounded-2xl border border-navy/10 bg-white text-blue shadow-sm sm:grid">
              <MessageCircleQuestionMark
                className="size-5"
                aria-hidden="true"
              />
            </span>
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-blue uppercase">
                Rail Buddy · AI assistant
              </p>
              <h1 className="mt-2 font-heading text-3xl font-bold tracking-[-0.035em] text-navy md:text-4xl">
                Your questions
              </h1>
              <span
                aria-hidden="true"
                className="mt-3 block h-1 w-12 rounded-full bg-gradient-to-r from-blue to-lime"
              />
              <p className="mt-3 max-w-xl text-sm leading-6 text-navy/65">
                Ask anything about finding trains, fares, paying for a booking,
                or how your ticket is confirmed. Rail Buddy answers right here.
              </p>
            </div>
          </div>

          <div className="mt-8">
            <QuestionsChat />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-navy/55">
            <p className="max-w-md leading-5">
              Rail Buddy is an AI assistant and can make mistakes. Always check
              live train details before booking.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/#search"
                className="inline-flex items-center gap-1.5 font-semibold text-blue transition-colors hover:text-navy"
              >
                Search trains
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/dashboard/my-bookings"
                className="inline-flex items-center gap-1.5 font-semibold text-blue transition-colors hover:text-navy"
              >
                My bookings
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
