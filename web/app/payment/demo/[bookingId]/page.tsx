import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  Ticket,
  TrainFront,
} from "lucide-react"

import { Navbar } from "@/components/site/navbar"
import { DemoPayButton } from "@/components/site/demo-pay-button"
import { authPathWithReturn } from "@/lib/auth-redirect"
import {
  formatBookingStatus,
  normalizeBookingResponse,
} from "@/lib/bookings"
import { fetchApi, getServerSession } from "@/lib/session"
import { loadTrain } from "@/lib/train-data"
import { formatFare } from "@/lib/trains"

export const metadata: Metadata = {
  title: "Demo payment",
}

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/

type DemoPaymentPageProps = {
  params: Promise<{ bookingId: string }>
}

export default async function DemoPaymentPage({
  params,
}: DemoPaymentPageProps) {
  const { bookingId } = await params
  const user = await getServerSession()

  if (!user) {
    redirect(authPathWithReturn("/sign-in", `/payment/demo/${bookingId}`))
  }

  if (user.role !== "PASSENGER") {
    redirect("/")
  }

  if (!OBJECT_ID_PATTERN.test(bookingId)) {
    notFound()
  }

  let bookingResponse: Response
  try {
    bookingResponse = await fetchApi(`/api/v1/bookings/${bookingId}`)
  } catch {
    return (
      <>
        <Navbar />
        <main className="min-h-[calc(100vh-4.5rem)] bg-cream">
          <div className="mx-auto max-w-2xl px-5 py-14 md:px-8">
            <div className="border border-red-200 bg-white px-6 py-8">
              <span className="grid size-11 place-items-center bg-red-50 text-red-700">
                <AlertCircle className="size-5" aria-hidden="true" />
              </span>
              <h1 className="mt-5 font-heading text-2xl font-semibold text-navy">
                Payment page unavailable
              </h1>
              <p className="mt-2 text-sm leading-6 text-navy/65">
                Could not reach the API. Check that it is running, then try
                again.
              </p>
              <Link
                href="/"
                className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-blue hover:underline"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to train search
              </Link>
            </div>
          </div>
        </main>
      </>
    )
  }

  if (bookingResponse.status === 401) {
    redirect(authPathWithReturn("/sign-in", `/payment/demo/${bookingId}`))
  }
  if (bookingResponse.status === 404) {
    notFound()
  }
  if (!bookingResponse.ok) {
    return (
      <>
        <Navbar />
        <main className="min-h-[calc(100vh-4.5rem)] bg-cream">
          <div className="mx-auto max-w-2xl px-5 py-14 md:px-8">
            <div className="border border-red-200 bg-white px-6 py-8">
              <h1 className="font-heading text-2xl font-semibold text-navy">
                Could not load this booking
              </h1>
              <p className="mt-2 text-sm leading-6 text-navy/65">
                Please go back and try again.
              </p>
            </div>
          </div>
        </main>
      </>
    )
  }

  const bookingBody = await bookingResponse.json().catch(() => null)
  const booking = normalizeBookingResponse(bookingBody)
  if (!booking) {
    notFound()
  }

  const { train } = await loadTrain(booking.trainId)
  const totalMinor =
    train && Number.isSafeInteger(train.fareMinor * booking.quantity)
      ? train.fareMinor * booking.quantity
      : null
  const totalLabel = totalMinor !== null ? formatFare(totalMinor, "BDT") : "—"
  const isPending = booking.status === "PENDING_PAYMENT"

  return (
    <>
      <Navbar />
      <main id="main-content" className="min-h-[calc(100vh-4.5rem)] bg-cream">
        <div className="mx-auto max-w-3xl px-5 pt-10 pb-16 md:px-8 md:pt-14">
          <Link
            href={`/payment/${booking.id}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-navy/70 transition-colors hover:text-navy"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to booking
          </Link>

          <div className="mt-6 border border-navy/15 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/10 bg-navy px-5 py-4 text-white">
              <div className="flex items-center gap-2">
                <CreditCard className="size-5" aria-hidden="true" />
                <p className="font-heading text-lg font-semibold">
                  Railway Express demo gateway
                </p>
              </div>
              <span className="border border-lime/50 bg-lime/15 px-2.5 py-1 text-xs font-semibold tracking-[0.12em] text-lime uppercase">
                Demo mode
              </span>
            </div>

            <div className="px-5 py-6">
              <p className="text-xs font-semibold tracking-[0.18em] text-navy/60 uppercase">
                Amount due
              </p>
              <p className="mt-2 font-heading text-4xl font-semibold tracking-[-0.04em] text-navy">
                {totalLabel}
              </p>
              <p className="mt-1 text-sm text-navy/65">
                {booking.quantity} ticket{booking.quantity === 1 ? "" : "s"}
                {train ? ` · ${train.name} (${train.number})` : ""}
              </p>

              <dl className="mt-6 grid gap-px overflow-hidden border border-navy/10 bg-navy/10 sm:grid-cols-2">
                <div className="bg-white px-4 py-3">
                  <dt className="text-xs text-navy/60">Booking</dt>
                  <dd className="mt-1 font-mono text-xs break-all text-navy">
                    {booking.id}
                  </dd>
                </div>
                <div className="bg-white px-4 py-3">
                  <dt className="text-xs text-navy/60">Status</dt>
                  <dd className="mt-1 text-sm font-medium text-navy">
                    {formatBookingStatus(booking.status)}
                  </dd>
                </div>
                <div className="bg-white px-4 py-3">
                  <dt className="text-xs text-navy/60">Route</dt>
                  <dd className="mt-1 flex items-center gap-1.5 text-sm font-medium text-navy">
                    <TrainFront className="size-4 text-navy/50" aria-hidden="true" />
                    {train
                      ? `${train.origin} → ${train.destination}`
                      : "Unavailable"}
                  </dd>
                </div>
                <div className="bg-white px-4 py-3">
                  <dt className="text-xs text-navy/60">Tickets</dt>
                  <dd className="mt-1 flex items-center gap-1.5 text-sm font-medium text-navy">
                    <Ticket className="size-4 text-navy/50" aria-hidden="true" />
                    {booking.quantity}
                  </dd>
                </div>
              </dl>

              <div className="mt-6">
                {isPending ? (
                  <DemoPayButton bookingId={booking.id} />
                ) : (
                  <div className="border border-navy/15 bg-cloud px-4 py-3 text-sm text-navy/75">
                    This booking is already {formatBookingStatus(booking.status).toLowerCase()} and does not
                    need another payment.{" "}
                    <Link
                      href="/payment/success"
                      className="font-medium text-blue underline underline-offset-4"
                    >
                      View result
                    </Link>
                  </div>
                )}
              </div>

              <p className="mt-6 border-t border-navy/10 pt-4 text-xs leading-5 text-navy/55">
                Demo mode is enabled with DEMO_PAYMENT=true. Set real SSLCommerz
                credentials and disable it to use the live gateway.
              </p>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
