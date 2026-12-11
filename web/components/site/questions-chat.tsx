"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowUp, RotateCcw, Sparkles, TrainFront, Trash2 } from "lucide-react"

type Role = "user" | "assistant"

type ChatMessage = {
  id: string
  role: Role
  content: string
}

type ChatTurn = {
  role: Role
  content: string
}

type Attempt = {
  prompt: string
  history: ChatTurn[]
}

const MAX_MESSAGE_LENGTH = 1000
const MAX_HISTORY_TURNS = 10

const suggestions = [
  "Which trains run from Dhaka to Chattogram?",
  "How do I pay for a booking?",
  "Where can I find my booking reference?",
  "How does seat availability work?",
]

const fallbackError =
  "Rail Buddy could not answer just now. Please try again in a moment."

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readReply(body: unknown): string | null {
  if (typeof body !== "object" || body === null) {
    return null
  }

  const record = body as Record<string, unknown>
  const data = record.data
  if (typeof data === "object" && data !== null) {
    const reply = (data as Record<string, unknown>).reply
    if (typeof reply === "string" && reply.trim().length > 0) {
      return reply.trim()
    }
  }

  const message = record.message
  return typeof message === "string" && message.trim().length > 0
    ? message.trim()
    : null
}

function readApiError(body: unknown): string | null {
  if (typeof body !== "object" || body === null) {
    return null
  }

  const error = (body as Record<string, unknown>).error
  if (typeof error !== "object" || error === null) {
    return null
  }

  const message = (error as Record<string, unknown>).message
  return typeof message === "string" && message.trim().length > 0
    ? message.trim()
    : null
}

