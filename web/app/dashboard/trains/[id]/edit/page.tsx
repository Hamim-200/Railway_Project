import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, TrainFront } from "lucide-react"

import { DashboardPageHeader } from "@/components/dashboard/page-header"
import {
  TrainForm,
  type TrainFormInitial,
} from "@/components/dashboard/train-form"
import { requireRole } from "@/lib/session"
import { loadTrain } from "@/lib/train-data"

export const metadata: Metadata = {
  title: "Update train",
}

export const dynamic = "force-dynamic"

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/

type EditTrainPageProps = {
  params: Promise<{ id: string }>
}

export default async function EditTrainPage({ params }: EditTrainPageProps) {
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

  const initial: TrainFormInitial = {
    name: train.name,
    number: train.number,
    origin: train.origin,
    destination: train.destination,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    fare: String(train.fareMinor / 100),
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href={`/dashboard/trains/${train.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy/65 transition-colors hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to train
      </Link>

      <div className="mt-5 mb-8">
        <DashboardPageHeader
          kicker="Operations"
          title={`Update ${train.name}`}
          description="Change the route, schedule, and fare. Capacity is fixed at 100 and is never sent from the browser."
        />
      </div>

      <TrainForm trainId={train.id} initial={initial} />
    </div>
  )
}
