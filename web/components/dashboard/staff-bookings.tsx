import { CalendarDays, Ticket, TrainFront, Users } from "lucide-react"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  formatBookingStatus,
  type BookingDetail,
  type BookingStatus,
} from "@/lib/bookings"
import { formatFare, type TrainListItem } from "@/lib/trains"
import { cn } from "@/lib/utils"

export type StaffBookingRow = {
  booking: BookingDetail
  train: TrainListItem | null
}

function formatTimestamp(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(date)
}

function statusClasses(status: BookingStatus) {
  switch (status) {
    case "PENDING_PAYMENT":
      return "border-amber-300 bg-amber-50 text-amber-900"
    case "CONFIRMED":
      return "border-lime/60 bg-lime/10 text-navy"
    case "PAID_UNCONFIRMED":
      return "border-red-300 bg-red-50 text-red-800"
  }
}

function countStatus(rows: StaffBookingRow[], status: BookingStatus) {
  return rows.filter((row) => row.booking.status === status).length
}

export function StaffBookings({
  bookings,
  error,
}: {
  bookings: StaffBookingRow[]
  error: string | null
}) {
  if (error) {
    return (
      <div
        role="alert"
        className="mt-8 flex items-start gap-2.5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <Ticket className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>{error}</p>
      </div>
    )
  }

  const confirmedRevenue = bookings.reduce(
    (sum, { booking }) =>
      booking.status === "CONFIRMED" && booking.totalPaid
        ? sum + booking.totalPaid.amountMinor
        : sum,
    0
  )

  const stats = [
    { label: "All bookings", value: bookings.length },
    { label: "Confirmed", value: countStatus(bookings, "CONFIRMED") },
    { label: "Pending payment", value: countStatus(bookings, "PENDING_PAYMENT") },
    { label: "Paid, unconfirmed", value: countStatus(bookings, "PAID_UNCONFIRMED") },
    { label: "Confirmed revenue", value: formatFare(confirmedRevenue, "BDT") },
  ]

  return (
    <div className="mt-8">
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="border border-navy/10 bg-white px-4 py-3"
          >
            <dt className="text-xs font-semibold tracking-[0.12em] text-navy/60 uppercase">
              {stat.label}
            </dt>
            <dd className="mt-1.5 font-heading text-xl font-semibold text-navy">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {bookings.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center border border-dashed border-navy/25 bg-white px-6 py-14 text-center">
          <span className="grid size-12 place-items-center bg-cream text-navy">
            <Ticket className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-5 font-heading text-xl font-semibold text-navy">
            No bookings yet.
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-navy/65">
            Passenger bookings appear here as soon as they are created.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto border border-navy/10 bg-white">
          <Table className="min-w-[1000px]">
            <TableHeader className="bg-cloud/70">
              <TableRow className="border-navy/10 hover:bg-transparent">
                <TableHead className="h-11 px-4 text-xs font-semibold tracking-[0.12em] text-navy/70 uppercase">
                  Booking
                </TableHead>
                <TableHead className="h-11 px-4 text-xs font-semibold tracking-[0.12em] text-navy/70 uppercase">
                  Account
                </TableHead>
                <TableHead className="h-11 px-4 text-xs font-semibold tracking-[0.12em] text-navy/70 uppercase">
                  Train
                </TableHead>
                <TableHead className="h-11 px-4 text-xs font-semibold tracking-[0.12em] text-navy/70 uppercase">
                  Passengers
                </TableHead>
                <TableHead className="h-11 px-4 text-xs font-semibold tracking-[0.12em] text-navy/70 uppercase">
                  Total paid
                </TableHead>
                <TableHead className="h-11 px-4 text-xs font-semibold tracking-[0.12em] text-navy/70 uppercase">
                  Status
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-navy/10">
              {bookings.map(({ booking, train }) => (
                <TableRow
                  key={booking.id}
                  className="border-navy/10 hover:bg-cream/60"
                >
                  <TableCell className="px-4 py-4">
                    <p className="font-medium text-navy">
                      {booking.bookingReference ?? "Not issued yet"}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-navy/60">
                      <CalendarDays className="size-3.5" aria-hidden="true" />
                      {formatTimestamp(booking.createdAt)}
                    </p>
                  </TableCell>

                  <TableCell className="px-4 py-4">
                    <p className="font-mono text-xs break-all text-navy/80">
                      {booking.userId}
                    </p>
                  </TableCell>

                  <TableCell className="px-4 py-4">
                    {train ? (
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center bg-navy text-white">
                          <TrainFront className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="font-medium text-navy">{train.name}</p>
                          <p className="mt-0.5 text-xs text-navy/65">
                            {train.number} · {train.origin} → {train.destination}
                          </p>
                          <p className="text-xs text-navy/65">
                            {train.departureTime} – {train.arrivalTime}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-navy/65">
                        Train details unavailable.
                      </p>
                    )}
                  </TableCell>

                  <TableCell className="px-4 py-4">
                    <ul className="space-y-1 text-sm text-navy/80">
                      {booking.tickets.map((ticket, index) => (
                        <li
                          key={`${booking.id}-${index}`}
                          className="flex items-center gap-1.5"
                        >
                          <Users
                            className="size-3.5 text-navy/45"
                            aria-hidden="true"
                          />
                          {ticket.passengerName}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1.5 text-xs text-navy/60">
                      {booking.quantity} ticket
                      {booking.quantity === 1 ? "" : "s"}
                    </p>
                  </TableCell>

                  <TableCell className="px-4 py-4 font-medium text-navy">
                    {booking.totalPaid ? (
                      formatFare(
                        booking.totalPaid.amountMinor,
                        booking.totalPaid.currency
                      )
                    ) : (
                      <span className="font-normal text-navy/60">
                        Not paid yet
                      </span>
                    )}
                  </TableCell>

                  <TableCell className="px-4 py-4">
                    <span
                      className={cn(
                        "inline-flex border px-2.5 py-1 text-xs font-semibold",
                        statusClasses(booking.status)
                      )}
                    >
                      {formatBookingStatus(booking.status)}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