const INLINE_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`)/g
const LIST_ITEM_PATTERN = /^\s*(?:[-*]|\d+\.)\s+/

/** Renders the small markdown subset the assistant is allowed to use. */
function renderInline(text: string) {
  return text.split(INLINE_PATTERN).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded bg-white/80 px-1 py-0.5 font-mono text-[0.8em] text-navy"
        >
          {part.slice(1, -1)}
        </code>
      )
    }

    return <span key={index}>{part}</span>
  })
}

function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).filter((block) => block.trim().length > 0)

  return (
    <div className="space-y-2">
      {blocks.map((block, blockIndex) => {
        const lines = block.split("\n").filter((line) => line.trim().length > 0)
        const isList =
          lines.length > 0 &&
          lines.every((line) => LIST_ITEM_PATTERN.test(line))

        if (isList) {
          return (
            <ul
              key={blockIndex}
              className="list-disc space-y-1 pl-5 marker:text-blue"
            >
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>
                  {renderInline(line.replace(LIST_ITEM_PATTERN, ""))}
                </li>
              ))}
            </ul>
          )
        }

        return (
          <p key={blockIndex} className="whitespace-pre-wrap">
            {renderInline(block)}
          </p>
        )
      })}
    </div>
  )
}

export function QuestionsChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastAttempt, setLastAttempt] = useState<Attempt | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" })
  }, [messages, isSending])

  async function deliver(prompt: string, history: ChatTurn[]) {
    setIsSending(true)
    setError(null)

    try {
      const response = await fetch("/api/v1/chats", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: prompt, history }),
      })
      const body = await response.json().catch(() => null)

      if (!response.ok) {
        setError(readApiError(body) ?? fallbackError)
        setLastAttempt({ prompt, history })
        return
      }

      const reply = readReply(body)
      if (!reply) {
        setError(fallbackError)
        setLastAttempt({ prompt, history })
        return
      }

      setMessages((current) => [
        ...current,
        { id: newId(), role: "assistant", content: reply },
      ])
      setLastAttempt(null)
    } catch {
      setError(
        "Could not reach the assistant. Check your connection and try again."
      )
      setLastAttempt({ prompt, history })
    } finally {
      setIsSending(false)
    }
  }

  function send(text: string) {
    const prompt = text.trim()
    if (!prompt || isSending) {
      return
    }

    const history: ChatTurn[] = messages
      .slice(-MAX_HISTORY_TURNS)
      .map(({ role, content }) => ({ role, content }))

    setMessages((current) => [
      ...current,
      { id: newId(), role: "user", content: prompt },
    ])
    setInput("")
    void deliver(prompt, history)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send(input)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      send(input)
    }
  }

  function handleRetry() {
    if (!lastAttempt || isSending) {
      return
    }
    void deliver(lastAttempt.prompt, lastAttempt.history)
  }

  function handleClear() {
    if (isSending) {
      return
    }
    setMessages([])
    setError(null)
    setLastAttempt(null)
    inputRef.current?.focus()
  }

  const canSend = input.trim().length > 0 && !isSending

  return (
    <div className="overflow-hidden rounded-3xl border border-navy/10 bg-white shadow-[0_28px_70px_-40px_rgba(5,53,42,0.55)]">
      <div className="flex items-center justify-between gap-4 border-b border-navy/10 bg-cloud/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="relative grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-blue to-[#1F9D63] text-white shadow-md shadow-blue/25">
            <Sparkles className="size-4.5" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-white bg-lime"
            />
          </span>
          <div>
            <p className="font-heading text-sm font-semibold text-navy">
              Rail Buddy
            </p>
            <p className="flex items-center gap-1.5 text-xs text-navy/60">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-emerald-500"
              />
              AI travel assistant
            </p>
          </div>
        </div>

        {messages.length > 0 ? (
          <button
            type="button"
            onClick={handleClear}
            disabled={isSending}
            className="inline-flex items-center gap-1.5 rounded-full border border-navy/15 px-3 py-1.5 text-xs font-medium text-navy/70 transition-colors hover:border-navy/30 hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Clear chat
          </button>
        ) : null}
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-label="Conversation with Rail Buddy"
        className="h-[min(52vh,30rem)] min-h-72 space-y-4 overflow-y-auto px-5 py-6"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="grid size-14 place-items-center rounded-3xl bg-cream text-blue">
              <TrainFront className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-heading text-xl font-semibold text-navy">
              How can I help with your journey?
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-navy/60">
              Ask about routes, fares, payments, or how booking works.
              Availability in the train search is always the live source.
            </p>

            <ul className="mt-6 grid w-full max-w-lg gap-2 sm:grid-cols-2">
              {suggestions.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => send(suggestion)}
                    className="h-full w-full rounded-2xl border border-navy/10 bg-cloud/40 px-4 py-3 text-left text-xs leading-5 text-navy/75 transition-colors hover:border-blue/40 hover:bg-white hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={
                message.role === "user"
                  ? "flex justify-end"
                  : "flex justify-start"
              }
            >
              <div
                className={
                  message.role === "user"
                    ? "max-w-[85%] rounded-2xl rounded-tr-md bg-navy px-4 py-3 text-sm leading-6 whitespace-pre-wrap text-white sm:max-w-[75%]"
                    : "max-w-[85%] rounded-2xl rounded-tl-md bg-cloud px-4 py-3 text-sm leading-6 text-navy sm:max-w-[75%]"
                }
              >
                <span className="sr-only">
                  {message.role === "user" ? "You said: " : "Rail Buddy said: "}
                </span>
                {message.role === "user" ? (
                  message.content
                ) : (
                  <RichText text={message.content} />
                )}
              </div>
            </div>
          ))
        )}

        {isSending ? (
          <div className="flex justify-start">
            <div
              aria-hidden="true"
              className="flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-cloud px-4 py-4"
            >
              <span className="size-1.5 animate-bounce rounded-full bg-navy/40 [animation-delay:-0.3s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-navy/40 [animation-delay:-0.15s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-navy/40" />
            </div>
            <span role="status" className="sr-only">
              Rail Buddy is typing
            </span>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"
          >
            <span>{error}</span>
            {lastAttempt ? (
              <button
                type="button"
                onClick={handleRetry}
                disabled={isSending}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-white px-3 py-1.5 font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:opacity-50"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Try again
              </button>
            ) : null}
          </div>
        ) : null}

        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-navy/10 bg-white px-4 py-4 sm:px-5"
      >
        <label htmlFor="rail-buddy-question" className="sr-only">
          Ask Rail Buddy a question
        </label>
        <div className="flex items-end gap-3 rounded-2xl border border-navy/15 bg-cloud/40 px-4 py-2.5 transition-colors focus-within:border-blue focus-within:bg-white focus-within:ring-2 focus-within:ring-blue/15">
          <textarea
            id="rail-buddy-question"
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about trains, fares, or your booking…"
            className="field-sizing-content max-h-32 min-h-9 w-full resize-none bg-transparent py-1.5 text-sm leading-6 text-navy outline-none placeholder:text-navy/45"
          />
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send question"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue text-white shadow-md shadow-blue/25 transition-colors hover:bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:bg-navy/20 disabled:shadow-none"
          >
            <ArrowUp className="size-4.5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 flex flex-wrap items-center justify-between gap-1 px-1 text-[0.7rem] text-navy/50">
          <span>Enter to send · Shift + Enter for a new line</span>
          <span>
            {input.length}/{MAX_MESSAGE_LENGTH}
          </span>
        </p>
      </form>
    </div>
  )
}
