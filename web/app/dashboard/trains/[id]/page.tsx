import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  ArrowLeft,
  Clock,
  MapPin,
  Pencil,
  Ticket,
  TrainFront,
  Users,
} from "lucide-react"

import { DashboardPageHeader } from "@/components/dashboard/page-header"
import { loadTrain } from "@/lib/train-data"
import { formatFare, type TrainListItem } from "@/lib/trains"
import { requireRole } from "@/lib/session"

export const metadata: Metadata = {
  title: "Train details",
}

export const dynamic = "force-dynamic"

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/

type TrainDetailPageProps = {
  params: Promise<{ id: string }>
}

function Fact({
  label,
  value,
  hint,
  icon,
}: {
  label: string
  value: string
  hint?: string
  icon: React.ReactNode
}) {
  return (
    <div className="border border-navy/10 bg-white p-5">
      <div className="flex items-center gap-2 text-navy/60">
        {icon}
        <dt className="text-xs font-semibold tracking-[0.12em] uppercase">
          {label}
        </dt>
      </div>
      <dd className="mt-3 font-heading text-lg font-semibold text-navy">
        {value}
      </dd>
      {hint ? <p className="mt-1 text-xs text-navy/60">{hint}</p> : null}
    </div>
  )
}

export default async function TrainDetailPage({ params }: TrainDetailPageProps) {
  await requireRole(["OPERATOR", "ADMIN"], "/")

  const { id } = await params
  if (!OBJECT_ID_PATTERN.test(id)) {
    notFound()
  }

  const { train, error } = await loadTrain(id)

  if (!train) {
    if (error) {
      return (
        <div className="mx-auto max-w-6xl">
          <div
            role="alert"
            className="flex items-start gap-2.5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <TrainFront className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
        </div>
      )
    }
    notFound()
  }

  const seatsLeft = Math.max(0, train.capacity - train.confirmedCount)

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/dashboard/trains"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy/65 transition-colors hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to trains
      </Link>

      <div className="mt-5">
        <DashboardPageHeader
          kicker="Operations"
          title={train.name}
          description={`Train ${train.number} on the ${train.origin} to ${train.destination} route. Passengers see this route in search and can book up to the seats remaining.`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/dashboard/trains/${train.id}/tickets`}
                className="inline-flex h-10 items-center gap-2 border border-navy/25 bg-white px-4 text-sm font-medium text-navy transition-colors hover:border-navy/45 hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
              >
                <Ticket className="size-4" aria-hidden="true" />
                Tickets
              </Link>
              <Link
                href={`/dashboard/trains/${train.id}/edit`}
                className="inline-flex h-10 items-center gap-2 border border-navy bg-navy px-4 text-sm font-medium text-white transition-colors hover:bg-navy/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
              >
                <Pencil className="size-4" aria-hidden="true" />
                Update train
              </Link>
            </div>
          }
        />
      </div>

      <dl className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Fact
          label="Route"
          value={`${train.origin} → ${train.destination}`}
          icon={<MapPin className="size-4" aria-hidden="true" />}
        />
        <Fact
          label="Schedule"
          value={`${train.departureTime} – ${train.arrivalTime}`}
          hint={train.timezone}
          icon={<Clock className="size-4" aria-hidden="true" />}
        />
        <Fact
          label="Fare"
          value={formatFare(train.fareMinor, train.currency)}
          hint="Per ticket, in BDT"
          icon={<Ticket className="size-4" aria-hidden="true" />}
        />
        <Fact
          label="Seats"
          value={`${seatsLeft} left`}
          hint={`${train.confirmedCount} of ${train.capacity} confirmed`}
          icon={<Users className="size-4" aria-hidden="true" />}
        />
      </dl>

      <div className="mt-6 border border-navy/10 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-semibold text-navy">
              Seat occupancy
            </h2>
            <p className="mt-1 text-sm text-navy/65">
              confirmedCount is the only counter; remaining seats are derived
              and never cached.
            </p>
          </div>
          <span className="font-heading text-2xl font-semibold text-navy">
            {Math.min(
              100,
              Math.round((train.confirmedCount / train.capacity) * 100)
            )}
            %
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Seat occupancy"
          aria-valuemin={0}
          aria-valuemax={train.capacity}
          aria-valuenow={train.confirmedCount}
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-cloud"
        >
          <div
            className="h-full rounded-full bg-blue"
            style={{
              width: `${Math.min(100, (train.confirmedCount / train.capacity) * 100)}%`,
            }}
          />
        </div>
        <p className="mt-2 text-xs text-navy/60">
          {train.confirmedCount} confirmed · {seatsLeft} available · capacity{" "}
          {train.capacity}
        </p>
      </div>
    </div>
  )
}
