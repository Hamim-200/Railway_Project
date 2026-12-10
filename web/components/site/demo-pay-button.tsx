"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"

export function DemoPayButton({ bookingId }: { bookingId: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function handlePay() {
    if (pending) {
      return
    }

    setPending(true)
    setMessage(null)

    try {
      const response = await fetch("/api/v1/payments/demo", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({ bookingId }),
      })
      const body = await response.json().catch(() => null)

      if (!response.ok) {
        const apiMessage =
          (body as { error?: { message?: string } } | null)?.error?.message ??
          "The demo payment could not be completed."
        setMessage(apiMessage)
        return
      }

      router.replace("/payment/success")
      router.refresh()
    } catch {
      setMessage("Could not reach the API. Try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <Button
        type="button"
        onClick={handlePay}
        disabled={pending}
        aria-busy={pending}
        className="h-12 w-full gap-2 bg-blue px-7 text-sm font-semibold text-white hover:bg-blue/90 focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="size-4" aria-hidden="true" />
        )}
        {pending ? "Confirming payment..." : "Confirm demo payment"}
      </Button>

      {message ? (
        <p
          role="alert"
          className="mt-3 border border-red-300 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800"
        >
          {message}
        </p>
      ) : null}

      <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-navy/60">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        No real money moves. This confirms the booking through the same
        capacity guard and one transaction as a real provider success.
      </p>
    </div>
  )
}
