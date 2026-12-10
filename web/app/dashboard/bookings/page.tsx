import type { Metadata } from "next"
import { Info } from "lucide-react"

import { DashboardPageHeader } from "@/components/dashboard/page-header"
import {
  StaffBookings,
  type StaffBookingRow,
} from "@/components/dashboard/staff-bookings"
import { normalizeBooking, type BookingDetail } from "@/lib/bookings"
import { fetchApi, requireRole } from "@/lib/session"
import { loadTrains } from "@/lib/train-data"
import type { TrainListItem } from "@/lib/trains"

export const metadata: Metadata = {
  title: "Bookings",
}

// Bookings change as payments are processed, so the list is never cached.
export const dynamic = "force-dynamic"

async function loadStaffBookings(): Promise<{
  bookings: StaffBookingRow[]
  error: string | null
}> {
  try {
    const [bookingsResponse, trainResult] = await Promise.all([
      fetchApi("/api/v1/bookings?page=1&pageSize=100"),
      loadTrains(),
    ])

    if (!bookingsResponse.ok) {
      return {
        bookings: [],
        error: "Could not load bookings from the API. Try refreshing.",
      }
    }

    const body = await bookingsResponse.json().catch(() => null)
    const rows: unknown[] = Array.isArray(body?.data) ? body.data : []
    const bookings = rows
      .map(normalizeBooking)
      .filter((booking): booking is BookingDetail => booking !== null)

    if (rows.length > 0 && bookings.length === 0) {
      return {
        bookings: [],
        error: "The booking response was not in the expected format.",
      }
    }

    const trainsById = new Map<string, TrainListItem>(
      trainResult.trains.map((train) => [train.id, train])
    )

    return {
      bookings: bookings.map((booking) => ({
        booking,
        train: trainsById.get(booking.trainId) ?? null,
      })),
      error: null,
    }
  } catch {
    return {
      bookings: [],
      error:
        "Could not reach the API. Check that it is running, then try again.",
    }
  }
}

export default async function BookingsPage() {
  // UC-012: staff-only view of every booking. Passengers use /dashboard/my-bookings.
  await requireRole(["OPERATOR", "ADMIN"], "/dashboard")
  const { bookings, error } = await loadStaffBookings()

  return (
    <div className="mx-auto max-w-6xl">
      <DashboardPageHeader
        kicker="Operations"
        title="Bookings"
        description="Every booking across the network, with the owning account, train, passengers, total paid, and terminal status. This view is read-only."
      />

      <StaffBookings bookings={bookings} error={error} />

      <div className="mt-6 flex items-start gap-3 border border-navy/15 bg-cream/60 p-4 text-sm text-navy/80">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">Read-only by design.</p>
          <p className="mt-1 text-navy/70">
            Bookings are never edited, cancelled, or refunded here. A booking
            only becomes Confirmed inside the payment-success transaction, and
            the refund notice for a paid-but-unconfirmed booking is shown to the
            passenger, not stored as editable text.
          </p>
        </div>
      </div>
    </div>
  )
}
