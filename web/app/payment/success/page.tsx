import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"

import { Navbar } from "@/components/site/navbar"

export const metadata: Metadata = {
  title: "Payment successful",
}

export default function PaymentSuccessPage() {
  return (
    <>
      <Navbar />
      <main id="main-content" className="min-h-[calc(100vh-4.5rem)] bg-cream">
        <div className="mx-auto max-w-2xl px-5 py-14 md:px-8">
          <div className="border border-navy/15 bg-white px-6 py-8">
            <span className="grid size-11 place-items-center bg-lime/15 text-navy">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </span>
            <h1 className="mt-5 font-heading text-2xl font-semibold tracking-[-0.03em] text-navy">
              Payment successful
            </h1>
            <p className="mt-2 text-sm leading-6 text-navy/65">
              Thank you. Your payment was completed successfully.
            </p>
            <Link
              href="/dashboard/my-bookings"
              className="mt-6 inline-flex h-10 items-center justify-center rounded-[2px] bg-blue px-5 text-sm font-semibold text-white hover:bg-blue/90"
            >
              View my bookings
            </Link>
          </div>
        </div>
      </main>
    </>
  )
}
