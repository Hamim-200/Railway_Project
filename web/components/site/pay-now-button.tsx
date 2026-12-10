"use client"

import { useState } from "react"
import { ArrowRight, CreditCard } from "lucide-react"

import { Button } from "@/components/ui/button"

export function PayNowButton({
  bookingId,
  disabled = false,
}: {
  bookingId: string
  disabled?: boolean
}) {
  const [message, setMessage] = useState<string | null>(null)

  async function handlePay() {
    setMessage(null)

    try {
      const response = await fetch("/api/v1/payments/init", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ bookingId }),
      })
      const body = (await response.json().catch(() => null)) as {
        success?: unknown
        url?: unknown
        error?: { message?: unknown }
      } | null

      if (!response.ok) {
        const apiMessage =
          typeof body?.error?.message === "string"
            ? body.error.message
            : "Could not start payment. Try again."
        setMessage(apiMessage)
        return
      }

      if (
        body?.success === true &&
        typeof body.url === "string" &&
        body.url.length > 0
      ) {
        window.location.href = body.url
        return
      }

      setMessage("Could not start payment. Try again.")
    } catch {
      setMessage("Could not reach the API. Try again.")
    }
  }

  return (
    <div className="mt-6">
      <Button
        type="button"
        disabled={disabled}
        onClick={handlePay}
        className="h-12 w-full rounded-[2px] bg-blue px-7 text-sm font-semibold text-white hover:bg-blue/90 focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
      >
        <CreditCard className="size-4" aria-hidden="true" />
        Pay now
        <ArrowRight className="size-4" aria-hidden="true" />
      </Button>

      {message ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-3 border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900"
        >
          {message}
        </p>
      ) : null}
    </div>
  )
}
